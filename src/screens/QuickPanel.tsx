import { useEffect, useState } from "react";
import { Slider } from "../components/Controls";
import * as f from "../lib/format";
import { useT, weatherKey } from "../lib/i18n";
import { useClock, useEvo } from "../lib/store";
import { useWeather } from "../lib/weather";

/** Painel de acesso rapido. Os avisos saem da telemetria real. */
export function QuickPanel({ onClose }: { onClose: () => void }) {
  const { settings, update, notifications, clearNotifications } = useEvo();
  const { t: tr, lang } = useT();
  const now = useClock();

  // Fecha em dois tempos: anima a saida e so entao desmonta.
  const [closing, setClosing] = useState(false);
  const requestClose = () => setClosing(true);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(onClose, 240);
    return () => window.clearTimeout(timer);
  }, [closing, onClose]);

  // Esc fecha com a mesma animacao do toque fora do painel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setClosing(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const { weather } = useWeather(settings.weatherEnabled, settings.weatherLat, settings.weatherLon);
  const unit = settings.tempUnit;

  return (
    <div
      onClick={requestClose}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 60,
        // Sem backdrop-filter: com o equalizador e os graficos animando
        // atras, o desfoque seria recalculado a cada quadro.
        background: "var(--evo-scrim)",
        display: "flex",
        justifyContent: "center",
        animation: closing
          ? "evo-fade-out 220ms ease both"
          : "evo-fade-in 220ms ease both",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 1560,
          marginTop: 40,
          height: 880,
          borderRadius: 36,
          padding: "34px 44px",
          background: "var(--evo-sheet)",
          border: "1px solid rgba(var(--evo-surface-rgb),.12)",
          boxShadow: "0 40px 90px rgba(0,0,0,.55), inset 0 1px 0 rgba(var(--evo-surface-rgb),.16)",
          display: "flex",
          flexDirection: "column",
          gap: 26,
          animation: closing
            ? "evo-sheet-out 230ms cubic-bezier(0.3, 0.7, 0.4, 1) both"
            : "evo-sheet-in 340ms cubic-bezier(0.22, 0.9, 0.26, 1) both",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div>
            <div
              style={{
                fontSize: 72,
                fontWeight: 200,
                lineHeight: 1,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {f.clockHHMM(now)}
            </div>
            <div
              className="mono"
              style={{
                fontSize: 15,
                letterSpacing: ".24em",
                color: "var(--evo-ink-50)",
                marginTop: 10,
              }}
            >
              {f.dateShort(now, lang)}
              {weather
                ? ` · ${Math.round(weather.tempC)}° ${tr(weatherKey(weather.kind)).toUpperCase()}`
                : ""}
            </div>
          </div>
          <div
            onClick={requestClose}
            className="tap btn"
            role="button"
            style={{
              padding: "0 26px",
              minHeight: 52,
              borderRadius: 16,
              fontSize: 15,
              letterSpacing: ".16em",
              fontFamily: "var(--evo-mono)",
              color: "var(--evo-ink-62)",
            }}
          >
            {tr("common.close")}
          </div>
        </div>

        <div style={{ display: "flex", gap: 18 }}>
          <QuickTile
            index={0}
            title={tr("quick.home")}
            state={tr(settings.homeMode === "simple" ? "quick.layoutSimple" : "quick.layoutWidgets")}
            active={settings.homeMode === "advanced"}
            onClick={() =>
              update({ homeMode: settings.homeMode === "simple" ? "advanced" : "simple" })
            }
          />
          <QuickTile
            index={1}
            title={tr("quick.temperature")}
            state={tr(unit === "c" ? "quick.celsius" : "quick.fahrenheit")}
            active={unit === "f"}
            onClick={() => update({ tempUnit: unit === "c" ? "f" : "c" })}
          />
          <QuickTile
            index={2}
            title={tr("quick.keepAwake")}
            state={tr(settings.keepAwake ? "common.on" : "common.off")}
            active={settings.keepAwake}
            onClick={() => update({ keepAwake: !settings.keepAwake })}
          />
          <QuickTile
            index={3}
            title={tr("quick.nightMode")}
            state={tr(settings.nightDimming ? "quick.afterTen" : "common.off")}
            active={settings.nightDimming}
            onClick={() => update({ nightDimming: !settings.nightDimming })}
          />
          <QuickTile
            index={4}
            title={tr("quick.interval")}
            state={`${settings.pollMs} MS`}
            active={settings.pollMs <= 500}
            onClick={() =>
              update({ pollMs: settings.pollMs === 250 ? 1000 : settings.pollMs === 1000 ? 500 : 250 })
            }
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 28,
            padding: "18px 26px",
            borderRadius: 22,
            background: "rgba(var(--evo-surface-rgb),.05)",
            border: "1px solid rgba(var(--evo-surface-rgb),.08)",
            animation: "evo-rise-in 380ms cubic-bezier(0.22, 0.9, 0.26, 1) 220ms both",
          }}
        >
          <div
            className="mono"
            style={{ fontSize: 12, letterSpacing: ".24em", color: "var(--evo-ink-45)", width: 90 }}
          >
            {tr("quick.brightness")}
          </div>
          <Slider
            value={settings.brightness}
            min={25}
            max={100}
            width={900}
            onChange={(v) => update({ brightness: v })}
            label="Brilho"
          />
          <div className="mono" style={{ fontSize: 26, fontWeight: 500 }}>
            {settings.brightness}%
          </div>
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14, minHeight: 0 }}>
          <div
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
          >
            <div className="label">
              {tr("quick.notifications")}
              {notifications.length > 0 ? ` · ${notifications.length}` : ""}
            </div>
            {/* Limpar so aparece quando ha o que limpar: botao morto no painel
                e um alvo de toque que nao responde. */}
            {notifications.length > 0 && (
              <div
                onClick={clearNotifications}
                className="tap btn"
                role="button"
                style={{
                  padding: "0 22px",
                  minHeight: 46,
                  borderRadius: 14,
                  fontFamily: "var(--evo-mono)",
                  fontSize: 13,
                  letterSpacing: ".18em",
                  color: "var(--evo-ink-62)",
                }}
              >
                {tr("common.clear")}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, overflow: "hidden" }}>
            {notifications.length === 0 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "20px 26px",
                  borderRadius: 20,
                  background: "rgba(var(--evo-surface-rgb),.05)",
                  border: "1px solid rgba(var(--evo-surface-rgb),.08)",
                  animation: "evo-rise-in 380ms cubic-bezier(0.22, 0.9, 0.26, 1) 300ms both",
                }}
              >
                <div style={{ fontSize: 19, fontWeight: 500 }}>{tr("quick.empty")}</div>
                <div
                  className="mono"
                  style={{ fontSize: 12, letterSpacing: ".18em", color: "var(--evo-ink-45)" }}
                >
                  {tr("quick.emptyKind")} · {f.clockHHMM(now)}
                </div>
              </div>
            )}

            {notifications.slice(0, 5).map((n, i) => (
              <div
                key={n.uid}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 24,
                  padding: "20px 26px",
                  borderRadius: 20,
                  animation: `evo-rise-in 380ms cubic-bezier(0.22, 0.9, 0.26, 1) ${300 + i * 50}ms both`,
                  background:
                    n.tone === "warn"
                      ? "linear-gradient(180deg,rgba(255,183,71,.14),rgba(255,183,71,.04))"
                      : "rgba(var(--evo-surface-rgb),.05)",
                  border:
                    n.tone === "warn"
                      ? "1px solid rgba(255,183,71,.24)"
                      : "1px solid rgba(var(--evo-surface-rgb),.08)",
                }}
              >
                <div style={{ fontSize: 19, fontWeight: 500 }}>{tr(n.message, n.vars)}</div>
                <div
                  className="mono"
                  style={{
                    fontSize: 12,
                    letterSpacing: ".18em",
                    flex: "none",
                    color: n.tone === "warn" ? "var(--evo-warn-text)" : "var(--evo-ink-45)",
                  }}
                >
                  {tr(n.kind)} · {f.clockHHMM(new Date(n.ts))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickTile({
  title,
  state,
  active,
  onClick,
  index = 0,
}: {
  title: string;
  state: string;
  active: boolean;
  onClick: () => void;
  /** Posicao na fileira, para a cascata de entrada. */
  index?: number;
}) {
  return (
    <div
      onClick={onClick}
      className={`tap btn btn--flat${active ? " btn--on" : ""}`}
      role="button"
      aria-pressed={active}
      style={{
        flex: 1,
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
        gap: 8,
        padding: "22px 24px",
        minHeight: 118,
        borderRadius: 24,
        // `backwards` e nao `both`: com `both` o translate final da entrada
        // fica valendo para sempre e vence o `translate` do toque, entao o
        // cartao nao afundaria mais ao ser apertado.
        animation: `evo-rise-in 380ms cubic-bezier(0.22, 0.9, 0.26, 1) ${110 + index * 45}ms backwards`,
      }}
    >
      <div style={{ fontSize: 19, fontWeight: 500 }}>{title}</div>
      <div
        className="mono"
        style={{
          fontSize: 12,
          letterSpacing: ".18em",
          color: active ? "var(--evo-chrome)" : "var(--evo-ink-45)",
        }}
      >
        {state}
      </div>
    </div>
  );
}
