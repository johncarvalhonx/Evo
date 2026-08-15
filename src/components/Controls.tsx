import { useCallback, useRef, type ReactNode } from "react";

/** Interruptor com alvo de 52px, como pede o brief. */
export function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <div
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className="tap evo-switch"
      style={{
        width: 76,
        height: 42,
        minWidth: 76,
        minHeight: 52,
        borderRadius: 21,
        padding: 4,
        justifyContent: "flex-start",
        background: "transparent",
      }}
    >
      <div
        style={{
          width: 76,
          height: 42,
          borderRadius: 21,
          padding: 4,
          display: "flex",
          alignItems: "center",
          background: on
            ? "linear-gradient(160deg,rgba(90,176,255,.85),rgba(43,92,255,.6))"
            : "rgba(var(--evo-surface-rgb),.08)",
          border: on
            ? "1px solid rgba(140,190,255,.4)"
            : "1px solid rgba(var(--evo-surface-rgb),.12)",
          boxShadow: on
            ? "0 0 22px rgba(77,163,255,.35), inset 0 1px 0 rgba(255,255,255,.28)"
            : "inset 0 2px 6px rgba(0,0,0,.18)",
          transition: "background 220ms ease, border-color 220ms ease, box-shadow 220ms ease",
        }}
      >
        <div
          className="evo-switch__thumb"
          style={{
            width: 34,
            height: 34,
            borderRadius: "50%",
            // Ancorado em --evo-ink (nao branco fixo) para o polegar sempre
            // contrastar com a trilha, nos dois estados e nos dois temas.
            background: on ? "var(--evo-ink)" : "rgba(var(--evo-ink-rgb),.55)",
            translate: on ? "34px 0" : "0 0",
          }}
        />
      </div>
    </div>
  );
}

/** Grupo de opcoes exclusivas: unidade de temperatura, layout da Home. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div
      style={{
        display: "flex",
        gap: 6,
        padding: 5,
        borderRadius: 18,
        background: "rgba(var(--evo-surface-rgb),.05)",
        border: "1px solid rgba(var(--evo-surface-rgb),.09)",
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <div
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={`tap btn--seg${active ? " btn--on" : ""}`}
            role="button"
            aria-pressed={active}
            style={{
              minHeight: 44,
              padding: "0 22px",
              fontSize: 16,
              fontWeight: 500,
              whiteSpace: "nowrap",
              color: active ? "var(--evo-ink)" : "var(--evo-ink-55)",
            }}
          >
            {opt.label}
          </div>
        );
      })}
    </div>
  );
}

/** Controle deslizante com area de toque generosa. */
export function Slider({
  value,
  min = 0,
  max = 100,
  onChange,
  label,
  width = 320,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  label?: string;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pct = ((value - min) / (max - min)) * 100;

  const pick = useCallback(
    (clientX: number) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      onChange(Math.round(min + ratio * (max - min)));
    },
    [min, max, onChange],
  );

  return (
    <div
      ref={ref}
      role="slider"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={(e) => {
        (e.target as Element).setPointerCapture?.(e.pointerId);
        pick(e.clientX);
      }}
      onPointerMove={(e) => {
        // Só arrasta com o dedo/botao pressionado.
        if (e.buttons === 1) pick(e.clientX);
      }}
      style={{
        width,
        height: 52,
        display: "flex",
        alignItems: "center",
        cursor: "pointer",
        touchAction: "none",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: 8,
          borderRadius: 4,
          background: "rgba(var(--evo-surface-rgb),.12)",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            width: `${pct}%`,
            borderRadius: 4,
            background: "linear-gradient(90deg,#5ab0ff,#8f9dff)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: `${pct}%`,
            top: "50%",
            width: 24,
            height: 24,
            borderRadius: "50%",
            background: "var(--evo-ink)",
            translate: "-50% -50%",
            boxShadow: "0 0 16px rgba(144,180,255,.8)",
          }}
        />
      </div>
    </div>
  );
}

/** Cartao de vidro padrao das telas internas. */
export function Card({
  children,
  style,
  padding = "26px 30px",
  onClick,
}: {
  children: ReactNode;
  style?: React.CSSProperties;
  padding?: string | number;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="glass"
      style={{
        padding,
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        minHeight: 0,
        cursor: onClick ? "pointer" : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Aviso de sensor ausente. Melhor do que exibir zero como se fosse leitura. */
export function Unavailable({ note = "SENSOR INDISPONIVEL" }: { note?: string }) {
  return (
    <span className="mono" style={{ fontSize: 13, color: "var(--evo-warn-text)" }}>
      {note}
    </span>
  );
}
