import type { ReactNode } from "react";
import { useT, type Key } from "../lib/i18n";
import { useEvo } from "../lib/store";
import type { MediaState, ScreenId } from "../lib/types";
import {
  BackIcon,
  BarsIcon,
  DotsIcon,
  DriveIcon,
  Equalizer,
  FanIcon,
  GearIcon,
  MonitorIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  SquareIcon,
} from "./Icons";
import { AlbumArt } from "./AlbumArt";
import { Marquee } from "./Marquee";

interface NavItem {
  id: ScreenId;
  label: Key;
  icon: ReactNode;
}

const NAV: NavItem[] = [
  { id: "monitor", label: "nav.monitor", icon: <MonitorIcon /> },
  { id: "media", label: "nav.media", icon: <PlayIcon size={14} color="var(--evo-chrome)" /> },
  { id: "network", label: "nav.network", icon: <BarsIcon /> },
  { id: "storage", label: "nav.storage", icon: <DriveIcon /> },
  { id: "cooling", label: "nav.cooling", icon: <FanIcon /> },
  { id: "settings", label: "nav.settings", icon: <GearIcon /> },
];

function CircleButton({
  children,
  onClick,
  strong = false,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  strong?: boolean;
  label: string;
}) {
  return (
    <div
      onClick={onClick}
      className={`tap btn btn--circle${strong ? " btn--strong" : ""}`}
      role="button"
      aria-label={label}
      style={{ width: 52, height: 52 }}
    >
      {children}
    </div>
  );
}

interface DockProps {
  screen: ScreenId;
  go: (screen: ScreenId) => void;
  onBack: () => void;
  onQuick: () => void;
  media: MediaState | null;
}

export function Dock({ screen, go, onBack, onQuick, media }: DockProps) {
  const { t } = useT();
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 120,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 36px",
        background: "linear-gradient(180deg,rgba(var(--evo-void-rgb),0),rgba(var(--evo-void-rgb),.9))",
        zIndex: 30,
        // Sobe uma unica vez, na revelacao pos-splash; navegar nao repete.
        animation: "evo-rise-in 460ms cubic-bezier(0.22, 0.9, 0.26, 1) 80ms both",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <CircleButton onClick={onBack} label={t("dock.back")}>
          <BackIcon />
        </CircleButton>
        <CircleButton onClick={() => go("home")} strong label={t("dock.home")}>
          <SquareIcon />
        </CircleButton>
        <CircleButton onClick={onQuick} label={t("dock.quick")}>
          <DotsIcon />
        </CircleButton>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "10px 18px",
          borderRadius: 26,
          background: "var(--evo-glass)",
          border: "1px solid rgba(var(--evo-surface-rgb),.11)",
          boxShadow: "inset 0 1px 0 rgba(var(--evo-surface-rgb),.16), 0 18px 40px rgba(0,0,0,.4)",
        }}
      >
        {NAV.map((item) => {
          const active = item.id === screen;
          return (
            <div
              key={item.id}
              onClick={() => go(item.id)}
              className="tap"
              role="button"
              aria-current={active}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 6,
                width: 86,
                minHeight: 76,
                // Nao pinta nada: e o recorte do halo de toque, que copia o
                // raio do proprio alvo.
                borderRadius: 20,
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: active ? "var(--evo-btn-on-face)" : "var(--evo-btn-face)",
                  border: active
                    ? "1px solid var(--evo-btn-on-border)"
                    : "1px solid var(--evo-btn-border)",
                  // O item escolhido sobe e acende: e o unico do grupo que
                  // ganha brilho, entao le como selecionado de longe.
                  boxShadow: active
                    ? "var(--evo-btn-inset), var(--evo-btn-on-glow)"
                    : "var(--evo-btn-inset)",
                  translate: active ? "0 -3px" : "0 0",
                  transition:
                    "background 220ms ease, border-color 220ms ease, box-shadow 220ms ease, translate 260ms cubic-bezier(0.22, 0.9, 0.26, 1)",
                }}
              >
                {item.icon}
              </div>
              <div
                className="mono"
                style={{
                  fontSize: 10.5,
                  letterSpacing: ".16em",
                  color: active ? "var(--evo-chrome)" : "var(--evo-ink-60)",
                  transition: "color 220ms ease",
                }}
              >
                {t(item.label)}
              </div>
            </div>
          );
        })}
      </div>

      <MiniPlayer media={media} onOpen={() => go("media")} />
    </div>
  );
}

function MiniPlayer({ media, onOpen }: { media: MediaState | null; onOpen: () => void }) {
  const { t } = useT();
  const { controlMedia } = useEvo();
  const active = media?.active ?? false;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "11px 20px",
        borderRadius: 24,
        background: "var(--evo-glass)",
        border: "1px solid rgba(var(--evo-surface-rgb),.11)",
        boxShadow: "inset 0 1px 0 rgba(var(--evo-surface-rgb),.16)",
      }}
    >
      {/* Capa e titulo abrem a tela de midia: sao alvos de toque como os
          outros, so que sem superficie propria. */}
      <div onClick={onOpen} className="tap" style={{ borderRadius: 13 }}>
        <AlbumArt src={media?.art ?? null} size={52} radius={13} stripe={12} />
      </div>

      <div
        onClick={onOpen}
        className="tap"
        style={{
          display: "flex",
          flexDirection: "column",
          // `stretch` e o que segura o texto: com `flex-start` cada linha
          // cresce ate o tamanho do conteudo e um titulo longo vaza o cartao.
          alignItems: "stretch",
          justifyContent: "center",
          gap: 3,
          minWidth: 192,
          maxWidth: 192,
          padding: "0 10px",
          marginLeft: -10,
          borderRadius: 14,
        }}
      >
        <Marquee
          text={active ? media?.title || t("dock.noTitle") : t("player.nothing")}
          style={{ fontSize: 16, fontWeight: 500 }}
        />
        <Marquee
          className="mono"
          text={active ? (media?.artist || "").toUpperCase() : t("dock.idle")}
          style={{ fontSize: 12, color: "var(--evo-ink-50)" }}
        />
      </div>

      <Equalizer playing={active && (media?.playing ?? false)} />

      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div
          onClick={() => controlMedia("playpause")}
          className="tap btn btn--circle"
          role="button"
          aria-label={media?.playing ? t("player.pause") : t("player.play")}
          style={{ width: 40, height: 40, minWidth: 40, minHeight: 40 }}
        >
          {media?.playing ? (
            <PauseIcon w={3} h={13} color="var(--evo-ink)" gap={3} />
          ) : (
            <PlayIcon size={11} nudge={3} />
          )}
        </div>
        <div
          onClick={() => controlMedia("next")}
          className="tap btn btn--circle"
          role="button"
          aria-label={t("player.next")}
          style={{ width: 40, height: 40, minWidth: 40, minHeight: 40 }}
        >
          <NextIcon size={9} />
        </div>
      </div>
    </div>
  );
}
