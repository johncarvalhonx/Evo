import { useEffect, useState } from "react";
import { Segmented, Slider, Toggle } from "../components/Controls";
import { ScreenFrame, Tile } from "../components/ScreenFrame";
import { quitApp } from "../lib/api";
import * as f from "../lib/format";
import { LANGUAGES, useT, type Key, type Lang } from "../lib/i18n";
import { useClock, useEvo } from "../lib/store";

type Section = "display" | "sensors" | "appearance" | "notifications" | "startup" | "about";

const SECTIONS: { id: Section; label: Key }[] = [
  { id: "display", label: "settings.section.display" },
  { id: "sensors", label: "settings.section.sensors" },
  { id: "appearance", label: "settings.section.appearance" },
  { id: "notifications", label: "settings.section.notifications" },
  { id: "startup", label: "settings.section.startup" },
  { id: "about", label: "settings.section.about" },
];

export function Settings() {
  const {
    settings,
    update,
    monitors,
    refreshMonitors,
    version,
    telemetry: t,
    notifications,
    notify,
    clearNotifications,
  } = useEvo();
  const { t: tr } = useT();
  const now = useClock();
  const [section, setSection] = useState<Section>("display");

  useEffect(() => {
    refreshMonitors();
  }, [refreshMonitors]);

  return (
    <ScreenFrame
      subtitle={tr("settings.subtitle")}
      background="radial-gradient(1000px 700px at 78% -14%,rgba(90,176,255,.24),transparent 62%),var(--evo-bg-grid)"
      items={[`v${version}`, f.clockHHMM(now)]}
    >
      <div style={{ flex: "0 0 300px", display: "flex", flexDirection: "column", gap: 8 }}>
        {SECTIONS.map((s) => (
          <div
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`tap btn btn--flat${s.id === section ? " btn--on" : ""}`}
            role="button"
            aria-current={s.id === section}
            style={{
              justifyContent: "flex-start",
              padding: "0 22px",
              minHeight: 62,
              fontSize: 18,
              fontWeight: 500,
              color: s.id === section ? "var(--evo-ink)" : "var(--evo-ink-70)",
            }}
          >
            {tr(s.label)}
          </div>
        ))}

        <div style={{ flex: 1 }} />

        <div
          className="mono"
          style={{ fontSize: 12, letterSpacing: ".14em", color: "var(--evo-ink-42)", lineHeight: 1.8, paddingLeft: 4 }}
        >
          <div>EVO {version}</div>
          <div>{t?.host.name ?? "--"}</div>
          <div style={{ color: t?.bridge.connected ? undefined : "var(--evo-warn-text)" }}>
            {tr(t?.bridge.connected ? "settings.bridgeOk" : "settings.bridgeOff")}
          </div>
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
        {section === "display" && (
          <Tile flex={1} gap={4} padding="30px 34px">
            <Group title={tr("settings.section.display")} />
            <Field title={tr("settings.monitor")} hint={tr("settings.monitorHint")}>
              <Segmented
                value={String(settings.displayIndex)}
                onChange={(v) => update({ displayIndex: Number(v) })}
                options={monitors.map((m) => ({
                  value: String(m.index),
                  label: `${m.index + 1}: ${m.width}×${m.height}${m.primary ? " ·" : ""}`,
                }))}
              />
            </Field>
            <Field title={tr("settings.fullscreen")} hint={tr("settings.fullscreenHint")}>
              <Toggle
                on={settings.fullscreen}
                onChange={(v) => update({ fullscreen: v })}
                label={tr("settings.fullscreen")}
              />
            </Field>
            <Field title={tr("settings.keepAwake")} hint={tr("settings.keepAwakeHint")}>
              <Toggle
                on={settings.keepAwake}
                onChange={(v) => update({ keepAwake: v })}
                label={tr("settings.keepAwake")}
              />
            </Field>
            <Field
              title={tr("settings.brightness")}
              hint={tr("settings.brightnessHint", { value: settings.brightness })}
            >
              <Slider
                value={settings.brightness}
                min={25}
                max={100}
                onChange={(v) => update({ brightness: v })}
                label={tr("settings.brightness")}
              />
            </Field>
            <Field title={tr("settings.nightDim")} hint={tr("settings.nightDimHint")}>
              <Toggle
                on={settings.nightDimming}
                onChange={(v) => update({ nightDimming: v })}
                label={tr("settings.nightDim")}
              />
            </Field>
          </Tile>
        )}

        {section === "sensors" && (
          <Tile flex={1} gap={4} padding="30px 34px">
            <Group title={tr("settings.section.sensors")} />
            <Field title={tr("settings.poll")} hint={tr("settings.pollHint")}>
              <Segmented
                value={String(settings.pollMs)}
                onChange={(v) => update({ pollMs: Number(v) })}
                options={[
                  { value: "250", label: "250 ms" },
                  { value: "500", label: "500 ms" },
                  { value: "1000", label: "1 s" },
                  { value: "2000", label: "2 s" },
                ]}
              />
            </Field>
            <Field title={tr("settings.tempUnit")} hint={tr("settings.tempUnitHint")}>
              <Segmented
                value={settings.tempUnit}
                onChange={(v) => update({ tempUnit: v })}
                options={[
                  { value: "c", label: "°C" },
                  { value: "f", label: "°F" },
                ]}
              />
            </Field>
            <Field
              title={tr("settings.weather")}
              hint={tr("settings.weatherHint", { city: settings.weatherCity })}
            >
              <Toggle
                on={settings.weatherEnabled}
                onChange={(v) => update({ weatherEnabled: v })}
                label={tr("settings.weather")}
              />
            </Field>

            <div
              style={{
                marginTop: 18,
                padding: "18px 22px",
                borderRadius: 18,
                background: t?.bridge.elevated
                  ? "rgba(var(--evo-surface-rgb),.04)"
                  : "linear-gradient(180deg,rgba(255,183,71,.12),rgba(var(--evo-surface-rgb),.03))",
                border: t?.bridge.elevated
                  ? "1px solid rgba(var(--evo-surface-rgb),.07)"
                  : "1px solid rgba(255,183,71,.22)",
              }}
            >
              <div
                className="mono"
                style={{
                  fontSize: 12,
                  letterSpacing: ".2em",
                  color: t?.bridge.elevated ? "var(--evo-ink-45)" : "var(--evo-warn-text)",
                  marginBottom: 8,
                }}
              >
                {tr("settings.bridgeTitle")}
              </div>
              <div style={{ fontSize: 15, color: "var(--evo-ink-62)", lineHeight: 1.65 }}>
                {t?.bridge.connected
                  ? tr(
                      t.bridge.elevated
                        ? "settings.bridgeElevated"
                        : "settings.bridgeNotElevated",
                    )
                  : `${tr("settings.bridgeNoAnswer")}${t?.bridge.reason ? `: ${t.bridge.reason}` : "."}`}
              </div>
            </div>
          </Tile>
        )}

        {section === "appearance" && (
          <Tile flex={1} gap={4} padding="30px 34px">
            <Group title={tr("settings.section.appearance")} />
            <Field title={tr("settings.theme")} hint={tr("settings.themeHint")}>
              <Segmented
                value={settings.theme}
                onChange={(v) => update({ theme: v })}
                options={[
                  { value: "dark", label: tr("settings.themeDark") },
                  { value: "light", label: tr("settings.themeLight") },
                ]}
              />
            </Field>
            <Field title={tr("settings.homeLayout")} hint={tr("settings.homeLayoutHint")}>
              <Segmented
                value={settings.homeMode}
                onChange={(v) => update({ homeMode: v })}
                options={[
                  { value: "simple", label: tr("settings.layoutSimple") },
                  { value: "advanced", label: tr("settings.layoutWidgets") },
                ]}
              />
            </Field>
            <Field title={tr("settings.language")} hint={tr("settings.languageHint")}>
              <Segmented<Lang>
                value={settings.language}
                onChange={(v) => update({ language: v })}
                options={LANGUAGES}
              />
            </Field>
          </Tile>
        )}

        {section === "notifications" && (
          <Tile flex={1} gap={4} padding="30px 34px">
            <Group title={tr("settings.section.notifications")} />
            <Field title={tr("settings.notifySound")} hint={tr("settings.notifySoundHint")}>
              <Toggle
                on={settings.notifySound}
                onChange={(v) => update({ notifySound: v })}
                label={tr("settings.notifySound")}
              />
            </Field>
            <Field title={tr("settings.notifyTest")} hint={tr("settings.notifyTestHint")}>
              <Button
                onClick={() =>
                  notify({
                    id: "test",
                    kind: "alert.kind.test",
                    message: "alert.test",
                    tone: "info",
                  })
                }
              >
                {tr("settings.notifyTest")}
              </Button>
            </Field>
            <Field
              title={tr("settings.notifyClear")}
              hint={tr("settings.notifyClearHint", { count: notifications.length })}
            >
              <Button onClick={clearNotifications} disabled={notifications.length === 0}>
                {tr("common.clear")}
              </Button>
            </Field>

            <div
              style={{
                marginTop: 18,
                padding: "18px 22px",
                borderRadius: 18,
                background: "rgba(var(--evo-surface-rgb),.04)",
                border: "1px solid rgba(var(--evo-surface-rgb),.07)",
                fontSize: 15,
                color: "var(--evo-ink-62)",
                lineHeight: 1.65,
              }}
            >
              {tr("settings.notifyNote")}
            </div>
          </Tile>
        )}

        {section === "startup" && (
          <Tile flex={1} gap={4} padding="30px 34px">
            <Group title={tr("settings.section.startup")} />
            <Field title={tr("settings.autostart")} hint={tr("settings.autostartHint")}>
              <Toggle
                on={settings.autostart}
                onChange={(v) => update({ autostart: v })}
                label={tr("settings.autostart")}
              />
            </Field>
            <Field title={tr("settings.quit")} hint={tr("settings.quitHint")}>
              <div
                onClick={() => void quitApp()}
                className="tap btn btn--danger"
                role="button"
                style={{
                  padding: "0 28px",
                  minHeight: 52,
                  borderRadius: 16,
                  fontSize: 16,
                  fontWeight: 500,
                }}
              >
                {tr("settings.quitButton")}
              </div>
            </Field>
          </Tile>
        )}

        {section === "about" && (
          <Tile flex={1} gap={16} padding="30px 34px">
            <Group title={tr("settings.section.about")} />
            <About label={tr("settings.about.version")} value={version} />
            <About label={tr("settings.about.host")} value={t?.host.name ?? "--"} />
            <About label={tr("settings.about.os")} value={t?.host.os ?? "--"} />
            <About label={tr("settings.about.cpu")} value={t?.cpu.brand ?? "--"} />
            <About
              label={tr("settings.about.gpu")}
              value={t?.gpu?.name ?? tr("settings.about.noGpu")}
            />
            <About
              label={tr("settings.about.memory")}
              value={`${Math.round((t?.memory.totalBytes ?? 0) / 1024 ** 3)} GB`}
            />
            <About label={tr("settings.about.volumes")} value={String(t?.disks.length ?? 0)} />
            <About
              label={tr("settings.about.uptime")}
              value={f.uptime(t?.host.uptimeSec ?? 0)}
            />
          </Tile>
        )}
      </div>
    </ScreenFrame>
  );
}

function Group({ title }: { title: string }) {
  return (
    <div style={{ fontSize: 30, fontWeight: 500, marginBottom: 18 }}>{title}</div>
  );
}

/** Botao neutro das configuracoes, no mesmo alvo de toque dos demais. */
function Button({
  children,
  onClick,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div
      onClick={disabled ? undefined : onClick}
      // Desligado perde o `.tap` e so ele: a superficie continua, senao o
      // botao desapareceria da tela em vez de parecer indisponivel.
      className={`${disabled ? "" : "tap "}btn btn--on`}
      role="button"
      aria-disabled={disabled}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 28px",
        minWidth: 132,
        minHeight: 52,
        borderRadius: 16,
        fontSize: 16,
        fontWeight: 500,
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {children}
    </div>
  );
}

function Field({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 24,
        padding: "18px 0",
        borderTop: "1px solid rgba(var(--evo-surface-rgb),.06)",
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 19, fontWeight: 500 }}>{title}</div>
        <div style={{ fontSize: 14.5, color: "var(--evo-ink-50)", marginTop: 4 }}>{hint}</div>
      </div>
      <div style={{ flex: "none" }}>{children}</div>
    </div>
  );
}

function About({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="mono"
      style={{
        display: "flex",
        justifyContent: "space-between",
        fontSize: 15,
        paddingBottom: 12,
        borderBottom: "1px solid rgba(var(--evo-surface-rgb),.06)",
      }}
    >
      <span style={{ color: "var(--evo-ink-55)" }}>{label}</span>
      <span
        style={{
          maxWidth: 620,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {value}
      </span>
    </div>
  );
}
