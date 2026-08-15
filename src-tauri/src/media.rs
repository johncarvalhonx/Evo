//! "Now playing" via SMTC (Windows System Media Transport Controls): pega
//! titulo, artista, capa e posicao de qualquer player que fale com o Windows
//! (Spotify, navegador, foobar) sem integracao por aplicativo.

use serde::Serialize;
use std::collections::VecDeque;
use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration;

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub active: bool,
    pub playing: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub source: String,
    /// Posicao e duracao em segundos. A posicao ja vem corrigida para o
    /// instante de `updated_ms` (veja `read_session`).
    pub position_sec: f64,
    pub duration_sec: f64,
    /// Quando esta leitura foi feita, para a UI interpolar sem pedir mais nada.
    pub updated_ms: u64,
    /// Quando a *fonte* publicou a linha do tempo. Zero quando ela nao informa.
    /// A UI usa isso para saber se ha posicao nova ou se deve seguir contando
    /// pelo relogio local.
    pub timeline_ms: u64,
    /// Capa como data URI. So muda quando a faixa muda.
    pub art: Option<String>,
    pub art_key: String,
    /// Se a fonte aceita mudar a posicao (`IsPlaybackPositionEnabled` do
    /// SMTC). Spotify aceita; varias sessoes de navegador nao. A interface usa
    /// isso para nao oferecer uma barra que o player vai ignorar.
    pub can_seek: bool,
}

/// Posicao da faixa corrigida para o instante da leitura.
///
/// `Position` do SMTC nao e a posicao de agora: e a de `LastUpdatedTime`. O
/// Spotify republica a cada segundo e a diferenca some, mas navegador publica
/// uma vez por faixa: sem somar o tempo decorrido, o relogio ficava parado e
/// dava um pulo de minutos quando a fonte enfim publicava de novo.
///
/// Pausado nao anda. Sem carimbo (`timeline_ms` zero) nao ha o que somar. E
/// uma sessao esquecida ha horas nao diz mais nada: o valor fica como veio.
fn advance(position_sec: f64, duration_sec: f64, playing: bool, timeline_ms: u64, read_at: u64) -> f64 {
    const STALE_SEC: f64 = 3600.0;
    let mut position = position_sec;

    if playing && timeline_ms > 0 && read_at > timeline_ms {
        let drift = (read_at - timeline_ms) as f64 / 1000.0;
        if drift < STALE_SEC {
            position += drift;
        }
    }
    if duration_sec > 0.0 {
        position = position.clamp(0.0, duration_sec);
    }
    position.max(0.0)
}

/// Alvo de um seek, dentro do que a faixa comporta.
///
/// Fonte que nao informa duracao (`duration_sec` zero) nao tem teto conhecido:
/// nesse caso o pedido vale como veio, e quem recusa e o proprio player.
fn clamp_seek(target_sec: f64, duration_sec: f64) -> Option<f64> {
    if !target_sec.is_finite() {
        return None;
    }
    let target = target_sec.max(0.0);
    Some(if duration_sec > 0.0 {
        target.min(duration_sec)
    } else {
        target
    })
}

/// O que a fila carrega. Deixou de ser so o nome do comando quando entrou o
/// seek, que precisa levar o alvo junto.
#[derive(Clone, Debug)]
enum Command {
    Action(String),
    /// Posicao em segundos, ja validada por `clamp_seek`.
    Seek(f64),
}

/// Comandos de transporte esperando a thread do SMTC. A fila existe para o
/// clique nao bloquear a interface enquanto o player responde, e para o
/// comando rodar no mesmo apartamento COM que le a sessao.
type Queue = Arc<(Mutex<VecDeque<Command>>, Condvar)>;

const ACTIONS: [&str; 5] = ["playpause", "next", "previous", "play", "pause"];

#[derive(Clone)]
pub struct Media {
    state: Arc<Mutex<MediaState>>,
    queue: Queue,
}

impl Media {
    pub fn snapshot(&self) -> MediaState {
        self.state.lock().unwrap().clone()
    }

    /// Enfileira um comando e volta na hora. A thread do SMTC aplica e ja
    /// reamostra, entao o estado real chega em ~120 ms em vez de esperar o
    /// ciclo inteiro de leitura.
    pub fn control(&self, action: &str) -> Result<(), String> {
        if !ACTIONS.contains(&action) {
            return Err(format!("comando desconhecido: {action}"));
        }
        self.enqueue(Command::Action(action.to_string()));
        Ok(())
    }

    /// Move a faixa para `position_sec`. Sai pela mesma fila do transporte,
    /// entao arrastar a barra nao segura o dedo esperando o player responder.
    pub fn seek(&self, position_sec: f64) -> Result<(), String> {
        let duration = self.state.lock().unwrap().duration_sec;
        let target = clamp_seek(position_sec, duration)
            .ok_or_else(|| format!("posicao invalida: {position_sec}"))?;
        self.enqueue(Command::Seek(target));
        Ok(())
    }

    fn enqueue(&self, command: Command) {
        let (pending, wake) = &*self.queue;
        let mut queue = pending.lock().unwrap();
        // Se o SMTC travar, a fila nao pode crescer sem fim: o que importa e
        // o ultimo toque, nao os vinte anteriores.
        while queue.len() >= 8 {
            queue.pop_front();
        }
        queue.push_back(command);
        wake.notify_all();
    }
}

#[cfg(windows)]
mod imp {
    use super::*;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession as Session,
        GlobalSystemMediaTransportControlsSessionManager as Manager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
    };
    use windows::Storage::Streams::{DataReader, IRandomAccessStreamReference};
    use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

    fn now_ms() -> u64 {
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0)
    }

    /// DateTime do WinRT conta 100 ns desde 1601-01-01 UTC. Convertido para
    /// epoch em ms, o mesmo relogio que a interface usa.
    fn winrt_ms(dt: windows::Foundation::DateTime) -> u64 {
        const EPOCH_DIFF_MS: i64 = 11_644_473_600_000;
        let ms = dt.UniversalTime / 10_000 - EPOCH_DIFF_MS;
        ms.max(0) as u64
    }

    /// Le a thumbnail do SMTC e devolve um data URI.
    fn read_art(reference: &IRandomAccessStreamReference) -> Option<String> {
        let stream = reference.OpenReadAsync().ok()?.get().ok()?;
        let size = stream.Size().ok()? as u32;
        if size == 0 || size > 8 * 1024 * 1024 {
            return None;
        }
        let reader = DataReader::CreateDataReader(&stream).ok()?;
        reader.LoadAsync(size).ok()?.get().ok()?;
        let mut buf = vec![0u8; size as usize];
        reader.ReadBytes(&mut buf).ok()?;

        let mime = stream
            .ContentType()
            .map(|c| c.to_string())
            .unwrap_or_default();
        let mime = if mime.starts_with("image/") {
            mime
        } else {
            "image/jpeg".to_string()
        };
        Some(format!("data:{};base64,{}", mime, base64(&buf)))
    }

    fn base64(bytes: &[u8]) -> String {
        const T: &[u8; 64] =
            b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::with_capacity((bytes.len() + 2) / 3 * 4);
        for chunk in bytes.chunks(3) {
            let b = [
                chunk[0],
                *chunk.get(1).unwrap_or(&0),
                *chunk.get(2).unwrap_or(&0),
            ];
            let n = ((b[0] as u32) << 16) | ((b[1] as u32) << 8) | b[2] as u32;
            out.push(T[(n >> 18) as usize & 63] as char);
            out.push(T[(n >> 12) as usize & 63] as char);
            out.push(if chunk.len() > 1 {
                T[(n >> 6) as usize & 63] as char
            } else {
                '='
            });
            out.push(if chunk.len() > 2 {
                T[n as usize & 63] as char
            } else {
                '='
            });
        }
        out
    }

    fn read_session(session: &Session, previous_key: &str) -> Option<(MediaState, bool)> {
        let props = session.TryGetMediaPropertiesAsync().ok()?.get().ok()?;
        let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
        let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
        let album = props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();

        let info = session.GetPlaybackInfo().ok()?;
        let playing = info
            .PlaybackStatus()
            .map(|s| s == Status::Playing)
            .unwrap_or(false);
        let can_seek = info
            .Controls()
            .and_then(|c| c.IsPlaybackPositionEnabled())
            .unwrap_or(false);

        let timeline = session.GetTimelineProperties().ok()?;
        // TimeSpan do WinRT conta em unidades de 100 ns.
        let position_sec = timeline
            .Position()
            .map(|t| t.Duration as f64 / 10_000_000.0)
            .unwrap_or(0.0);
        let span = |t: windows::Foundation::TimeSpan| t.Duration as f64 / 10_000_000.0;
        let mut duration_sec = timeline.EndTime().map(span).unwrap_or(0.0);

        // Nem toda fonte preenche EndTime. Varias informam o trecho tocavel
        // em MinSeekTime/MaxSeekTime, que serve igual como duracao.
        if duration_sec <= 0.0 {
            let max = timeline.MaxSeekTime().map(span).unwrap_or(0.0);
            let min = timeline.MinSeekTime().map(span).unwrap_or(0.0);
            duration_sec = (max - min).max(0.0);
        }

        let read_at = now_ms();
        let timeline_ms = timeline.LastUpdatedTime().map(winrt_ms).unwrap_or(0);
        let position_sec = super::advance(position_sec, duration_sec, playing, timeline_ms, read_at);

        let source = session
            .SourceAppUserModelId()
            .map(|s| s.to_string())
            .unwrap_or_default();

        let art_key = format!("{title}\u{1}{artist}\u{1}{album}");
        let track_changed = art_key != previous_key;

        Some((
            MediaState {
                active: !title.is_empty() || !artist.is_empty(),
                playing,
                title,
                artist,
                album,
                source: pretty_source(&source),
                position_sec,
                duration_sec,
                updated_ms: read_at,
                timeline_ms,
                art: None,
                art_key,
                can_seek,
            },
            track_changed,
        ))
    }

    /// "Spotify.exe" e "...!App" nao servem como rotulo; vira algo legivel.
    /// Navegadores se registram no SMTC por um AUMID em hexadecimal
    /// (o Firefox, por exemplo, aparece como "308046B0AF4A39CB"), que nao
    /// diz nada ao usuario: nesse caso mostramos um rotulo generico.
    fn pretty_source(id: &str) -> String {
        let base = id.split('!').next().unwrap_or(id);
        let base = base.rsplit(['\\', '/']).next().unwrap_or(base);
        let base = base.strip_suffix(".exe").unwrap_or(base);
        let base = base.rsplit('.').next().unwrap_or(base);

        if base.is_empty() {
            return "MEDIA".into();
        }
        let hex_blob = base.len() >= 8 && base.chars().all(|c| c.is_ascii_hexdigit());
        if hex_blob {
            return "MEDIA".into();
        }
        base.to_uppercase()
    }

    /// Aplica um comando de transporte na sessao ativa. Roda na thread do
    /// SMTC, que e quem tem o apartamento COM inicializado.
    fn apply(session: &Session, command: &Command) -> Result<(), String> {
        let op = match command {
            Command::Action(action) => match action.as_str() {
                "playpause" => session.TryTogglePlayPauseAsync().map(|o| o.get()),
                "next" => session.TrySkipNextAsync().map(|o| o.get()),
                "previous" => session.TrySkipPreviousAsync().map(|o| o.get()),
                "play" => session.TryPlayAsync().map(|o| o.get()),
                "pause" => session.TryPauseAsync().map(|o| o.get()),
                other => return Err(format!("comando desconhecido: {other}")),
            },
            // TimeSpan do WinRT conta em unidades de 100 ns, a mesma unidade
            // em que a posicao e lida.
            Command::Seek(sec) => session
                .TryChangePlaybackPositionAsync((sec * 10_000_000.0) as i64)
                .map(|o| o.get()),
        };
        op.map_err(|e| e.to_string())?.map_err(|e| e.to_string())?;
        Ok(())
    }

    /// O que merece acordar a interface na hora. Posicao fica de fora de
    /// proposito: a fonte republica a linha do tempo a cada segundo e o evento
    /// levaria a capa junto, sendo que a UI ja interpola sozinha.
    fn worth_emitting(next: &MediaState, previous: &MediaState) -> bool {
        next.active != previous.active
            || next.playing != previous.playing
            || next.art_key != previous.art_key
            || next.source != previous.source
            || next.can_seek != previous.can_seek
            || (next.duration_sec - previous.duration_sec).abs() > 0.5
    }

    /// Dorme ate o intervalo acabar ou ate chegar um comando, o que vier antes.
    fn rest(queue: &Queue, timeout: Duration) {
        let (pending, wake) = &**queue;
        let guard = pending.lock().unwrap();
        if !guard.is_empty() {
            return;
        }
        let _ = wake.wait_timeout(guard, timeout);
    }

    pub fn start<F>(interval: Duration, on_change: F) -> Media
    where
        F: Fn(&MediaState) + Send + 'static,
    {
        let state = Arc::new(Mutex::new(MediaState::default()));
        let queue: Queue = Arc::new((Mutex::new(VecDeque::new()), Condvar::new()));
        let thread_state = Arc::clone(&state);
        let thread_queue = Arc::clone(&queue);

        std::thread::spawn(move || {
            // WinRT precisa de apartamento inicializado nesta thread.
            unsafe {
                let _ = RoInitialize(RO_INIT_MULTITHREADED);
            }

            let mut manager: Option<Manager> = None;
            let mut art_key = String::new();
            let mut art: Option<String> = None;
            let mut known_duration: (String, f64) = (String::new(), 0.0);
            let mut published = MediaState::default();
            // Enquanto vale, a leitura acontece de 120 em 120 ms.
            let mut burst_until = std::time::Instant::now();

            loop {
                if manager.is_none() {
                    manager = Manager::RequestAsync().ok().and_then(|op| op.get().ok());
                }
                let session = manager.as_ref().and_then(|m| m.GetCurrentSession().ok());

                // Comando antes da leitura: assim o estado novo sai na mesma
                // volta, em vez de esperar a proxima.
                let commands: Vec<Command> = {
                    let (pending, _) = &*thread_queue;
                    pending.lock().unwrap().drain(..).collect()
                };
                if !commands.is_empty() {
                    match session.as_ref() {
                        Some(s) => {
                            for command in &commands {
                                if let Err(err) = apply(s, command) {
                                    eprintln!("[evo] comando de midia falhou: {err}");
                                }
                            }
                        }
                        None => eprintln!("[evo] sem sessao de midia para o comando"),
                    }
                    // O player leva algumas dezenas de ms para assumir o novo
                    // estado, e alguns so publicam a faixa seguinte depois de
                    // meio segundo: acompanha de perto ate assentar.
                    burst_until = std::time::Instant::now() + Duration::from_millis(1200);
                }

                let next = session.as_ref().and_then(|s| {
                    let previous = art_key.clone();
                    read_session(s, &previous).map(|(mut st, changed)| {
                        if changed {
                            art_key = st.art_key.clone();
                            art = s
                                .TryGetMediaPropertiesAsync()
                                .ok()
                                .and_then(|op| op.get().ok())
                                .and_then(|p| p.Thumbnail().ok())
                                .and_then(|t| read_art(&t));
                        }
                        // Fontes de navegador param de publicar a linha do
                        // tempo no meio da faixa e voltam a mandar zero.
                        // Guardar a ultima duracao valida evita o painel
                        // piscar entre o tempo certo e "nao informada".
                        if st.duration_sec > 0.0 {
                            known_duration = (st.art_key.clone(), st.duration_sec);
                        } else if known_duration.0 == st.art_key {
                            st.duration_sec = known_duration.1;
                        }

                        st.art = art.clone();
                        st
                    })
                });

                let current = match next {
                    Some(st) => st,
                    None => {
                        // Nenhuma sessao: limpa e tenta recriar o manager.
                        art_key.clear();
                        art = None;
                        known_duration = (String::new(), 0.0);
                        if manager.is_none() {
                            std::thread::sleep(Duration::from_secs(2));
                        }
                        // `updated_ms` preenchido tambem aqui: a interface
                        // descarta quadro mais velho que o atual, e um zero
                        // faria o "nada tocando" ser ignorado para sempre.
                        MediaState {
                            updated_ms: now_ms(),
                            ..Default::default()
                        }
                    }
                };

                *thread_state.lock().unwrap() = current.clone();
                if worth_emitting(&current, &published) {
                    on_change(&current);
                    published = current;
                }

                let wait = if std::time::Instant::now() < burst_until {
                    Duration::from_millis(120)
                } else {
                    interval
                };
                rest(&thread_queue, wait);
            }
        });

        Media { state, queue }
    }
}

#[cfg(not(windows))]
mod imp {
    use super::*;

    pub fn start<F>(_interval: Duration, _on_change: F) -> Media
    where
        F: Fn(&MediaState) + Send + 'static,
    {
        Media {
            state: Arc::new(Mutex::new(MediaState::default())),
            queue: Arc::new((Mutex::new(VecDeque::new()), Condvar::new())),
        }
    }
}

pub use imp::start;

#[cfg(test)]
mod tests {
    use super::{advance, clamp_seek};

    const NOW: u64 = 1_700_000_000_000;

    #[test]
    fn seek_nao_passa_da_duracao() {
        assert_eq!(clamp_seek(400.0, 300.0), Some(300.0));
    }

    #[test]
    fn seek_nao_fica_negativo() {
        assert_eq!(clamp_seek(-5.0, 300.0), Some(0.0));
    }

    #[test]
    fn seek_sem_duracao_conhecida_vale_como_veio() {
        // Fonte que nao publica duracao nao da teto: quem recusa e o player.
        assert_eq!(clamp_seek(120.0, 0.0), Some(120.0));
    }

    #[test]
    fn seek_invalido_e_recusado() {
        assert_eq!(clamp_seek(f64::NAN, 300.0), None);
        assert_eq!(clamp_seek(f64::INFINITY, 300.0), None);
    }

    #[test]
    fn fonte_que_publica_a_cada_segundo_quase_nao_e_corrigida() {
        let pos = advance(30.0, 200.0, true, NOW - 400, NOW);
        assert!((pos - 30.4).abs() < 0.01, "{pos}");
    }

    #[test]
    fn fonte_que_publicou_uma_vez_avanca_ate_agora() {
        // Navegador: publicou no comeco da faixa e nunca mais.
        let pos = advance(0.0, 300.0, true, NOW - 90_000, NOW);
        assert!((pos - 90.0).abs() < 0.01, "{pos}");
    }

    #[test]
    fn pausado_nao_anda() {
        assert_eq!(advance(42.0, 300.0, false, NOW - 60_000, NOW), 42.0);
    }

    #[test]
    fn sem_carimbo_fica_como_veio() {
        assert_eq!(advance(42.0, 300.0, true, 0, NOW), 42.0);
    }

    #[test]
    fn nao_passa_da_duracao() {
        assert_eq!(advance(280.0, 300.0, true, NOW - 60_000, NOW), 300.0);
    }

    #[test]
    fn sessao_esquecida_ha_horas_nao_e_corrigida() {
        let pos = advance(10.0, 0.0, true, NOW - 5 * 3_600_000, NOW);
        assert_eq!(pos, 10.0);
    }

    #[test]
    fn carimbo_no_futuro_nao_puxa_para_tras() {
        // Relogio do sistema pode voltar; a leitura nao pode ficar negativa.
        assert_eq!(advance(12.0, 300.0, true, NOW + 5_000, NOW), 12.0);
    }
}
