import { SessionRecord } from "../lib/storage";

interface ProgressChartProps {
  sessions: SessionRecord[];
}

export function ProgressChart({ sessions }: ProgressChartProps) {
  const recent = sessions.slice(-20);
  const bestWpm = sessions.reduce((max, s) => Math.max(max, s.wpm), 0);
  const avgWpm =
    sessions.length > 0
      ? Math.round(sessions.reduce((sum, s) => sum + s.wpm, 0) / sessions.length)
      : 0;
  const avgAcc =
    sessions.length > 0
      ? Math.round(sessions.reduce((sum, s) => sum + s.accuracy, 0) / sessions.length)
      : 0;

  if (recent.length < 2) {
    return (
      <section className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-base font-medium text-[var(--text-main)]">
            Progress Over Time
          </h2>
          <span className="font-mono text-xs text-[var(--text-faint)]">
            {sessions.length} {sessions.length === 1 ? "round" : "rounds"}
          </span>
        </div>
        <p className="py-6 text-center text-xs text-[var(--text-faint)]">
          Finish at least 2 rounds in this mode to see your WPM &amp; accuracy trend chart.
        </p>
      </section>
    );
  }

  const width = 560;
  const height = 140;
  const padX = 24;
  const padY = 18;
  const maxWpm = Math.max(60, ...recent.map((s) => s.wpm)) + 10;
  const minWpm = Math.max(0, Math.min(...recent.map((s) => s.wpm)) - 10);
  const range = Math.max(maxWpm - minWpm, 10);

  const points = recent.map((s, idx) => {
    const x = padX + (idx / (recent.length - 1)) * (width - padX * 2);
    const y = height - padY - ((s.wpm - minWpm) / range) * (height - padY * 2);
    return { x, y, s };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <section className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-medium text-[var(--text-main)]">
          Progress Over Time
        </h2>
        <div className="flex items-center gap-4 font-mono text-xs text-[var(--text-muted)]">
          <span>
            Best: <strong className="text-[var(--text-main)]">{bestWpm}</strong> wpm
          </span>
          <span>
            Avg: <strong className="text-[var(--text-main)]">{avgWpm}</strong> wpm
          </span>
          <span>
            Acc: <strong className="text-[var(--text-main)]">{avgAcc}%</strong>
          </span>
          <span className="text-[var(--text-faint)]">{sessions.length} rounds</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full overflow-visible">
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="currentColor"
          className="text-[var(--border-main)]"
          strokeWidth="1"
        />
        <polyline
          fill="none"
          stroke="#C96B4B"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {points.map((p) => (
          <g key={p.s.id}>
            <circle cx={p.x} cy={p.y} r="3.8" fill="#C96B4B" />
            <title>
              {`${p.s.wpm} WPM · ${p.s.accuracy}% acc (${new Date(p.s.timestamp).toLocaleDateString()})`}
            </title>
          </g>
        ))}
        <text
          x={padX}
          y={12}
          fontSize="10"
          fill="currentColor"
          className="font-mono text-[var(--text-faint)]"
        >
          {Math.round(maxWpm)} wpm
        </text>
        <text
          x={padX}
          y={height - 4}
          fontSize="10"
          fill="currentColor"
          className="font-mono text-[var(--text-faint)]"
        >
          {Math.round(minWpm)} wpm
        </text>
      </svg>
    </section>
  );
}
