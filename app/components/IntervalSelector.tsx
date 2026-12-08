"use client";

import type { Interval } from "@/lib/types";

const OPTIONS: { value: Interval; label: string }[] = [
  { value: "1h", label: "1H" },
  { value: "4h", label: "4H" },
  { value: "1d", label: "Diario" },
  { value: "1w", label: "Semanal" },
];

export default function IntervalSelector({
  value,
  onChange,
}: {
  value: Interval;
  onChange: (v: Interval) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border border-zinc-700 bg-zinc-900 p-0.5">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`px-2 py-1 text-xs font-medium rounded-md transition-colors ${
            value === opt.value
              ? "bg-zinc-100 text-zinc-900"
              : "text-zinc-400 hover:text-zinc-100"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
