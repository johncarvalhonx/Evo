import type { ReactNode } from "react";
import { Aurora } from "./Aurora";
import { StatusBar } from "./StatusBar";

/**
 * Moldura das telas internas: fundo, barra de status com borda inferior e
 * area de conteudo ja reservando o espaco do dock.
 */
export function ScreenFrame({
  subtitle,
  items,
  children,
  background,
  padding = "26px 36px 0",
  gap = 26,
}: {
  subtitle: string;
  items: ReactNode[];
  children: ReactNode;
  background?: string;
  padding?: string;
  gap?: number;
}) {
  return (
    <div style={{ position: "relative", width: 1920, height: 1080, display: "flex", flexDirection: "column" }}>
      <div
        className="evo-bg"
        style={{
          background:
            background ??
            "radial-gradient(1200px 700px at 12% -14%,rgba(70,140,255,.3),transparent 62%),var(--evo-bg-grid)",
        }}
      />
      <Aurora />

      <div style={{ position: "relative", borderBottom: "1px solid rgba(var(--evo-surface-rgb),.07)" }}>
        <StatusBar subtitle={subtitle} items={items} />
      </div>

      <div
        className="evo-frame-body"
        style={{
          position: "relative",
          flex: 1,
          display: "flex",
          gap,
          padding,
          paddingBottom: 128,
          minHeight: 0,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Cartao padrao das telas internas (mais discreto que o da Home). */
export function Tile({
  children,
  flex,
  width,
  padding = "22px 26px",
  gap,
  radius = 26,
  justify,
  style,
}: {
  children: ReactNode;
  flex?: number | string;
  width?: number;
  padding?: string | number;
  gap?: number;
  radius?: number;
  justify?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={{
        flex: width ? `0 0 ${width}px` : flex,
        borderRadius: radius,
        background: "linear-gradient(180deg,rgba(var(--evo-surface-rgb),.08),rgba(var(--evo-surface-rgb),.028))",
        border: "1px solid rgba(var(--evo-surface-rgb),.09)",
        padding,
        display: "flex",
        flexDirection: "column",
        gap,
        justifyContent: justify,
        minHeight: 0,
        minWidth: 0,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
