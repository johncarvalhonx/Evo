import { useCallback, useEffect, useRef, useState } from "react";
import { ScreenFrame, Tile } from "../components/ScreenFrame";
import { Segmented } from "../components/Controls";
import { hottest } from "../lib/derive";
import * as f from "../lib/format";
import { useT, type Key } from "../lib/i18n";
import { useClock, useEvo } from "../lib/store";

type Profile = "silent" | "balanced" | "turbo" | "custom";

const PROFILE_LABEL: Record<Profile, Key> = {
  silent: "cooling.profile.silent",
  balanced: "cooling.profile.balanced",
  turbo: "cooling.profile.turbo",
  custom: "cooling.profile.custom",
};

interface Point {
  tempC: number;
  duty: number;
}

const PRESETS: Record<Exclude<Profile, "custom">, Point[]> = {
  silent: [
    { tempC: 30, duty: 20 },
    { tempC: 50, duty: 28 },
    { tempC: 65, duty: 42 },
    { tempC: 80, duty: 65 },
    { tempC: 90, duty: 85 },
  ],
  balanced: [
    { tempC: 30, duty: 28 },
    { tempC: 50, duty: 40 },
    { tempC: 65, duty: 58 },
    { tempC: 80, duty: 80 },
    { tempC: 90, duty: 100 },
  ],
  turbo: [
    { tempC: 30, duty: 45 },
    { tempC: 50, duty: 62 },
    { tempC: 65, duty: 80 },
    { tempC: 80, duty: 95 },
    { tempC: 90, duty: 100 },
  ],
};

const CHART_W = 1080;
const CHART_H = 380;
const T_MIN = 30;
const T_MAX = 100;

export function Cooling() {
  const { telemetry: t, settings } = useEvo();
  const { t: tr } = useT();
  const now = useClock();
  const unit = settings.tempUnit;
  const svgRef = useRef<SVGSVGElement>(null);

  const [profile, setProfile] = useState<Profile>(() => {
    const saved = localStorage.getItem("evo.fan.profile");
    return (saved as Profile) || "balanced";
  });
  const [points, setPoints] = useState<Point[]>(() => {
    const saved = localStorage.getItem("evo.fan.curve");
    if (saved) {
      try {
        return JSON.parse(saved) as Point[];
      } catch {
        // Curva corrompida: volta ao preset.
      }
    }
    return PRESETS.balanced;
  });
  const [dragging, setDragging] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem("evo.fan.profile", profile);
  }, [profile]);
  useEffect(() => {
    localStorage.setItem("evo.fan.curve", JSON.stringify(points));
  }, [points]);

  const applyProfile = useCallback((next: Profile) => {
    setProfile(next);
    if (next !== "custom") setPoints(PRESETS[next]);
  }, []);

  const x = (tempC: number) => ((tempC - T_MIN) / (T_MAX - T_MIN)) * CHART_W;
  const y = (duty: number) => CHART_H - (duty / 100) * CHART_H;

  // Cada ponto tem temperatura fixa; so o percentual de rotacao e arrastavel.
  const onMove = useCallback(
    (clientY: number) => {
      if (dragging === null) return;
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const duty = Math.round(
        f.clamp((1 - (clientY - rect.top) / rect.height) * 100, 0, 100),
      );
      setPoints((current) =>
        current.map((p, i) => (i === dragging ? { ...p, duty } : p)),
      );
      setProfile("custom");
    },
    [dragging],
  );

  useEffect(() => {
    if (dragging === null) return;
    const move = (e: PointerEvent) => onMove(e.clientY);
    const up = () => setDragging(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [dragging, onMove]);

  const hot = hottest(t);
  const nowTemp = t?.cpu.tempC ?? hot?.tempC ?? null;
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.tempC)},${y(p.duty)}`).join(" ");

  return (
    <ScreenFrame
      subtitle={tr("cooling.subtitle")}
      background="radial-gradient(1100px 700px at 20% -14%,rgba(255,183,71,.18),transparent 60%),var(--evo-bg-grid)"
      items={[
        `${tr("cooling.profile")}: ${tr(PROFILE_LABEL[profile]).toUpperCase()}`,
        hot ? `${hot.label} ${f.tempFull(hot.tempC, unit, false)}` : "--",
        f.clockHHMM(now),
      ]}
    >
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
        <Tile flex={1} gap={16}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div className="label">{tr("cooling.curve")}</div>
            <Segmented<Profile>
              value={profile}
              onChange={applyProfile}
              options={(Object.keys(PROFILE_LABEL) as Profile[]).map((id) => ({
                value: id,
                label: tr(PROFILE_LABEL[id]),
              }))}
            />
          </div>

          <svg
            ref={svgRef}
            width={CHART_W}
            height={CHART_H}
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            style={{ display: "block", touchAction: "none" }}
          >
            {[0, 25, 50, 75, 100].map((d) => (
              <line
                key={d}
                x1={0}
                y1={y(d)}
                x2={CHART_W}
                y2={y(d)}
                stroke="rgba(var(--evo-surface-rgb),.07)"
              />
            ))}
            {[30, 45, 60, 75, 90, 100].map((temp) => (
              <line
                key={temp}
                x1={x(temp)}
                y1={0}
                x2={x(temp)}
                y2={CHART_H}
                stroke="rgba(var(--evo-surface-rgb),.05)"
              />
            ))}

            <path
              d={`${path} L${CHART_W},${CHART_H} L0,${CHART_H} Z`}
              fill="rgba(255,183,71,.1)"
            />
            <path d={path} fill="none" stroke="#ffb347" strokeWidth={3} strokeLinejoin="round" />

            {nowTemp !== null && (
              <g>
                <line
                  x1={x(f.clamp(nowTemp, T_MIN, T_MAX))}
                  y1={0}
                  x2={x(f.clamp(nowTemp, T_MIN, T_MAX))}
                  y2={CHART_H}
                  stroke="#5ab0ff"
                  strokeWidth={2}
                  strokeDasharray="6 6"
                />
                <text
                  x={x(f.clamp(nowTemp, T_MIN, T_MAX)) + 10}
                  y={22}
                  fill="#8ec9ff"
                  fontSize={15}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tr("common.now")} {f.tempFull(nowTemp, unit, false)}
                </text>
              </g>
            )}

            {points.map((p, i) => (
              <circle
                key={i}
                cx={x(p.tempC)}
                cy={y(p.duty)}
                r={dragging === i ? 16 : 12}
                fill="#ffce85"
                stroke="rgba(0,0,0,.4)"
                strokeWidth={2}
                style={{ cursor: "grab", transition: "r 140ms ease" }}
                onPointerDown={() => setDragging(i)}
              />
            ))}
          </svg>

          <div
            className="mono"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12,
              color: "var(--evo-ink-42)",
            }}
          >
            {[30, 45, 60, 75, 90, 100].map((temp) => (
              <span key={temp}>{f.tempFull(temp, unit, false)}</span>
            ))}
          </div>
        </Tile>
      </div>

      <div style={{ flex: "0 0 430px", display: "flex", flexDirection: "column", gap: 22 }}>
        <Tile flex={1} gap={14}>
          <div className="label">{tr("cooling.fans")}</div>
          {(t?.fans ?? []).map((fan) => (
            <div
              key={fan.name}
              className="mono"
              style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}
            >
              <span
                style={{
                  color: "var(--evo-ink-62)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 250,
                }}
              >
                {fan.name}
              </span>
              <span>{Math.round(fan.rpm)} RPM</span>
            </div>
          ))}
          {(t?.fans ?? []).length === 0 && (
            <span className="mono" style={{ fontSize: 13, color: "var(--evo-warn-text)" }}>
              {tr("cooling.noFans")}
            </span>
          )}
        </Tile>

        <Tile flex={0.8} gap={12}>
          <div className="label">{tr("cooling.control")}</div>
          <div
            className="mono"
            style={{ fontSize: 13, color: "var(--evo-warn-text)", lineHeight: 1.7 }}
          >
            {tr("cooling.curveSaved")}
          </div>
          <div style={{ fontSize: 14, color: "var(--evo-ink-55)", lineHeight: 1.6 }}>
            {tr("cooling.controlNote")}
          </div>
        </Tile>

        <Tile flex={0.9} gap={12}>
          <div className="label">{tr("cooling.lighting")}</div>
          <div className="mono" style={{ fontSize: 13, color: "var(--evo-warn-text)" }}>
            {tr("cooling.openrgbOff")}
          </div>
          <div style={{ fontSize: 14, color: "var(--evo-ink-55)", lineHeight: 1.6 }}>
            {tr("cooling.lightingNote")}
          </div>
        </Tile>
      </div>
    </ScreenFrame>
  );
}
