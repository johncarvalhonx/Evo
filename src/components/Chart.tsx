/** Graficos em SVG: escalam junto com o zoom do palco e nao pesam no laco. */

interface Series {
  points: number[];
  color: string;
  /** Preenchimento sob a linha. */
  fill?: string;
  width?: number;
  dashed?: boolean;
}

interface LineChartProps {
  series: Series[];
  width: number;
  height: number;
  /** Teto do eixo Y. Se omitido, usa o maior valor visto (com folga). */
  max?: number;
  /** Numero de linhas de grade horizontais. */
  gridLines?: number;
  /** Quantos pontos cabem no eixo X. Fixa a escala mesmo com serie curta. */
  capacity?: number;
}

function path(points: number[], w: number, h: number, max: number, capacity: number): string {
  if (points.length === 0) return "";
  const step = w / Math.max(1, capacity - 1);
  // Serie curta comeca colada a direita: o tempo corre para a esquerda.
  const offset = w - (points.length - 1) * step;
  return points
    .map((v, i) => {
      const x = offset + i * step;
      const y = h - (Math.max(0, Math.min(v, max)) / max) * h;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

export function LineChart({
  series,
  width,
  height,
  max,
  gridLines = 0,
  capacity = 120,
}: LineChartProps) {
  const ceiling =
    max ??
    Math.max(
      1,
      ...series.flatMap((s) => s.points),
    ) * 1.15;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      style={{ display: "block", overflow: "visible" }}
    >
      {gridLines > 0 &&
        Array.from({ length: gridLines }, (_, i) => {
          const y = (height / (gridLines - 1)) * i;
          return (
            <line
              key={i}
              x1={0}
              y1={y}
              x2={width}
              y2={y}
              stroke="rgba(var(--evo-surface-rgb),.07)"
              strokeWidth={1}
            />
          );
        })}

      {series.map((s, i) => {
        const d = path(s.points, width, height, ceiling, capacity);
        if (!d) return null;
        const step = width / Math.max(1, capacity - 1);
        const offset = width - (s.points.length - 1) * step;
        return (
          <g key={i}>
            {s.fill && (
              <path
                d={`${d} L${width},${height} L${offset.toFixed(2)},${height} Z`}
                fill={s.fill}
                stroke="none"
              />
            )}
            <path
              d={d}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={s.dashed ? "5 5" : undefined}
            />
          </g>
        );
      })}
    </svg>
  );
}

interface BarsProps {
  values: number[];
  max?: number;
  color: string;
  height: number;
  gap?: number;
  radius?: number;
  /** Colore acima de um limite, para destacar nucleo saturado. */
  hotColor?: string;
  hotAbove?: number;
}

/** Barras de uso, usadas no resumo de CPU e no grafico por nucleo. */
export function Bars({
  values,
  max = 100,
  color,
  height,
  gap = 4,
  radius = 2,
  hotColor,
  hotAbove = 85,
}: BarsProps) {
  return (
    <div style={{ display: "flex", gap, height, alignItems: "flex-end", width: "100%" }}>
      {values.map((v, i) => {
        const clamped = Math.max(0, Math.min(v, max));
        const hot = hotColor && clamped >= hotAbove;
        return (
          <div
            key={i}
            style={{
              flex: 1,
              minWidth: 0,
              height: `${Math.max(2, (clamped / max) * 100)}%`,
              background: hot ? hotColor : color,
              borderRadius: radius,
              transition: "height 380ms ease-out, background 300ms linear",
            }}
          />
        );
      })}
    </div>
  );
}
