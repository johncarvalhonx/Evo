import { useEffect, useRef, useState } from "react";
import type { MediaState } from "./types";

/**
 * Tempo da faixa, estabilizado.
 *
 * O SMTC nao entrega um relogio: entrega a ultima posicao publicada pela
 * fonte e quando ela foi publicada (`timelineMs`). O lado nativo ja soma o
 * tempo decorrido ate o instante da leitura; aqui a conta continua entre as
 * leituras, para o segundo virar na tela e nao de 500 em 500 ms.
 *
 * A outra metade do problema e saber em quem acreditar. Fontes de navegador
 * publicam a linha do tempo de forma intermitente e, no meio da faixa, mandam
 * posicao e duracao zeradas. Lido cru, o relogio pisca entre o tempo certo e
 * "nao informada pela fonte". Entao: publicacao nova da fonte e verdade
 * (inclusive quando volta a zero, que e repetir a faixa); sem publicacao
 * nova, quem conta e o relogio local.
 */

/** Quanto o relogio local pode divergir do publicado antes de ceder. */
const SNAP_SEC = 1.5;

export function useTrackTime(media: MediaState | null): {
  position: number;
  duration: number;
  known: boolean;
} {
  const [, tick] = useState(0);
  const base = useRef({ key: "", pos: 0, at: 0, stamp: 0 });
  const dur = useRef({ key: "", sec: 0 });

  const key = media?.artKey ?? "";
  const reportedPos = media?.positionSec ?? 0;
  const reportedDur = media?.durationSec ?? 0;
  const stamp = media?.timelineMs ?? 0;
  const updated = media?.updatedMs ?? 0;
  const playing = media?.playing ?? false;

  useEffect(() => {
    if (!media) return;
    // `updatedMs` vem do mesmo relogio de parede que o `Date.now()` daqui, e
    // e mais fiel que a hora da renderizacao: nao carrega o atraso do IPC.
    const at = updated || Date.now();

    if (base.current.key !== key) {
      // Faixa nova: recomeca do que ela informar, mesmo que seja zero.
      base.current = { key, pos: reportedPos, at, stamp };
      dur.current = { key, sec: reportedDur };
      return;
    }
    if (reportedDur > 0) dur.current = { key, sec: reportedDur };

    const published = stamp > 0 && stamp !== base.current.stamp;
    if (published) {
      // Zerar posicao *e* duracao e o jeito da fonte dizer "nao sei", nao
      // "voltei ao inicio": nesse caso o relogio local segue valendo.
      const believable = reportedPos > 0 || dur.current.sec > 0;
      const drift = Math.abs(reportedPos - projected(base.current, playing, at));
      if (believable && drift > SNAP_SEC) {
        base.current = { key, pos: reportedPos, at, stamp };
      } else if (believable) {
        // Diferenca pequena: guarda so o carimbo, para nao dar um tranco de
        // meio segundo na barra a cada publicacao da fonte.
        base.current = { ...base.current, stamp };
      }
      return;
    }

    // Fonte sem carimbo (nao publica `LastUpdatedTime`): vale a heuristica
    // antiga, aceitar qualquer leitura util.
    if (stamp === 0 && reportedPos > 0) {
      base.current = { key, pos: reportedPos, at, stamp };
    }
  }, [media, key, reportedPos, reportedDur, stamp, updated, playing]);

  // Faz a barra andar entre as atualizacoes do SMTC. 200 ms mantem o segundo
  // virando sem atraso perceptivel e sem custo de quadro.
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 200);
    return () => window.clearInterval(id);
  }, []);

  const duration = dur.current.key === key ? dur.current.sec : reportedDur;
  let position =
    base.current.key === key ? projected(base.current, playing, Date.now()) : reportedPos;
  if (duration > 0) position = Math.min(position, duration);

  return { position: Math.max(0, position), duration, known: duration > 0 };
}

/** Posicao da base, avancada pelo relogio local enquanto a faixa toca. */
function projected(
  base: { pos: number; at: number },
  playing: boolean,
  now: number,
): number {
  if (!playing) return base.pos;
  return base.pos + Math.max(0, (now - base.at) / 1000);
}
