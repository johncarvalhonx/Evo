import { LineChart } from "../components/Chart";
import { SphereGauge } from "../components/Orb";
import { ScreenFrame, Tile } from "../components/ScreenFrame";
import { cpuFan, memPct, vramPct } from "../lib/derive";
import * as f from "../lib/format";
import { useT } from "../lib/i18n";
import { useClock, useEvo } from "../lib/store";

export function Monitor() {
  const { telemetry: t, settings, history } = useEvo();
  const { t: tr } = useT();
  const now = useClock();
  const unit = settings.tempUnit;
  const capacity = Math.max(30, Math.round(60000 / settings.pollMs));

  const sections = [
    { label: tr("monitor.section.processor"), value: t ? `${Math.round(t.cpu.usage)}%` : "--" },
    {
      label: tr("monitor.section.graphics"),
      value: t?.gpu?.usage != null ? `${Math.round(t.gpu.usage)}%` : "--",
    },
    {
      label: tr("monitor.section.memory"),
      value: memPct(t) !== null ? `${Math.round(memPct(t) as number)}%` : "--",
    },
    { label: tr("monitor.section.storage"), value: String(t?.disks.length ?? 0) },
    {
      label: tr("monitor.section.network"),
      // Sem a unidade, "1.0" nao diz se sao KB/s ou MB/s.
      value: `${f.rateValue(t?.network.downBps ?? 0).value} ${f.rateValue(t?.network.downBps ?? 0).unit.replace("/s", "")}`,
    },
    { label: tr("monitor.section.cooling"), value: String(t?.fans.length ?? 0) },
    {
      label: tr("monitor.section.power"),
      value: t?.cpu.powerW ? `${Math.round(t.cpu.powerW)}W` : "--",
    },
  ];

  return (
    <ScreenFrame
      subtitle={tr("monitor.subtitle")}
      items={[
        `${tr("monitor.poll")} ${settings.pollMs} ms`,
        t?.gpu?.tempC != null ? `GPU ${f.tempFull(t.gpu.tempC, unit, false)}` : "GPU --",
        f.clockHHMM(now),
      ]}
    >
      {/* Indice das secoes */}
      <div style={{ flex: "0 0 214px", display: "flex", flexDirection: "column", gap: 8 }}>
        {sections.map((s, i) => (
          <div
            key={s.label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "0 18px",
              minHeight: 52,
              borderRadius: 16,
              background: i === 0 ? "rgba(90,176,255,.16)" : "rgba(var(--evo-surface-rgb),.04)",
              border:
                i === 0
                  ? "1px solid rgba(140,190,255,.3)"
                  : "1px solid rgba(var(--evo-surface-rgb),.06)",
            }}
          >
            <span style={{ fontSize: 16, fontWeight: 500 }}>{s.label}</span>
            <span className="mono" style={{ fontSize: 14, color: "var(--evo-ink-55)" }}>
              {s.value}
            </span>
          </div>
        ))}

        <div style={{ flex: 1 }} />

        <div
          className="mono"
          style={{
            fontSize: 12,
            letterSpacing: ".14em",
            color: t?.bridge.connected ? "var(--evo-ink-45)" : "var(--evo-warn-text)",
            lineHeight: 1.7,
            paddingLeft: 4,
          }}
        >
          <div>{tr(t?.bridge.connected ? "monitor.sensorsOk" : "monitor.bridgeOff")}</div>
          <div>
            {tr("monitor.lastScan")} {f.clockHHMMSS(now)}
          </div>
          {t && !t.bridge.elevated && (
            <div style={{ color: "var(--evo-warn-text)" }}>{tr("monitor.needsAdmin")}</div>
          )}
        </div>
      </div>

      {/* Coluna central */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
        <Tile flex={1} gap={16}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontSize: 26, fontWeight: 500 }}>
              {tr("monitor.section.processor")}
            </div>
            <div className="mono" style={{ fontSize: 13, color: "var(--evo-ink-50)" }}>
              {t?.cpu.brand ?? "--"}
            </div>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            <Stat label={tr("monitor.stat.temp")} value={f.tempFull(t?.cpu.tempC, unit)} />
            <Stat
              label={tr("monitor.stat.power")}
              value={t?.cpu.powerW ? `${Math.round(t.cpu.powerW)} W` : "--"}
            />
            <Stat
              label={tr("monitor.stat.clock")}
              value={t?.cpu.clockGhz ? `${f.num(t.cpu.clockGhz, 2)} GHz` : "--"}
            />
            <Stat
              label={tr("monitor.stat.fan")}
              value={cpuFan(t) ? `${Math.round(cpuFan(t) as number)} RPM` : "--"}
            />
          </div>
        </Tile>

        <Tile flex={1.35} gap={14}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div className="label">{tr("monitor.chart")}</div>
            <div className="mono" style={{ fontSize: 12, color: "var(--evo-ink-42)" }}>
              100 / 75 / 50 / 25 / 0
            </div>
          </div>
          <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
            <LineChart
              width={880}
              height={200}
              max={100}
              gridLines={5}
              capacity={capacity}
              series={[
                {
                  points: history.cpuLoad,
                  color: "#5ab0ff",
                  fill: "rgba(90,176,255,.14)",
                  width: 2.5,
                },
                { points: history.cpuTemp, color: "#ffb347", width: 2, dashed: true },
              ]}
            />
          </div>
          <div style={{ display: "flex", gap: 24 }}>
            <Legend color="#5ab0ff" label={tr("monitor.legend.load")} />
            <Legend
              color="#ffb347"
              label={`${tr("monitor.legend.temp")} ${f.tempUnitLabel(unit)}`}
              dashed
            />
          </div>
        </Tile>

        <Tile flex={1.15} gap={16}>
          <div className="label">{tr("monitor.perCore")}</div>
          <div
            style={{
              flex: 1,
              display: "grid",
              gridTemplateColumns: `repeat(${Math.max(1, t?.cpu.cores.length ?? 16)},1fr)`,
              gap: 10,
              alignItems: "end",
              minHeight: 0,
            }}
          >
            {(t?.cpu.cores ?? []).map((v, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                  height: "100%",
                  justifyContent: "flex-end",
                }}
              >
                <div className="mono" style={{ fontSize: 12, color: "var(--evo-ink-55)" }}>
                  {Math.round(v)}
                </div>
                <div
                  style={{
                    width: "100%",
                    height: `${Math.max(2, Math.min(100, v))}%`,
                    borderRadius: 4,
                    background: v >= 85 ? "#ffb347" : "rgba(90,176,255,.75)",
                    transition: "height 380ms ease-out, background 300ms linear",
                  }}
                />
              </div>
            ))}
          </div>
          <div
            className="mono"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 11,
              letterSpacing: ".16em",
              color: "var(--evo-ink-42)",
            }}
          >
            <span>{tr("monitor.core")} 0</span>
            <span>
              {tr("monitor.core")} {Math.max(0, (t?.cpu.cores.length ?? 1) - 1)}
            </span>
          </div>
        </Tile>
      </div>

      {/* Coluna direita */}
      <div style={{ flex: "0 0 392px", display: "flex", flexDirection: "column", gap: 22 }}>
        <Tile flex={0.9} gap={16} style={{ justifyContent: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            {/* Mesmo medidor dos orbes da Home, so que em 124px. O arco segue
                o tom da GPU e vira laranja sozinho acima de 90% de uso: o
                laranja fixo de antes competia com a temperatura ao lado, que e
                quem de fato usa essa cor para dizer "quente". */}
            <SphereGauge tone="gpu" value={t?.gpu?.usage ?? null} size={124}>
              <div
                className="mono"
                style={{ position: "relative", fontSize: 24, fontWeight: 500 }}
              >
                {t?.gpu?.usage != null ? `${Math.round(t.gpu.usage)}%` : "--"}
              </div>
              <div
                className="mono"
                style={{ position: "relative", fontSize: 13, color: "var(--evo-warn-text)" }}
              >
                {f.tempFull(t?.gpu?.tempC, unit, false)}
              </div>
            </SphereGauge>
            <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
              <div className="label" style={{ letterSpacing: ".24em" }}>
                {tr("monitor.graphics")}
              </div>
              <div
                style={{
                  fontSize: 17,
                  fontWeight: 500,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 210,
                }}
              >
                {t?.gpu?.name ?? tr("monitor.noGpu")}
              </div>
              <div className="mono" style={{ fontSize: 13, color: "var(--evo-ink-50)" }}>
                {t?.gpu?.clockMhz ? `${Math.round(t.gpu.clockMhz)} MHz` : "-- MHz"}
              </div>
              <div className="mono" style={{ fontSize: 13, color: "var(--evo-ink-50)" }}>
                VRAM {f.num((t?.gpu?.vramUsedMb ?? 0) / 1024, 1)} /{" "}
                {Math.round((t?.gpu?.vramTotalMb ?? 0) / 1024)} GB
                {vramPct(t) !== null ? ` · ${Math.round(vramPct(t) as number)}%` : ""}
              </div>
              <div className="mono" style={{ fontSize: 13, color: "var(--evo-warn-text)" }}>
                {t?.gpu?.powerW ? `${Math.round(t.gpu.powerW)} W` : "-- W"}
                {t?.gpu?.hotspotC != null
                  ? ` · HOTSPOT ${f.tempFull(t.gpu.hotspotC, unit, false)}`
                  : ""}
              </div>
            </div>
          </div>
        </Tile>

        <Tile flex={1.5} gap={14}>
          <div className="label">{tr("monitor.allSensors")}</div>
          <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", gap: 9 }}>
            {(t?.sensors ?? []).length === 0 && (
              <div className="mono" style={{ fontSize: 13, color: "var(--evo-warn-text)" }}>
                {tr(t?.bridge.connected ? "monitor.noSensors" : "monitor.bridgeUnavailable")}
              </div>
            )}
            {(t?.sensors ?? []).slice(0, 12).map((s) => (
              <div
                key={s.name}
                className="mono"
                style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}
              >
                <span style={{ color: "var(--evo-ink-62)" }}>{s.name}</span>
                <span style={{ color: s.value >= 80 ? "var(--evo-warn-text)" : "var(--evo-ink)" }}>
                  {f.tempFull(s.value, unit)}
                </span>
              </div>
            ))}
          </div>
        </Tile>

        <Tile flex={1} gap={14}>
          <div className="label">{tr("monitor.topProcesses")}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {(t?.processes ?? []).slice(0, 5).map((p) => (
              <div
                key={p.pid}
                className="mono"
                style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}
              >
                <span
                  style={{
                    color: "var(--evo-ink-62)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: 220,
                  }}
                >
                  {f.procName(p.name)}
                </span>
                <span>{f.num(p.cpu, 1)} %</span>
              </div>
            ))}
          </div>
        </Tile>
      </div>
    </ScreenFrame>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        flex: 1,
        padding: "12px 16px",
        borderRadius: 16,
        background: "rgba(var(--evo-surface-rgb),.05)",
        border: "1px solid rgba(var(--evo-surface-rgb),.07)",
        display: "flex",
        flexDirection: "column",
        gap: 5,
      }}
    >
      <div
        className="mono"
        style={{ fontSize: 11, letterSpacing: ".22em", color: "var(--evo-ink-45)" }}
      >
        {label}
      </div>
      <div className="mono" style={{ fontSize: 22, fontWeight: 500 }}>
        {value}
      </div>
    </div>
  );
}

function Legend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div
        style={{
          width: 18,
          height: 2,
          background: dashed
            ? `repeating-linear-gradient(90deg,${color} 0 5px,transparent 5px 10px)`
            : color,
        }}
      />
      <span
        className="mono"
        style={{ fontSize: 11, letterSpacing: ".16em", color: "var(--evo-ink-45)" }}
      >
        {label}
      </span>
    </div>
  );
}
