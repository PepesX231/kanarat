import { cacheLife } from "next/cache";
import { SCHOOL_LOCATION } from "@/lib/air";
import type { Forecast, Hour } from "@/lib/weather";

const URL_ =
  "https://api.open-meteo.com/v1/forecast" +
  `?latitude=${SCHOOL_LOCATION.lat}&longitude=${SCHOOL_LOCATION.lon}` +
  "&hourly=precipitation_probability,precipitation,temperature_2m,apparent_temperature,uv_index,weather_code" +
  "&timezone=Asia%2FBangkok&forecast_days=3";

export async function GET() {
  try {
    return Response.json(await getForecast());
  } catch (e) {
    console.error("open-meteo:", e);
    return Response.json({ error: "ดึงพยากรณ์อากาศไม่ได้ตอนนี้" }, { status: 503 });
  }
}

async function getForecast(): Promise<Forecast> {
  "use cache";
  cacheLife({ stale: 600, revalidate: 1800, expire: 7200 });
  const res = await fetch(URL_, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`open-meteo ${res.status}`);
  const j = (await res.json()) as {
    hourly: {
      time: string[];
      precipitation_probability: (number | null)[];
      precipitation: (number | null)[];
      temperature_2m: (number | null)[];
      apparent_temperature: (number | null)[];
      uv_index: (number | null)[];
      weather_code: (number | null)[];
    };
  };
  const h = j.hourly;
  const hours: Hour[] = h.time.map((time, i) => ({
    time,
    rain: h.precipitation_probability[i] ?? 0,
    mm: h.precipitation[i] ?? 0,
    temp: h.temperature_2m[i] ?? 0,
    feels: h.apparent_temperature[i] ?? 0,
    uv: h.uv_index[i] ?? 0,
    code: h.weather_code[i] ?? 0,
  }));
  return { hours, fetchedAt: new Date().toISOString() };
}
