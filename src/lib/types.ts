/** Espelha os tipos serializados por src-tauri/src/telemetry.rs e media.rs. */

export interface Cpu {
  usage: number;
  cores: number[];
  logical: number;
  brand: string;
  tempC: number | null;
  hottestCoreC: number | null;
  clockGhz: number | null;
  powerW: number | null;
}

export interface Gpu {
  name: string;
  usage: number | null;
  tempC: number | null;
  hotspotC: number | null;
  vramUsedMb: number | null;
  vramTotalMb: number | null;
  clockMhz: number | null;
  powerW: number | null;
}

export interface Memory {
  usedBytes: number;
  totalBytes: number;
  swapUsedBytes: number;
  swapTotalBytes: number;
}

export interface Disk {
  mount: string;
  name: string;
  totalBytes: number;
  freeBytes: number;
  removable: boolean;
  kind: string;
  tempC: number | null;
  readBps: number | null;
  writeBps: number | null;
}

export interface Network {
  downBps: number;
  upBps: number;
  sessionDownBytes: number;
  sessionUpBytes: number;
  adapter: string;
}

export interface Proc {
  pid: number;
  name: string;
  cpu: number;
  memBytes: number;
}

export interface Host {
  name: string;
  os: string;
  uptimeSec: number;
}

export interface Fan {
  name: string;
  rpm: number;
}

export interface SensorReading {
  name: string;
  value: number;
  unit: string;
}

export interface BridgeStatus {
  connected: boolean;
  reason: string | null;
  /** Sem elevacao faltam temperatura/potencia da CPU e SMART dos discos. */
  elevated: boolean;
}

export interface Telemetry {
  ts: number;
  host: Host;
  cpu: Cpu;
  gpu: Gpu | null;
  memory: Memory;
  disks: Disk[];
  network: Network;
  fans: Fan[];
  sensors: SensorReading[];
  processes: Proc[];
  bridge: BridgeStatus;
}

export interface MediaState {
  active: boolean;
  playing: boolean;
  title: string;
  artist: string;
  album: string;
  source: string;
  /** Posicao ja corrigida para o instante de `updatedMs`. */
  positionSec: number;
  durationSec: number;
  updatedMs: number;
  /** Quando a fonte publicou a linha do tempo. Zero quando ela nao informa. */
  timelineMs: number;
  art: string | null;
  artKey: string;
  /** Se a fonte aceita mudar a posicao. Falso, a barra so mostra. */
  canSeek: boolean;
}

export type MediaAction = "playpause" | "next" | "previous" | "play" | "pause";

export interface Frame {
  telemetry: Telemetry;
  media: MediaState;
}

export interface Settings {
  displayIndex: number;
  fullscreen: boolean;
  homeMode: "simple" | "advanced";
  tempUnit: "c" | "f";
  pollMs: number;
  brightness: number;
  keepAwake: boolean;
  nightDimming: boolean;
  autostart: boolean;
  weatherEnabled: boolean;
  weatherCity: string;
  weatherLat: number;
  weatherLon: number;
  /** Idioma da interface. Tambem decide o vocabulario de datas. */
  language: "pt-BR" | "en-US";
  /** Toque curto quando uma notificacao aparece. */
  notifySound: boolean;
  theme: "dark" | "light";
}

export interface MonitorInfo {
  index: number;
  name: string;
  width: number;
  height: number;
  x: number;
  y: number;
  scale: number;
  primary: boolean;
}

export interface Bootstrap {
  settings: Settings;
  monitors: MonitorInfo[];
  version: string;
  bridgeFound: boolean;
}

export type ScreenId =
  | "home"
  | "monitor"
  | "media"
  | "network"
  | "storage"
  | "cooling"
  | "settings";
