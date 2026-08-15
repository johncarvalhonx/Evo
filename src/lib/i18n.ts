import { useMemo } from "react";
import { useEvo } from "./store";
import type { Settings } from "./types";
import type { WeatherKind } from "./weather";

/**
 * Traducao da interface. O ingles e a fonte da verdade: `Key` sai dele, entao
 * uma chave nova sem par em portugues nao compila (`tsc --noEmit` no build).
 *
 * Regra do vocabulario: sigla de hardware nao se traduz (CPU, GPU, VRAM, RPM,
 * SMART, SMTC). Rotulo lido pelo usuario, sim.
 */
export type Lang = Settings["language"];

export const LANGUAGES: { value: Lang; label: string }[] = [
  { value: "pt-BR", label: "Português" },
  { value: "en-US", label: "English" },
];

type Vars = Record<string, string | number>;

const EN = {
  /* -------------------------------------------------- comuns */
  "common.close": "CLOSE",
  "common.clear": "CLEAR",
  "common.on": "ON",
  "common.off": "OFF",
  "common.free": "FREE",
  "common.total": "TOTAL",
  "common.uptime": "UPTIME",
  "common.host": "Host",
  "common.system": "System",
  "common.now": "NOW",

  /* -------------------------------------------------- splash */
  "boot.connecting": "CONNECTING SENSOR BRIDGE",
  "boot.check.display": "DISPLAY",
  "boot.check.compute": "CPU / GPU",
  "boot.check.drives": "DRIVES",
  "boot.check.media": "MEDIA",
  "boot.check.lighting": "LIGHTING",

  /* -------------------------------------------------- dock */
  "nav.monitor": "MONITOR",
  "nav.media": "MUSIC",
  "nav.network": "NETWORK",
  "nav.storage": "DRIVES",
  "nav.cooling": "COOLING",
  "nav.settings": "SETTINGS",
  "dock.back": "Back",
  "dock.home": "Home",
  "dock.quick": "Quick panel",
  "dock.noTitle": "No title",
  "dock.idle": "SMTC IDLE",

  /* -------------------------------------------------- transporte */
  "player.play": "Play",
  "player.pause": "Pause",
  "player.next": "Next",
  "player.previous": "Previous",
  "player.playing": "PLAYING",
  "player.paused": "PAUSED",
  "player.nothing": "Nothing playing",

  /* -------------------------------------------------- falhas */
  "fault.title": "NO TELEMETRY",
  "fault.native": "could not talk to the native process",
  "fault.subscribe": "telemetry subscription failed",
  "fault.noFrames":
    "no telemetry frame arrived. Check src-tauri/capabilities/ and the sensor sidecar.",

  /* -------------------------------------------------- home */
  "home.connected": "CONNECTED",
  "home.noBridge": "NO BRIDGE",
  "home.advanced": "HOME · ADVANCED",
  "home.mode.toSimple": "Switch to the simple layout",
  "home.mode.toAdvanced": "Switch to the advanced layout",
  "home.uptimeShort": "UP",
  "home.week": "WEEK",
  "home.orb.cpu": "Processor",
  "home.orb.gpu": "Graphics",
  "home.orb.mem": "Memory",
  /** Rotulo curto dentro do orbe. CPU e GPU sao siglas e ficam como estao. */
  "home.orb.memKicker": "MEMORY",
  "home.chip.cpuPower": "CPU POWER",
  "home.chip.cpuFan": "CPU FAN",
  "home.chip.system": "SYSTEM",
  "home.chip.hottest": "HOTTEST",
  "home.chip.gpuPower": "GPU POWER",
  "home.chip.free": "FREE",
  "home.processor": "PROCESSOR",
  "home.graphics": "GRAPHICS",
  "home.memory": "MEMORY",
  "home.drives": "DRIVES",
  "home.network": "NETWORK",
  "home.topProcesses": "TOP PROCESSES",
  "home.nowPlaying": "NOW PLAYING",
  "home.openPlayer": "Open a player and it shows up here",
  "home.albumArt": "ALBUM ART",
  "home.weatherOff": "Weather off",
  "home.weatherNoAnswer": "No answer from the service",

  /* -------------------------------------------------- clima */
  "weather.clear": "Clear",
  "weather.partly": "Partly",
  "weather.cloudy": "Cloudy",
  "weather.fog": "Fog",
  "weather.drizzle": "Drizzle",
  "weather.rain": "Rain",
  "weather.snow": "Snow",
  "weather.showers": "Showers",
  "weather.storm": "Storm",

  /* -------------------------------------------------- monitor */
  "monitor.subtitle": "SYSTEM MONITOR",
  "monitor.poll": "POLL",
  "monitor.section.processor": "Processor",
  "monitor.section.graphics": "Graphics",
  "monitor.section.memory": "Memory",
  "monitor.section.storage": "Storage",
  "monitor.section.network": "Network",
  "monitor.section.cooling": "Cooling",
  "monitor.section.power": "Power",
  "monitor.sensorsOk": "SENSORS OK",
  "monitor.bridgeOff": "SENSOR BRIDGE OFF",
  "monitor.lastScan": "LAST SCAN",
  "monitor.needsAdmin": "CPU TEMP NEEDS ADMIN",
  "monitor.stat.temp": "TEMP",
  "monitor.stat.power": "POWER",
  "monitor.stat.clock": "CLOCK",
  "monitor.stat.fan": "FAN",
  "monitor.chart": "LOAD & TEMPERATURE · LAST 60 s",
  "monitor.legend.load": "LOAD %",
  "monitor.legend.temp": "TEMP",
  "monitor.perCore": "PER-CORE UTILISATION",
  "monitor.core": "CORE",
  "monitor.allSensors": "ALL SENSORS",
  "monitor.noSensors": "NO SENSOR EXPOSED",
  "monitor.bridgeUnavailable": "SENSOR BRIDGE UNAVAILABLE",
  "monitor.noGpu": "No GPU detected",
  "monitor.graphics": "GRAPHICS",
  "monitor.topProcesses": "TOP PROCESSES",

  /* -------------------------------------------------- midia */
  "media.subtitle": "MEDIA",
  "media.noSession": "NO SESSION",
  "media.source": "SRC",
  "media.noArt": "NO ARTWORK",
  "media.artworkSlot": "ALBUM ARTWORK",
  "media.nowPlaying": "NOW PLAYING",
  "media.playSomething": "Play something in any Windows player",
  "media.noPosition": "THIS SOURCE DOES NOT REPORT THE TRACK POSITION",
  "media.session": "SESSION",
  "media.row.source": "Source",
  "media.row.status": "Status",
  "media.row.position": "Position",
  "media.row.artwork": "Artwork",
  "media.noActiveSession": "no active session",
  "media.idle": "IDLE",
  "media.notReported": "not reported by the source",
  "media.embedded": "EMBEDDED",
  "media.notProvided": "NOT PROVIDED",
  "media.smtcNote": "Queue and lyrics are not exposed by the Windows SMTC.",

  /* -------------------------------------------------- rede */
  "network.subtitle": "NETWORK",
  "network.download": "DOWNLOAD",
  "network.upload": "UPLOAD",
  "network.sessionIn": "SESSION IN",
  "network.sessionOut": "SESSION OUT",
  "network.chart": "THROUGHPUT · LAST 60 s",
  "network.peak": "PEAK",
  "network.adapter": "ADAPTER",
  "network.interface": "Interface",
  "network.down": "DOWN",
  "network.up": "UP",
  "network.note":
    "Latency, IP and per-app usage need per-connection capture, outside what the sensor bridge collects.",
  "network.topProcesses": "TOP PROCESSES",

  /* -------------------------------------------------- discos */
  "storage.subtitle": "STORAGE · {count} VOLUMES",
  "storage.smartOk": "SMART OK",
  "storage.smartNa": "SMART N/A",
  "storage.noVolumes": "NO VOLUME DETECTED",
  "storage.chart": "DISK ACTIVITY · LAST 60 s",
  "storage.read": "READ",
  "storage.write": "WRITE",
  "storage.needsBridge": "THROUGHPUT DEPENDS ON THE SENSOR BRIDGE",
  "storage.capacity": "CAPACITY",
  "storage.temperatures": "TEMPERATURES",
  "storage.tempNote":
    "Per-volume temperature needs the sensor bridge running as administrator.",
  "storage.almostFull": "ALMOST FULL",

  /* -------------------------------------------------- resfriamento */
  "cooling.subtitle": "COOLING & LIGHTING",
  "cooling.profile": "PROFILE",
  "cooling.curve": "CPU FAN CURVE · DRAG THE POINTS",
  "cooling.profile.silent": "Silent",
  "cooling.profile.balanced": "Balanced",
  "cooling.profile.turbo": "Turbo",
  "cooling.profile.custom": "Custom",
  "cooling.fans": "FANS",
  "cooling.noFans": "NO FAN SENSOR EXPOSED",
  "cooling.control": "CONTROL",
  "cooling.curveSaved": "CURVE SAVED, NOT APPLIED",
  "cooling.controlNote":
    "Writing fan speed needs the bridge running as administrator and a writable controller on the motherboard. Meanwhile the curve is kept and the blue point shows where the machine is running now.",
  "cooling.lighting": "LIGHTING ZONES",
  "cooling.openrgbOff": "OPENRGB NOT CONNECTED",
  "cooling.lightingNote":
    "Optional module: it needs OpenRGB running with the SDK server on. Without it, EVO does not invent zones that do not exist.",

  /* -------------------------------------------------- ajustes */
  "settings.subtitle": "SETTINGS",
  "settings.section.display": "Display",
  "settings.section.sensors": "Sensors",
  "settings.section.appearance": "Appearance",
  "settings.section.notifications": "Notifications",
  "settings.section.startup": "Startup",
  "settings.section.about": "About",
  "settings.bridgeOk": "SENSOR BRIDGE OK",
  "settings.bridgeOff": "SENSOR BRIDGE OFF",

  "settings.monitor": "EVO display",
  "settings.monitorHint": "Where the panel opens. The choice is saved.",
  "settings.fullscreen": "Fullscreen",
  "settings.fullscreenHint": "No window border, filling the whole display.",
  "settings.keepAwake": "Keep the screen awake",
  "settings.keepAwakeHint": "Stops the display from sleeping while EVO runs.",
  "settings.brightness": "Surface brightness",
  "settings.brightnessHint": "Dims EVO only, not the display. Now at {value}%.",
  "settings.nightDim": "Dim at night",
  "settings.nightDimHint": "Drops to 35% between 10pm and 6am.",

  "settings.poll": "Refresh interval",
  "settings.pollHint": "Lower values cost more CPU for EVO itself.",
  "settings.tempUnit": "Temperature unit",
  "settings.tempUnitHint": "Applies to every screen.",
  "settings.weather": "Weather",
  "settings.weatherHint": "Open-Meteo, no API key. Location: {city}.",
  "settings.bridgeTitle": "SENSOR BRIDGE",
  "settings.bridgeElevated":
    "Running as administrator: CPU temperature, power and clock available.",
  "settings.bridgeNotElevated":
    "Running without privilege: load, memory, drives, network and GPU work; CPU temperature and power stay unavailable. Open EVO as administrator to unlock them.",
  "settings.bridgeNoAnswer": "No answer",

  "settings.theme": "Theme",
  "settings.themeHint": "Dark cockpit or light dashboard. Also changes the animated background.",
  "settings.themeDark": "Dark",
  "settings.themeLight": "Light",
  "settings.homeLayout": "Home layout",
  "settings.homeLayoutHint": "Which Home EVO opens.",
  "settings.layoutSimple": "Simple",
  "settings.layoutWidgets": "Widgets",
  "settings.language": "Language",
  "settings.languageHint": "Applies to the whole interface, dates included.",

  "settings.notifySound": "Notification sound",
  "settings.notifySoundHint": "A short, soft chime when an alert pops up.",
  "settings.notifyTest": "Test",
  "settings.notifyTestHint": "Shows a pop-up and plays the chime.",
  "settings.notifyClear": "Clear notifications",
  "settings.notifyClearHint": "Empties the list in the quick panel. Now: {count}.",
  "settings.notifyNote":
    "Alerts come from real telemetry: temperature, drive space, memory and the state of the sensor bridge. EVO does not invent notifications.",

  "settings.autostart": "Start with Windows",
  "settings.autostartHint": "Registers EVO in the current user Run key. No elevation needed.",
  "settings.quit": "Quit EVO",
  "settings.quitHint": "Closes the panel and the sensor bridge.",
  "settings.quitButton": "Quit",

  "settings.about.version": "Version",
  "settings.about.host": "Host",
  "settings.about.os": "System",
  "settings.about.cpu": "Processor",
  "settings.about.gpu": "Graphics",
  "settings.about.memory": "Memory",
  "settings.about.volumes": "Volumes",
  "settings.about.uptime": "Uptime",
  "settings.about.noGpu": "not detected",

  /* -------------------------------------------------- painel rapido */
  "quick.home": "Home",
  "quick.layoutSimple": "SIMPLE",
  "quick.layoutWidgets": "WIDGETS",
  "quick.temperature": "Temperature",
  "quick.celsius": "CELSIUS",
  "quick.fahrenheit": "FAHRENHEIT",
  "quick.keepAwake": "Screen awake",
  "quick.nightMode": "Night mode",
  "quick.afterTen": "AFTER 10PM",
  "quick.interval": "Interval",
  "quick.brightness": "BRIGHTNESS",
  "quick.notifications": "NOTIFICATIONS",
  "quick.empty": "Nothing out of place",
  "quick.emptyKind": "SYSTEM",
  "quick.cleared": "List cleared",

  /* -------------------------------------------------- alertas */
  "alert.kind.thermal": "THERMAL",
  "alert.kind.storage": "STORAGE",
  "alert.kind.memory": "MEMORY",
  "alert.kind.sensors": "SENSORS",
  "alert.kind.test": "TEST",
  "alert.thermal": "{label} at {temp}",
  "alert.disk": "Volume {mount} down to {free} free",
  "alert.memory": "Memory at {pct}%",
  "alert.bridgeDown": "Sensor bridge not responding",
  "alert.noAdmin": "No administrator: CPU temperature unavailable",
  "alert.test": "Notifications are working",
} as const;

export type Key = keyof typeof EN;

const PT: Record<Key, string> = {
  "common.close": "FECHAR",
  "common.clear": "LIMPAR",
  "common.on": "LIGADO",
  "common.off": "DESLIGADO",
  "common.free": "LIVRES",
  "common.total": "TOTAL",
  "common.uptime": "ATIVO",
  "common.host": "Host",
  "common.system": "Sistema",
  "common.now": "AGORA",

  "boot.connecting": "CONECTANDO A PONTE DE SENSORES",
  "boot.check.display": "TELA",
  "boot.check.compute": "CPU / GPU",
  "boot.check.drives": "DISCOS",
  "boot.check.media": "MÍDIA",
  "boot.check.lighting": "LUZES",

  "nav.monitor": "MONITOR",
  "nav.media": "MÚSICA",
  "nav.network": "REDE",
  "nav.storage": "DISCOS",
  "nav.cooling": "TÉRMICO",
  "nav.settings": "AJUSTES",
  "dock.back": "Voltar",
  "dock.home": "Início",
  "dock.quick": "Painel rápido",
  "dock.noTitle": "Sem título",
  "dock.idle": "SMTC OCIOSO",

  "player.play": "Tocar",
  "player.pause": "Pausar",
  "player.next": "Próxima",
  "player.previous": "Anterior",
  "player.playing": "TOCANDO",
  "player.paused": "PAUSADO",
  "player.nothing": "Nada tocando",

  "fault.title": "SEM TELEMETRIA",
  "fault.native": "não foi possível falar com o processo nativo",
  "fault.subscribe": "assinatura de telemetria falhou",
  "fault.noFrames":
    "nenhum quadro de telemetria chegou. Verifique src-tauri/capabilities/ e o sidecar de sensores.",

  "home.connected": "CONECTADO",
  "home.noBridge": "SEM PONTE",
  "home.advanced": "INÍCIO · AVANÇADO",
  "home.mode.toSimple": "Mudar para o layout simples",
  "home.mode.toAdvanced": "Mudar para o layout avançado",
  "home.uptimeShort": "ATIVO",
  "home.week": "SEMANA",
  "home.orb.cpu": "Processador",
  "home.orb.gpu": "Gráficos",
  "home.orb.mem": "Memória",
  "home.orb.memKicker": "MEMÓRIA",
  "home.chip.cpuPower": "POTÊNCIA CPU",
  "home.chip.cpuFan": "FAN DA CPU",
  "home.chip.system": "SISTEMA",
  "home.chip.hottest": "MAIS QUENTE",
  "home.chip.gpuPower": "POTÊNCIA GPU",
  "home.chip.free": "LIVRES",
  "home.processor": "PROCESSADOR",
  "home.graphics": "GRÁFICOS",
  "home.memory": "MEMÓRIA",
  "home.drives": "DISCOS",
  "home.network": "REDE",
  "home.topProcesses": "PROCESSOS NO TOPO",
  "home.nowPlaying": "TOCANDO AGORA",
  "home.openPlayer": "Abra um player e ele aparece aqui",
  "home.albumArt": "CAPA",
  "home.weatherOff": "Clima desligado",
  "home.weatherNoAnswer": "Sem resposta do serviço",

  "weather.clear": "Limpo",
  "weather.partly": "Parcial",
  "weather.cloudy": "Nublado",
  "weather.fog": "Neblina",
  "weather.drizzle": "Garoa",
  "weather.rain": "Chuva",
  "weather.snow": "Neve",
  "weather.showers": "Pancadas",
  "weather.storm": "Tempestade",

  "monitor.subtitle": "MONITOR DO SISTEMA",
  "monitor.poll": "LEITURA",
  "monitor.section.processor": "Processador",
  "monitor.section.graphics": "Gráficos",
  "monitor.section.memory": "Memória",
  "monitor.section.storage": "Armazenamento",
  "monitor.section.network": "Rede",
  "monitor.section.cooling": "Resfriamento",
  "monitor.section.power": "Potência",
  "monitor.sensorsOk": "SENSORES OK",
  "monitor.bridgeOff": "PONTE DE SENSORES OFF",
  "monitor.lastScan": "ÚLTIMA LEITURA",
  "monitor.needsAdmin": "TEMP DA CPU EXIGE ADMIN",
  "monitor.stat.temp": "TEMP",
  "monitor.stat.power": "POTÊNCIA",
  "monitor.stat.clock": "CLOCK",
  "monitor.stat.fan": "FAN",
  "monitor.chart": "CARGA E TEMPERATURA · ÚLTIMOS 60 s",
  "monitor.legend.load": "CARGA %",
  "monitor.legend.temp": "TEMP",
  "monitor.perCore": "USO POR NÚCLEO",
  "monitor.core": "NÚCLEO",
  "monitor.allSensors": "TODOS OS SENSORES",
  "monitor.noSensors": "NENHUM SENSOR EXPOSTO",
  "monitor.bridgeUnavailable": "PONTE DE SENSORES INDISPONÍVEL",
  "monitor.noGpu": "Nenhuma GPU detectada",
  "monitor.graphics": "GRÁFICOS",
  "monitor.topProcesses": "PROCESSOS NO TOPO",

  "media.subtitle": "MÍDIA",
  "media.noSession": "SEM SESSÃO",
  "media.source": "FONTE",
  "media.noArt": "SEM CAPA",
  "media.artworkSlot": "CAPA DO ÁLBUM",
  "media.nowPlaying": "TOCANDO AGORA",
  "media.playSomething": "Toque algo em qualquer player do Windows",
  "media.noPosition": "ESTA FONTE NÃO INFORMA A POSIÇÃO DA FAIXA",
  "media.session": "SESSÃO",
  "media.row.source": "Fonte",
  "media.row.status": "Estado",
  "media.row.position": "Posição",
  "media.row.artwork": "Capa",
  "media.noActiveSession": "sem sessão ativa",
  "media.idle": "OCIOSO",
  "media.notReported": "não informada pela fonte",
  "media.embedded": "EMBUTIDA",
  "media.notProvided": "NÃO FORNECIDA",
  "media.smtcNote": "A fila e a letra não são expostas pelo SMTC do Windows.",

  "network.subtitle": "REDE",
  "network.download": "DOWNLOAD",
  "network.upload": "UPLOAD",
  "network.sessionIn": "SESSÃO ENTRADA",
  "network.sessionOut": "SESSÃO SAÍDA",
  "network.chart": "TRÁFEGO · ÚLTIMOS 60 s",
  "network.peak": "PICO",
  "network.adapter": "ADAPTADOR",
  "network.interface": "Interface",
  "network.down": "DESCIDA",
  "network.up": "SUBIDA",
  "network.note":
    "Latência, IP e uso por aplicativo exigem captura por conexão, fora do que a ponte de sensores coleta.",
  "network.topProcesses": "PROCESSOS NO TOPO",

  "storage.subtitle": "ARMAZENAMENTO · {count} VOLUMES",
  "storage.smartOk": "SMART OK",
  "storage.smartNa": "SMART N/D",
  "storage.noVolumes": "NENHUM VOLUME DETECTADO",
  "storage.chart": "ATIVIDADE DOS DISCOS · ÚLTIMOS 60 s",
  "storage.read": "LEITURA",
  "storage.write": "ESCRITA",
  "storage.needsBridge": "O THROUGHPUT DEPENDE DA PONTE DE SENSORES",
  "storage.capacity": "CAPACIDADE",
  "storage.temperatures": "TEMPERATURAS",
  "storage.tempNote":
    "Temperatura por volume exige a ponte de sensores com privilégio de administrador.",
  "storage.almostFull": "QUASE CHEIO",

  "cooling.subtitle": "RESFRIAMENTO E ILUMINAÇÃO",
  "cooling.profile": "PERFIL",
  "cooling.curve": "CURVA DO FAN DA CPU · ARRASTE OS PONTOS",
  "cooling.profile.silent": "Silencioso",
  "cooling.profile.balanced": "Equilibrado",
  "cooling.profile.turbo": "Turbo",
  "cooling.profile.custom": "Personalizado",
  "cooling.fans": "VENTOINHAS",
  "cooling.noFans": "NENHUM SENSOR DE FAN EXPOSTO",
  "cooling.control": "CONTROLE",
  "cooling.curveSaved": "CURVA SALVA, NÃO APLICADA",
  "cooling.controlNote":
    "Escrever a rotação dos fans exige a ponte com privilégio de administrador e um controlador gravável na placa-mãe. Enquanto isso, a curva fica guardada e o ponto azul mostra onde a máquina está operando agora.",
  "cooling.lighting": "ZONAS DE ILUMINAÇÃO",
  "cooling.openrgbOff": "OPENRGB NÃO CONECTADO",
  "cooling.lightingNote":
    "Módulo opcional: depende do OpenRGB rodando com o servidor SDK ligado. Sem ele, o EVO não inventa zonas que não existem.",

  "settings.subtitle": "CONFIGURAÇÕES",
  "settings.section.display": "Tela",
  "settings.section.sensors": "Sensores",
  "settings.section.appearance": "Aparência",
  "settings.section.notifications": "Notificações",
  "settings.section.startup": "Inicialização",
  "settings.section.about": "Sobre",
  "settings.bridgeOk": "PONTE DE SENSORES OK",
  "settings.bridgeOff": "PONTE DE SENSORES OFF",

  "settings.monitor": "Monitor do EVO",
  "settings.monitorHint": "Onde o painel abre. A escolha fica salva.",
  "settings.fullscreen": "Tela cheia",
  "settings.fullscreenHint": "Sem borda de janela, ocupando o monitor inteiro.",
  "settings.keepAwake": "Manter a tela acordada",
  "settings.keepAwakeHint": "Impede o monitor de dormir enquanto o EVO roda.",
  "settings.brightness": "Brilho da superfície",
  "settings.brightnessHint": "Escurece só o EVO, não o monitor. Agora em {value}%.",
  "settings.nightDim": "Escurecer à noite",
  "settings.nightDimHint": "Cai para 35% entre 22h e 6h.",

  "settings.poll": "Intervalo de atualização",
  "settings.pollHint": "Valores menores custam mais CPU para o próprio EVO.",
  "settings.tempUnit": "Unidade de temperatura",
  "settings.tempUnitHint": "Vale para todas as telas.",
  "settings.weather": "Clima",
  "settings.weatherHint": "Open-Meteo, sem chave de API. Local: {city}.",
  "settings.bridgeTitle": "PONTE DE SENSORES",
  "settings.bridgeElevated":
    "Rodando com privilégio de administrador: temperatura, potência e clock da CPU disponíveis.",
  "settings.bridgeNotElevated":
    "Rodando sem privilégio: carga, memória, discos, rede e GPU funcionam; temperatura e potência da CPU ficam indisponíveis. Abra o EVO como administrador para liberar.",
  "settings.bridgeNoAnswer": "Sem resposta",

  "settings.theme": "Tema",
  "settings.themeHint": "Cabine escura ou painel claro. Muda também o fundo animado.",
  "settings.themeDark": "Escuro",
  "settings.themeLight": "Claro",
  "settings.homeLayout": "Layout inicial",
  "settings.homeLayoutHint": "Qual Home o EVO abre.",
  "settings.layoutSimple": "Simples",
  "settings.layoutWidgets": "Widgets",
  "settings.language": "Idioma",
  "settings.languageHint": "Vale para toda a interface, inclusive as datas.",

  "settings.notifySound": "Som de notificação",
  "settings.notifySoundHint": "Um toque curto e suave quando um aviso aparece.",
  "settings.notifyTest": "Testar",
  "settings.notifyTestHint": "Mostra um pop-up e toca o som.",
  "settings.notifyClear": "Limpar notificações",
  "settings.notifyClearHint": "Esvazia a lista do painel rápido. Agora: {count}.",
  "settings.notifyNote":
    "Os avisos saem da telemetria real: temperatura, espaço em disco, memória e estado da ponte de sensores. O EVO não inventa notificação.",

  "settings.autostart": "Abrir com o Windows",
  "settings.autostartHint":
    "Registra o EVO no Run do usuário atual. Não pede elevação.",
  "settings.quit": "Encerrar o EVO",
  "settings.quitHint": "Fecha o painel e a ponte de sensores.",
  "settings.quitButton": "Encerrar",

  "settings.about.version": "Versão",
  "settings.about.host": "Host",
  "settings.about.os": "Sistema",
  "settings.about.cpu": "Processador",
  "settings.about.gpu": "Gráficos",
  "settings.about.memory": "Memória",
  "settings.about.volumes": "Volumes",
  "settings.about.uptime": "Tempo ligado",
  "settings.about.noGpu": "não detectada",

  "quick.home": "Início",
  "quick.layoutSimple": "SIMPLES",
  "quick.layoutWidgets": "WIDGETS",
  "quick.temperature": "Temperatura",
  "quick.celsius": "CELSIUS",
  "quick.fahrenheit": "FAHRENHEIT",
  "quick.keepAwake": "Tela acordada",
  "quick.nightMode": "Modo noturno",
  "quick.afterTen": "APÓS 22H",
  "quick.interval": "Intervalo",
  "quick.brightness": "BRILHO",
  "quick.notifications": "NOTIFICAÇÕES",
  "quick.empty": "Nada fora do lugar",
  "quick.emptyKind": "SISTEMA",
  "quick.cleared": "Lista limpa",

  "alert.kind.thermal": "TÉRMICO",
  "alert.kind.storage": "DISCO",
  "alert.kind.memory": "MEMÓRIA",
  "alert.kind.sensors": "SENSORES",
  "alert.kind.test": "TESTE",
  "alert.thermal": "{label} em {temp}",
  "alert.disk": "Volume {mount} com {free} livres",
  "alert.memory": "Memória em {pct}%",
  "alert.bridgeDown": "Ponte de sensores sem resposta",
  "alert.noAdmin": "Sem administrador: temperatura da CPU indisponível",
  "alert.test": "As notificações estão funcionando",
};

const TABLE: Record<Lang, Record<Key, string>> = {
  "en-US": EN,
  "pt-BR": PT,
};

/** Substitui `{nome}` pelos valores passados. Sem variavel, devolve direto. */
export function translate(lang: Lang, key: Key, vars?: Vars): string {
  const raw = TABLE[lang]?.[key] ?? EN[key];
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (all, name: string) => {
    const value = vars[name];
    return value === undefined ? all : String(value);
  });
}

/** Ponte entre o vocabulario do clima e as chaves do dicionario. */
export const weatherKey = (kind: WeatherKind): Key => `weather.${kind}`;

export interface Translator {
  lang: Lang;
  t: (key: Key, vars?: Vars) => string;
}

/** Tradutor amarrado ao idioma salvo nas configuracoes. */
export function useT(): Translator {
  const { settings } = useEvo();
  const lang = settings.language;
  return useMemo<Translator>(
    () => ({ lang, t: (key, vars) => translate(lang, key, vars) }),
    [lang],
  );
}
