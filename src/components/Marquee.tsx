import { useEffect, useRef, useState, type CSSProperties } from "react";

/** Velocidade da rolagem, em px do palco por segundo. */
const SPEED = 46;

/** Espaco entre o fim de uma copia e o comeco da seguinte. */
const GAP = 64;

/**
 * Fracao do ciclo parada no comeco, antes de comecar a andar. Sem ela o texto
 * nunca fica quieto tempo suficiente para ser lido de relance.
 */
const REST = 0.14;

/**
 * Texto de uma linha que rola em laco quando nao cabe, como painel de radio.
 *
 * Cabendo, e um `<div>` comum: nada de animacao ligada 24h por dia num painel
 * de segundo monitor so porque o titulo e curto. Nao cabendo, o texto e
 * duplicado e a faixa desliza exatamente a largura de uma copia mais o vao,
 * entao o instante em que a animacao reinicia e visualmente identico ao
 * quadro anterior e o laco nao tem emenda.
 */
export function Marquee({
  text,
  style,
  className,
  /** Corte duro: titulo de video costuma trazer um paragrafo inteiro. */
  max = 96,
}: {
  text: string;
  style?: CSSProperties;
  className?: string;
  max?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);

  const clipped = text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;

  useEffect(() => {
    const outer = box.current;
    const inner = ink.current;
    if (!outer || !inner) return;

    const measure = () => {
      // scrollWidth do texto contra a largura util da caixa: sobrou, rola.
      const over = inner.scrollWidth - outer.clientWidth;
      setShift(over > 2 ? inner.scrollWidth + GAP : 0);
    };

    measure();
    // A caixa muda de largura com o layout (a Home tem dois modos) e a fonte
    // so fica com a metrica final depois de carregar.
    const watch = new ResizeObserver(measure);
    watch.observe(outer);
    watch.observe(inner);
    return () => watch.disconnect();
  }, [clipped]);

  const rolling = shift > 0;
  const duration = rolling ? shift / SPEED / (1 - REST) : 0;

  /**
   * Esmaecimento nas pontas, so enquanto roda: sem ele a letra e cortada ao
   * meio pela borda da caixa e a rolagem parece defeito de layout. A entrada
   * (direita) desbota mais que a saida, que fica curta de proposito para o
   * texto parado no comeco do ciclo nao aparecer lavado.
   */
  const fade = rolling
    ? "linear-gradient(90deg, transparent 0, #000 8px, #000 calc(100% - 26px), transparent 100%)"
    : undefined;

  return (
    <div
      ref={box}
      className={className}
      style={{
        overflow: "hidden",
        WebkitMaskImage: fade,
        maskImage: fade,
        ...style,
      }}
    >
      <div
        style={
          {
            display: "flex",
            gap: GAP,
            width: "max-content",
            "--evo-marquee-shift": `${shift}px`,
            animation: rolling ? `evo-marquee ${duration}s linear infinite` : undefined,
          } as CSSProperties
        }
      >
        <span ref={ink} style={{ whiteSpace: "nowrap" }}>
          {clipped}
        </span>
        {/* A copia existe so para o laco fechar sem emenda. */}
        {rolling && (
          <span aria-hidden style={{ whiteSpace: "nowrap" }}>
            {clipped}
          </span>
        )}
      </div>
    </div>
  );
}
