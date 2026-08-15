import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dock } from "./components/Dock";
import { Stage } from "./components/Stage";
import { Toasts } from "./components/Toasts";
import { Boot } from "./screens/Boot";
import { Cooling } from "./screens/Cooling";
import { Home } from "./screens/Home";
import { Media } from "./screens/Media";
import { Monitor } from "./screens/Monitor";
import { Network } from "./screens/Network";
import { QuickPanel } from "./screens/QuickPanel";
import { Settings } from "./screens/Settings";
import { Storage } from "./screens/Storage";
import { useT } from "./lib/i18n";
import { armPressFeedback } from "./lib/press";
import { EvoProvider, useEvo, type Fault as FaultState } from "./lib/store";
import type { ScreenId } from "./lib/types";

const BOOT_MS = 2500;
/** Abrir os sensores do LibreHardwareMonitor leva alguns segundos. O splash
 *  espera de fato a ponte responder, mas nunca alem disso. */
const BOOT_MAX_MS = 6000;

export default function App() {
  return (
    <EvoProvider>
      <Shell />
    </EvoProvider>
  );
}

function Shell() {
  const { ready, fault, screen, go, settings, media, quickPanel, setQuickPanel, version, telemetry } =
    useEvo();
  // boot: so o splash | leaving: interface viva sob o splash em fade | run
  const [phase, setPhase] = useState<"boot" | "leaving" | "run">("boot");
  const [progress, setProgress] = useState(0);
  const stack = useRef<ScreenId[]>([]);

  // O splash dura o tempo do brief, mas so sai depois que o app esta pronto.
  // A contagem comeca uma vez so: ficar pronto no meio nao reinicia o relogio.
  const bootStart = useRef(Date.now());
  const bridgeUp = telemetry?.bridge.connected ?? false;
  useEffect(() => {
    if (phase !== "boot") return;
    const tick = window.setInterval(() => {
      const elapsed = Date.now() - bootStart.current;
      setProgress(Math.min(1, elapsed / BOOT_MS));
      const waited = elapsed >= BOOT_MS && ready;
      if (waited && (bridgeUp || elapsed >= BOOT_MAX_MS)) {
        setPhase("leaving");
        window.clearInterval(tick);
      }
    }, 80);
    return () => window.clearInterval(tick);
  }, [ready, bridgeUp, phase]);

  // A interface monta sob o splash e ele sai em fade por cima: a revelacao
  // acontece com os orbes e o dock ja subindo.
  useEffect(() => {
    if (phase !== "leaving") return;
    const t = window.setTimeout(() => setPhase("run"), 560);
    return () => window.clearTimeout(t);
  }, [phase]);

  const navigate = useCallback(
    (next: ScreenId) => {
      if (next === screen) return;
      stack.current.push(screen);
      if (stack.current.length > 20) stack.current.shift();
      go(next);
    },
    [screen, go],
  );

  const back = useCallback(() => {
    if (quickPanel) {
      // O proprio painel escuta o Esc e fecha com a saida animada.
      return;
    }
    const previous = stack.current.pop();
    go(previous ?? "home");
  }, [go, quickPanel, setQuickPanel]);

  // Halo de toque: um ouvinte so, no app inteiro, inclusive no splash.
  useEffect(() => armPressFeedback(), []);

  // Atalhos de teclado: util com teclado, indispensavel sem toque.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") back();
      else if (e.key === "Home") go("home");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back, go]);

  // Escurecimento noturno: aplicado so a superficie do EVO.
  const dim = useMemo(() => {
    const base = settings.brightness / 100;
    if (!settings.nightDimming) return base;
    const hour = new Date().getHours();
    const night = hour >= 22 || hour < 6;
    return night ? Math.min(base, 0.35) : base;
  }, [settings.brightness, settings.nightDimming]);

  if (phase === "boot") {
    return (
      <Stage>
        <Boot version={version} progress={progress} />
      </Stage>
    );
  }

  // O modo da Home entra na chave para Simple <-> Advanced tambem transicionar.
  const viewKey = screen === "home" ? `home-${settings.homeMode}` : screen;

  return (
    <Stage dim={dim}>
      <div key={viewKey} className="evo-view">
        <ScreenBody screen={screen} />
      </div>
      <Dock
        screen={screen}
        go={navigate}
        onBack={back}
        onQuick={() => setQuickPanel(!quickPanel)}
        media={media}
      />
      <Toasts />
      {quickPanel && <QuickPanel onClose={() => setQuickPanel(false)} />}
      {fault && <Fault fault={fault} />}
      {phase === "leaving" && (
        <div className="evo-boot-shell evo-boot-shell--leave">
          <Boot version={version} progress={1} />
        </div>
      )}
    </Stage>
  );
}

/** Barra de falha. Um painel mudo mostrando "--" em tudo nao diz onde doeu. */
function Fault({ fault }: { fault: FaultState }) {
  const { t } = useT();
  const message = fault.detail ? `${t(fault.key)}: ${fault.detail}` : t(fault.key);
  return (
    <div
      style={{
        position: "absolute",
        left: 40,
        right: 40,
        top: 84,
        zIndex: 80,
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "18px 26px",
        borderRadius: 20,
        background: "linear-gradient(180deg,rgba(255,93,143,.2),rgba(255,93,143,.07))",
        border: "1px solid rgba(255,93,143,.34)",
        boxShadow: "0 20px 50px rgba(0,0,0,.45)",
        animation: "evo-drop-in 340ms cubic-bezier(0.22, 0.9, 0.26, 1) both",
      }}
    >
      <div
        className="mono"
        style={{ fontSize: 12, letterSpacing: ".2em", color: "var(--evo-danger-text)", flex: "none" }}
      >
        {t("fault.title")}
      </div>
      <div style={{ width: 1, height: 26, background: "rgba(var(--evo-surface-rgb),.18)" }} />
      <div className="mono" style={{ fontSize: 14, color: "var(--evo-ink-70)" }}>
        {message}
      </div>
    </div>
  );
}

function ScreenBody({ screen }: { screen: ScreenId }) {
  switch (screen) {
    case "monitor":
      return <Monitor />;
    case "media":
      return <Media />;
    case "network":
      return <Network />;
    case "storage":
      return <Storage />;
    case "cooling":
      return <Cooling />;
    case "settings":
      return <Settings />;
    case "home":
    default:
      return <Home />;
  }
}
