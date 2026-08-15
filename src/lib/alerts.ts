import * as f from "./format";
import type { Key } from "./i18n";
import type { Telemetry } from "./types";

/**
 * Avisos derivados da telemetria real. Nada aqui e inventado: cada alerta tem
 * um sensor por tras. O texto sai como chave de traducao e variaveis, para o
 * mesmo alerta poder ser mostrado nos dois idiomas sem ser recalculado.
 */

export type AlertTone = "warn" | "info";

export interface Alert {
  /** Identidade da *condicao*, nao da ocorrencia: e o que evita repetir o
   *  mesmo aviso a cada quadro enquanto a condicao continua valendo. */
  id: string;
  kind: Key;
  message: Key;
  vars?: Record<string, string | number>;
  tone: AlertTone;
}

/** Limiares. Ficam juntos para nao se perderem no meio da logica. */
const HOT_C = 80;
const DISK_FULL_PCT = 92;
const MEMORY_PCT = 0.9;

export function deriveAlerts(t: Telemetry | null, unit: "c" | "f"): Alert[] {
  if (!t) return [];
  const out: Alert[] = [];

  const candidates: { label: string; tempC: number | null }[] = [
    { label: "CPU", tempC: t.cpu.hottestCoreC ?? t.cpu.tempC },
    { label: "GPU", tempC: t.gpu?.hotspotC ?? t.gpu?.tempC ?? null },
    ...t.disks.map((d) => ({ label: d.mount, tempC: d.tempC })),
  ];
  const hottest = candidates
    .filter((c): c is { label: string; tempC: number } => Number.isFinite(c.tempC as number))
    .reduce<{ label: string; tempC: number } | null>(
      (a, b) => (a === null || b.tempC > a.tempC ? b : a),
      null,
    );

  if (hottest && hottest.tempC >= HOT_C) {
    out.push({
      id: "thermal",
      kind: "alert.kind.thermal",
      message: "alert.thermal",
      vars: { label: hottest.label, temp: f.tempFull(hottest.tempC, unit) },
      tone: "warn",
    });
  }

  for (const d of t.disks) {
    const used = d.totalBytes > 0 ? ((d.totalBytes - d.freeBytes) / d.totalBytes) * 100 : 0;
    if (used >= DISK_FULL_PCT) {
      out.push({
        id: `disk-${d.mount}`,
        kind: "alert.kind.storage",
        message: "alert.disk",
        vars: { mount: d.mount, free: f.bytes(d.freeBytes, 0) },
        tone: "warn",
      });
    }
  }

  if (t.memory.totalBytes > 0 && t.memory.usedBytes / t.memory.totalBytes >= MEMORY_PCT) {
    out.push({
      id: "memory",
      kind: "alert.kind.memory",
      message: "alert.memory",
      vars: { pct: Math.round((t.memory.usedBytes / t.memory.totalBytes) * 100) },
      tone: "warn",
    });
  }

  if (!t.bridge.connected) {
    out.push({
      id: "bridge",
      kind: "alert.kind.sensors",
      message: "alert.bridgeDown",
      tone: "warn",
    });
  } else if (!t.bridge.elevated) {
    out.push({
      id: "elevation",
      kind: "alert.kind.sensors",
      message: "alert.noAdmin",
      tone: "info",
    });
  }

  return out;
}
