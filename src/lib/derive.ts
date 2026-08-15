import type { Disk, Telemetry } from "./types";

/** Sensor mais quente da maquina, para o cartao de alerta da Home. */
export function hottest(t: Telemetry | null): { label: string; tempC: number } | null {
  if (!t) return null;

  const candidates: { label: string; tempC: number | null }[] = [
    { label: "CPU", tempC: t.cpu.hottestCoreC ?? t.cpu.tempC },
    { label: "GPU", tempC: t.gpu?.hotspotC ?? t.gpu?.tempC ?? null },
    ...t.disks.map((d) => ({ label: d.mount, tempC: d.tempC })),
  ];

  const valid = candidates.filter(
    (c): c is { label: string; tempC: number } => c.tempC !== null && Number.isFinite(c.tempC),
  );
  if (valid.length === 0) return null;

  return valid.reduce((a, b) => (b.tempC > a.tempC ? b : a));
}

/** Fan da CPU: o LHM nomeia de formas diferentes por placa. */
export function cpuFan(t: Telemetry | null): number | null {
  if (!t || t.fans.length === 0) return null;
  const match = t.fans.find((f) => /cpu|tower|pump/i.test(f.name));
  return (match ?? t.fans[0]).rpm;
}

/** Volume onde o Windows esta, com fallback para o primeiro disco. */
export function systemDisk(t: Telemetry | null): Disk | null {
  if (!t || t.disks.length === 0) return null;
  return t.disks.find((d) => d.mount.toUpperCase().startsWith("C")) ?? t.disks[0];
}

export function usedPct(disk: Disk): number {
  if (disk.totalBytes <= 0) return 0;
  return ((disk.totalBytes - disk.freeBytes) / disk.totalBytes) * 100;
}

/** Cor do volume conforme o quanto ja foi ocupado. */
export function diskTone(disk: Disk): string {
  const used = usedPct(disk);
  if (used >= 92) return "#ffb347";
  if (used >= 75) return "#8f9dff";
  return "#5ab0ff";
}

export function memPct(t: Telemetry | null): number | null {
  if (!t || t.memory.totalBytes <= 0) return null;
  return (t.memory.usedBytes / t.memory.totalBytes) * 100;
}

export function vramPct(t: Telemetry | null): number | null {
  const used = t?.gpu?.vramUsedMb;
  const total = t?.gpu?.vramTotalMb;
  if (!used || !total || total <= 0) return null;
  return (used / total) * 100;
}
