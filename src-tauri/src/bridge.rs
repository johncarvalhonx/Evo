//! Ponte com o sidecar .NET (LibreHardwareMonitor). O sidecar escreve um
//! JSON por linha no stdout; aqui so guardamos o ultimo estado recebido.
//! Se ele nao existir ou morrer, a UI mostra "sensor indisponivel" em vez de
//! numero inventado.

use serde::Deserialize;
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BridgeFan {
    pub name: String,
    pub rpm: f32,
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BridgeSensor {
    pub name: String,
    pub value: f32,
    pub unit: String,
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BridgeDisk {
    pub name: String,
    pub letters: Vec<String>,
    pub temp_c: Option<f32>,
    pub read_bps: Option<f64>,
    pub write_bps: Option<f64>,
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BridgeSnapshot {
    pub ok: bool,
    pub error: Option<String>,
    pub elevated: bool,

    pub cpu_temp_c: Option<f32>,
    pub cpu_hottest_c: Option<f32>,
    pub cpu_clock_mhz: Option<f32>,
    pub cpu_power_w: Option<f32>,

    pub gpu_name: Option<String>,
    pub gpu_load: Option<f32>,
    pub gpu_temp_c: Option<f32>,
    pub gpu_hotspot_c: Option<f32>,
    pub gpu_vram_used_mb: Option<f32>,
    pub gpu_vram_total_mb: Option<f32>,
    pub gpu_clock_mhz: Option<f32>,
    pub gpu_power_w: Option<f32>,

    pub fans: Vec<BridgeFan>,
    pub sensors: Vec<BridgeSensor>,
    pub disks: Vec<BridgeDisk>,
}

struct Inner {
    snapshot: Option<BridgeSnapshot>,
    received_at: Option<Instant>,
    child: Option<Child>,
}

pub struct Bridge {
    inner: Arc<Mutex<Inner>>,
}

impl Bridge {
    /// Sobe o sidecar e mantem um leitor de stdout vivo. Se o processo cair,
    /// tenta de novo com espera crescente ate 30 s.
    pub fn spawn(exe: Option<PathBuf>, poll_ms: u64) -> Self {
        let inner = Arc::new(Mutex::new(Inner {
            snapshot: None,
            received_at: None,
            child: None,
        }));

        let Some(exe) = exe else {
            *inner.lock().unwrap() = Inner {
                snapshot: Some(BridgeSnapshot {
                    ok: false,
                    error: Some("sidecar nao encontrado".into()),
                    ..Default::default()
                }),
                received_at: Some(Instant::now()),
                child: None,
            };
            return Self { inner };
        };

        let thread_inner = Arc::clone(&inner);
        std::thread::spawn(move || {
            let mut backoff = 1u64;
            loop {
                let mut cmd = Command::new(&exe);
                cmd.arg("--interval")
                    .arg(poll_ms.to_string())
                    // O sidecar vigia este processo e sai junto: escrever no
                    // stdout nao denuncia pai morto, porque o Console do .NET
                    // ignora "broken pipe".
                    .arg("--parent-pid")
                    .arg(std::process::id().to_string())
                    .stdout(Stdio::piped())
                    .stderr(Stdio::null())
                    .stdin(Stdio::null());
                #[cfg(windows)]
                cmd.creation_flags(CREATE_NO_WINDOW);

                match cmd.spawn() {
                    Ok(mut child) => {
                        backoff = 1;
                        let stdout = child.stdout.take();
                        thread_inner.lock().unwrap().child = Some(child);

                        if let Some(stdout) = stdout {
                            for line in BufReader::new(stdout).lines() {
                                let Ok(line) = line else { break };
                                let line = line.trim();
                                if line.is_empty() {
                                    continue;
                                }
                                match serde_json::from_str::<BridgeSnapshot>(line) {
                                    Ok(snap) => {
                                        let mut g = thread_inner.lock().unwrap();
                                        g.snapshot = Some(snap);
                                        g.received_at = Some(Instant::now());
                                    }
                                    Err(err) => {
                                        eprintln!("[evo] linha invalida do sidecar: {err}");
                                    }
                                }
                            }
                        }

                        // Saiu do laco: o processo terminou.
                        let mut g = thread_inner.lock().unwrap();
                        if let Some(mut c) = g.child.take() {
                            let _ = c.wait();
                        }
                        g.snapshot = Some(BridgeSnapshot {
                            ok: false,
                            error: Some("sidecar encerrou".into()),
                            ..Default::default()
                        });
                    }
                    Err(err) => {
                        let mut g = thread_inner.lock().unwrap();
                        g.snapshot = Some(BridgeSnapshot {
                            ok: false,
                            error: Some(format!("falha ao iniciar sidecar: {err}")),
                            ..Default::default()
                        });
                        g.received_at = Some(Instant::now());
                    }
                }

                std::thread::sleep(Duration::from_secs(backoff));
                backoff = (backoff * 2).min(30);
            }
        });

        Self { inner }
    }

    /// Ultimo snapshot, desde que recente. Dado velho vira "sem resposta"
    /// para a UI nao exibir uma temperatura congelada como se fosse atual.
    pub fn latest(&self, max_age: Duration) -> Option<BridgeSnapshot> {
        let g = self.inner.lock().unwrap();
        match (&g.snapshot, g.received_at) {
            (Some(snap), Some(at)) if at.elapsed() <= max_age => Some(snap.clone()),
            (Some(snap), _) if !snap.ok => Some(snap.clone()),
            _ => None,
        }
    }

    pub fn shutdown(&self) {
        let mut g = self.inner.lock().unwrap();
        if let Some(child) = g.child.as_mut() {
            let _ = child.kill();
        }
    }
}

/// Procura o sidecar a partir do proprio executavel, subindo a arvore de
/// diretorios. Nao usa o diretorio de trabalho: ele muda conforme quem
/// inicia o EVO (atalho, autostart, terminal) e nao e confiavel.
pub fn locate(resource_dir: Option<PathBuf>) -> Option<PathBuf> {
    const EXE: &str = "Evo.Bridge.exe";
    let mut candidates: Vec<PathBuf> = Vec::new();

    // Instalado: os recursos vao para <app>/bridge/.
    if let Some(dir) = resource_dir {
        candidates.push(dir.join("bridge").join(EXE));
    }

    if let Ok(exe) = std::env::current_exe() {
        let mut dir = exe.parent().map(|p| p.to_path_buf());
        // target/release -> target -> src-tauri -> raiz do projeto.
        for _ in 0..5 {
            let Some(d) = dir else { break };
            candidates.push(d.join("bridge").join(EXE));
            candidates.push(d.join("binaries").join("bridge").join(EXE));
            candidates.push(d.join("src-tauri").join("binaries").join("bridge").join(EXE));
            dir = d.parent().map(|p| p.to_path_buf());
        }
    }

    candidates.into_iter().find(|p| p.exists())
}
