"use client";
// ข้อมูลสดที่หลายหน้าใช้ร่วมกัน: พยากรณ์อากาศ และฝุ่น
import { useEffect, useState } from "react";
import type { AirReading } from "./air";
import type { Forecast } from "./weather";

function usePoll<T>(url: string, everyMs: number) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j: T) => {
          if (alive) {
            setData(j);
            setFailed(false);
          }
        })
        .catch(() => alive && setFailed(true));
    load();
    const t = setInterval(load, everyMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [url, everyMs]);
  return { data, failed };
}

export const useForecast = () => usePoll<Forecast>("/api/weather", 30 * 60_000);
export const useAir = () => usePoll<AirReading>("/api/air", 15 * 60_000);
