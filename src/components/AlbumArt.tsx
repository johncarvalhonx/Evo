import { useEffect, useState, type ReactNode } from "react";

/**
 * Capa vinda do SMTC. Sem capa (ou player sem arte), cai no padrao
 * diagonal do mockup em vez de um retangulo vazio.
 *
 * O que o Windows entrega costuma ser miniatura pequena e nem sempre
 * quadrada (o YouTube manda 336x188, por exemplo). Em `fit="contain"` a
 * imagem aparece inteira, no maximo em `maxUpscale` vezes o tamanho real,
 * sobre uma copia borrada dela mesma preenchendo o quadro: sem corte nas
 * laterais e sem serrilhado de ampliacao.
 */
export function AlbumArt({
  src,
  size,
  radius = 22,
  stripe = 20,
  children,
  shadow,
  fit = "cover",
  maxUpscale = 1.25,
}: {
  src: string | null;
  size: number;
  radius?: number;
  /** Largura da faixa diagonal do marcador de ausencia. */
  stripe?: number;
  children?: ReactNode;
  shadow?: string;
  fit?: "cover" | "contain";
  /** Quanto a imagem pode passar do tamanho nativo antes de borrar. */
  maxUpscale?: number;
}) {
  const half = stripe / 2;
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);

  // Trocou de faixa: a medida anterior nao vale mais.
  useEffect(() => {
    setNatural(null);
  }, [src]);

  // Cabe no quadro sem passar de `maxUpscale` do tamanho real: assim ocupa
  // um bom pedaco do espaco sem chegar no ponto em que a ampliacao aparece.
  const box =
    fit === "contain" && natural
      ? (() => {
          const scale = Math.min(maxUpscale, size / natural.w, size / natural.h);
          return { width: natural.w * scale, height: natural.h * scale };
        })()
      : {};

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        flex: "none",
        borderRadius: radius,
        border: "1px solid rgba(var(--evo-surface-rgb),.14)",
        boxShadow: shadow,
        overflow: "hidden",
        background: src
          ? "rgba(var(--evo-void-rgb),.6)"
          : `repeating-linear-gradient(135deg,rgba(140,190,255,.26) 0 ${half}px,rgba(var(--evo-surface-rgb),.05) ${half}px ${stripe}px)`,
        display: "flex",
        alignItems: fit === "contain" ? "center" : "flex-end",
        justifyContent: "center",
      }}
    >
      {src && fit === "contain" && (
        <div
          aria-hidden
          key={`bg-${src}`}
          style={{
            animation: "evo-fade-in 420ms ease both",
            position: "absolute",
            // Estoura a borda para o blur nao clarear as bordas do quadro.
            inset: -size * 0.15,
            backgroundImage: `url(${src})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            filter: "blur(48px) saturate(1.5) brightness(.55)",
          }}
        />
      )}

      {src ? (
        <img
          // Trocar de faixa cruza em fade em vez de piscar a capa nova.
          key={src}
          src={src}
          alt=""
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            setNatural({ w: img.naturalWidth, h: img.naturalHeight });
          }}
          style={{
            position: "relative",
            width: fit === "contain" ? "auto" : "100%",
            height: fit === "contain" ? "auto" : "100%",
            maxWidth: "100%",
            maxHeight: "100%",
            objectFit: fit,
            display: "block",
            borderRadius: fit === "contain" ? Math.max(0, radius - 12) : 0,
            boxShadow: fit === "contain" ? "0 18px 44px rgba(0,0,0,.5)" : undefined,
            animation: "evo-fade-in 380ms ease both",
            ...box,
          }}
        />
      ) : (
        children
      )}
    </div>
  );
}
