"use client";

import { useEffect, useState } from "react";

interface Props {
  /** Timestamp (ms) of the last successful refresh, or null if none yet. */
  refreshedAt: number | null;
  /** Refresh interval in milliseconds. */
  intervalMs: number;
}

export default function RefreshCountdown({ refreshedAt, intervalMs }: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const totalSeconds = Math.round(intervalMs / 1000);

  let remaining = totalSeconds;
  if (refreshedAt != null) {
    const elapsed = now - refreshedAt;
    remaining = Math.max(0, Math.ceil((intervalMs - elapsed) / 1000));
  }

  return (
    <span
      className="tabular-nums text-sm font-semibold text-zinc-200"
      title="Próxima actualización"
    >
      {remaining}s
    </span>
  );
}
