"use client";

import { useEffect, useState } from "react";

const clock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function weatherName(code: number | null) {
  if (code === null) return ["unknown", "날씨 확인 중"];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ["snow", "눈"];
  if (code >= 51) return ["rain", code >= 95 ? "뇌우" : "비"];
  if (code >= 2) return ["cloud", code >= 45 ? "안개" : "흐림"];
  return ["clear", "맑음"];
}

export default function RoomWindow() {
  const [time, setTime] = useState("");
  const [code, setCode] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setTime(clock.format(new Date()));
    const weather = async () => {
      try {
        const response = await fetch("/api/window-weather");
        const data = await response.json() as { code: number | null };
        if (response.ok) setCode(data.code);
      } catch { /* The clock works when the weather service is unavailable. */ }
    };
    tick();
    void weather();
    const clockTimer = window.setInterval(tick, 15_000);
    const weatherTimer = window.setInterval(weather, 600_000);
    return () => { window.clearInterval(clockTimer); window.clearInterval(weatherTimer); };
  }, []);
  const hour = Number(time.slice(0, 2));
  const phase = hour >= 8 && hour < 16 ? "day" : hour >= 6 && hour < 8 ? "dawn" : hour >= 16 && hour < 19 ? "dusk" : "night";
  const [kind, label] = weatherName(code);
  return (
    <>
      <div className={`window-scene window-${phase} weather-${kind}`} aria-hidden="true">
        <span className="moon" />
        <span className="window-star star-one">✦</span>
        <span className="window-star star-two">·</span>
        <span className="window-cloud" />
        <span className="window-hill hill-one" />
        <span className="window-hill hill-two" />
        {(kind === "snow" || kind === "rain") && <span className="window-precipitation" />}
      </div>
      <a className="window-weather-label" href="https://open-meteo.com/" target="_blank" rel="noreferrer" title="날씨 데이터: Open-Meteo">서울 {time} · {label}</a>
    </>
  );
}
