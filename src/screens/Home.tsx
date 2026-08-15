import type { ReactNode } from "react";
import { AlbumArt } from "../components/AlbumArt";
import { Aurora } from "../components/Aurora";
import { Bars } from "../components/Chart";
import { Equalizer, NextIcon, PauseIcon, PlayIcon, PrevIcon } from "../components/Icons";
import { Marquee } from "../components/Marquee";
import { Orb, SphereGauge } from "../components/Orb";
import { Seekbar } from "../components/Seekbar";
import { ModeToggle, StatusBar } from "../components/StatusBar";
import { cpuFan, diskTone, hottest, memPct, systemDisk, usedPct, vramPct } from "../lib/derive";
import * as f from "../lib/format";
import { useT, weatherKey } from "../lib/i18n";
import { useTrackTime } from "../lib/nowplaying";
import { useClock, useEvo } from "../lib/store";
import { useWeather } from "../lib/weather";

export function Home() {
  const { settings } = useEvo();
  return settings.homeMode === "advanced" ? <HomeAdvanced /> : <HomeSimple />;
}

/* ------------------------------------------------------------------ *
 * Modo Simple: tres orbes e as leituras que valem o olhar de canto.
 * ------------------------------------------------------------------ */

function HomeSimple() {
  const { telemetry: t, settings, update, media } = useEvo();
  const { t: tr, lang } = useT();
  const now = useClock();
  const { weather } = useWeather(settings.weatherEnabled, settings.weatherLat, settings.weatherLon);

  const unit = settings.tempUnit;
  const hot = hottest(t);
  const sys = systemDisk(t);
  const fan = cpuFan(t);
  const mem = memPct(t);
  const simpleTime = useTrackTime(media);

  const net = f.ratePair(t?.network.upBps ?? 0, t?.network.downBps ?? 0);
  const items: ReactNode[] = [`↑ ${net.up} ↓ ${net.down} ${net.unit}`];
  if (weather) {
    items.push(`${Math.round(weather.tempC)}° ${tr(weatherKey(weather.kind)).toUpperCase()}`);
  }
  items.push(`${tr("home.uptimeShort")} ${f.uptime(t?.host.uptimeSec ?? 0)}`);
  if (hot) {
    items.push(
      <span style={{ color: hot.tempC >= 80 ? "var(--evo-warn-text)" : "var(--evo-cpu-text)" }}>
        {hot.label} {f.tempFull(hot.tempC, unit, false)}
      </span>,
    );
  }

  return (
    <>
      <div className="evo-bg evo-bg--simple" />
      <Aurora />
      <div className="evo-dots" />
      <div className="evo-horizon" />

      <StatusBar
        absolute
        subtitle={`${t?.host.name ?? "..."} · ${tr(t?.bridge.connected ? "home.connected" : "home.noBridge")}`}
        items={items}
        trailing={
          <ModeToggle active={false} onClick={() => update({ homeMode: "advanced" })} />
        }
      />

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 92,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
          animation: "evo-drop-in 420ms cubic-bezier(0.22, 0.9, 0.26, 1) both",
        }}
      >
        <div
          style={{
            fontSize: 108,
            fontWeight: 200,
            letterSpacing: "-.035em",
            lineHeight: 1,
            textShadow: "0 10px 46px rgba(90,160,255,.4)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {f.clockHHMM(now)}
        </div>
        <div
          className="mono"
          style={{ fontSize: 16, letterSpacing: ".44em", color: "rgba(var(--evo-ink-rgb),.48)" }}
        >
          {f.dateCompact(now, lang)}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 284,
          display: "flex",
          justifyContent: "center",
          gap: 104,
        }}
      >
        <Orb
          appearDelay={40}
          tone="cpu"
          kicker="CPU"
          value={t?.cpu.usage ?? null}
          sub={
            t
              ? `${f.tempFull(t.cpu.tempC, unit, false)} · ${t.cpu.clockGhz ? `${f.num(t.cpu.clockGhz, 2)} GHz` : "-- GHz"}`
              : "--"
          }
          caption={tr("home.orb.cpu")}
        />
        <Orb
          appearDelay={120}
          tone="gpu"
          kicker="GPU"
          value={t?.gpu?.usage ?? null}
          sub={
            t?.gpu
              ? `${f.tempFull(t.gpu.tempC, unit, false)} · ${f.num((t.gpu.vramUsedMb ?? 0) / 1024, 1)}/${Math.round((t.gpu.vramTotalMb ?? 0) / 1024)} GB`
              : "--"
          }
          caption={tr("home.orb.gpu")}
        />
        <Orb
          appearDelay={200}
          tone="mem"
          kicker={tr("home.orb.memKicker")}
          value={mem}
          sub={
            t
              ? `${f.num(t.memory.usedBytes / 1024 ** 3, 1)} / ${Math.round(t.memory.totalBytes / 1024 ** 3)} GB`
              : "--"
          }
          caption={tr("home.orb.mem")}
        />
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 706,
          display: "flex",
          justifyContent: "center",
          gap: 16,
          animation: "evo-rise-in 460ms cubic-bezier(0.22, 0.9, 0.26, 1) 260ms both",
        }}
      >
        <Chip
          label={tr("home.chip.cpuPower")}
          value={t?.cpu.powerW ? `${Math.round(t.cpu.powerW)} W` : "--"}
        />
        <Chip label={tr("home.chip.cpuFan")} value={fan ? `${Math.round(fan)} RPM` : "--"} />
        <Chip
          label={sys ? `${sys.mount} ${tr("home.chip.system")}` : tr("home.chip.system")}
          value={sys ? `${f.bytes(sys.freeBytes, 0)} ${tr("home.chip.free")}` : "--"}
        />
        <Chip
          label={tr("home.chip.hottest")}
          value={hot ? `${hot.label} ${f.tempFull(hot.tempC, unit, false)}` : "--"}
          warn={!!hot && hot.tempC >= 80}
        />
        <Chip
          label={tr("home.chip.gpuPower")}
          value={t?.gpu?.powerW ? `${Math.round(t.gpu.powerW)} W` : "--"}
        />
      </div>

      {media?.active && (
        // Wrapper proprio para a entrada: o pill centraliza por flex, nao por
        // translate, senao a animacao (que anima translate) o desalinharia.
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 820,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
            animation: "evo-rise-in 460ms cubic-bezier(0.22, 0.9, 0.26, 1) 340ms both",
          }}
        >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 24,
            padding: "14px 22px 14px 14px",
            borderRadius: 22,
            background: "var(--evo-glass)",
            border: "1px solid rgba(var(--evo-surface-rgb),.1)",
            pointerEvents: "auto",
          }}
        >
          <AlbumArt src={media.art} size={56} radius={14} stripe={12} />
          <div style={{ display: "flex", flexDirection: "column", gap: 3, maxWidth: 420 }}>
            <div
              style={{
                fontSize: 16,
                fontWeight: 500,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {media.title}
            </div>
            <div
              className="mono"
              style={{ fontSize: 12.5, letterSpacing: ".14em", color: "var(--evo-ink-50)" }}
            >
              {[media.artist, media.source].filter(Boolean).join(" · ").toUpperCase()}
            </div>
          </div>
          <div style={{ width: 1, height: 40, background: "rgba(var(--evo-surface-rgb),.14)" }} />
          <div className="mono" style={{ fontSize: 14, color: "var(--evo-ink-55)" }}>
            {/* Navegador costuma nao publicar a linha do tempo no SMTC;
                um cronometro zerado parece defeito. */}
            {simpleTime.known
              ? `${f.mmss(simpleTime.position)} / ${f.mmss(simpleTime.duration)}`
              : tr(media.playing ? "player.playing" : "player.paused")}
          </div>
        </div>
        </div>
      )}
    </>
  );
}

function Chip({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 5,
        padding: "15px 26px",
        borderRadius: 20,
        background: warn
          ? "linear-gradient(180deg,rgba(255,183,71,.16),rgba(255,183,71,.05))"
          : "var(--evo-glass)",
        border: warn ? "1px solid rgba(255,183,71,.26)" : "1px solid rgba(var(--evo-surface-rgb),.1)",
        boxShadow: warn
          ? "inset 0 1px 0 rgba(var(--evo-surface-rgb),.14)"
          : "inset 0 1px 0 rgba(var(--evo-surface-rgb),.16)",
      }}
    >
      <div
        className="mono"
        style={{
          fontSize: 11,
          letterSpacing: ".24em",
          color: warn ? "var(--evo-warn-text)" : "var(--evo-ink-45)",
        }}
      >
        {label}
      </div>
      <div
        className="mono"
        style={{ fontSize: 24, fontWeight: 500, color: warn ? "var(--evo-warn-text)" : undefined }}
      >
        {value}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Modo Advanced: grade de widgets.
 * ------------------------------------------------------------------ */

function HomeAdvanced() {
  const { telemetry: t, settings, update, media, history, controlMedia, seekMedia } = useEvo();
  const { t: tr, lang } = useT();
  const now = useClock();
  const { weather } = useWeather(settings.weatherEnabled, settings.weatherLat, settings.weatherLon);

  const unit = settings.tempUnit;
  const hot = hottest(t);
  const mem = memPct(t);
  const vram = vramPct(t);
  const time = useTrackTime(media);

  return (
    <>
      <div className="evo-bg evo-bg--grid" />
      <Aurora />
      <div className="evo-mesh" />

      <div
        style={{
          position: "relative",
          height: 1080,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <StatusBar
          subtitle={tr("home.advanced")}
          items={[
            (() => {
              const n = f.ratePair(t?.network.upBps ?? 0, t?.network.downBps ?? 0);
              return `↑ ${n.up} ↓ ${n.down} ${n.unit}`;
            })(),
            hot ? (
              <span style={{ color: hot.tempC >= 80 ? "var(--evo-warn-text)" : undefined }}>
                {hot.label} {f.tempFull(hot.tempC, unit, false)}
              </span>
            ) : (
              "--"
            ),
            f.clockHHMM(now),
          ]}
          trailing={<ModeToggle active onClick={() => update({ homeMode: "simple" })} />}
        />

        <div
          className="evo-frame-body"
          style={{
            position: "relative",
            flex: 1,
            display: "flex",
            gap: 24,
            padding: "8px 40px 128px",
            minHeight: 0,
          }}
        >
          {/* Coluna esquerda: relogio, clima, processos */}
          <div style={{ flex: "0 0 540px", display: "flex", flexDirection: "column", gap: 24 }}>
            <Panel flex={1.25} padding="32px 36px" justify="center" gap={8}>
              <div
                style={{
                  fontSize: 118,
                  fontWeight: 200,
                  lineHeight: 1,
                  letterSpacing: "-.04em",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {f.clockHHMM(now)}
              </div>
              <div
                className="mono"
                style={{ fontSize: 17, letterSpacing: ".34em", color: "var(--evo-ink-50)" }}
              >
                {f.dateLong(now, lang)}
              </div>
              <div style={{ height: 1, background: "rgba(var(--evo-surface-rgb),.1)", margin: "14px 0 4px" }} />
              <div
                className="mono"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 15,
                  color: "var(--evo-ink-62)",
                }}
              >
                <span>
                  {tr("common.uptime")} {f.uptime(t?.host.uptimeSec ?? 0)}
                </span>
                <span>
                  {tr("home.week")} {f.isoWeek(now)}
                </span>
              </div>
            </Panel>

            <Panel flex={1} padding="26px 32px" justify="space-between">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontSize: 56, fontWeight: 200, lineHeight: 1 }}>
                    {weather ? `${Math.round(weather.tempC)}°` : "--"}
                  </div>
                  <div style={{ fontSize: 17, color: "var(--evo-ink-60)", marginTop: 6 }}>
                    {weather
                      ? `${tr(weatherKey(weather.kind))} · ${settings.weatherCity}`
                      : tr(
                          settings.weatherEnabled
                            ? "home.weatherNoAnswer"
                            : "home.weatherOff",
                        )}
                  </div>
                </div>
                <div
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: "50%",
                    background:
                      "radial-gradient(circle at 36% 30%,rgba(255,255,255,.4),rgba(255,206,133,.5) 45%,rgba(255,183,71,.25))",
                    boxShadow: "0 0 34px rgba(255,183,71,.35)",
                  }}
                />
              </div>
              <div
                className="mono"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 14,
                  color: "var(--evo-ink-55)",
                }}
              >
                {(weather?.hourly ?? []).map((h) => (
                  <span key={h.hour}>
                    {f.pad2(h.hour)}h {Math.round(h.tempC)}°
                  </span>
                ))}
              </div>
            </Panel>

            {/* O mockup traz agenda aqui; sem fonte de calendario, o espaco
                mostra os processos que estao puxando a maquina. */}
            <Panel flex={0.92} padding="24px 32px" gap={14}>
              <div className="label">{tr("home.topProcesses")}</div>
              {(t?.processes ?? []).slice(0, 2).map((p, i) => (
                <div key={p.pid} style={{ display: "flex", alignItems: "center", gap: 16, opacity: i === 0 ? 1 : 0.6 }}>
                  <div
                    style={{
                      width: 4,
                      height: 34,
                      borderRadius: 2,
                      background: i === 0 ? "#5ab0ff" : "rgba(var(--evo-surface-rgb),.3)",
                    }}
                  />
                  <div>
                    <div style={{ fontSize: 19, fontWeight: 500 }}>{f.procName(p.name)}</div>
                    <div className="mono" style={{ fontSize: 14, color: "var(--evo-ink-50)" }}>
                      {f.num(p.cpu, 1)} % CPU · {f.bytes(p.memBytes, 1)}
                    </div>
                  </div>
                </div>
              ))}
            </Panel>
          </div>

          {/* Coluna central: player e os dois cartoes de carga */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
            <div
              className="glass"
              style={{
                flex: 1.35,
                background: "linear-gradient(150deg,rgba(90,176,255,.2),rgba(var(--evo-surface-rgb),.04) 60%)",
                border: "1px solid rgba(var(--evo-surface-rgb),.12)",
                boxShadow: "inset 0 1px 0 rgba(var(--evo-surface-rgb),.18),0 24px 48px rgba(0,0,0,.38)",
                padding: 32,
                display: "flex",
                gap: 32,
                alignItems: "center",
                minHeight: 0,
              }}
            >
              <AlbumArt
                src={media?.art ?? null}
                size={236}
                radius={22}
                stripe={20}
                fit="contain"
                shadow="0 22px 44px rgba(0,0,0,.45)"
              >
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    letterSpacing: ".2em",
                    color: "var(--evo-ink-55)",
                    paddingBottom: 14,
                  }}
                >
                  {tr("home.albumArt")}
                </div>
              </AlbumArt>

              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
                <div className="label" style={{ letterSpacing: ".26em" }}>
                  {media?.active
                    ? `${tr("home.nowPlaying")} · ${media.source}`
                    : tr("home.nowPlaying")}
                </div>
                <div>
                  <Marquee
                    text={media?.active ? media.title : tr("player.nothing")}
                    style={{
                      fontSize: 42,
                      fontWeight: 500,
                      letterSpacing: "-.015em",
                      lineHeight: 1.15,
                    }}
                  />
                  <Marquee
                    text={
                      media?.active
                        ? [media.artist, media.album].filter(Boolean).join(" · ")
                        : tr("home.openPlayer")
                    }
                    style={{ fontSize: 21, color: "var(--evo-ink-60)", marginTop: 4 }}
                  />
                </div>

                <Seekbar
                  position={time.position}
                  duration={time.duration}
                  known={time.known}
                  canSeek={media?.canSeek ?? false}
                  onSeek={seekMedia}
                  fontSize={14}
                  gap={14}
                  height={6}
                  thumb={16}
                />

                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <TransportButton
                    onClick={() => controlMedia("previous")}
                    label={tr("player.previous")}
                  >
                    <PrevIcon size={11} />
                  </TransportButton>

                  <div
                    onClick={() => controlMedia("playpause")}
                    className="tap btn btn--circle btn--accent"
                    role="button"
                    aria-label={tr(media?.playing ? "player.pause" : "player.play")}
                    style={{ width: 66, height: 66, minWidth: 66 }}
                  >
                    {media?.playing ? (
                      <PauseIcon />
                    ) : (
                      <PlayIcon size={16} color="#04102e" nudge={4} />
                    )}
                  </div>

                  <TransportButton
                    onClick={() => controlMedia("next")}
                    label={tr("player.next")}
                  >
                    <NextIcon size={11} />
                  </TransportButton>

                  <div style={{ flex: 1, display: "flex", justifyContent: "flex-end" }}>
                    <Equalizer
                      bars={6}
                      width={4}
                      height={38}
                      gap={4}
                      color="rgba(140,190,255,.65)"
                      playing={media?.playing ?? false}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div style={{ flex: 1, display: "flex", gap: 24, minHeight: 0 }}>
              <Panel flex={1} padding="26px 30px" justify="space-between">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <div className="label">{tr("home.processor")}</div>
                  <div className="mono" style={{ fontSize: 14, color: "var(--evo-cpu-text)" }}>
                    {f.tempFull(t?.cpu.tempC, unit)}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
                  <div style={{ fontSize: 66, fontWeight: 200, lineHeight: 1 }}>
                    {t ? Math.round(t.cpu.usage) : "--"}
                    <span style={{ fontSize: 26, opacity: 0.5 }}>%</span>
                  </div>
                  <div
                    className="mono"
                    style={{ fontSize: 14, color: "var(--evo-ink-50)", paddingBottom: 10 }}
                  >
                    {t?.cpu.clockGhz ? `${f.num(t.cpu.clockGhz, 2)} GHz · ` : ""}
                    {t?.cpu.logical ?? "--"}T
                  </div>
                </div>
                <Bars
                  values={t?.cpu.cores ?? []}
                  color="rgba(90,176,255,.75)"
                  hotColor="#ffb347"
                  height={44}
                />
              </Panel>

              <Panel
                flex={1}
                padding="26px 30px"
                justify="space-between"
                tone="warn"
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <div className="label" style={{ color: "var(--evo-warn-text)" }}>
                    {tr("home.graphics")}
                  </div>
                  <div className="mono" style={{ fontSize: 14, color: "var(--evo-warn-text)" }}>
                    {f.tempFull(t?.gpu?.tempC, unit)}
                    {t?.gpu?.powerW ? ` · ${Math.round(t.gpu.powerW)} W` : ""}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
                  <div style={{ fontSize: 66, fontWeight: 200, lineHeight: 1 }}>
                    {t?.gpu?.usage != null ? Math.round(t.gpu.usage) : "--"}
                    <span style={{ fontSize: 26, opacity: 0.5 }}>%</span>
                  </div>
                  <div
                    className="mono"
                    style={{ fontSize: 14, color: "var(--evo-ink-50)", paddingBottom: 10 }}
                  >
                    {t?.gpu?.clockMhz ? `${Math.round(t.gpu.clockMhz)} MHz · ` : ""}
                    VRAM {f.num((t?.gpu?.vramUsedMb ?? 0) / 1024, 1)}/
                    {Math.round((t?.gpu?.vramTotalMb ?? 0) / 1024)}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <Meter value={t?.gpu?.usage ?? 0} fill="linear-gradient(90deg,#ffb347,#ff8f5d)" />
                  <Meter value={vram ?? 0} fill="rgba(var(--evo-surface-rgb),.35)" />
                </div>
              </Panel>
            </div>
          </div>

          {/* Coluna direita: memoria, discos, rede */}
          <div style={{ flex: "0 0 400px", display: "flex", flexDirection: "column", gap: 24 }}>
            <Panel flex={1.08} padding="22px 26px" radius={26} row gap={22} align="center">
              <SphereGauge tone="mem" value={mem} size={112}>
                <span
                  className="mono"
                  style={{ position: "relative", fontSize: 23, fontWeight: 500 }}
                >
                  {mem !== null ? `${Math.round(mem)}%` : "--"}
                </span>
              </SphereGauge>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="label" style={{ letterSpacing: ".24em" }}>
                  {tr("home.memory")}
                </div>
                <div style={{ fontSize: 30, fontWeight: 300 }}>
                  {f.num((t?.memory.usedBytes ?? 0) / 1024 ** 3, 1)}{" "}
                  <span style={{ fontSize: 17, opacity: 0.55 }}>
                    / {Math.round((t?.memory.totalBytes ?? 0) / 1024 ** 3)} GB
                  </span>
                </div>
                <div className="mono" style={{ fontSize: 13, color: "var(--evo-ink-50)" }}>
                  SWAP {f.bytes(t?.memory.swapUsedBytes ?? 0, 1)}
                </div>
              </div>
            </Panel>

            <Panel flex={1.18} padding="22px 26px" radius={26} justify="space-between">
              <div className="label" style={{ letterSpacing: ".24em" }}>
                {tr("home.drives")}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {(t?.disks ?? []).slice(0, 3).map((d) => {
                  const nearlyFull = usedPct(d) >= 92;
                  return (
                    <div key={d.mount}>
                      <div
                        className="mono"
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 13.5,
                          marginBottom: 5,
                        }}
                      >
                        <span>{d.mount}</span>
                        <span style={{ color: nearlyFull ? "var(--evo-warn-text)" : "var(--evo-ink-55)" }}>
                          {f.bytes(d.freeBytes, 0)} / {f.bytes(d.totalBytes, 0)}
                        </span>
                      </div>
                      <Meter value={usedPct(d)} fill={diskTone(d)} height={7} />
                    </div>
                  );
                })}
              </div>
            </Panel>

            <Panel flex={1} padding="22px 26px" radius={26} justify="space-between">
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div className="label" style={{ letterSpacing: ".24em" }}>
                  {tr("home.network")}
                </div>
                <div className="mono" style={{ fontSize: 12, color: "var(--evo-ink-45)" }}>
                  {f.rate(t?.network.downBps ?? 0)}
                </div>
              </div>
              <Bars
                values={history.netDown.slice(-24)}
                max={Math.max(1, ...history.netDown) * 1.1}
                color="rgba(90,176,255,.5)"
                height={52}
                gap={2}
                radius={1}
              />
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Auxiliares locais
 * ------------------------------------------------------------------ */

function Panel({
  children,
  flex,
  padding,
  gap,
  justify,
  align,
  radius = 28,
  row = false,
  tone,
}: {
  children: ReactNode;
  flex?: number;
  padding?: string | number;
  gap?: number;
  justify?: string;
  align?: string;
  radius?: number;
  row?: boolean;
  tone?: "warn";
}) {
  return (
    <div
      style={{
        flex,
        borderRadius: radius,
        padding,
        gap,
        display: "flex",
        flexDirection: row ? "row" : "column",
        justifyContent: justify,
        alignItems: align,
        minHeight: 0,
        minWidth: 0,
        background:
          tone === "warn"
            ? "linear-gradient(180deg,rgba(255,183,71,.12),rgba(var(--evo-surface-rgb),.03))"
            : "var(--evo-glass)",
        border:
          tone === "warn"
            ? "1px solid rgba(255,183,71,.22)"
            : "1px solid rgba(var(--evo-surface-rgb),.1)",
        boxShadow:
          tone === "warn"
            ? "inset 0 1px 0 rgba(var(--evo-surface-rgb),.14),0 24px 48px rgba(0,0,0,.35)"
            : "inset 0 1px 0 rgba(var(--evo-surface-rgb),.16),0 24px 48px rgba(0,0,0,.35)",
      }}
    >
      {children}
    </div>
  );
}

function Meter({
  value,
  fill,
  height = 8,
}: {
  value: number;
  fill: string;
  height?: number;
}) {
  return (
    <div
      style={{
        height,
        borderRadius: height / 2,
        background: "rgba(var(--evo-surface-rgb),.1)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: `${Math.max(0, Math.min(100, value))}%`,
          borderRadius: height / 2,
          background: fill,
          transition: "width 400ms ease-out",
        }}
      />
    </div>
  );
}

function TransportButton({
  children,
  onClick,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  label: string;
}) {
  return (
    <div
      onClick={onClick}
      className="tap btn btn--circle"
      role="button"
      aria-label={label}
      style={{ width: 52, height: 52 }}
    >
      {children}
    </div>
  );
}
