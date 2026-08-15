/**
 * Toque das notificacoes. Sintetizado na WebAudio em vez de arquivo: sao dois
 * senoides curtos, entao um .wav embutido so aumentaria o pacote.
 *
 * Suave de proposito: ataque de 14 ms, cauda curta, passa-baixa em 2,2 kHz e
 * ganho baixo. O painel fica ligado o dia inteiro num segundo monitor; um bipe
 * seco de sistema cansaria em uma tarde.
 */

export type ChimeTone = "info" | "warn";

type Partial = { freq: number; at: number; gain: number };

/** Info sobe (E5 -> B5); aviso desce (A5 -> E5), que le como "olha aqui". */
const VOICES: Record<ChimeTone, Partial[]> = {
  info: [
    { freq: 659.25, at: 0, gain: 0.5 },
    { freq: 987.77, at: 0.085, gain: 0.38 },
  ],
  warn: [
    { freq: 880.0, at: 0, gain: 0.5 },
    { freq: 659.25, at: 0.1, gain: 0.42 },
  ],
};

const ATTACK = 0.014;
const RELEASE = 0.26;

let ctx: AudioContext | null = null;
let unlockArmed = false;

type AudioCtor = typeof AudioContext;

function constructor(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function context(): AudioContext | null {
  const Ctor = constructor();
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

/**
 * O Chromium so libera audio depois de um gesto, e um painel de segundo
 * monitor pode passar horas sem receber nenhum. O `main.rs` pede
 * `--autoplay-policy=no-user-gesture-required` ao WebView2; isto aqui e a
 * rede de seguranca para quando esse argumento nao pega (dev no navegador,
 * por exemplo): o primeiro toque ou tecla destrava o contexto.
 */
export function armAudioUnlock(): void {
  if (unlockArmed || typeof window === "undefined") return;
  unlockArmed = true;

  const unlock = () => {
    const audio = context();
    if (audio && audio.state !== "suspended") {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    }
  };

  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

/**
 * Toca o aviso. Silencioso se a WebAudio nao existir ou estiver bloqueada.
 *
 * O ganho de mestre em 0,16 deixa o pico medido perto de -21 dBFS: da para
 * ouvir do outro lado da mesa e nao assusta quem esta ao lado do monitor.
 */
export function chime(tone: ChimeTone = "info", volume = 1): void {
  const audio = context();
  if (!audio || audio.state === "suspended") return;

  const now = audio.currentTime;

  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2200;
  filter.Q.value = 0.4;

  const master = audio.createGain();
  master.gain.value = Math.max(0, Math.min(1, volume)) * 0.16;
  filter.connect(master);
  master.connect(audio.destination);

  for (const voice of VOICES[tone]) {
    const osc = audio.createOscillator();
    osc.type = "sine";
    osc.frequency.value = voice.freq;

    const env = audio.createGain();
    const start = now + voice.at;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(voice.gain, start + ATTACK);
    // Exponencial ate quase zero e so entao corta: terminar a rampa em 0
    // produz um clique audivel no fim da nota.
    env.gain.exponentialRampToValueAtTime(0.0001, start + ATTACK + RELEASE);

    osc.connect(env);
    env.connect(filter);
    osc.start(start);
    osc.stop(start + ATTACK + RELEASE + 0.02);
  }

  // Libera o grafo quando a ultima nota terminar.
  const tail = now + 0.12 + ATTACK + RELEASE + 0.1;
  window.setTimeout(
    () => {
      master.disconnect();
      filter.disconnect();
    },
    Math.max(0, (tail - audio.currentTime) * 1000),
  );
}
