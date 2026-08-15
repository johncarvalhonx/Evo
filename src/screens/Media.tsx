import { AlbumArt } from "../components/AlbumArt";
import { Equalizer, NextIcon, PauseIcon, PlayIcon, PrevIcon } from "../components/Icons";
import { Marquee } from "../components/Marquee";
import { ScreenFrame, Tile } from "../components/ScreenFrame";
import { Seekbar } from "../components/Seekbar";
import * as f from "../lib/format";
import { useT } from "../lib/i18n";
import { useTrackTime } from "../lib/nowplaying";
import { useClock, useEvo } from "../lib/store";

export function Media() {
  const { telemetry: t, media, controlMedia, seekMedia } = useEvo();
  const { t: tr } = useT();
  const now = useClock();

  const { position, duration, known } = useTrackTime(media);
  const active = media?.active ?? false;

  return (
    <ScreenFrame
      subtitle={tr("media.subtitle")}
      background="radial-gradient(1000px 800px at 80% -10%,rgba(120,130,255,.28),transparent 62%),var(--evo-bg-grid)"
      items={[
        active ? `${tr("media.source")}: ${media?.source}` : tr("media.noSession"),
        `CPU ${t ? Math.round(t.cpu.usage) : "--"}%`,
        f.clockHHMM(now),
      ]}
    >
      <div style={{ flex: "0 0 620px", display: "flex", flexDirection: "column", gap: 22 }}>
        <AlbumArt
          src={media?.art ?? null}
          size={620}
          radius={30}
          stripe={28}
          fit="contain"
          shadow="0 30px 70px rgba(0,0,0,.5)"
        >
          <div
            className="mono"
            style={{
              fontSize: 13,
              letterSpacing: ".22em",
              color: "var(--evo-ink-45)",
              paddingBottom: 26,
            }}
          >
            {tr(active ? "media.noArt" : "media.artworkSlot")}
          </div>
        </AlbumArt>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
        <Tile flex={1.5} gap={18} padding="30px 34px" justify="center">
          <div className="label">
            {active ? `${tr("media.nowPlaying")} · ${media?.source}` : tr("media.nowPlaying")}
          </div>
          <Marquee
            text={(active ? media?.title : tr("player.nothing")) ?? ""}
            style={{
              fontSize: 58,
              fontWeight: 500,
              letterSpacing: "-.02em",
              lineHeight: 1.1,
            }}
          />
          <Marquee
            text={(active ? media?.artist : tr("media.playSomething")) ?? ""}
            style={{ fontSize: 26, color: "var(--evo-ink-60)" }}
          />
          {active && media?.album && (
            <div
              className="mono"
              style={{ fontSize: 14, letterSpacing: ".2em", color: "var(--evo-ink-45)" }}
            >
              {media.album.toUpperCase()}
            </div>
          )}

          {/* Sem duracao nao ha o que percorrer: navegadores costumam nao
              publicar a linha do tempo no SMTC. Melhor dizer isso do que
              exibir uma barra travada em 0:00. */}
          {!known ? (
            <div
              className="mono"
              style={{ fontSize: 14, color: "var(--evo-ink-45)", marginTop: 6 }}
            >
              {active ? tr("media.noPosition") : ""}
            </div>
          ) : (
            <Seekbar
              position={position}
              duration={duration}
              known={known}
              canSeek={media?.canSeek ?? false}
              onSeek={seekMedia}
            />
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 8 }}>
            <Round onClick={() => controlMedia("previous")} label={tr("player.previous")}>
              <PrevIcon size={13} />
            </Round>
            <div
              onClick={() => controlMedia("playpause")}
              className="tap btn btn--circle btn--accent"
              role="button"
              aria-label={tr(media?.playing ? "player.pause" : "player.play")}
              style={{ width: 84, height: 84, minWidth: 84 }}
            >
              {media?.playing ? (
                <PauseIcon w={6} h={28} gap={6} />
              ) : (
                <PlayIcon size={20} color="#04102e" nudge={5} />
              )}
            </div>
            <Round onClick={() => controlMedia("next")} label={tr("player.next")}>
              <NextIcon size={13} />
            </Round>
            <div style={{ flex: 1, display: "flex", justifyContent: "flex-end" }}>
              <Equalizer
                bars={6}
                width={5}
                height={52}
                gap={6}
                color="rgba(140,190,255,.65)"
                playing={media?.playing ?? false}
              />
            </div>
          </div>
        </Tile>

        {/* O SMTC entrega faixa e transporte, nao a fila do player: em vez de
            inventar uma lista, mostramos o que a sessao realmente informa. */}
        <Tile flex={1} gap={14} padding="26px 34px">
          <div className="label">{tr("media.session")}</div>
          <Row
            label={tr("media.row.source")}
            value={active ? (media?.source ?? "--") : tr("media.noActiveSession")}
          />
          <Row
            label={tr("media.row.status")}
            value={tr(
              media?.playing ? "player.playing" : active ? "player.paused" : "media.idle",
            )}
          />
          <Row
            label={tr("media.row.position")}
            value={
              known ? `${f.mmss(position)} / ${f.mmss(duration)}` : tr("media.notReported")
            }
          />
          <Row
            label={tr("media.row.artwork")}
            value={tr(media?.art ? "media.embedded" : "media.notProvided")}
          />
          <div
            className="mono"
            style={{ fontSize: 12, color: "var(--evo-ink-42)", marginTop: 4, lineHeight: 1.6 }}
          >
            {tr("media.smtcNote")}
          </div>
        </Tile>
      </div>
    </ScreenFrame>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="mono"
      style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}
    >
      <span style={{ color: "var(--evo-ink-55)" }}>{label}</span>
      <span
        style={{
          maxWidth: 340,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {value}
      </span>
    </div>
  );
}

function Round({
  children,
  onClick,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
}) {
  return (
    <div
      onClick={onClick}
      className="tap btn btn--circle"
      role="button"
      aria-label={label}
      style={{ width: 64, height: 64 }}
    >
      {children}
    </div>
  );
}
