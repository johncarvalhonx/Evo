import { Fragment, type ReactNode } from "react";
import { useT } from "../lib/i18n";
import { Mark } from "./Mark";

/** Marca do topo: icone do app + "EVO" + legenda da tela. */
export function Brand({ subtitle }: { subtitle: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      {/* O bloco de gradiente do mockup virou o icone de verdade: a mesma
          arte que o Windows mostra na barra de tarefas. */}
      <div style={{ borderRadius: 11, boxShadow: "var(--evo-mark-glow)" }}>
        <Mark size={34} radius={11} />
      </div>
      <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: ".24em" }}>EVO</div>
      <div style={{ width: 1, height: 20, background: "rgba(var(--evo-surface-rgb),.18)" }} />
      <div
        className="mono"
        style={{ fontSize: 15, color: "var(--evo-ink-50)", letterSpacing: ".08em" }}
      >
        {subtitle}
      </div>
    </div>
  );
}

/** Botao de alternar Simples/Widgets, no canto direito da barra. */
export function ModeToggle({ active, onClick }: { active: boolean; onClick: () => void }) {
  const { t } = useT();
  return (
    <div
      onClick={onClick}
      className={`tap btn${active ? " btn--on" : ""}`}
      role="button"
      aria-label={active ? t("home.mode.toSimple") : t("home.mode.toAdvanced")}
      style={{
        width: 48,
        height: 48,
        minWidth: 48,
        minHeight: 48,
        marginLeft: 4,
        flex: "none",
        borderRadius: 15,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
      }}
    >
      <div
        style={{
          width: 4,
          height: 4,
          borderRadius: "50%",
          background: active ? "var(--evo-chrome)" : "var(--evo-ink-42)",
        }}
      />
      <div
        style={{
          width: 3,
          height: 13,
          borderRadius: 2,
          background: active ? "var(--evo-chrome)" : "var(--evo-ink-42)",
        }}
      />
    </div>
  );
}

interface StatusBarProps {
  subtitle: string;
  items: ReactNode[];
  trailing?: ReactNode;
  /** Absoluto na Home (sobre o gradiente), estatico nas demais telas. */
  absolute?: boolean;
}

export function StatusBar({ subtitle, items, trailing, absolute = false }: StatusBarProps) {
  return (
    <div
      style={{
        position: absolute ? "absolute" : "relative",
        left: absolute ? 0 : undefined,
        right: absolute ? 0 : undefined,
        top: absolute ? 0 : undefined,
        height: 74,
        flex: "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 40px",
        zIndex: 20,
      }}
    >
      <Brand subtitle={subtitle} />
      <div
        className="mono"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          fontSize: 15,
          color: "var(--evo-ink-70)",
        }}
      >
        {items.map((item, i) => (
          <Fragment key={i}>
            {i > 0 && <span style={{ opacity: 0.3 }}>/</span>}
            <span>{item}</span>
          </Fragment>
        ))}
        {trailing}
      </div>
    </div>
  );
}
