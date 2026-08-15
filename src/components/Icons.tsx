/**
 * Os icones do mockup sao formas CSS puras (triangulos feitos de borda,
 * quadrados, pontos). Reproduzidos aqui do mesmo jeito: nada de biblioteca
 * de icones, nada de SVG externo.
 */

export const PlayIcon = ({ size = 14, color = "var(--evo-ink)", nudge = 0 }) => (
  <div
    style={{
      width: 0,
      height: 0,
      borderLeft: `${size}px solid ${color}`,
      borderTop: `${size * 0.71}px solid transparent`,
      borderBottom: `${size * 0.71}px solid transparent`,
      marginLeft: nudge,
    }}
  />
);

/**
 * Pular faixa: triangulo + barra. O mockup usava um triangulo puro, igual ao
 * de Play, e com o player pausado ficavam dois icones identicos lado a lado.
 */
export const NextIcon = ({ size = 11, color = "var(--evo-ink)" }) => (
  <div style={{ display: "flex", alignItems: "center", gap: Math.max(2, size * 0.25) }}>
    <div
      style={{
        width: 0,
        height: 0,
        borderLeft: `${size}px solid ${color}`,
        borderTop: `${size * 0.73}px solid transparent`,
        borderBottom: `${size * 0.73}px solid transparent`,
      }}
    />
    <div style={{ width: Math.max(2, size * 0.25), height: size * 1.46, background: color }} />
  </div>
);

export const PrevIcon = ({ size = 11, color = "var(--evo-ink)" }) => (
  <div style={{ display: "flex", alignItems: "center", gap: Math.max(2, size * 0.25) }}>
    <div style={{ width: Math.max(2, size * 0.25), height: size * 1.46, background: color }} />
    <div
      style={{
        width: 0,
        height: 0,
        borderRight: `${size}px solid ${color}`,
        borderTop: `${size * 0.73}px solid transparent`,
        borderBottom: `${size * 0.73}px solid transparent`,
      }}
    />
  </div>
);

export const BackIcon = ({ size = 11, color = "rgba(var(--evo-ink-rgb),.8)" }) => (
  <div
    style={{
      width: 0,
      height: 0,
      borderRight: `${size}px solid ${color}`,
      borderTop: `${size * 0.73}px solid transparent`,
      borderBottom: `${size * 0.73}px solid transparent`,
    }}
  />
);

export const PauseIcon = ({ w = 5, h = 22, color = "#04102e", gap = 5 }) => (
  <div style={{ display: "flex", gap, alignItems: "center" }}>
    <div style={{ width: w, height: h, borderRadius: 2, background: color }} />
    <div style={{ width: w, height: h, borderRadius: 2, background: color }} />
  </div>
);

export const SquareIcon = ({ size = 17, color = "var(--evo-ink)", radius = 4, width = 2 }) => (
  <div
    style={{
      width: size,
      height: size,
      border: `${width}px solid ${color}`,
      borderRadius: radius,
    }}
  />
);

export const DotsIcon = ({ color = "var(--evo-ink)", size = 4, gap = 3 }) => (
  <div style={{ display: "flex", gap, alignItems: "center" }}>
    {[0, 1, 2].map((i) => (
      <div key={i} style={{ width: size, height: size, borderRadius: "50%", background: color }} />
    ))}
  </div>
);

export const BarsIcon = ({ color = "var(--evo-chrome)" }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 3, alignItems: "center" }}>
    <div style={{ width: 20, height: 3, borderRadius: 2, background: color }} />
    <div style={{ width: 13, height: 3, borderRadius: 2, background: "rgba(207,230,255,.5)" }} />
    <div style={{ width: 20, height: 3, borderRadius: 2, background: color }} />
  </div>
);

export const DriveIcon = ({ color = "var(--evo-chrome)" }) => (
  <div style={{ width: 22, height: 15, border: `2px solid ${color}`, borderRadius: 4 }} />
);

export const FanIcon = ({ color = "var(--evo-chrome)" }) => (
  <div
    style={{
      width: 20,
      height: 20,
      border: `2px solid ${color}`,
      borderRadius: "50%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <div style={{ width: 5, height: 5, borderRadius: "50%", background: color }} />
  </div>
);

export const GearIcon = ({ color = "var(--evo-chrome)" }) => (
  <div
    style={{
      width: 20,
      height: 20,
      border: `2px dashed ${color}`,
      borderRadius: "50%",
    }}
  />
);

export const MonitorIcon = ({ color = "var(--evo-chrome)" }) => (
  <div style={{ width: 18, height: 18, border: `2px solid ${color}`, borderRadius: 5 }} />
);

/** Barras do equalizador, animadas enquanto a musica toca. */
export function Equalizer({
  bars = 4,
  color = "#5ab0ff",
  width = 3,
  height = 26,
  gap = 5,
  playing = true,
}) {
  const shapes = [
    { h: "60%", dur: 1.1, delay: 0 },
    { h: "100%", dur: 0.8, delay: 0.1 },
    { h: "80%", dur: 1.3, delay: 0.25 },
    { h: "45%", dur: 0.95, delay: 0.4 },
    { h: "90%", dur: 1.18, delay: 0.55 },
    { h: "65%", dur: 0.88, delay: 0.68 },
  ];

  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap, height }}>
      {shapes.slice(0, bars).map((s, i) => (
        <div
          key={i}
          style={{
            width,
            height: s.h,
            borderRadius: 2,
            background: color,
            transformOrigin: "bottom",
            animation: playing
              ? `eqbar ${s.dur}s ease-in-out ${s.delay}s infinite`
              : undefined,
            // Parado, as barras descansam baixas em vez de congelar no meio.
            scale: playing ? undefined : "1 0.18",
          }}
        />
      ))}
    </div>
  );
}
