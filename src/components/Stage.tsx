import { useEffect, useState, type ReactNode } from "react";

const BASE_W = 1920;
const BASE_H = 1080;

/**
 * O design foi desenhado em 1920x1080. Em vez de reinterpretar cada medida
 * por resolucao, o palco inteiro e escalado: 2K e 4K ganham a mesma
 * composicao, e os alvos de toque crescem junto.
 */
export function Stage({ children, dim = 1 }: { children: ReactNode; dim?: number }) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const measure = () => {
      const w = window.innerWidth / BASE_W;
      const h = window.innerHeight / BASE_H;
      setScale(Math.min(w, h));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    <div className="evo-viewport">
      <div className="evo-stage" style={{ "--evo-scale": scale } as React.CSSProperties}>
        {children}
        {dim < 1 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "#000",
              opacity: 1 - dim,
              // Mexer no brilho desliza em vez de saltar.
              transition: "opacity 320ms ease",
              pointerEvents: "none",
              zIndex: 90,
            }}
          />
        )}
      </div>
    </div>
  );
}
