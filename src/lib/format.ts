/** Formatacao de leituras. Tudo com casas fixas para o numero nao "pular". */

import type { Lang } from "./i18n";

/**
 * Calendario por idioma. Escrito a mao em vez de `toLocaleDateString`: o
 * painel usa tudo em caixa alta e abreviado em tres letras, e o Intl entrega
 * "sáb." em portugues e "Sat" em ingles, com ponto sobrando e largura
 * variavel. Aqui as duas linguas ficam com a mesma metrica.
 */
interface Calendar {
  days: string[];
  months: string[];
  daysLong: string[];
  monthsLong: string[];
}

const CALENDARS: Record<Lang, Calendar> = {
  "en-US": {
    days: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"],
    months: [
      "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
      "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
    ],
    daysLong: [
      "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY",
    ],
    monthsLong: [
      "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
      "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
    ],
  },
  "pt-BR": {
    days: ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"],
    months: [
      "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
      "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
    ],
    daysLong: [
      "DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO",
    ],
    monthsLong: [
      "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
      "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO",
    ],
  },
};

const cal = (lang: Lang): Calendar => CALENDARS[lang] ?? CALENDARS["en-US"];

export const pad2 = (n: number) => String(Math.floor(n)).padStart(2, "0");

export function clockHHMM(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function clockHHMMSS(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function dateCompact(d: Date, lang: Lang): string {
  const c = cal(lang);
  return `${c.days[d.getDay()]} · ${pad2(d.getDate())} ${c.months[d.getMonth()]} ${d.getFullYear()}`;
}

export function dateLong(d: Date, lang: Lang): string {
  const c = cal(lang);
  // Em portugues o dia vem antes do mes ligado por "de": "SEXTA 13 DE AGOSTO".
  const joiner = lang === "pt-BR" ? " DE " : " ";
  return `${c.daysLong[d.getDay()]} ${d.getDate()}${joiner}${c.monthsLong[d.getMonth()]}`;
}

export function dateShort(d: Date, lang: Lang): string {
  const c = cal(lang);
  return `${c.days[d.getDay()]} ${pad2(d.getDate())} ${c.months[d.getMonth()]}`;
}

/** Semana ISO, exibida no cartao de relogio do modo Advanced. */
export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - start.getTime()) / 86400000 + 1) / 7);
}

export function uptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}d ${pad2(h)}:${pad2(m)}` : `${pad2(h)}:${pad2(m)}`;
}

export function mmss(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  return `${m}:${pad2(sec % 60)}`;
}

const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

/** Tamanho absoluto: "1.2 TB", "588 GB". */
export function bytes(n: number, digits?: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), UNITS.length - 1);
  const value = n / 1024 ** i;
  const d = digits ?? (value >= 100 ? 0 : value >= 10 ? 1 : 2);
  return `${value.toFixed(d)} ${UNITS[i]}`;
}

/** So o numero, para quando a unidade vai em outro elemento. */
export function bytesValue(n: number, unit: "GB" | "TB" | "MB"): number {
  const div = unit === "TB" ? 1024 ** 4 : unit === "GB" ? 1024 ** 3 : 1024 ** 2;
  return n / div;
}

/** Taxa de transferencia: "48.6 MB/s". */
export function rate(bps: number): string {
  return `${bytes(bps, undefined)}/s`;
}

export function rateValue(bps: number): { value: string; unit: string } {
  if (!Number.isFinite(bps) || bps <= 0) return { value: "0.0", unit: "KB/s" };
  const i = Math.min(Math.floor(Math.log(bps) / Math.log(1024)), UNITS.length - 1);
  const v = bps / 1024 ** i;
  return { value: v.toFixed(v >= 100 ? 0 : 1), unit: `${UNITS[i]}/s` };
}

/**
 * Par subida/descida em uma unidade so, como na barra de status do mockup
 * ("↑ 2.4 ↓ 48.6 MB/s"). A unidade e a do maior dos dois: formatar cada um
 * na sua e mostrar apenas uma faria o menor ser lido na escala errada.
 */
export function ratePair(
  up: number,
  down: number,
): { up: string; down: string; unit: string } {
  const peak = Math.max(up, down, 1);
  const i = Math.min(Math.floor(Math.log(peak) / Math.log(1024)), UNITS.length - 1);
  const div = 1024 ** i;
  const fmt = (v: number) => {
    const scaled = Math.max(0, v) / div;
    return scaled.toFixed(scaled >= 100 ? 0 : 1);
  };
  return { up: fmt(up), down: fmt(down), unit: `${UNITS[i]}/s` };
}

export function pct(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "--";
  return n.toFixed(digits);
}

/** Converte e formata temperatura conforme a unidade escolhida. */
export function temp(c: number | null | undefined, unit: "c" | "f"): string {
  if (c === null || c === undefined || !Number.isFinite(c)) return "--";
  return unit === "f" ? Math.round(c * 1.8 + 32).toString() : Math.round(c).toString();
}

export function tempUnitLabel(unit: "c" | "f"): string {
  return unit === "f" ? "°F" : "°C";
}

/** Leitura de temperatura pronta: "62 °C" ou "--" quando o sensor falta. */
export function tempFull(c: number | null | undefined, unit: "c" | "f", space = true): string {
  const v = temp(c, unit);
  if (v === "--") return "--";
  return `${v}${space ? " " : ""}${tempUnitLabel(unit)}`;
}

/** Numero com casas fixas, ou "--" quando o sensor nao existe. */
export function num(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "--";
  return n.toFixed(digits);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

/** Nome de processo sem extensao, para caber na lista. */
export function procName(name: string): string {
  return name.replace(/\.exe$/i, "");
}
