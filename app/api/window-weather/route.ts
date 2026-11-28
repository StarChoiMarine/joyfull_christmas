const endpoint = "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=weather_code&timezone=Asia%2FSeoul";
const weatherTtl = 600;
const retryTtl = 60;
type WeatherSnapshot = { code: number | null; expires: number };
let cached: WeatherSnapshot | undefined;

async function refreshWeather(): Promise<WeatherSnapshot> {
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error("Weather unavailable");
    const data = await response.json() as { current?: { weather_code?: number } };
    const code = data.current?.weather_code;
    if (typeof code !== "number") throw new Error("Missing weather code");
    return { code, expires: Date.now() + weatherTtl * 1000 };
  } catch {
    return { code: cached?.code ?? null, expires: Date.now() + retryTtl * 1000 };
  }
}

export async function GET() {
  if (!cached || cached.expires <= Date.now()) {
    cached = await refreshWeather();
  }
  return weatherResponse(cached);
}

function weatherResponse(snapshot: WeatherSnapshot) {
  const remaining = Math.max(0, Math.floor((snapshot.expires - Date.now()) / 1000));
  return Response.json({ code: snapshot.code }, { headers: { "Cache-Control": `public, max-age=${remaining}` } });
}
