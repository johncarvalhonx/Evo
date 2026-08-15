import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as api from "./api";
import { deriveAlerts, type Alert } from "./alerts";
import type { Key } from "./i18n";
import { armAudioUnlock, chime } from "./sound";
import type {
  Frame,
  MediaAction,
  MediaState,
  MonitorInfo,
  ScreenId,
  Settings,
  Telemetry,
} from "./types";

/** Series mantidas para os graficos de historico das telas. */
export interface History {
  cpuLoad: number[];
  cpuTemp: number[];
  gpuLoad: number[];
  gpuTemp: number[];
  netDown: number[];
  netUp: number[];
  diskRead: number[];
  diskWrite: number[];
}

const SERIES: (keyof History)[] = [
  "cpuLoad", "cpuTemp", "gpuLoad", "gpuTemp",
  "netDown", "netUp", "diskRead", "diskWrite",
];

const emptyHistory = (): History => ({
  cpuLoad: [], cpuTemp: [], gpuLoad: [], gpuTemp: [],
  netDown: [], netUp: [], diskRead: [], diskWrite: [],
});

/** Falha de comunicacao com o processo nativo. Guardada como chave para o
 *  aviso mudar de idioma junto com o resto da interface. */
export interface Fault {
  key: Key;
  detail?: string;
}

/** Uma ocorrencia de alerta: o alerta em si mais quando ele apareceu. */
export interface Notification extends Alert {
  /** Identidade da ocorrencia (o `id` do alerta e da condicao). */
  uid: string;
  ts: number;
  /** Semeado na primeira leitura: entra na lista sem pop-up nem som, porque
   *  a condicao ja existia antes do EVO abrir. */
  silent: boolean;
}

/** Historico curto: o painel mostra os ultimos, nao um log. */
const MAX_NOTIFICATIONS = 24;

interface EvoContext {
  ready: boolean;
  fault: Fault | null;
  telemetry: Telemetry | null;
  media: MediaState | null;
  history: History;
  settings: Settings;
  monitors: MonitorInfo[];
  version: string;
  screen: ScreenId;
  quickPanel: boolean;
  notifications: Notification[];
  update: (patch: Partial<Settings>) => void;
  /** Transporte do player. Responde na hora e reconcilia com o SMTC depois. */
  controlMedia: (action: MediaAction) => void;
  /** Move a faixa, em segundos. Mesma reconciliacao do transporte. */
  seekMedia: (positionSec: number) => void;
  go: (screen: ScreenId) => void;
  setQuickPanel: (open: boolean) => void;
  refreshMonitors: () => void;
  /** Empilha um aviso avulso (o botao de teste das configuracoes). */
  notify: (alert: Alert) => void;
  clearNotifications: () => void;
}

const Ctx = createContext<EvoContext | null>(null);

const FALLBACK_SETTINGS: Settings = {
  displayIndex: 1,
  fullscreen: true,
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
};

export function EvoProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [fault, setFault] = useState<Fault | null>(null);
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [media, setMedia] = useState<MediaState | null>(null);
  // O tema ja foi decidido antes da primeira pintura, em `theme-boot.js`:
  // comecar em outro valor faria o efeito la embaixo desfazer a escolha e o
  // splash piscar ate o bootstrap responder. O resto do padrao so vale se o
  // lado nativo falhar.
  const [settings, setSettings] = useState<Settings>(() => ({
    ...FALLBACK_SETTINGS,
    theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
  }));
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [version, setVersion] = useState("1.0.0");
  const [screen, setScreen] = useState<ScreenId>("home");
  const [quickPanel, setQuickPanel] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  /** O que o toque pediu, enquanto o SMTC nao confirma. */
  const [wish, setWish] = useState<{ playing: boolean; until: number } | null>(null);
  /** Idem para a posicao: o alvo do seek ate a fonte publicar o dela. */
  const [seekWish, setSeekWish] = useState<{ pos: number; at: number; until: number } | null>(
    null,
  );

  const gotFrame = useRef(false);
  // O historico muda a cada quadro; guardar em ref evita re-render por ponto.
  const historyRef = useRef<History>(emptyHistory());
  const [history, setHistory] = useState<History>(historyRef.current);

  const capacity = useMemo(
    () => Math.max(30, Math.round(60000 / settings.pollMs)),
    [settings.pollMs],
  );

  useEffect(() => {
    let cancelled = false;

    api
      .bootstrap()
      .then((boot) => {
        if (cancelled) return;
        setSettings(boot.settings);
        setMonitors(boot.monitors);
        setVersion(boot.version);
        setScreen("home");
        setReady(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Deixa sair do splash: e melhor mostrar o erro do que girar para sempre.
        setFault({ key: "fault.native", detail: String(err) });
        setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /** Midia chega por dois caminhos: o quadro de telemetria e o evento proprio
   *  do player. Quem vale e a leitura mais nova, senao o quadro atrasado
   *  desfaria o play/pause que o evento acabou de trazer. */
  const applyMedia = useCallback((next: MediaState) => {
    setMedia((prev) => (prev && next.updatedMs < prev.updatedMs ? prev : next));
  }, []);

  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;

    api
      .subscribeMedia(applyMedia)
      .then((fn) => {
        if (cancelled) fn();
        else dispose = fn;
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [applyMedia]);

  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;

    api.subscribeFrames((frame: Frame) => {
      if (!gotFrame.current) {
        gotFrame.current = true;
        setFault(null);
      }
      setTelemetry(frame.telemetry);
      applyMedia(frame.media);

      const h = historyRef.current;
      const t = frame.telemetry;
      const push = (key: keyof History, value: number | null | undefined) => {
        const series = h[key];
        series.push(Number.isFinite(value as number) ? (value as number) : 0);
        if (series.length > capacity) series.splice(0, series.length - capacity);
      };

      push("cpuLoad", t.cpu.usage);
      push("cpuTemp", t.cpu.tempC);
      push("gpuLoad", t.gpu?.usage);
      push("gpuTemp", t.gpu?.tempC);
      push("netDown", t.network.downBps);
      push("netUp", t.network.upBps);
      push(
        "diskRead",
        t.disks.reduce((sum, d) => sum + (d.readBps ?? 0), 0),
      );
      push(
        "diskWrite",
        t.disks.reduce((sum, d) => sum + (d.writeBps ?? 0), 0),
      );

      // Copia rasa por serie: o React so precisa ver que a referencia mudou.
      const next = emptyHistory();
      for (const key of SERIES) next[key] = h[key].slice();
      setHistory(next);
    })
      .then((fn) => {
        if (cancelled) fn();
        else dispose = fn;
      })
      .catch((err: unknown) => {
        if (!cancelled) setFault({ key: "fault.subscribe", detail: String(err) });
      });

    // Assinar pode dar certo e mesmo assim nada chegar (foi o que aconteceu
    // quando faltava a capability de eventos). Se nenhum quadro vier, avisa.
    const watchdog = window.setTimeout(() => {
      if (!cancelled && !gotFrame.current) setFault({ key: "fault.noFrames" });
    }, 8000);

    return () => {
      cancelled = true;
      window.clearTimeout(watchdog);
      dispose?.();
    };
  }, [capacity, applyMedia]);

  // Espelho das configuracoes atuais para o `update` nao depender delas e
  // nao disparar efeito colateral dentro do updater do React (que roda duas
  // vezes em StrictMode e gravaria em disco em duplicidade).
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const update = useCallback((patch: Partial<Settings>) => {
    const next = { ...settingsRef.current, ...patch };
    // Otimista: a UI responde na hora e o disco acompanha.
    setSettings(next);
    void api.saveSettings(next).then(setSettings);
  }, []);

  const refreshMonitors = useCallback(() => {
    void api.listMonitors().then(setMonitors);
  }, []);

  /* ---------------------------------------------------------------- *
   * Transporte do player
   * ---------------------------------------------------------------- */

  /**
   * Entre o toque e a confirmacao do SMTC passam algumas centenas de
   * milissegundos: o comando vai para a fila nativa, o player assume e so
   * entao a leitura seguinte conta a novidade. Sem cobrir essa janela, o
   * botao de play parece que nao funcionou e o usuario toca de novo.
   *
   * Entao o toque manda no icone ate o estado real chegar (ou expirar). Faixa
   * anterior/proxima nao entra aqui: quem responde e o titulo novo.
   */
  const mediaRef = useRef<MediaState | null>(null);
  const controlMedia = useCallback((action: MediaAction) => {
    const current = mediaRef.current;
    if (current?.active) {
      const now = Date.now();
      setWish((prev) => {
        const shown = prev && now < prev.until ? prev.playing : current.playing;
        const playing =
          action === "playpause" ? !shown : action === "play" ? true : action === "pause" ? false : null;
        return playing === null ? null : { playing, until: now + 2500 };
      });
    }
    void api.mediaControl(action);
  }, []);

  /**
   * Arrastar a barra tem a mesma janela cega do play/pause, e ela pesa mais
   * aqui: soltar o dedo e ver o marcador voltar para onde estava, por meio
   * segundo, parece que o toque nao pegou. Entao a posicao pedida manda ate a
   * fonte publicar a dela.
   */
  const seekMedia = useCallback((positionSec: number) => {
    const current = mediaRef.current;
    if (!current?.active) return;
    const duration = current.durationSec;
    const target = Math.max(0, duration > 0 ? Math.min(positionSec, duration) : positionSec);
    const now = Date.now();
    setSeekWish({ pos: target, at: now, until: now + 2500 });
    void api.mediaSeek(target);
  }, []);

  // Chegou onde foi pedido: o pedido sai de cena. Player que ignora o seek
  // nunca confirma, o pedido expira e a barra volta a contar o que o SMTC diz.
  useEffect(() => {
    if (!seekWish) return;
    if (media?.active) {
      const elapsed = media.playing ? Math.max(0, (media.updatedMs - seekWish.at) / 1000) : 0;
      if (Math.abs(media.positionSec - (seekWish.pos + elapsed)) < 2) {
        setSeekWish(null);
        return;
      }
    }
    const timer = window.setTimeout(
      () => setSeekWish(null),
      Math.max(120, seekWish.until - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [seekWish, media]);

  // O estado real mandou: o pedido sai de cena. Se nada confirmar, ele expira
  // sozinho e a interface volta a contar o que o SMTC diz.
  useEffect(() => {
    if (!wish) return;
    if (media && (!media.active || media.playing === wish.playing)) {
      setWish(null);
      return;
    }
    const timer = window.setTimeout(
      () => setWish(null),
      Math.max(120, wish.until - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [wish, media]);

  const mediaView = useMemo(() => {
    let view = media;
    if (view?.active && wish && view.playing !== wish.playing) {
      view = { ...view, playing: wish.playing };
    }
    if (view?.active && seekWish) {
      // Carimbo proprio: `useTrackTime` le carimbo novo como publicacao da
      // fonte, entao a barra assume o alvo e volta a contar a partir dele.
      view = {
        ...view,
        positionSec: seekWish.pos,
        timelineMs: seekWish.at,
        updatedMs: seekWish.at,
      };
    }
    return view;
  }, [media, wish, seekWish]);

  useEffect(() => {
    mediaRef.current = mediaView;
  }, [mediaView]);

  /* ---------------------------------------------------------------- *
   * Notificacoes
   * ---------------------------------------------------------------- */

  // Contador proprio: dois alertas no mesmo milissegundo precisam de chaves
  // distintas para o React nao reaproveitar o mesmo pop-up.
  const seq = useRef(0);
  const pushAll = useCallback((alerts: Alert[], silent: boolean) => {
    if (alerts.length === 0) return;
    const ts = Date.now();
    const fresh: Notification[] = alerts.map((alert) => ({
      ...alert,
      uid: `${ts}-${(seq.current += 1)}`,
      ts,
      silent,
    }));
    setNotifications((prev) => [...fresh, ...prev].slice(0, MAX_NOTIFICATIONS));

    // Um toque por lote: tres avisos ao mesmo tempo nao viram tres bipes.
    if (!silent && settingsRef.current.notifySound) {
      chime(alerts.some((a) => a.tone === "warn") ? "warn" : "info");
    }
  }, []);

  const notify = useCallback((alert: Alert) => pushAll([alert], false), [pushAll]);
  const clearNotifications = useCallback(() => setNotifications([]), []);

  // Condicoes ja ativas quando o EVO abriu entram na lista sem som: sao
  // estado, nao novidade. Dai em diante, so o que muda vira pop-up.
  const seeded = useRef(false);
  const activeAlerts = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!telemetry) return;
    const alerts = deriveAlerts(telemetry, settings.tempUnit);
    const live = new Set(alerts.map((a) => a.id));

    // Condicao que passou some do conjunto: se voltar depois, avisa de novo.
    for (const id of [...activeAlerts.current]) {
      if (!live.has(id)) activeAlerts.current.delete(id);
    }

    const fresh = alerts.filter((a) => !activeAlerts.current.has(a.id));
    for (const a of fresh) activeAlerts.current.add(a.id);

    pushAll(fresh, !seeded.current);
    seeded.current = true;
  }, [telemetry, settings.tempUnit, pushAll]);

  // Sem gesto do usuario o Chromium mantem a WebAudio suspensa; isto destrava
  // no primeiro toque, para o caso do argumento de autoplay nao pegar.
  useEffect(() => armAudioUnlock(), []);

  // O idioma da interface tambem e o do documento: leitor de tela e o proprio
  // webview escolhem a pronuncia e a quebra de linha por ele.
  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  // O tema vira atributo no documento: e nele que theme.css pendura a
  // paleta clara (`:root[data-theme="light"]`), entao qualquer elemento
  // (inclusive o splash, fora do <Stage> tematizavel) enxerga a escolha.
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    // Espelho para a proxima abertura. O tema salvo vive no settings.json e
    // so chega no bootstrap, tarde demais para o splash: `theme-boot.js` le
    // esta chave antes da primeira pintura. Chave repetida la de proposito,
    // aquele arquivo roda antes de qualquer modulo e nao pode importar nada.
    try {
      localStorage.setItem("evo.theme", settings.theme);
    } catch {
      // Storage bloqueado: a abertura seguinte cai no modo do sistema.
    }
  }, [settings.theme]);

  const value = useMemo<EvoContext>(
    () => ({
      ready,
      fault,
      telemetry,
      media: mediaView,
      history,
      settings,
      monitors,
      version,
      screen,
      quickPanel,
      notifications,
      update,
      controlMedia,
      seekMedia,
      go: setScreen,
      setQuickPanel,
      refreshMonitors,
      notify,
      clearNotifications,
    }),
    [
      ready, fault, telemetry, mediaView, history, settings, monitors,
      version, screen, quickPanel, notifications, update, controlMedia, seekMedia,
      refreshMonitors, notify, clearNotifications,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useEvo(): EvoContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useEvo precisa estar dentro de <EvoProvider>");
  return ctx;
}

/** Relogio proprio: a hora nao depende do intervalo dos sensores. */
export function useClock(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
