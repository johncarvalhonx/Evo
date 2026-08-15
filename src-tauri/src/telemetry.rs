//! Coleta o que o Windows entrega sem driver extra: uso de CPU por nucleo,
//! memoria, volumes, rede e processos. Temperatura, RPM de fan, potencia e
//! clock vem do sidecar (LibreHardwareMonitor) e sao mesclados em `merge`.

use serde::Serialize;
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};
use sysinfo::{Disks, MemoryRefreshKind, Networks, ProcessRefreshKind, RefreshKind, System};

use crate::bridge::BridgeSnapshot;

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Cpu {
    pub usage: f32,
    pub cores: Vec<f32>,
    pub logical: usize,
    pub brand: String,
    pub temp_c: Option<f32>,
    pub hottest_core_c: Option<f32>,
    pub clock_ghz: Option<f32>,
    pub power_w: Option<f32>,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Gpu {
    pub name: String,
    pub usage: Option<f32>,
    pub temp_c: Option<f32>,
    pub hotspot_c: Option<f32>,
    pub vram_used_mb: Option<f32>,
    pub vram_total_mb: Option<f32>,
    pub clock_mhz: Option<f32>,
    pub power_w: Option<f32>,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Memory {
    pub used_bytes: u64,
    pub total_bytes: u64,
    pub swap_used_bytes: u64,
    pub swap_total_bytes: u64,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Disk {
    pub mount: String,
    pub name: String,
    pub total_bytes: u64,
    pub free_bytes: u64,
    pub removable: bool,
    pub kind: String,
    pub temp_c: Option<f32>,
    pub read_bps: Option<f64>,
    pub write_bps: Option<f64>,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Network {
    pub down_bps: f64,
    pub up_bps: f64,
    pub session_down_bytes: u64,
    pub session_up_bytes: u64,
    pub adapter: String,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Proc {
    pub pid: u32,
    pub name: String,
    pub cpu: f32,
    pub mem_bytes: u64,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Host {
    pub name: String,
    pub os: String,
    pub uptime_sec: u64,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Fan {
    pub name: String,
    pub rpm: f32,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct SensorReading {
    pub name: String,
    pub value: f32,
    pub unit: String,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct BridgeStatus {
    pub connected: bool,
    /// Motivo legivel quando `connected` e falso, para a UI mostrar
    /// "sensor indisponivel" em vez de um zero mentiroso.
    pub reason: Option<String>,
    /// Sem elevacao faltam temperatura/potencia da CPU e SMART dos discos.
    pub elevated: bool,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Telemetry {
    pub ts: u64,
    pub host: Host,
    pub cpu: Cpu,
    pub gpu: Option<Gpu>,
    pub memory: Memory,
    pub disks: Vec<Disk>,
    pub network: Network,
    pub fans: Vec<Fan>,
    pub sensors: Vec<SensorReading>,
    pub processes: Vec<Proc>,
    pub bridge: BridgeStatus,
}

pub struct Sampler {
    sys: System,
    networks: Networks,
    disks: Disks,
    logical: usize,
    brand: String,
    net_baseline: HashMap<String, (u64, u64)>,
    session_down: u64,
    session_up: u64,
    last_instant: std::time::Instant,
}

impl Sampler {
    pub fn new() -> Self {
        let mut sys = System::new_with_specifics(
            RefreshKind::new()
                .with_cpu(sysinfo::CpuRefreshKind::everything())
                .with_memory(MemoryRefreshKind::everything()),
        );
        sys.refresh_cpu_all();

        let logical = sys.cpus().len();
        let brand = sys
            .cpus()
            .first()
            .map(|c| c.brand().trim().to_string())
            .unwrap_or_else(|| "CPU".into());

        Self {
            sys,
            networks: Networks::new_with_refreshed_list(),
            disks: Disks::new_with_refreshed_list(),
            logical,
            brand,
            net_baseline: HashMap::new(),
            session_down: 0,
            session_up: 0,
            last_instant: std::time::Instant::now(),
        }
    }

    pub fn sample(&mut self) -> Telemetry {
        let elapsed = self.last_instant.elapsed().as_secs_f64().max(0.001);
        self.last_instant = std::time::Instant::now();

        self.sys.refresh_cpu_all();
        self.sys.refresh_memory();
        self.sys.refresh_processes_specifics(
            sysinfo::ProcessesToUpdate::All,
            true,
            ProcessRefreshKind::new().with_cpu().with_memory(),
        );
        self.networks.refresh();
        self.disks.refresh();

        let cores: Vec<f32> = self.sys.cpus().iter().map(|c| c.cpu_usage()).collect();

        // Clock informado pelo sysinfo e o nominal; o real vem do sidecar.
        let cpu = Cpu {
            usage: self.sys.global_cpu_usage(),
            cores,
            logical: self.logical,
            brand: self.brand.clone(),
            temp_c: None,
            hottest_core_c: None,
            clock_ghz: None,
            power_w: None,
        };

        let memory = Memory {
            used_bytes: self.sys.used_memory(),
            total_bytes: self.sys.total_memory(),
            swap_used_bytes: self.sys.used_swap(),
            swap_total_bytes: self.sys.total_swap(),
        };

        let disks = self
            .disks
            .list()
            .iter()
            .map(|d| Disk {
                mount: d.mount_point().to_string_lossy().replace('\\', ""),
                name: {
                    let n = d.name().to_string_lossy().trim().to_string();
                    if n.is_empty() {
                        "VOLUME".into()
                    } else {
                        n
                    }
                },
                total_bytes: d.total_space(),
                free_bytes: d.available_space(),
                removable: d.is_removable(),
                kind: format!("{:?}", d.kind()).to_uppercase(),
                temp_c: None,
                read_bps: None,
                write_bps: None,
            })
            .filter(|d| d.total_bytes > 0)
            .collect();

        // Throughput: soma das interfaces ativas, ignorando loopback.
        let mut down_delta = 0u64;
        let mut up_delta = 0u64;
        let mut best_adapter = (0u64, String::from("REDE"));
        for (name, data) in self.networks.iter() {
            if name.to_lowercase().contains("loopback") {
                continue;
            }
            let (tr, tt) = (data.total_received(), data.total_transmitted());
            let entry = self.net_baseline.entry(name.clone()).or_insert((tr, tt));
            // Contadores podem reiniciar quando a interface cai e volta.
            let d = tr.saturating_sub(entry.0);
            let u = tt.saturating_sub(entry.1);
            *entry = (tr, tt);
            down_delta += d;
            up_delta += u;
            if tr > best_adapter.0 {
                best_adapter = (tr, name.clone());
            }
        }
        self.session_down += down_delta;
        self.session_up += up_delta;

        let network = Network {
            down_bps: down_delta as f64 / elapsed,
            up_bps: up_delta as f64 / elapsed,
            session_down_bytes: self.session_down,
            session_up_bytes: self.session_up,
            adapter: best_adapter.1,
        };

        let divisor = self.logical.max(1) as f32;
        let mut processes: Vec<Proc> = self
            .sys
            .processes()
            .iter()
            .map(|(pid, p)| Proc {
                pid: pid.as_u32(),
                name: p.name().to_string_lossy().to_string(),
                // sysinfo soma os nucleos; normalizamos para "% da maquina".
                cpu: p.cpu_usage() / divisor,
                mem_bytes: p.memory(),
            })
            .filter(|p| !p.name.is_empty())
            .collect();
        processes.sort_by(|a, b| b.cpu.partial_cmp(&a.cpu).unwrap_or(std::cmp::Ordering::Equal));
        processes.truncate(12);

        Telemetry {
            ts: SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0),
            host: Host {
                name: System::host_name().unwrap_or_else(|| "PC".into()).to_uppercase(),
                os: System::long_os_version().unwrap_or_else(|| "Windows".into()),
                uptime_sec: System::uptime(),
            },
            cpu,
            gpu: None,
            memory,
            disks,
            network,
            fans: Vec::new(),
            sensors: Vec::new(),
            processes,
            bridge: BridgeStatus {
                connected: false,
                reason: Some("iniciando".into()),
                elevated: false,
            },
        }
    }
}

/// Sobrepoe os dados do sidecar. O sysinfo cobre carga e capacidade; o
/// LibreHardwareMonitor cobre o que exige acesso ao hardware.
pub fn merge(t: &mut Telemetry, snap: Option<&BridgeSnapshot>) {
    let Some(snap) = snap else {
        t.bridge = BridgeStatus {
            connected: false,
            reason: Some("sidecar nao respondeu".into()),
            elevated: false,
        };
        return;
    };

    t.bridge = BridgeStatus {
        connected: snap.ok,
        reason: snap.error.clone(),
        elevated: snap.elevated,
    };

    t.cpu.temp_c = snap.cpu_temp_c;
    t.cpu.hottest_core_c = snap.cpu_hottest_c;
    t.cpu.clock_ghz = snap.cpu_clock_mhz.map(|m| m / 1000.0);
    t.cpu.power_w = snap.cpu_power_w;

    if snap.gpu_name.is_some() || snap.gpu_temp_c.is_some() || snap.gpu_load.is_some() {
        t.gpu = Some(Gpu {
            name: snap.gpu_name.clone().unwrap_or_else(|| "GPU".into()),
            usage: snap.gpu_load,
            temp_c: snap.gpu_temp_c,
            hotspot_c: snap.gpu_hotspot_c,
            vram_used_mb: snap.gpu_vram_used_mb,
            vram_total_mb: snap.gpu_vram_total_mb,
            clock_mhz: snap.gpu_clock_mhz,
            power_w: snap.gpu_power_w,
        });
    }

    t.fans = snap
        .fans
        .iter()
        .map(|f| Fan {
            name: f.name.clone(),
            rpm: f.rpm,
        })
        .collect();

    t.sensors = snap
        .sensors
        .iter()
        .map(|s| SensorReading {
            name: s.name.clone(),
            value: s.value,
            unit: s.unit.clone(),
        })
        .collect();

    // Temperatura e throughput de disco casam pela letra do volume.
    for disk in t.disks.iter_mut() {
        let letter = disk.mount.trim_end_matches(':').to_uppercase();
        if let Some(sd) = snap
            .disks
            .iter()
            .find(|d| d.letters.iter().any(|l| l.to_uppercase() == letter))
        {
            disk.temp_c = sd.temp_c;
            disk.read_bps = sd.read_bps;
            disk.write_bps = sd.write_bps;
        }
    }
}
