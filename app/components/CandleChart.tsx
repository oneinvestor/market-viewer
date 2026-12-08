"use client";

import { useEffect, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle, Interval } from "@/lib/types";
import { ema, rsi } from "@/lib/indicators";
import IntervalSelector from "./IntervalSelector";

const REFRESH_MS = Number(process.env.NEXT_PUBLIC_REFRESH_MS ?? 15_000);

type Series = {
  candle: ISeriesApi<"Candlestick">;
  emaFast: ISeriesApi<"Line">;
  emaSlow: ISeriesApi<"Line">;
  volume: ISeriesApi<"Histogram">;
  rsi: ISeriesApi<"Line">;
};

function t(time: number) {
  return time as UTCTimestamp;
}

function clampPeriod(raw: number, fallback: number) {
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(500, Math.max(1, Math.floor(raw)));
}

function NumControl({
  label,
  value,
  onChange,
  colorClass,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  colorClass: string;
}) {
  return (
    <label className="flex items-center gap-1 text-[10px] uppercase tracking-wide">
      <span className={colorClass}>{label}</span>
      <input
        type="number"
        min={1}
        max={500}
        value={value}
        onChange={(e) => onChange(clampPeriod(Number(e.target.value), value))}
        className="w-11 rounded bg-zinc-800 px-1 py-0.5 text-[11px] text-zinc-200 outline-none focus:ring-1 focus:ring-zinc-600"
      />
    </label>
  );
}

export default function CandleChart({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<Series | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Per-chart configuration.
  const [interval, setIntervalSel] = useState<Interval>("1h");
  const [emaFast, setEmaFast] = useState(50);
  const [emaSlow, setEmaSlow] = useState(200);
  const [rsiPeriod, setRsiPeriod] = useState(14);

  // Create chart once.
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#a1a1aa",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(63,63,70,0.3)" },
        horzLines: { color: "rgba(63,63,70,0.3)" },
      },
      rightPriceScale: { borderColor: "#3f3f46" },
      timeScale: {
        borderColor: "#3f3f46",
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: { mode: CrosshairMode.Normal },
    });

    const candle = chart.addSeries(CandlestickSeries, {
      upColor: "#34d399",
      downColor: "#f87171",
      borderVisible: false,
      wickUpColor: "#34d399",
      wickDownColor: "#f87171",
    });
    const emaFastSeries = chart.addSeries(LineSeries, {
      color: "#60a5fa",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const emaSlowSeries = chart.addSeries(LineSeries, {
      color: "#f59e0b",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const volume = chart.addSeries(
      HistogramSeries,
      { priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false },
      1,
    );
    const rsiSeries = chart.addSeries(
      LineSeries,
      {
        color: "#c084fc",
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      },
      2,
    );
    rsiSeries.createPriceLine({ price: 70, color: "#52525b", lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: "" });
    rsiSeries.createPriceLine({ price: 30, color: "#52525b", lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: "" });

    // Pane sizing: price chart big, volume & RSI compact.
    const panes = chart.panes();
    panes[0]?.setStretchFactor(5);
    panes[1]?.setStretchFactor(1);
    panes[2]?.setStretchFactor(2);

    chartRef.current = chart;
    seriesRef.current = {
      candle,
      emaFast: emaFastSeries,
      emaSlow: emaSlowSeries,
      volume,
      rsi: rsiSeries,
    };

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep intraday time labels only for shorter intervals.
  useEffect(() => {
    chartRef.current?.timeScale().applyOptions({
      timeVisible: interval === "1h" || interval === "4h",
    });
  }, [interval]);

  // Fetch candles on interval change + poll.
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/candles?symbol=${encodeURIComponent(id)}&interval=${interval}`,
          { cache: "no-store" },
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "error");
          setCandles(data.candles ?? []);
        } else {
          setError(null);
          setCandles(data.candles ?? []);
        }
      } catch (e) {
        if (active) setError((e as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id, interval]);

  // Push data into the chart whenever candles or indicator settings change.
  useEffect(() => {
    const s = seriesRef.current;
    if (!s || candles.length === 0) return;

    s.candle.setData(
      candles.map((c) => ({
        time: t(c.time),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );
    s.emaFast.setData(ema(candles, emaFast).map((p) => ({ time: t(p.time), value: p.value })));
    s.emaSlow.setData(ema(candles, emaSlow).map((p) => ({ time: t(p.time), value: p.value })));
    s.volume.setData(
      candles.map((c) => ({
        time: t(c.time),
        value: c.volume,
        color: c.close >= c.open ? "rgba(52,211,153,0.4)" : "rgba(248,113,113,0.4)",
      })),
    );
    s.rsi.setData(rsi(candles, rsiPeriod).map((p) => ({ time: t(p.time), value: p.value })));
    chartRef.current?.timeScale().fitContent();
  }, [candles, emaFast, emaSlow, rsiPeriod]);

  const noData = !loading && candles.length === 0;

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-zinc-200">{name}</span>
          <span className="text-[10px] uppercase tracking-wide text-zinc-600">
            {id}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <NumControl
            label={`EMA${emaFast}`}
            value={emaFast}
            onChange={setEmaFast}
            colorClass="text-blue-400"
          />
          <NumControl
            label={`EMA${emaSlow}`}
            value={emaSlow}
            onChange={setEmaSlow}
            colorClass="text-amber-400"
          />
          <NumControl
            label={`RSI${rsiPeriod}`}
            value={rsiPeriod}
            onChange={setRsiPeriod}
            colorClass="text-purple-400"
          />
          <IntervalSelector value={interval} onChange={setIntervalSel} />
        </div>
      </div>
      <div className="relative">
        <div ref={containerRef} className="h-[360px] w-full" />
        {loading && candles.length === 0 && (
          <div className="absolute inset-0 grid place-items-center text-xs text-zinc-500">
            Cargando…
          </div>
        )}
        {noData && (
          <div className="absolute inset-0 grid place-items-center text-xs text-zinc-500 text-center px-4">
            {error
              ? `Sin datos (${error})`
              : "Sin histórico todavía — se irá construyendo con cada actualización."}
          </div>
        )}
      </div>
    </div>
  );
}
