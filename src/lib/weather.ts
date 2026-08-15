import { useEffect, useState } from "react";

/**
 * Clima pela Open-Meteo: dado real, sem chave de API e com CORS liberado,
 * entao o proprio webview busca. Localizacao vem das configuracoes.
 */
/** Vocabulario curto do clima. Vira chave de traducao na interface. */
export type WeatherKind =
  | "clear"
  | "partly"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "showers"
  | "storm";

export interface Weather {
  tempC: number;
  code: number;
  kind: WeatherKind;
  hourly: { hour: number; tempC: number }[];
}

/** Codigos WMO agrupados no vocabulario curto que a interface usa. */
function describe(code: number): WeatherKind {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code <= 48) return "fog";
  if (code <= 57) return "drizzle";
  if (code <= 67) return "rain";
  if (code <= 77) return "snow";
  if (code <= 82) return "showers";
  if (code <= 86) return "snow";
  return "storm";
}

export function useWeather(
  enabled: boolean,
  lat: number,
  lon: number,
): { weather: Weather | null; failed: boolean } {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setWeather(null);
      setFailed(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const fetchWeather = async () => {
      try {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
          `&current=temperature_2m,weather_code&hourly=temperature_2m&forecast_days=2&timezone=auto`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        const now = new Date();
        const times: string[] = data.hourly?.time ?? [];
        const temps: number[] = data.hourly?.temperature_2m ?? [];
        const startIndex = times.findIndex((t) => new Date(t) > now);

        const hourly = (startIndex >= 0 ? times.slice(startIndex, startIndex + 5) : [])
          .map((t, i) => ({
            hour: new Date(t).getHours(),
            tempC: temps[startIndex + i],
          }))
          .filter((h) => Number.isFinite(h.tempC));

        if (cancelled) return;
        const code = data.current?.weather_code ?? 0;
        setWeather({
          tempC: data.current?.temperature_2m ?? 0,
          code,
          kind: describe(code),
          hourly,
        });
        setFailed(false);
      } catch (err) {
        if (cancelled || (err as Error).name === "AbortError") return;
        setFailed(true);
      }
    };

    void fetchWeather();
    // O tempo nao muda a cada segundo: 15 minutos basta e poupa a rede.
    const id = window.setInterval(() => void fetchWeather(), 15 * 60 * 1000);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(id);
    };
  }, [enabled, lat, lon]);

  return { weather, failed };
}
