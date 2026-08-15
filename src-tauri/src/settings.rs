use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    /// Indice do monitor onde o EVO abre. 0 e o primario.
    pub display_index: usize,
    pub fullscreen: bool,
    /// "simple" | "advanced"
    pub home_mode: String,
    /// "c" | "f"
    pub temp_unit: String,
    /// Intervalo de amostragem dos sensores.
    pub poll_ms: u64,
    /// Escurecimento da superficie do EVO (nao mexe no brilho do monitor).
    pub brightness: u8,
    pub keep_awake: bool,
    pub night_dimming: bool,
    pub autostart: bool,
    pub weather_enabled: bool,
    pub weather_city: String,
    pub weather_lat: f64,
    pub weather_lon: f64,
    /// "pt-BR" | "en-US"
    pub language: String,
    /// Toque curto quando uma notificacao aparece.
    pub notify_sound: bool,
    /// "dark" | "light"
    pub theme: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            display_index: 1,
            fullscreen: true,
            home_mode: "simple".into(),
            temp_unit: "c".into(),
            poll_ms: 500,
            brightness: 100,
            keep_awake: true,
            night_dimming: false,
            autostart: false,
            weather_enabled: true,
            weather_city: "Sao Paulo".into(),
            weather_lat: -23.55,
            weather_lon: -46.63,
            language: "pt-BR".into(),
            notify_sound: true,
            theme: "dark".into(),
        }
    }
}

impl Settings {
    pub fn clamped(mut self) -> Self {
        self.poll_ms = self.poll_ms.clamp(250, 5000);
        self.brightness = self.brightness.clamp(25, 100);
        if self.temp_unit != "f" {
            self.temp_unit = "c".into();
        }
        if self.home_mode != "advanced" {
            self.home_mode = "simple".into();
        }
        // Idioma desconhecido em disco nao pode virar tela sem texto: cai no
        // padrao em vez de chegar assim na interface.
        if self.language != "en-US" {
            self.language = "pt-BR".into();
        }
        if self.theme != "light" {
            self.theme = "dark".into();
        }
        self
    }
}

fn config_path(dir: &PathBuf) -> PathBuf {
    dir.join("settings.json")
}

/// Modo de aplicativo do Windows (Configuracoes > Cores). E o mesmo valor que
/// o WebView2 usa para responder `prefers-color-scheme`, entao o padrao daqui
/// e o palpite do `theme-boot.js` concordam na primeira execucao, quando ainda
/// nao ha settings.json com a escolha do usuario.
#[cfg(windows)]
pub fn system_theme() -> String {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let light = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize")
        .and_then(|key| key.get_value::<u32, _>("AppsUseLightTheme"))
        .map(|value| value == 1)
        .unwrap_or(false);

    if light { "light".into() } else { "dark".into() }
}

#[cfg(not(windows))]
pub fn system_theme() -> String {
    "dark".into()
}

pub fn load(dir: &PathBuf) -> Settings {
    match std::fs::read_to_string(config_path(dir)) {
        Ok(raw) => serde_json::from_str::<Settings>(&raw)
            .unwrap_or_default()
            .clamped(),
        // Sem arquivo e a primeira execucao: em vez de impor o escuro, abre no
        // modo em que o Windows ja esta. Depois disso vale o que foi salvo.
        Err(_) => Settings {
            theme: system_theme(),
            ..Settings::default()
        },
    }
}

pub fn save(dir: &PathBuf, settings: &Settings) -> Result<(), String> {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let raw = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    std::fs::write(config_path(dir), raw).map_err(|e| e.to_string())
}

/// Autostart via chave Run do usuario atual. Nao exige elevacao.
#[cfg(windows)]
pub fn set_autostart(enabled: bool) -> Result<(), String> {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_SET_VALUE};
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (run, _) = hkcu
        .create_subkey_with_flags(
            r"Software\Microsoft\Windows\CurrentVersion\Run",
            KEY_SET_VALUE,
        )
        .map_err(|e| e.to_string())?;

    if enabled {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let value = format!("\"{}\"", exe.display());
        run.set_value("EVO", &value).map_err(|e| e.to_string())
    } else {
        match run.delete_value("EVO") {
            Ok(_) => Ok(()),
            // Ja estava desligado.
            Err(ref e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }
}

#[cfg(not(windows))]
pub fn set_autostart(_enabled: bool) -> Result<(), String> {
    Ok(())
}
