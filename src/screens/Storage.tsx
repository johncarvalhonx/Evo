import { LineChart } from "../components/Chart";
import { ScreenFrame, Tile } from "../components/ScreenFrame";
import { diskTone, usedPct } from "../lib/derive";
import * as f from "../lib/format";
import { useT, type Translator } from "../lib/i18n";
import { useClock, useEvo } from "../lib/store";
import type { Disk } from "../lib/types";

export function Storage() {
  const { telemetry: t, history, settings } = useEvo();
  const { t: tr } = useT();
  const now = useClock();
  const unit = settings.tempUnit;
  const capacity = Math.max(30, Math.round(60000 / settings.pollMs));

  const disks = t?.disks ?? [];
  const total = disks.reduce((s, d) => s + d.totalBytes, 0);
  const anyTemp = disks.some((d) => d.tempC !== null);
  const readPeak = Math.max(1, ...history.diskRead, ...history.diskWrite);

  return (
    <ScreenFrame
      subtitle={tr("storage.subtitle", { count: disks.length })}
      background="radial-gradient(1100px 700px at 88% -14%,rgba(143,157,255,.26),transparent 62%),var(--evo-bg-grid)"
      items={[
        tr(anyTemp ? "storage.smartOk" : "storage.smartNa"),
        `${f.bytes(total, 1)} ${tr("common.total")}`,
        f.clockHHMM(now),
      ]}
    >
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          {disks.slice(0, 4).map((d) => (
            <DiskCard key={d.mount} disk={d} unit={unit} tr={tr} />
          ))}
          {disks.length === 0 && (
            <Tile flex={1} padding="30px">
              <span className="mono" style={{ fontSize: 15, color: "var(--evo-warn-text)" }}>
                {tr("storage.noVolumes")}
              </span>
            </Tile>
          )}
        </div>

        <Tile flex={1} gap={14}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div className="label">{tr("storage.chart")}</div>
            <div className="mono" style={{ fontSize: 13, color: "var(--evo-ink-55)" }}>
              {tr("storage.read")} {f.rate(history.diskRead.at(-1) ?? 0)} ·{" "}
              {tr("storage.write")} {f.rate(history.diskWrite.at(-1) ?? 0)}
            </div>
          </div>
          <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
            <LineChart
              width={1180}
              height={220}
              max={readPeak * 1.1}
              gridLines={4}
              capacity={capacity}
              series={[
                {
                  points: history.diskRead,
                  color: "#5ab0ff",
                  fill: "rgba(90,176,255,.16)",
                  width: 2.5,
                },
                { points: history.diskWrite, color: "#8f9dff", width: 2 },
              ]}
            />
          </div>
          {!t?.bridge.connected && (
            <div className="mono" style={{ fontSize: 12, color: "var(--evo-warn-text)" }}>
              {tr("storage.needsBridge")}
            </div>
          )}
        </Tile>
      </div>

      <div style={{ flex: "0 0 400px", display: "flex", flexDirection: "column", gap: 22 }}>
        <Tile flex={1} gap={16}>
          <div className="label">{tr("storage.capacity")}</div>
          {disks.map((d) => (
            <div key={d.mount}>
              <div
                className="mono"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 13.5,
                  marginBottom: 6,
                }}
              >
                <span>{d.mount}</span>
                <span
                  style={{
                    color: usedPct(d) >= 92 ? "var(--evo-warn-text)" : "var(--evo-ink-55)",
                  }}
                >
                  {f.bytes(d.totalBytes - d.freeBytes, 0)} / {f.bytes(d.totalBytes, 0)}
                </span>
              </div>
              <div
                style={{
                  height: 8,
                  borderRadius: 4,
                  background: "rgba(var(--evo-surface-rgb),.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${usedPct(d)}%`,
                    borderRadius: 4,
                    background: diskTone(d),
                    transition: "width 400ms ease-out",
                  }}
                />
              </div>
            </div>
          ))}
        </Tile>

        <Tile flex={0.8} gap={12}>
          <div className="label">{tr("storage.temperatures")}</div>
          {disks.map((d) => (
            <div
              key={d.mount}
              className="mono"
              style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}
            >
              <span style={{ color: "var(--evo-ink-62)" }}>{d.mount}</span>
              <span style={{ color: (d.tempC ?? 0) >= 55 ? "var(--evo-warn-text)" : undefined }}>
                {f.tempFull(d.tempC, unit)}
              </span>
            </div>
          ))}
          {!anyTemp && (
            <div
              className="mono"
              style={{ fontSize: 12, color: "var(--evo-ink-42)", lineHeight: 1.6, marginTop: 4 }}
            >
              {tr("storage.tempNote")}
            </div>
          )}
        </Tile>
      </div>
    </ScreenFrame>
  );
}

function DiskCard({
  disk,
  unit,
  tr,
}: {
  disk: Disk;
  unit: "c" | "f";
  tr: Translator["t"];
}) {
  const used = usedPct(disk);
  const nearlyFull = used >= 92;

  return (
    <Tile flex="1 1 0" gap={12} padding="22px 24px" style={{ minWidth: 260 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ fontSize: 30, fontWeight: 500 }}>{disk.mount}</div>
        <div
          className="mono"
          style={{ fontSize: 24, fontWeight: 500, color: nearlyFull ? "var(--evo-warn-text)" : undefined }}
        >
          {Math.round(used)}%
        </div>
      </div>
      <div
        className="mono"
        style={{
          fontSize: 12,
          letterSpacing: ".14em",
          color: "var(--evo-ink-45)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {disk.name.toUpperCase()}
      </div>
      <div
        style={{
          height: 8,
          borderRadius: 4,
          background: "rgba(var(--evo-surface-rgb),.1)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${used}%`,
            borderRadius: 4,
            background: diskTone(disk),
            transition: "width 400ms ease-out",
          }}
        />
      </div>
      <div
        className="mono"
        style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}
      >
        <span style={{ color: "var(--evo-ink-55)" }}>
          {f.bytes(disk.freeBytes, 0)} {tr("common.free")}
        </span>
        <span style={{ color: "var(--evo-ink-55)" }}>{f.tempFull(disk.tempC, unit)}</span>
      </div>
      {nearlyFull && (
        <div className="mono" style={{ fontSize: 11, letterSpacing: ".18em", color: "var(--evo-warn-text)" }}>
          {tr("storage.almostFull")}
        </div>
      )}
    </Tile>
  );
}
