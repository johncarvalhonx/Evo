import { Mark } from "../components/Mark";
import { useT } from "../lib/i18n";
import { useEvo } from "../lib/store";

/**
 * Splash de abertura. Os itens acendem conforme cada fonte responde de
 * verdade: nao e uma animacao decorativa com tempo fixo.
 */
export function Boot({ version, progress }: { version: string; progress: number }) {
  const { telemetry, media } = useEvo();
  const { t } = useT();

  const checks = [
    { label: t("boot.check.display"), ok: true },
    { label: t("boot.check.compute"), ok: !!telemetry },
    { label: t("boot.check.drives"), ok: (telemetry?.disks.length ?? 0) > 0 },
    { label: t("boot.check.media"), ok: !!media?.active },
    { label: t("boot.check.lighting"), ok: false },
  ];

  const host = telemetry?.host.name ?? "...";
  const geometry = `${window.screen.width} × ${window.screen.height}`;

  return (
    <div
      style={{
        width: 1920,
        height: 1080,
        position: "relative",
        overflow: "hidden",
        background: "var(--evo-boot-void)",
        color: "var(--evo-ink)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div className="evo-bg" style={{ background: "var(--evo-boot-bg)" }} />
      <div
        className="evo-bg"
        style={{
          backgroundImage: "radial-gradient(var(--evo-boot-dot) 1px,transparent 1px)",
          backgroundSize: "32px 32px",
          WebkitMaskImage: "radial-gradient(700px 700px at 50% 46%,#000,transparent 80%)",
          maskImage: "radial-gradient(700px 700px at 50% 46%,#000,transparent 80%)",
        }}
      />

      <div
        style={{
          position: "relative",
          width: 400,
          height: 400,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            border: "1px solid var(--evo-boot-ring)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 38,
            borderRadius: "50%",
            border: "1px solid var(--evo-boot-ring-soft)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background:
              "conic-gradient(from 0deg,transparent 0 62%,var(--evo-boot-spin) 92%,transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(circle,transparent 0 48%,#000 48% 50%,transparent 50%)",
            maskImage: "radial-gradient(circle,transparent 0 48%,#000 48% 50%,transparent 50%)",
            animation: "bootspin 1.6s linear infinite",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 74,
            borderRadius: "50%",
            background: "var(--evo-boot-orb)",
            boxShadow: "var(--evo-boot-orb-shadow)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* A marca do app, a mesma do icone do Windows. O arco que gira por
              fora e o mesmo gesto do simbolo, uma volta maior. */}
          <Mark size={146} variant="glyph" />
        </div>
      </div>

      <div
        style={{
          position: "relative",
          marginTop: 52,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 24,
        }}
      >
        <div
          style={{
            fontSize: 44,
            fontWeight: 600,
            letterSpacing: ".34em",
            textIndent: ".34em",
            textShadow: "var(--evo-boot-title)",
          }}
        >
          EVO
        </div>

        <div
          style={{
            width: 520,
            height: 5,
            borderRadius: 3,
            background: "var(--evo-boot-rail)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: `${Math.round(progress * 100)}%`,
              borderRadius: 3,
              background: "var(--evo-boot-fill)",
              transition: "width 260ms ease-out",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              width: "30%",
              background:
                "linear-gradient(90deg,transparent,var(--evo-boot-shimmer),transparent)",
              animation: "shimmer 1.8s linear infinite",
            }}
          />
        </div>

        <div
          className="mono"
          style={{
            fontSize: 17,
            letterSpacing: ".34em",
            color: "var(--evo-ink-60)",
            animation: "bootpulse 1.6s ease-in-out infinite",
          }}
        >
          {t("boot.connecting")}
        </div>

        <div
          className="mono"
          style={{
            display: "flex",
            gap: 34,
            fontSize: 14,
            letterSpacing: ".14em",
            color: "var(--evo-ink-42)",
            marginTop: 6,
          }}
        >
          {checks.map((c) => (
            <span key={c.label} style={{ color: c.ok ? "var(--evo-cpu-text)" : undefined }}>
              {c.ok ? "✓" : "·"} {c.label}
            </span>
          ))}
        </div>
      </div>

      <div
        className="mono"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 44,
          display: "flex",
          justifyContent: "space-between",
          padding: "0 56px",
          fontSize: 14,
          letterSpacing: ".18em",
          color: "var(--evo-boot-faint)",
        }}
      >
        <span>EVO {version}</span>
        <span>{host}</span>
        <span>{geometry}</span>
      </div>
    </div>
  );
}
