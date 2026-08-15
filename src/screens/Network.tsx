import { LineChart } from "../components/Chart";
import { ScreenFrame, Tile } from "../components/ScreenFrame";
import * as f from "../lib/format";
import { useT } from "../lib/i18n";
import { useClock, useEvo } from "../lib/store";

export function Network() {
  const { telemetry: t, history, settings } = useEvo();
  const { t: tr } = useT();
  const now = useClock();
  const capacity = Math.max(30, Math.round(60000 / settings.pollMs));

  const down = f.rateValue(t?.network.downBps ?? 0);
  const up = f.rateValue(t?.network.upBps ?? 0);
  const peak = Math.max(1, ...history.netDown, ...history.netUp);

  return (
    <ScreenFrame
      subtitle={tr("network.subtitle")}
      background="radial-gradient(1100px 700px at 20% -12%,rgba(79,214,230,.22),transparent 62%),var(--evo-bg-grid)"
      items={[t?.network.adapter ?? "--", f.clockHHMM(now)]}
    >
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
        <div style={{ display: "flex", gap: 22 }}>
          <Big
            label={tr("network.download")}
            value={down.value}
            unit={down.unit}
            color="var(--evo-cpu-text)"
          />
          <Big
            label={tr("network.upload")}
            value={up.value}
            unit={up.unit}
            color="var(--evo-mem-text)"
          />
          <Big
            label={tr("network.sessionIn")}
            value={f.bytes(t?.network.sessionDownBytes ?? 0, 1).split(" ")[0]}
            unit={f.bytes(t?.network.sessionDownBytes ?? 0, 1).split(" ")[1]}
          />
          <Big
            label={tr("network.sessionOut")}
            value={f.bytes(t?.network.sessionUpBytes ?? 0, 1).split(" ")[0]}
            unit={f.bytes(t?.network.sessionUpBytes ?? 0, 1).split(" ")[1]}
          />
        </div>

        <Tile flex={1} gap={14}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div className="label">{tr("network.chart")}</div>
            <div className="mono" style={{ fontSize: 12, color: "var(--evo-ink-42)" }}>
              {tr("network.peak")} {f.rate(peak)}
            </div>
          </div>
          <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "stretch" }}>
            <LineChart
              width={1180}
              height={330}
              max={peak * 1.1}
              gridLines={5}
              capacity={capacity}
              series={[
                {
                  points: history.netDown,
                  color: "#5ab0ff",
                  fill: "rgba(90,176,255,.16)",
                  width: 2.5,
                },
                {
                  points: history.netUp,
                  color: "#4fd6e6",
                  fill: "rgba(79,214,230,.1)",
                  width: 2,
                },
              ]}
            />
          </div>
          <div style={{ display: "flex", gap: 24 }}>
            <Legend color="#5ab0ff" label={tr("network.down")} />
            <Legend color="#4fd6e6" label={tr("network.up")} />
          </div>
        </Tile>
      </div>

      <div style={{ flex: "0 0 430px", display: "flex", flexDirection: "column", gap: 22 }}>
        <Tile flex={1} gap={14}>
          <div className="label">{tr("network.adapter")}</div>
          <Row label={tr("network.interface")} value={t?.network.adapter ?? "--"} />
          <Row label={tr("common.host")} value={t?.host.name ?? "--"} />
          <Row label={tr("common.system")} value={t?.host.os ?? "--"} />
          <Row label={tr("settings.about.uptime")} value={f.uptime(t?.host.uptimeSec ?? 0)} />
          <div
            className="mono"
            style={{ fontSize: 12, color: "var(--evo-ink-42)", marginTop: 6, lineHeight: 1.6 }}
          >
            {tr("network.note")}
          </div>
        </Tile>

        <Tile flex={1.2} gap={12}>
          <div className="label">{tr("network.topProcesses")}</div>
          {(t?.processes ?? []).slice(0, 8).map((p) => (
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
                  maxWidth: 240,
                }}
              >
                {f.procName(p.name)}
              </span>
              <span>{f.bytes(p.memBytes, 1)}</span>
            </div>
          ))}
        </Tile>
      </div>
    </ScreenFrame>
  );
}

function Big({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: string;
  unit: string;
  color?: string;
}) {
  return (
    <Tile flex={1} gap={8} padding="20px 26px">
      <div className="label" style={{ letterSpacing: ".24em" }}>
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span
          className="mono"
          style={{ fontSize: 46, fontWeight: 500, color, lineHeight: 1 }}
        >
          {value}
        </span>
        <span className="mono" style={{ fontSize: 15, color: "var(--evo-ink-50)" }}>
          {unit}
        </span>
      </div>
    </Tile>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="mono" style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
      <span style={{ color: "var(--evo-ink-55)" }}>{label}</span>
      <span
        style={{
          maxWidth: 250,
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

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ width: 18, height: 2, background: color }} />
      <span
        className="mono"
        style={{ fontSize: 11, letterSpacing: ".16em", color: "var(--evo-ink-45)" }}
      >
        {label}
      </span>
    </div>
  );
}
