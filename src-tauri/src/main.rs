// Sem console no build final: o EVO abre direto na tela.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;
mod media;
mod settings;
mod telemetry;

use serde::Serialize;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::utils::config::Color;
use tauri::{Emitter, Manager, PhysicalPosition, PhysicalSize};

use settings::Settings;

struct AppState {
    settings: Mutex<Settings>,
    config_dir: std::path::PathBuf,
    bridge: Arc<bridge::Bridge>,
    media: media::Media,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct MonitorInfo {
    index: usize,
    name: String,
    width: u32,
    height: u32,
    x: i32,
    y: i32,
    scale: f64,
    primary: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Bootstrap {
    settings: Settings,
    monitors: Vec<MonitorInfo>,
    version: String,
    bridge_found: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Frame {
    telemetry: telemetry::Telemetry,
    media: media::MediaState,
}

fn collect_monitors(window: &tauri::WebviewWindow) -> Vec<MonitorInfo> {
    let primary = window
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| *m.position());

    window
        .available_monitors()
        .unwrap_or_default()
        .iter()
        .enumerate()
        .map(|(index, m)| {
            let pos = *m.position();
            let size = *m.size();
            MonitorInfo {
                index,
                name: m.name().cloned().unwrap_or_else(|| format!("Monitor {}", index + 1)),
                width: size.width,
                height: size.height,
                x: pos.x,
                y: pos.y,
                scale: m.scale_factor(),
                primary: primary == Some(pos),
            }
        })
        .collect()
}

/// Cor da janela por tras do webview. O `tauri.conf.json` traz o azul-noite do
/// tema escuro; com o tema claro salvo, essa cor apareceria como um piscar
/// preto entre a janela abrir e o splash pintar. Os dois valores sao o
/// `--evo-void` de cada tema, em theme.css.
fn paint_window_background(window: &tauri::WebviewWindow, theme: &str) {
    let color = if theme == "light" {
        Color(238, 242, 251, 255)
    } else {
        Color(3, 8, 26, 255)
    };
    let _ = window.set_background_color(Some(color));
}

/// Move a janela para o monitor pedido e ocupa a tela inteira. Se o monitor
/// nao existir mais (cabo removido), cai no primario sem falhar.
fn place_window(window: &tauri::WebviewWindow, index: usize, fullscreen: bool) {
    let monitors = window.available_monitors().unwrap_or_default();
    if monitors.is_empty() {
        let _ = window.show();
        return;
    }
    let target = monitors.get(index).or_else(|| monitors.first());
    let Some(monitor) = target else { return };

    let pos = *monitor.position();
    let size = *monitor.size();

    // Sair do fullscreen antes de mover: o modo cheio prende a janela ao
    // monitor atual e ignora reposicionamento.
    let _ = window.set_fullscreen(false);
    let _ = window.set_position(PhysicalPosition::new(pos.x, pos.y));
    let _ = window.set_size(PhysicalSize::new(size.width, size.height));

    if fullscreen {
        let _ = window.set_fullscreen(true);
    }
    let _ = window.show();
    let _ = window.set_focus();
}

#[tauri::command]
fn bootstrap(app: tauri::AppHandle, state: tauri::State<AppState>) -> Bootstrap {
    let settings = state.settings.lock().unwrap().clone();
    let monitors = app
        .get_webview_window("main")
        .map(|w| collect_monitors(&w))
        .unwrap_or_default();

    Bootstrap {
        settings,
        monitors,
        version: app.package_info().version.to_string(),
        bridge_found: state.bridge.latest(Duration::from_secs(3600)).is_some(),
    }
}

#[tauri::command]
fn save_settings(
    app: tauri::AppHandle,
    state: tauri::State<AppState>,
    next: Settings,
) -> Result<Settings, String> {
    let next = next.clamped();

    let (display_changed, autostart_changed, theme_changed) = {
        let current = state.settings.lock().unwrap();
        (
            current.display_index != next.display_index || current.fullscreen != next.fullscreen,
            current.autostart != next.autostart,
            current.theme != next.theme,
        )
    };

    if autostart_changed {
        settings::set_autostart(next.autostart)?;
    }

    settings::save(&state.config_dir, &next)?;
    *state.settings.lock().unwrap() = next.clone();

    if display_changed || theme_changed {
        if let Some(window) = app.get_webview_window("main") {
            // Trocar de tema agora tambem evita o piscar na proxima abertura
            // caso a janela precise ser reposicionada antes do splash.
            if theme_changed {
                paint_window_background(&window, &next.theme);
            }
            if display_changed {
                place_window(&window, next.display_index, next.fullscreen);
            }
        }
    }

    Ok(next)
}

#[tauri::command]
fn list_monitors(app: tauri::AppHandle) -> Vec<MonitorInfo> {
    app.get_webview_window("main")
        .map(|w| collect_monitors(&w))
        .unwrap_or_default()
}

/// Enfileira e volta na hora: quem aplica e a thread do SMTC, que reamostra
/// logo em seguida. Esperar o player responder aqui seguraria o clique.
#[tauri::command]
fn media_control(state: tauri::State<AppState>, action: String) -> Result<(), String> {
    state.media.control(&action)
}

/// Move a faixa. Mesma fila do transporte, pelo mesmo motivo: arrastar a barra
/// nao pode segurar o dedo esperando o player responder.
#[tauri::command]
fn media_seek(state: tauri::State<AppState>, position_sec: f64) -> Result<(), String> {
    state.media.seek(position_sec)
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle, state: tauri::State<AppState>) {
    state.bridge.shutdown();
    app.exit(0);
}

/// Impede o monitor de dormir enquanto o EVO estiver ligado.
#[cfg(windows)]
fn poke_display_awake() {
    use windows::Win32::System::Power::{
        SetThreadExecutionState, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED,
    };
    unsafe {
        SetThreadExecutionState(ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED);
    }
}

#[cfg(not(windows))]
fn poke_display_awake() {}

/// `evo.exe --dump-frame <arquivo>` grava um quadro de telemetria e sai.
/// Serve para conferir o que a interface recebe sem precisar abrir a tela,
/// e para diagnosticar sensor faltando.
fn dump_frame(path: &str) {
    let bridge = bridge::Bridge::spawn(bridge::locate(None), 500);
    let media_handle = media::start(Duration::from_millis(500), |_| {});
    let mut sampler = telemetry::Sampler::new();

    // Primeira amostra do sysinfo e sempre zerada (nao ha intervalo anterior).
    let _ = sampler.sample();

    // Abrir os sensores do LibreHardwareMonitor leva alguns segundos; espera
    // ate o primeiro snapshot chegar em vez de chutar um tempo fixo.
    let deadline = std::time::Instant::now() + Duration::from_secs(15);
    let snapshot = loop {
        if let Some(snap) = bridge.latest(Duration::from_secs(20)) {
            break Some(snap);
        }
        if std::time::Instant::now() >= deadline {
            break None;
        }
        std::thread::sleep(Duration::from_millis(250));
    };

    let mut frame = sampler.sample();
    telemetry::merge(&mut frame, snapshot.as_ref());
    bridge.shutdown();

    let payload = Frame {
        telemetry: frame,
        media: media_handle.snapshot(),
    };

    match serde_json::to_string_pretty(&payload) {
        Ok(json) => {
            let _ = std::fs::write(path, json);
        }
        Err(err) => {
            let _ = std::fs::write(path, format!("{{\"error\":\"{err}\"}}"));
        }
    }
}

/// O Chromium so libera audio depois de um gesto do usuario, e um painel de
/// segundo monitor pode passar o dia sem receber nenhum: sem isto o toque das
/// notificacoes ficaria mudo para sempre. Precisa ser definido antes do
/// webview subir.
///
/// Concatena em vez de sobrescrever para nao derrubar o
/// `--remote-debugging-port` usado ao inspecionar a interface.
fn allow_notification_sound() {
    const KEY: &str = "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS";
    const FLAG: &str = "--autoplay-policy=no-user-gesture-required";

    let current = std::env::var(KEY).unwrap_or_default();
    if current.contains("--autoplay-policy") {
        return;
    }
    let merged = if current.trim().is_empty() {
        FLAG.to_string()
    } else {
        format!("{current} {FLAG}")
    };
    std::env::set_var(KEY, merged);
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if let Some(i) = args.iter().position(|a| a == "--dump-frame") {
        let path = args.get(i + 1).cloned().unwrap_or_else(|| "evo-frame.json".into());
        dump_frame(&path);
        return;
    }

    allow_notification_sound();

    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle().clone();

            let config_dir = app
                .path()
                .app_config_dir()
                .unwrap_or_else(|_| std::path::PathBuf::from("."));
            let loaded = settings::load(&config_dir);
            let poll_ms = loaded.poll_ms;

            let resource_dir = app.path().resource_dir().ok();
            let bridge_exe = bridge::locate(resource_dir);
            if bridge_exe.is_none() {
                eprintln!("[evo] sidecar de sensores nao encontrado; temperaturas ficam indisponiveis");
            }
            let bridge = Arc::new(bridge::Bridge::spawn(bridge_exe, poll_ms));

            // Faixa nova, play/pause e troca de fonte nao esperam o ciclo dos
            // sensores: saem num evento proprio assim que o SMTC conta. O
            // quadro de telemetria continua levando a midia junto, e a
            // interface fica com o que for mais recente dos dois.
            // 750 ms e o teto da espera para o que muda *fora* do EVO (pausar
            // pelo teclado, trocar de faixa no proprio player). O que muda por
            // aqui nao espera esse ciclo: o comando acorda a leitura na hora.
            let media_emitter = handle.clone();
            let media_handle = media::start(Duration::from_millis(750), move |state| {
                let _ = media_emitter.emit("evo://media", state);
            });

            app.manage(AppState {
                settings: Mutex::new(loaded.clone()),
                config_dir,
                bridge: Arc::clone(&bridge),
                media: media_handle.clone(),
            });

            if let Some(window) = app.get_webview_window("main") {
                paint_window_background(&window, &loaded.theme);
                place_window(&window, loaded.display_index, loaded.fullscreen);
            }

            // Laco de amostragem: uma thread so, fora da UI.
            std::thread::spawn(move || {
                let mut sampler = telemetry::Sampler::new();
                loop {
                    let (poll_ms, keep_awake) = {
                        let state = handle.state::<AppState>();
                        let s = state.settings.lock().unwrap();
                        (s.poll_ms, s.keep_awake)
                    };

                    if keep_awake {
                        poke_display_awake();
                    }

                    let mut frame = sampler.sample();
                    let snap = bridge.latest(Duration::from_millis(poll_ms * 6 + 2000));
                    telemetry::merge(&mut frame, snap.as_ref());

                    let payload = Frame {
                        telemetry: frame,
                        media: media_handle.snapshot(),
                    };
                    let _ = handle.emit("evo://frame", &payload);

                    std::thread::sleep(Duration::from_millis(poll_ms));
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            bootstrap,
            save_settings,
            list_monitors,
            media_control,
            media_seek,
            quit_app
        ])
        .build(tauri::generate_context!())
        .expect("erro ao iniciar o EVO")
        .run(|app, event| {
            // Fechar a janela, encerrar pela bandeja ou pelo gerenciador de
            // tarefas tambem precisa levar o sidecar junto: sobrando vivo, ele
            // continua lendo sensores e trava os arquivos numa reinstalacao.
            if matches!(event, tauri::RunEvent::Exit) {
                app.state::<AppState>().bridge.shutdown();
            }
        });
}
