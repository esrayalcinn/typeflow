import { useState } from "react";
import { PracticeMode } from "../data/wordlists";
import { computeWeaknessScore, getBaselineMs } from "../lib/adaptive";
import { ModeProfile } from "../lib/storage";

interface KeyboardHeatmapProps {
  mode: PracticeMode;
  profile: ModeProfile;
  focusKeys: string[];
  onToggleFocusKey: (key: string) => void;
}

const LAYOUTS: Record<PracticeMode, string[][]> = {
  english: [
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
    ["z", "x", "c", "v", "b", "n", "m"],
  ],
  turkish: [
    ["q", "w", "e", "r", "t", "y", "u", "ı", "o", "p", "ğ", "ü"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l", "ş", "i"],
    ["z", "x", "c", "v", "b", "n", "m", "ö", "ç"],
  ],
  code: [
    ["(", ")", "[", "]", "{", "}", "=", ">", "<", "!", "_", "-", ".", ":", ";"],
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
    ["z", "x", "c", "v", "b", "n", "m"],
  ],
};

function getKeyTierStyle(score: number, samples: number, isFocused: boolean): string {
  const ring = isFocused ? "ring-2 ring-[#C96B4B] dark:ring-[#D88265]" : "";
  if (samples < 2) {
    return `${ring} border-[var(--border-main)] bg-[var(--bg-page)] text-[var(--text-faint)]`;
  }
  if (score >= 0.55) {
    return `${ring} border-[#EFCFD6] bg-[#FAE7EB] text-[#9E4555] dark:border-[#63363F] dark:bg-[#3A2126] dark:text-[#F0A3B0]`;
  }
  if (score >= 0.22) {
    return `${ring} border-[#EFE0B4] bg-[#FCF3D9] text-[#8A671F] dark:border-[#5C4B24] dark:bg-[#382F1B] dark:text-[#E8C97A]`;
  }
  return `${ring} border-[#CDE0D5] bg-[#E8F1EC] text-[#3F6B54] dark:border-[#304D3E] dark:bg-[#1F3128] dark:text-[#98CFB2]`;
}

export function KeyboardHeatmap({
  mode,
  profile,
  focusKeys,
  onToggleFocusKey,
}: KeyboardHeatmapProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const baseline = getBaselineMs(profile);
  const rows = LAYOUTS[mode];

  const hoveredStat = hoveredKey ? profile.keys[hoveredKey] : undefined;
  const hoveredTotal = hoveredStat ? hoveredStat.hits + hoveredStat.misses : 0;
  const hoveredAcc = hoveredStat && hoveredTotal > 0 ? Math.round((hoveredStat.hits / hoveredTotal) * 100) : null;

  // Find most common confusion for hovered key
  let hoveredConfusion: { typed: string; count: number } | null = null;
  if (hoveredKey) {
    for (const [pair, count] of Object.entries(profile.confusions)) {
      const [exp, typed] = pair.split("=>");
      if (exp === hoveredKey && typed && typed !== exp) {
        if (!hoveredConfusion || count > hoveredConfusion.count) {
          hoveredConfusion = { typed, count };
        }
      }
    }
  }

  return (
    <section className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-medium text-[var(--text-main)]">
            Key Heatmap
          </h2>
          <p className="text-[11px] text-[var(--text-faint)]">
            Click any key to manually focus-drill it. Hover for speed &amp; confusion stats.
          </p>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#CDE0D5] bg-[#E8F1EC] dark:border-[#304D3E] dark:bg-[#1F3128]" />
            Fast
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#EFE0B4] bg-[#FCF3D9] dark:border-[#5C4B24] dark:bg-[#382F1B]" />
            Medium
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#EFCFD6] bg-[#FAE7EB] dark:border-[#63363F] dark:bg-[#3A2126]" />
            Weak
          </span>
        </div>
      </div>

      <div className="space-y-1.5 py-2">
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} className="flex flex-wrap justify-center gap-1.5">
            {row.map((key) => {
              const stat = profile.keys[key];
              const samples = stat ? stat.hits + stat.misses : 0;
              const score = stat ? computeWeaknessScore(stat, baseline) : 0;
              const isFocused = focusKeys.includes(key);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onToggleFocusKey(key)}
                  onMouseEnter={() => setHoveredKey(key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`flex h-10 w-10 flex-col items-center justify-center rounded-xl border font-mono text-xs font-medium transition hover:scale-105 ${getKeyTierStyle(score, samples, isFocused)}`}
                >
                  <span>{key}</span>
                  {samples >= 2 && stat && (
                    <span className="text-[9px] opacity-75">{stat.emaMs}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-2 min-h-6 text-center text-xs text-[var(--text-muted)]">
        {hoveredKey ? (
          hoveredStat && hoveredTotal > 0 ? (
            <span>
              Key <strong className="font-mono text-[var(--text-main)]">{hoveredKey}</strong>:{" "}
              <strong>{hoveredStat.emaMs} ms</strong> avg · <strong>{hoveredAcc}%</strong> accuracy ({hoveredTotal} presses)
              {hoveredConfusion && (
                <>
                  {" "}· often typed as{" "}
                  <strong className="font-mono text-[#B04456] dark:text-[#F0A3B0]">
                    {hoveredConfusion.typed}
                  </strong>{" "}
                  ({hoveredConfusion.count}×)
                </>
              )}
            </span>
          ) : (
            <span>
              Key <strong className="font-mono text-[var(--text-main)]">{hoveredKey}</strong> — not enough samples yet. Click to drill it!
            </span>
          )
        ) : (
          <span className="text-[11px] text-[var(--text-faint)]">
            Median key speed: <strong className="font-mono">{baseline} ms</strong>
          </span>
        )}
      </div>
    </section>
  );
}
