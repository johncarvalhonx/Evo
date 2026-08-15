import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import * as f from "../lib/format";

/**
 * Linha do tempo da faixa: tempo, barra e duracao.
 *
 * Arrastavel quando a fonte aceita (`canSeek` vem do SMTC). Enquanto o dedo
 * esta em cima quem manda e ele, e nao o relogio: sem isso a marca brigaria
 * com a contagem que continua correndo por baixo. O alvo so e enviado ao
 * soltar, entao arrastar por dez segundos nao vira dez comandos de seek.
 *
 * Sem `canSeek` (varias sessoes de navegador) a barra continua sendo so
 * leitura, com a mesma aparencia de antes: melhor nao oferecer um controle
 * que o player vai ignorar.
 */
export function Seekbar({
  position,
  duration,
  known,
  canSeek,
  onSeek,
  fontSize = 16,
  gap = 16,
  height = 8,
  thumb = 20,
}: {
  position: number;
  duration: number;
  known: boolean;
  canSeek: boolean;
  onSeek: (positionSec: number) => void;
  fontSize?: number;
  gap?: number;
  height?: number;
  thumb?: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  const live = canSeek && known && duration > 0;
  const shown = scrub ?? position;
  const pct = duration > 0 ? Math.max(0, Math.min(100, (shown / duration) * 100)) : 0;

  /** Onde o ponteiro caiu, em segundos. O palco vive dentro de um `zoom`,
   *  entao a caixa medida e o evento estao na mesma escala e a razao basta. */
  const at = (clientX: number) => {
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width === 0) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - box.left) / box.width));
    return ratio * duration;
  };

  const start = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!live) return;
    // Captura para o arrasto sobreviver a sair da barra: o dedo escorrega
    // para fora e a marca precisa continuar obedecendo mesmo assim.
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrub(at(e.clientX));
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (scrub === null) return;
    setScrub(at(e.clientX));
  };

  const finish = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (scrub === null) return;
    onSeek(at(e.clientX));
    setScrub(null);
  };

  return (
    <div
      className="mono"
      style={{
        display: "flex",
        alignItems: "center",
        gap,
        fontSize,
        color: "var(--evo-ink-55)",
        marginTop: 6,
      }}
    >
      {/* Largura fixa: o numero muda a cada segundo e a barra nao pode
          encolher junto. Arrastando, o rotulo mostra o alvo, nao o relogio. */}
      <span style={{ minWidth: fontSize * 2.6, color: scrub !== null ? "var(--evo-ink)" : undefined }}>
        {known ? f.mmss(shown) : "--:--"}
      </span>

      <div
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={() => setScrub(null)}
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          // Alvo alto o bastante para o dedo, sem empurrar o layout: a area
          // sobra para dentro dos vaos, que estao vazios.
          padding: "14px 0",
          margin: "-14px 0",
          cursor: live ? "pointer" : "default",
          touchAction: "none",
        }}
      >
        <div
          ref={track}
          style={{
            position: "relative",
            flex: 1,
            height,
            borderRadius: height / 2,
            background: "rgba(var(--evo-surface-rgb),.12)",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: `${pct}%`,
              borderRadius: height / 2,
              background: "linear-gradient(90deg,#5ab0ff,#8f9dff)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: `${pct}%`,
              top: "50%",
              width: thumb,
              height: thumb,
              borderRadius: "50%",
              background: "var(--evo-ink)",
              translate: "-50% -50%",
              // Cresce enquanto o dedo esta em cima: e o retorno de que o
              // arrasto pegou, no lugar exato para onde o olho esta olhando.
              scale: scrub !== null ? "1.25" : "1",
              boxShadow: "0 0 16px rgba(144,180,255,.8)",
              transition: "scale 140ms cubic-bezier(.3,.8,.3,1)",
            }}
          />
        </div>
      </div>

      <span style={{ minWidth: fontSize * 2.6, textAlign: "right" }}>
        {known ? f.mmss(duration) : "--:--"}
      </span>
    </div>
  );
}
