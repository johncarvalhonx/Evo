import { useId } from "react";

/**
 * A marca do EVO dentro do proprio app: a mesma arte de `src-tauri/icon.svg`
 * (conceito "Sweep": arco de bitola preenchendo do zero e agulha saindo do
 * cubo central), redesenhada como componente para acompanhar a interface.
 *
 * Fica inline em vez de <img src="icon.svg"> para herdar tamanho e cor sem
 * uma requisicao a mais, e para o `id` dos gradientes nao colidir quando ha
 * mais de uma copia na tela.
 *
 * Geometria identica ao arquivo mestre: centro (512,545), raio 306,
 * traco 104, curso de 270deg preenchido ate 290deg.
 */

const TRACK = "M295.62 761.38 A306 306 0 1 1 728.38 761.38";
const SWEEP = "M295.62 761.38 A306 306 0 0 1 616.66 257.46";

/**
 * A cor toda vem dos tokens `--evo-mark-*`, entao as duas variantes seguem o
 * tema: azul-noite no escuro, branco no claro. O unico valor que muda entre
 * elas e o trilho nao percorrido do arco, porque o fundo por baixo e outro:
 * no `tile` ele corre sobre o proprio bloco, no `glyph` sobre a arte que ja
 * estava ali (a esfera do splash), onde precisa ser translucido.
 *
 * Os tokens entram por `style` e nao por atributo: `var()` em atributo de
 * apresentacao (fill=, stroke=, stop-color=) nao e resolvido pelo browser.
 */

export function Mark({
  size = 34,
  /** `tile` traz o quadrado com cantos redondos do icone do Windows;
   *  `glyph` e so a marca, para pousar sobre um fundo que ja existe. */
  variant = "tile",
  radius,
}: {
  size?: number;
  variant?: "tile" | "glyph";
  radius?: number;
}) {
  const uid = useId().replace(/:/g, "");
  const bg = `evo-mark-bg-${uid}`;
  const sweep = `evo-mark-sweep-${uid}`;
  const tile = variant === "tile";
  const track = tile ? "var(--evo-mark-track)" : "var(--evo-mark-glyph-track)";
  // O raio do icone do Windows e 232/1024 do lado; no app o bloco e menor,
  // entao um pouco mais fechado combina melhor com os cartoes ao redor.
  const corner = radius ?? size * 0.32;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      aria-hidden
      style={{ display: "block", flex: "none" }}
    >
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1024" y2="1024" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "var(--evo-mark-bg-1)" }} />
          <stop offset="0.55" style={{ stopColor: "var(--evo-mark-bg-2)" }} />
          <stop offset="1" style={{ stopColor: "var(--evo-mark-bg-3)" }} />
        </linearGradient>
        <linearGradient
          id={sweep}
          x1="295.62"
          y1="761.38"
          x2="616.66"
          y2="257.46"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" style={{ stopColor: "var(--evo-mark-sweep-1)" }} />
          <stop offset="1" style={{ stopColor: "var(--evo-mark-sweep-2)" }} />
        </linearGradient>
      </defs>

      {tile && (
        <>
          <rect
            width="1024"
            height="1024"
            rx={(corner / size) * 1024}
            fill={`url(#${bg})`}
          />
          {/* Fio na borda, como o inset dos cartoes de vidro: luz no escuro,
              tinta no claro. La ele deixa de ser brilho e passa a ser o
              contorno que separa o bloco branco da tela igualmente clara. */}
          <rect
            x="7"
            y="7"
            width="1010"
            height="1010"
            rx={Math.max(0, (corner / size) * 1024 - 7)}
            fill="none"
            style={{ stroke: "var(--evo-mark-edge)" }}
            strokeWidth="14"
          />
        </>
      )}

      <g fill="none" strokeLinecap="round" strokeWidth="104">
        <path d={TRACK} style={{ stroke: track }} />
        <path d={SWEEP} stroke={`url(#${sweep})`} />
      </g>

      <path
        d="M512 545 L366.34 399.34"
        style={{ stroke: "var(--evo-mark-ink)" }}
        strokeLinecap="round"
        strokeWidth="58"
      />
      <circle cx="512" cy="545" r="60" style={{ fill: "var(--evo-mark-ink)" }} />
    </svg>
  );
}
