import type {
  Bootstrap,
  Frame,
  MediaAction,
  MediaState,
  MonitorInfo,
  Settings,
} from "./types";

/**
 * Em producao tudo vem do processo Tauri. Rodando `npm run dev` no navegador
 * (sem Tauri) entra o gerador de demonstracao abaixo, que existe apenas para
 * conferir o visual contra o mockup: o app empacotado nunca o usa.
 */
export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function core() {
  return await import("@tauri-apps/api/core");
}

export async function bootstrap(): Promise<Bootstrap> {
  if (!isTauri()) return demoBootstrap();
  const { invoke } = await core();
  return invoke<Bootstrap>("bootstrap");
}

export async function saveSettings(next: Settings): Promise<Settings> {
  if (!isTauri()) return next;
  const { invoke } = await core();
  return invoke<Settings>("save_settings", { next });
}

export async function listMonitors(): Promise<MonitorInfo[]> {
  if (!isTauri()) return demoBootstrap().monitors;
  const { invoke } = await core();
  return invoke<MonitorInfo[]>("list_monitors");
}

export async function mediaControl(action: MediaAction): Promise<void> {
  if (!isTauri()) return demoControl(action);
  const { invoke } = await core();
  await invoke("media_control", { action });
}

export async function mediaSeek(positionSec: number): Promise<void> {
  if (!isTauri()) return demoSeek(positionSec);
  const { invoke } = await core();
  await invoke("media_seek", { positionSec });
}

export async function quitApp(): Promise<void> {
  if (!isTauri()) return;
  const { invoke } = await core();
  await invoke("quit_app");
}

/** Assina o fluxo de quadros. Devolve a funcao de cancelamento. */
export async function subscribeFrames(
  onFrame: (frame: Frame) => void,
): Promise<() => void> {
  if (!isTauri()) return startDemoFrames(onFrame);

  const { listen } = await import("@tauri-apps/api/event");
  const unlisten = await listen<Frame>("evo://frame", (event) => {
    onFrame(event.payload);
  });
  return unlisten;
}

/**
 * Assina o canal proprio da midia. O quadro de telemetria tambem carrega o
 * estado do player, mas so no ritmo dos sensores; este evento sai assim que a
 * faixa muda ou o transporte responde, que e o que o dedo espera ver.
 */
export async function subscribeMedia(
  onMedia: (media: MediaState) => void,
): Promise<() => void> {
  if (!isTauri()) {
    demoMediaListeners.add(onMedia);
    return () => {
      demoMediaListeners.delete(onMedia);
    };
  }

  const { listen } = await import("@tauri-apps/api/event");
  const unlisten = await listen<MediaState>("evo://media", (event) => {
    onMedia(event.payload);
  });
  return unlisten;
}

/* ------------------------------------------------------------------------ *
 * Demonstracao (somente fora do Tauri)
 * ------------------------------------------------------------------------ */

/** Player de mentira do `npm run dev`: responde ao transporte como o SMTC,
 *  inclusive com a espera de quem manda o comando e aguarda a resposta. */
const DEMO_TRACKS = [
  { title: "Neon Corridor", artist: "Halcyon Drift", album: "Long Exposure", durationSec: 292 },
  { title: "Slow Rain on Glass", artist: "Marina Vale", album: "Nightshift", durationSec: 214 },
  // Titulo comprido de proposito: e o que o SMTC entrega quando a sessao vem
  // do navegador, e e o caso que faz o texto rolar em vez de caber.
  {
    title: "Copper Sky (Official Visualizer) | Halcyon Drift Full Album Stream",
    artist: "Halcyon Drift",
    album: "Long Exposure",
    durationSec: 187,
  },
];

const demo = { track: 0, position: 12, playing: true, timelineMs: Date.now() };
const demoMediaListeners = new Set<(media: MediaState) => void>();

function demoMedia(): MediaState {
  const track = DEMO_TRACKS[demo.track];
  return {
    active: true,
    playing: demo.playing,
    title: track.title,
    artist: track.artist,
    album: track.album,
    source: "DEMO",
    positionSec: demo.position,
    durationSec: track.durationSec,
    updatedMs: Date.now(),
    timelineMs: demo.timelineMs,
    canSeek: true,
    art: null,
    artKey: `${track.title}${track.artist}`,
  };
}

/** Move a faixa no player de mentira, com o mesmo atraso do transporte. */
function demoSeek(positionSec: number): void {
  const track = DEMO_TRACKS[demo.track];
  demo.position = Math.max(0, Math.min(track.durationSec, positionSec));
  demo.timelineMs = Date.now();
  window.setTimeout(() => {
    const state = demoMedia();
    for (const listener of demoMediaListeners) listener(state);
  }, 180);
}

function demoControl(action: MediaAction): void {
  if (action === "playpause") demo.playing = !demo.playing;
  else if (action === "play") demo.playing = true;
  else if (action === "pause") demo.playing = false;
  else {
    const total = DEMO_TRACKS.length;
    demo.track = (demo.track + (action === "next" ? 1 : total - 1)) % total;
    demo.position = 0;
    demo.playing = true;
  }
  demo.timelineMs = Date.now();

  // O player real leva um tempinho para assumir o comando; sem essa espera o
  // modo de demonstracao esconderia justamente o atraso que a UI cobre.
  window.setTimeout(() => {
    const state = demoMedia();
    for (const listener of demoMediaListeners) listener(state);
  }, 180);
}

function demoBootstrap(): Bootstrap {
  return {
    settings: {
      displayIndex: 0,
      fullscreen: false,
      homeMode: "simple",
      tempUnit: "c",
      pollMs: 500,
      brightness: 100,
      keepAwake: true,
      nightDimming: false,
      autostart: false,
      weatherEnabled: true,
      weatherCity: "Sao Paulo",
      weatherLat: -23.55,
      weatherLon: -46.63,
      language: "pt-BR",
      notifySound: true,
      theme: "dark",
    },
    monitors: [
      { index: 0, name: "Display 1", width: 1920, height: 1080, x: 0, y: 0, scale: 1, primary: true },
    ],
    version: "1.0.0",
    bridgeFound: false,
  };
}

function startDemoFrames(onFrame: (frame: Frame) => void): () => void {
  let t = 0;
  const wave = (period: number, phase = 0) =>
    (Math.sin((t / period) * Math.PI * 2 + phase) + 1) / 2;

  const cores = Array.from({ length: 16 }, (_, i) => 20 + i * 3);

  const timer = window.setInterval(() => {
    t += 0.5;
    const cpuLoad = 22 + wave(23) * 46;
    const gpuLoad = 40 + wave(17, 1.2) * 45;

    if (demo.playing) {
      demo.position += 0.5;
      if (demo.position >= DEMO_TRACKS[demo.track].durationSec) {
        demo.track = (demo.track + 1) % DEMO_TRACKS.length;
        demo.position = 0;
        demo.timelineMs = Date.now();
      }
    }

    onFrame({
      telemetry: {
        ts: Date.now(),
        host: { name: "DEMO-PC", os: "Windows 11", uptimeSec: 4 * 86400 + 7860 + t },
        cpu: {
          usage: cpuLoad,
          cores: cores.map((base, i) => Math.min(99, base * (0.5 + wave(9 + i, i) * 1.1))),
          logical: 16,
          brand: "Demo CPU 16C/32T",
          tempC: 52 + wave(31) * 22,
          hottestCoreC: 58 + wave(29) * 20,
          clockGhz: 3.9 + wave(13) * 1.1,
          powerW: 90 + wave(19) * 120,
        },
        gpu: {
          name: "Demo GPU",
          usage: gpuLoad,
          tempC: 58 + wave(37, 0.7) * 20,
          hotspotC: 70 + wave(37, 0.7) * 18,
          vramUsedMb: 6800 + wave(41) * 3000,
          vramTotalMb: 16384,
          clockMhz: 2200 + wave(11) * 500,
          powerW: 180 + wave(23) * 140,
        },
        memory: {
          usedBytes: (18 + wave(53) * 6) * 1024 ** 3,
          totalBytes: 32 * 1024 ** 3,
          swapUsedBytes: 2 * 1024 ** 3,
          swapTotalBytes: 8 * 1024 ** 3,
        },
        disks: [
          { mount: "C:", name: "SYSTEM NVMe", totalBytes: 1000 * 1024 ** 3, freeBytes: 412 * 1024 ** 3, removable: false, kind: "SSD", tempC: 44, readBps: wave(7) * 3.4e9, writeBps: wave(9) * 1.2e9 },
          { mount: "D:", name: "GAMES NVMe", totalBytes: 2000 * 1024 ** 3, freeBytes: 318 * 1024 ** 3, removable: false, kind: "SSD", tempC: 41, readBps: wave(11) * 2.4e8, writeBps: wave(13) * 1.2e7 },
          { mount: "E:", name: "ARCHIVE HDD", totalBytes: 4000 * 1024 ** 3, freeBytes: 96 * 1024 ** 3, removable: false, kind: "HDD", tempC: 37, readBps: wave(17) * 1.6e8, writeBps: wave(19) * 8e7 },
        ],
        network: {
          downBps: wave(29) * 6e7,
          upBps: wave(31) * 4e6,
          sessionDownBytes: 214 * 1024 ** 3,
          sessionUpBytes: 18 * 1024 ** 3,
          adapter: "Ethernet",
        },
        fans: [
          { name: "CPU Fan", rpm: 1200 + wave(43) * 600 },
          { name: "Front intake", rpm: 1000 + wave(47) * 400 },
          { name: "Rear exhaust", rpm: 1100 + wave(51) * 400 },
          { name: "GPU Fan", rpm: 1600 + wave(37) * 700 },
        ],
        sensors: [
          { name: "CPU Package", value: 52 + wave(31) * 22, unit: "C" },
          { name: "GPU Core", value: 58 + wave(37, 0.7) * 20, unit: "C" },
          { name: "GPU Hot Spot", value: 70 + wave(37, 0.7) * 18, unit: "C" },
          { name: "Motherboard", value: 38, unit: "C" },
          { name: "NVMe C:", value: 44, unit: "C" },
          { name: "NVMe D:", value: 41, unit: "C" },
          { name: "VRM", value: 57, unit: "C" },
        ],
        processes: [
          { pid: 1, name: "renderer.exe", cpu: 12 + wave(7) * 10, memBytes: 2.1e9 },
          { pid: 2, name: "browser.exe", cpu: 4 + wave(11) * 4, memBytes: 1.4e9 },
          { pid: 3, name: "evo.exe", cpu: 1 + wave(13), memBytes: 9e7 },
          { pid: 4, name: "indexer.exe", cpu: wave(17), memBytes: 3e8 },
        ],
        bridge: { connected: true, reason: null, elevated: true },
      },
      media: demoMedia(),
    });
  }, 500);

  return () => window.clearInterval(timer);
}
