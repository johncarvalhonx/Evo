import type { CSSProperties, ReactNode } from "react";

export type OrbTone = "cpu" | "gpu" | "mem";

interface Tone {
  /** Comeco e fim do arco: o gradiente ao longo do curso da a sensacao de
   *  medidor, coisa que uma cor chapada nao da. */
  from: string;
  to: string;
  /** Ponta do arco, mais clara que o fim: marca onde a leitura esta. */
  tip: string;
  glow: string;
  /** Corpo da esfera, do lado aceso ao lado na sombra. Os tres vem de
   *  theme.css: e o material do orbe que muda entre os temas. */
  lit: string;
  core: string;
  shade: string;
  bounce: string;
  sub: string;
}

const TONES: Record<OrbTone, Tone> = {
  cpu: {
    from: "#2b5cff",
    to: "#5ab0ff",
    tip: "#bfe2ff",
    glow: "rgba(70,150,255,.22)",
    lit: "var(--evo-cpu-lit)",
    core: "var(--evo-cpu-core)",
    shade: "var(--evo-cpu-shade)",
    bounce: "rgba(90,176,255,.26)",
    sub: "var(--evo-cpu-text)",
  },
  gpu: {
    from: "#5a5cff",
    to: "#8f9dff",
    tip: "#d6dbff",
    glow: "rgba(120,130,255,.24)",
    lit: "var(--evo-gpu-lit)",
    core: "var(--evo-gpu-core)",
    shade: "var(--evo-gpu-shade)",
    bounce: "rgba(143,157,255,.26)",
    sub: "var(--evo-gpu-text)",
  },
  mem: {
    from: "#2196b8",
    to: "#4fd6e6",
    tip: "#c3f5fb",
    glow: "rgba(79,214,230,.18)",
    lit: "var(--evo-mem-lit)",
    core: "var(--evo-mem-core)",
    shade: "var(--evo-mem-shade)",
    bounce: "rgba(79,214,230,.22)",
    sub: "var(--evo-mem-text)",
  },
};

/**
 * Direcao da luz, em porcentagem da caixa do nucleo. Todas as camadas da
 * esfera saem daqui: o gradiente do corpo, o brilho especular e o sinal dos
 * deslocamentos das sombras internas. Mudar so este par gira a iluminacao
 * inteira sem desmontar o resto.
 */
const LIGHT = { x: 30, y: 22 };

/**
 * Diametro do nucleo no orbe padrao (330px menos mostrador e arco dos dois
 * lados). E a medida em que as camadas de luz abaixo foram desenhadas, entao
 * e ela que serve de unidade para reescalar a esfera em qualquer tamanho.
 */
const SPHERE_BASE = 280;

/** Tamanho em que o medidor inteiro foi desenhado. Toda medida abaixo sai
 *  daqui, entao encolher o widget nao redesenha nada, so reescala. */
const GAUGE_BASE = 330;

/**
 * Material da esfera: o corpo iluminado por uma fonte so, mais as quatro
 * camadas de sombra que dao o volume. Vive fora do <Orb> porque os aneis
 * menores (memoria na Home, GPU no Monitor) usam o mesmo vidro no miolo;
 * duplicado, o primeiro ajuste de iluminacao deixaria os dois fora de
 * sincronia. `diameter` e o do proprio nucleo, nao o do widget inteiro.
 */
export function sphereFace(tone: OrbTone, diameter: number): CSSProperties {
  const t = TONES[tone];
  const u = diameter / SPHERE_BASE;
  return {
    /* `farthest-side` e proposital: no padrao (farthest-corner) os 100% caem
       no canto da caixa, fora do circulo, e o lado na sombra nunca chega a
       escurecer de verdade. */
    background: `radial-gradient(circle farthest-side at ${LIGHT.x}% ${LIGHT.y}%, ${t.lit} 0%, ${t.core} 52%, ${t.shade} 100%)`,
    boxShadow: [
      /* Fio de luz na borda que a fonte atinge de raspao. */
      `inset ${3 * u}px ${4 * u}px 0 ${-2 * u}px var(--evo-orb-edge)`,
      /* Contorno na borda oposta a luz. E o que mais vende esfera: sem ele o
         lado escuro encosta no fundo e a silhueta some. Antes do terminador
         na lista = pintado por cima dele. */
      `inset ${-7 * u}px ${-9 * u}px ${14 * u}px ${-5 * u}px var(--evo-orb-rim)`,
      /* Terminador: aprofunda a passagem de luz para sombra. */
      `inset ${-16 * u}px ${-20 * u}px ${46 * u}px var(--evo-orb-shadow)`,
      /* Luz ambiente enchendo o lado aceso. */
      `inset ${12 * u}px ${14 * u}px ${34 * u}px var(--evo-orb-fill)`,
      /* Sombra projetada: apoia a esfera no painel. */
      `0 ${26 * u}px ${60 * u}px var(--evo-orb-drop)`,
    ].join(","),
  };
}

/**
 * Brilho especular da esfera. Fica *dentro* do nucleo (que precisa de
 * `overflow: hidden`) para o recorte prende-lo ao vidro em vez de deixa-lo
 * escorrer por cima do arco.
 */
export function SphereSheen({ diameter }: { diameter: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left: `${LIGHT.x - 16}%`,
        top: `${LIGHT.y - 12}%`,
        width: "33%",
        height: "19%",
        borderRadius: "50%",
        background: "linear-gradient(180deg, var(--evo-orb-sheen), transparent)",
        filter: `blur(${(8 * diameter) / SPHERE_BASE}px)`,
        pointerEvents: "none",
      }}
    />
  );
}

/**
 * Recorte em anel. `closest-side` e obrigatorio: sem ele o 100% do
 * radial-gradient e a meia-diagonal da caixa, e a faixa recortada cai bem mais
 * para dentro do que a conta indica (foi o que jogou as marcacoes para dentro
 * do vidro e deixou o arco vazar como uma pizza atras dele).
 */
function annulus(box: number, thickness: number) {
  const inner = (1 - (2 * thickness) / box) * 100;
  const shape = `radial-gradient(circle closest-side, transparent 0 ${inner}%, #000 ${inner}% 100%)`;
  return { WebkitMaskImage: shape, maskImage: shape };
}

/** Acima disso o medidor troca de cor: le como aviso antes de ler o numero. */
const WARN_PCT = 90;
const WARN = { from: "#ff8f5d", to: "#ffb347", tip: "#ffe0b0", sub: "var(--evo-warn-text)" };

/** Cores de uma leitura, ja com a troca de aviso aplicada. Exportada porque o
 *  texto e o ponto da legenda, fora do medidor, seguem a mesma decisao. */
export function gaugePaint(tone: OrbTone, value: number | null): Tone {
  const t = TONES[tone];
  const has = value !== null && Number.isFinite(value);
  return has && (value as number) >= WARN_PCT ? { ...t, ...WARN } : t;
}

/**
 * O medidor: mostrador, arco e a esfera no meio.
 *
 * E a mesma peca que o <Orb> monta em 330px e que os cartoes menores montam em
 * ~110px, e nao dois desenhos parecidos. Quando eram dois, o pequeno acabava
 * virando um aro grosso em volta de um vidro (a bitola relativa era quase o
 * triplo) e as duas pecas nao pareciam do mesmo aparelho.
 *
 * Toda medida sai de `size` pela unidade `u` do desenho original de 330px,
 * entao encolher nao troca a familia: o arco continua um fio correndo rente ao
 * vidro, com o mostrador por fora e o bisel costurando os dois.
 */
export function SphereGauge({
  tone,
  value,
  size,
  dial,
  halo,
  arc,
  children,
}: {
  tone: OrbTone;
  /** 0..100, ou nulo quando o sensor nao respondeu. */
  value: number | null;
  size: number;
  /**
   * Marcacoes do mostrador. Em tamanho pequeno os 60 tracos curtos viram uma
   * serrilha cinza, entao o padrao cai para as 12 marcas longas e some de vez
   * quando nem elas cabem.
   */
  dial?: "full" | "sparse" | "none";
  /** Aura por tras do vidro. Ocupa 16% para fora, entao so no tamanho grande. */
  halo?: boolean;
  /** Cores do arco, para um cartao com identidade propria. Sem isto valem as
   *  do tom, com a troca de aviso automatica. */
  arc?: { from: string; to: string; tip: string };
  children?: ReactNode;
}) {
  const paint = { ...gaugePaint(tone, value), ...(arc ?? {}) };
  const has = value !== null && Number.isFinite(value);
  const pct = has ? Math.max(0, Math.min(100, value as number)) : 0;

  const u = size / GAUGE_BASE;
  const marks = dial ?? (size >= 240 ? "full" : size >= 92 ? "sparse" : "none");
  const showHalo = halo ?? size >= 240;

  const dialInset = marks === "none" ? 5 * u : 14 * u; // faixa das marcacoes
  const ring = 11 * u; // bitola do arco
  const coreInset = dialInset + ring;
  const core = size - 2 * coreInset;

  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
      {showHalo && (
        // Aura ampla e macia atras do vidro. Gradiente em vez de blur, que a
        // esse tamanho custaria uma textura enorme.
        <div
          style={{
            position: "absolute",
            inset: -0.16 * size,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${paint.glow} 0 38%, transparent 72%)`,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Marcacoes, como num instrumento: 60 tracos curtos a cada 6deg e um
          traco longo a cada 30deg. Puro gradiente, nenhum elemento por traco. */}
      {marks === "full" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background:
              "repeating-conic-gradient(from 0deg, rgba(var(--evo-ink-rgb),.5) 0deg 0.5deg, transparent 0.5deg 6deg)",
            ...annulus(size, 7 * u),
            opacity: 0.3,
            pointerEvents: "none",
          }}
        />
      )}
      {marks !== "none" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: `repeating-conic-gradient(from 0deg, rgba(var(--evo-ink-rgb),.6) 0deg ${
              marks === "full" ? 0.9 : 1.6
            }deg, transparent ${marks === "full" ? 0.9 : 1.6}deg 30deg)`,
            ...annulus(size, 12 * u),
            opacity: 0.42,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Arco. O `--evo-arc` e propriedade registrada (theme.css), entao a
          transicao interpola em vez de saltar a cada amostra. `from 0deg`
          porque o zero do conic ja e o topo: com -90deg a leitura comecava as
          9 horas sem que nenhuma conta estivesse errada. */}
      <div
        style={
          {
            position: "absolute",
            inset: dialInset,
            borderRadius: "50%",
            "--evo-arc": `${pct}%`,
            background: `conic-gradient(from 0deg,
              ${paint.from} 0%,
              ${paint.to} calc(var(--evo-arc) - 4%),
              ${paint.tip} var(--evo-arc),
              rgba(var(--evo-surface-rgb),.14) var(--evo-arc))`,
            // Sem o recorte, o conic pinta um disco inteiro e o setor aparece
            // atras do vidro, cortando o numero ao meio.
            ...annulus(size - 2 * dialInset, ring),
            transition: "--evo-arc 420ms ease-out",
          } as CSSProperties
        }
      />

      {/* Bisel: um fio claro por fora e sombra por dentro dao espessura ao
          arco, que sem isso parece um adesivo. */}
      <div
        style={{
          position: "absolute",
          inset: dialInset,
          borderRadius: "50%",
          boxShadow: `inset 0 0 0 1px rgba(var(--evo-surface-rgb),.09), 0 ${2 * u}px ${10 * u}px rgba(0,0,0,.35)`,
          pointerEvents: "none",
        }}
      />

      {/* A esfera. Iluminada por uma fonte so, no alto a esquerda: o corpo
          clareia na direcao dela e escurece no lado oposto. */}
      <div
        style={{
          position: "absolute",
          inset: coreInset,
          borderRadius: "50%",
          ...sphereFace(tone, core),
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 2 * u,
          overflow: "hidden",
        }}
      >
        <SphereSheen diameter={core} />

        {/* Luz de retorno do arco na base do vidro, puxada para o lado na
            sombra: e de la que a esfera precisa de socorro para nao virar uma
            mancha chapada, e e o que costura o arco ao vidro. */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: `radial-gradient(120% 74% at 58% 116%, ${paint.bounce}, transparent 62%)`,
            pointerEvents: "none",
          }}
        />

        {children}
      </div>
    </div>
  );
}

interface OrbProps {
  tone: OrbTone;
  /** Rotulo curto dentro do orbe: CPU, GPU, MEMORY. */
  kicker: string;
  /** 0..100. Define o arco e o numero grande. */
  value: number | null;
  /** Linha de leitura sob o numero. */
  sub: ReactNode;
  /** Legenda fora do orbe. */
  caption: string;
  size?: number;
  onClick?: () => void;
  /** Atraso da entrada, para os orbes subirem em cascata. */
  appearDelay?: number;
}

export function Orb({
  tone,
  kicker,
  value,
  sub,
  caption,
  size = 330,
  onClick,
  appearDelay = 0,
}: OrbProps) {
  const has = value !== null && Number.isFinite(value);
  // O medidor em si e o <SphereGauge>; aqui ficam so o conteudo do vidro e a
  // legenda, que precisam da mesma unidade de escala e da mesma cor de aviso.
  const paint = gaugePaint(tone, value);
  const u = size / GAUGE_BASE;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 20,
        // Sobe e some por opacity/translate: scale re-rasterizaria o blur
        // do reflexo e a sombra interna a cada quadro.
        animation: `evo-rise-in 560ms cubic-bezier(0.22, 0.9, 0.26, 1) ${appearDelay}ms both`,
      }}
    >
      <div
        onClick={onClick}
        style={{ cursor: onClick ? "pointer" : "default" }}
      >
        <SphereGauge tone={tone} value={value} size={size} dial="full" halo>
          <div
            className="mono"
            style={{
              position: "relative",
              fontSize: 13 * u,
              letterSpacing: ".38em",
              textIndent: ".38em",
              color: "var(--evo-ink-50)",
            }}
          >
            {kicker}
          </div>

          <div
            style={{
              position: "relative",
              fontSize: 82 * u,
              fontWeight: 300,
              lineHeight: 1.05,
              letterSpacing: "-.03em",
              fontVariantNumeric: "tabular-nums",
              // Degrade no numero: o topo lava um pouco, como vidro aceso.
              // Em --evo-ink-rgb, entao vira branco no escuro e tinta escura
              // no claro, legivel sobre o nucleo claro do orbe.
              backgroundImage:
                "linear-gradient(180deg,rgba(var(--evo-ink-rgb),1),rgba(var(--evo-ink-rgb),.72))",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            {has ? Math.round(value as number) : "--"}
            {/* Cor propria em vez de opacidade: dentro de um pai com
                background-clip:text, opacidade no filho apaga o glifo. */}
            <span style={{ fontSize: 32 * u, fontWeight: 400, color: "rgba(var(--evo-ink-rgb),.5)" }}>
              %
            </span>
          </div>

          {/* Fio separando leitura principal de detalhe. */}
          <div
            style={{
              position: "relative",
              width: 54 * u,
              height: 1,
              background: `linear-gradient(90deg,transparent,${paint.sub},transparent)`,
              opacity: 0.4,
              margin: `${3 * u}px 0 ${5 * u}px`,
            }}
          />

          <div
            className="mono"
            style={{
              position: "relative",
              fontSize: 15 * u,
              color: paint.sub,
              transition: "color 300ms linear",
            }}
          >
            {sub}
          </div>
        </SphereGauge>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div
          style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            background: paint.to,
            boxShadow: `0 0 12px ${paint.to}`,
            transition: "background 300ms linear",
          }}
        />
        <div style={{ fontSize: 19, fontWeight: 500, color: "rgba(var(--evo-ink-rgb),.78)" }}>
          {caption}
        </div>
      </div>
    </div>
  );
}
