import { ChangeEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PracticeMode } from "./data/wordlists";
import {
  countMatchingWords,
  generatePracticeWords,
  getTopConfusions,
  getWeakBigrams,
  getWeakKeys,
  KeystrokeEvent,
  recordKeystrokes,
} from "./lib/adaptive";
import {
  CoachStore,
  createEmptyProfile,
  exportStoreJson,
  loadStore,
  parseStoreJson,
  saveStore,
  SessionRecord,
} from "./lib/storage";
import { KeyboardHeatmap } from "./components/KeyboardHeatmap";
import { LastTypedFlash, LiveKeyboard } from "./components/LiveKeyboard";
import { ProgressChart } from "./components/ProgressChart";

const MODES: { id: PracticeMode; label: string }[] = [
  { id: "english", label: "English" },
  { id: "turkish", label: "Türkçe" },
  { id: "code", label: "Code" },
];

const WORD_COUNTS = [20, 35, 50];

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === "true";
  } catch {
    return fallback;
  }
}

export default function App() {
  const [store, setStore] = useState<CoachStore>(() => loadStore());
  const [mode, setMode] = useState<PracticeMode>("english");
  const [wordCount, setWordCount] = useState<number>(20);
  const [adaptive, setAdaptive] = useState<boolean>(true);
  const [focusTargets, setFocusTargets] = useState<string[]>([]);
  const [showKeyboard, setShowKeyboard] = useState<boolean>(() =>
    readBoolPref("keycraft-show-keyboard", true),
  );
  const [showHands, setShowHands] = useState<boolean>(() =>
    readBoolPref("keycraft-show-hands", true),
  );
  const [dark, setDark] = useState<boolean>(() =>
    typeof document !== "undefined"
      ? document.documentElement.classList.contains("dark")
      : false,
  );

  // Typing session state
  const [targetText, setTargetText] = useState<string>("");
  const [typed, setTyped] = useState<string>("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [lastKeyTime, setLastKeyTime] = useState<number | null>(null);
  const [roundEvents, setRoundEvents] = useState<KeystrokeEvent[]>([]);
  const [lastRoundResult, setLastRoundResult] = useState<SessionRecord | null>(null);
  const [lastTypedFlash, setLastTypedFlash] = useState<LastTypedFlash | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const typingBoxRef = useRef<HTMLElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const flashSeqRef = useRef<number>(0);

  const profile = store.profiles[mode];

  const startNewRound = useCallback(
    (
      nextMode: PracticeMode = mode,
      nextCount: number = wordCount,
      nextAdaptive: boolean = adaptive,
      nextFocus: string[] = focusTargets,
      sourceStore: CoachStore = store,
      preventScroll = false,
    ) => {
      const words = generatePracticeWords(
        nextMode,
        sourceStore.profiles[nextMode],
        nextCount,
        nextAdaptive,
        nextFocus,
      );
      setTargetText(words.join(" "));
      setTyped("");
      setStartedAt(null);
      setFinishedAt(null);
      setLastKeyTime(null);
      setRoundEvents([]);
      setLastRoundResult(null);
      setTimeout(() => inputRef.current?.focus({ preventScroll }), 0);
    },
    [mode, wordCount, adaptive, focusTargets, store],
  );

  useEffect(() => {
    startNewRound("english", 20, true, [], store);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("keycraft-theme", next ? "dark" : "light");
    } catch {
      // ignore
    }
    setDark(next);
  }

  function handleToggleKeyboard(next: boolean) {
    setShowKeyboard(next);
    try {
      localStorage.setItem("keycraft-show-keyboard", String(next));
    } catch {
      // ignore
    }
  }

  function handleToggleHands(next: boolean) {
    setShowHands(next);
    try {
      localStorage.setItem("keycraft-show-hands", String(next));
    } catch {
      // ignore
    }
  }

  function handleModeChange(nextMode: PracticeMode) {
    setMode(nextMode);
    setFocusTargets([]);
    startNewRound(nextMode, wordCount, adaptive, [], store);
  }

  function handleToggleFocusTarget(target: string) {
    const next = focusTargets.includes(target)
      ? focusTargets.filter((t) => t !== target)
      : [...focusTargets, target];
    setFocusTargets(next);
    setAdaptive(true);
    startNewRound(mode, wordCount, true, next, store, true);
  }

  function finishRound(finalTyped: string, finalEvents: KeystrokeEvent[], startTs: number, endTs: number) {
    setFinishedAt(endTs);
    const minutes = Math.max((endTs - startTs) / 60000, 0.01);
    let correctChars = 0;
    for (let i = 0; i < finalTyped.length; i++) {
      if (finalTyped[i] === targetText[i]) correctChars++;
    }
    const wpm = Math.round(correctChars / 5 / minutes);
    const totalAttempts = finalEvents.length || 1;
    const correctAttempts = finalEvents.filter((e) => e.correct).length;
    const accuracy = Math.round((correctAttempts / totalAttempts) * 100);

    const updatedProfile = recordKeystrokes(profile, finalEvents);
    const topWeak = getWeakKeys(updatedProfile, 5).map((k) => k.key);

    const record: SessionRecord = {
      id: `${endTs}`,
      timestamp: endTs,
      mode,
      wpm,
      accuracy,
      wordCount,
      adaptive,
      topWeakKeys: topWeak,
    };

    const nextStore: CoachStore = {
      ...store,
      profiles: {
        ...store.profiles,
        [mode]: {
          ...updatedProfile,
          sessions: [...updatedProfile.sessions, record].slice(-120),
        },
      },
    };

    setStore(nextStore);
    saveStore(nextStore);
    setLastRoundResult(record);
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (finishedAt !== null) return;
    const nextValue = e.target.value;
    const now = performance.now();

    if (nextValue.length > typed.length) {
      // One or more characters added
      const addedChar = nextValue[nextValue.length - 1];
      const idx = typed.length;
      const expectedChar = targetText[idx];
      if (expectedChar !== undefined) {
        const startTs = startedAt ?? now;
        if (startedAt === null) {
          setStartedAt(startTs);
          const rect = typingBoxRef.current?.getBoundingClientRect();
          if (rect && rect.top < 0) {
            typingBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }

        const latency = lastKeyTime !== null ? now - lastKeyTime : 180;
        const prevChar = idx > 0 ? targetText[idx - 1] : null;
        const correct = addedChar === expectedChar;
        const ev: KeystrokeEvent = {
          expected: expectedChar,
          typed: addedChar,
          correct,
          latencyMs: latency,
          prevChar,
        };
        flashSeqRef.current += 1;
        setLastTypedFlash({
          char: addedChar,
          expected: expectedChar,
          correct,
          seq: flashSeqRef.current,
        });
        const nextEvents = [...roundEvents, ev];
        setRoundEvents(nextEvents);
        setLastKeyTime(now);
        setTyped(nextValue);

        if (nextValue.length >= targetText.length) {
          finishRound(nextValue, nextEvents, startTs, now);
        }
        return;
      }
    }

    // Backspace
    setTyped(nextValue);
    setLastKeyTime(now);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Tab" || e.key === "Escape") {
      e.preventDefault();
      startNewRound();
    }
  }

  function handleExport() {
    const blob = new Blob([exportStoreJson(store)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "typeflow-progress.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((raw) => {
      const parsed = parseStoreJson(raw);
      if (parsed) {
        setStore(parsed);
        saveStore(parsed);
        startNewRound(mode, wordCount, adaptive, focusTargets, parsed);
      }
    });
    e.target.value = "";
  }

  function handleResetMode() {
    const nextStore: CoachStore = {
      ...store,
      profiles: {
        ...store.profiles,
        [mode]: createEmptyProfile(),
      },
    };
    setStore(nextStore);
    saveStore(nextStore);
    setFocusTargets([]);
    startNewRound(mode, wordCount, adaptive, [], nextStore);
  }

  // Live metrics while typing
  const liveStats = useMemo(() => {
    if (!startedAt || typed.length === 0) return { wpm: 0, accuracy: 100 };
    const end = finishedAt ?? performance.now();
    const mins = Math.max((end - startedAt) / 60000, 0.01);
    let correct = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === targetText[i]) correct++;
    }
    const attempts = roundEvents.length || 1;
    const rightAttempts = roundEvents.filter((e) => e.correct).length;
    return {
      wpm: Math.round(correct / 5 / mins),
      accuracy: Math.round((rightAttempts / attempts) * 100),
    };
  }, [startedAt, finishedAt, typed, targetText, roundEvents]);

  const weakKeys = useMemo(() => getWeakKeys(profile, 6), [profile]);
  const weakBigrams = useMemo(() => getWeakBigrams(profile, 5), [profile]);
  const topConfusions = useMemo(() => getTopConfusions(profile, 6), [profile]);
  const matchingWordCount = useMemo(
    () => countMatchingWords(mode, focusTargets),
    [mode, focusTargets],
  );
  const nextChar =
    finishedAt === null && typed.length < targetText.length ? targetText[typed.length] : null;
  const progressPct =
    targetText.length > 0 ? Math.min(100, Math.round((typed.length / targetText.length) * 100)) : 0;

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)] transition-colors">
      <div className="mx-auto max-w-4xl px-6 py-8">
        {/* Header */}
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-main)] pb-5">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] shadow-[0_3px_0_0_var(--border-main)]"
            >
              <svg viewBox="0 0 40 40" className="h-8 w-8">
                <rect
                  x="4"
                  y="4"
                  width="32"
                  height="32"
                  rx="8"
                  fill="var(--bg-page)"
                />
                <path
                  d="M12 14h11"
                  stroke="var(--text-main)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M17.5 14v12"
                  stroke="var(--text-main)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <rect x="26" y="12.5" width="2.5" height="14.5" rx="1.25" fill="#C96B4B" />
                <circle cx="27.25" cy="30" r="1.4" fill="#C96B4B" opacity="0.6" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-faint)]">
                Adaptive Typing Coach
              </p>
              <h1 className="mt-0.5 font-display text-3xl font-medium tracking-tight">
                Typeflow
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-1">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeChange(m.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    mode === m.id
                      ? "bg-[var(--bg-surface)] text-[var(--text-main)] shadow-2xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              title="Toggle light/dark mode"
              className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
            >
              {dark ? "Light" : "Dark"}
            </button>
          </div>
        </header>

        {/* Controls Bar */}
        <section className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !adaptive;
                setAdaptive(next);
                startNewRound(mode, wordCount, next, focusTargets, store);
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                adaptive
                  ? "border-[#CDE0D5] bg-[#E8F1EC] text-[#3F6B54] dark:border-[#304D3E] dark:bg-[#1F3128] dark:text-[#98CFB2]"
                  : "border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
              }`}
            >
              {adaptive ? "Adaptive: Targeting Weak Keys" : "Balanced: Random Words"}
            </button>

            <div className="flex items-center gap-1 rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-1">
              {WORD_COUNTS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    setWordCount(cnt);
                    startNewRound(mode, cnt, adaptive, focusTargets, store);
                  }}
                  className={`rounded-lg px-2 py-0.5 font-mono text-xs transition ${
                    wordCount === cnt
                      ? "bg-[var(--bg-surface)] font-medium text-[var(--text-main)]"
                      : "text-[var(--text-faint)] hover:text-[var(--text-main)]"
                  }`}
                >
                  {cnt}w
                </button>
              ))}
            </div>

            {!showKeyboard && (
              <button
                type="button"
                onClick={() => handleToggleKeyboard(true)}
                className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
              >
                Show keyboard
              </button>
            )}
          </div>

          <div className="flex items-center gap-4 font-mono text-xs text-[var(--text-muted)]">
            <span>
              <strong className="text-base text-[var(--text-main)]">{liveStats.wpm}</strong> wpm
            </span>
            <span>
              <strong className="text-base text-[var(--text-main)]">{liveStats.accuracy}%</strong> acc
            </span>
            <button
              type="button"
              onClick={() => startNewRound()}
              className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-3 py-1.5 font-sans text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-subtle)]"
            >
              New round (Tab)
            </button>
          </div>
        </section>

        {/* Active Focus Targets Bar */}
        {focusTargets.length > 0 && (
          <section className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0D3C2] bg-[#FBEBE2]/80 px-3.5 py-2 text-xs text-[#8C452D] dark:border-[#593A2E] dark:bg-[#38251E]/85 dark:text-[#EBB098]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium">Drilling words with:</span>
              {focusTargets.map((target) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => handleToggleFocusTarget(target)}
                  title="Remove from drill"
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5B8A5] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-xs font-semibold text-[#8C452D] hover:bg-[#FAE7EB] dark:border-[#6B4335] dark:text-[#F2BAA4]"
                >
                  <span>{target}</span>
                  <span className="opacity-65">×</span>
                </button>
              ))}
              {matchingWordCount > 0 && (
                <span className="ml-1 text-[11px] opacity-80">
                  ({matchingWordCount} matching words in pool)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setFocusTargets([]);
                startNewRound(mode, wordCount, adaptive, [], store);
              }}
              className="text-[11px] font-medium underline hover:opacity-80"
            >
              Clear focus
            </button>
          </section>
        )}

        {/* Typing Box */}
        <section
          ref={typingBoxRef}
          onClick={() => inputRef.current?.focus()}
          className="relative mb-5 cursor-text rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-6 shadow-xs"
        >
          <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[#C96B4B] transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={typed}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="Typing input"
            className="pointer-events-none absolute opacity-0"
          />

          <div className="select-none font-mono text-xl leading-[2.1] tracking-wide">
            {targetText.split("").map((char, idx) => {
              const isCurrent = idx === typed.length && finishedAt === null;
              let colorClass = "text-[var(--text-faint)]";
              if (idx < typed.length) {
                colorClass =
                  typed[idx] === char
                    ? "text-[var(--text-main)]"
                    : "rounded-sm bg-[#FAE7EB] text-[#B04456] dark:bg-[#4A222B] dark:text-[#F49AA8]";
              }
              return (
                <span
                  key={idx}
                  className={`${colorClass} ${
                    isCurrent
                      ? "border-b-2 border-[#C96B4B] bg-[#FBEBE2]/60 dark:bg-[#422A21]"
                      : ""
                  }`}
                >
                  {char}
                </span>
              );
            })}
          </div>

          {!startedAt && (
            <p className="mt-4 text-xs text-[var(--text-faint)]">
              Click anywhere here and start typing — press{" "}
              <kbd className="rounded border border-[var(--border-main)] px-1.5 py-0.5 font-mono text-[10px]">
                Tab
              </kbd>{" "}
              anytime for a fresh set.
            </p>
          )}
        </section>

        {/* Live Interactive Keyboard (with Hands / No Hands toggle) */}
        {showKeyboard && (
          <LiveKeyboard
            mode={mode}
            nextChar={nextChar}
            lastTypedFlash={lastTypedFlash}
            showHands={showHands}
            onToggleHands={handleToggleHands}
            onHide={() => handleToggleKeyboard(false)}
            focusTargets={focusTargets}
            onToggleFocusTarget={handleToggleFocusTarget}
          />
        )}

        {/* Post-Round Result Card */}
        {lastRoundResult && (
          <section className="mb-6 rounded-2xl border border-[#CDE0D5] bg-[#E8F1EC]/60 p-5 dark:border-[#304D3E] dark:bg-[#1F3128]/70">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#3F6B54] dark:text-[#98CFB2]">
                  Round complete &amp; saved to your progress!
                </p>
                <p className="mt-1 font-display text-2xl font-medium">
                  {lastRoundResult.wpm} WPM · {lastRoundResult.accuracy}% accuracy
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {weakKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const top3 = weakKeys.slice(0, 3).map((k) => k.key);
                      setFocusTargets(top3);
                      setAdaptive(true);
                      startNewRound(mode, wordCount, true, top3, store);
                    }}
                    className="rounded-xl bg-[#C96B4B] px-4 py-2 text-xs font-medium text-white hover:bg-[#B55C3E]"
                  >
                    Drill weakest keys ({weakKeys.slice(0, 3).map((k) => k.key).join(" ")})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startNewRound()}
                  className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-subtle)]"
                >
                  Next adaptive round
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Weak Keys + Bigrams + Confusions Grid (all clickable to drill!) */}
        <section className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-4">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-medium">Slowest / Weakest Keys</h3>
              <span className="text-[10px] text-[var(--text-faint)]">click to drill</span>
            </div>
            {weakKeys.length === 0 ? (
              <p className="text-xs text-[var(--text-faint)]">Complete a round to analyze your keys.</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {weakKeys.map((item) => {
                  const isActive = focusTargets.includes(item.key);
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => handleToggleFocusTarget(item.key)}
                        className={`flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-left transition ${
                          isActive
                            ? "bg-[#FBEBE2] ring-1 ring-[#C96B4B] dark:bg-[#3A251E] dark:ring-[#D88265]"
                            : "hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono font-semibold ${
                            isActive
                              ? "border-[#C96B4B] bg-[#C96B4B] text-white dark:border-[#D88265] dark:bg-[#D88265] dark:text-[#1A1715]"
                              : "border-[var(--border-main)] bg-[var(--bg-page)]"
                          }`}
                        >
                          {item.key}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {item.avgMs} ms · {Math.round(item.errorRate * 100)}% err
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-4">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-medium">Tricky 2-Letter Pairs</h3>
              <span className="text-[10px] text-[var(--text-faint)]">click to drill</span>
            </div>
            {weakBigrams.length === 0 ? (
              <p className="text-xs text-[var(--text-faint)]">Complete a round to spot slow bigrams.</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {weakBigrams.map((bg) => {
                  const isActive = focusTargets.includes(bg.pair);
                  return (
                    <li key={bg.pair}>
                      <button
                        type="button"
                        onClick={() => handleToggleFocusTarget(bg.pair)}
                        className={`flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-left transition ${
                          isActive
                            ? "bg-[#FBEBE2] ring-1 ring-[#C96B4B] dark:bg-[#3A251E] dark:ring-[#D88265]"
                            : "hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono font-semibold ${
                            isActive
                              ? "border-[#C96B4B] bg-[#C96B4B] text-white dark:border-[#D88265] dark:bg-[#D88265] dark:text-[#1A1715]"
                              : "border-[#EFE0B4] bg-[#FCF3D9] text-[#8A671F] dark:border-[#5C4B24] dark:bg-[#382F1B] dark:text-[#E8C97A]"
                          }`}
                        >
                          {bg.pair}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {bg.avgMs} ms · {Math.round(bg.errorRate * 100)}% err
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-4">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-medium">Frequent Confusions</h3>
              <span className="text-[10px] text-[var(--text-faint)]">click to drill</span>
            </div>
            {topConfusions.length === 0 ? (
              <p className="text-xs text-[var(--text-faint)]">No repeated letter mix-ups yet!</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {topConfusions.map((c) => {
                  const targetKey = `${c.expected}↔${c.typed}`;
                  const isActive = focusTargets.includes(targetKey);
                  return (
                    <li key={`${c.expected}=>${c.typed}`}>
                      <button
                        type="button"
                        onClick={() => handleToggleFocusTarget(targetKey)}
                        className={`flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-left transition ${
                          isActive
                            ? "bg-[#FBEBE2] ring-1 ring-[#C96B4B] dark:bg-[#3A251E] dark:ring-[#D88265]"
                            : "hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <span className="font-mono">
                          <strong className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5">
                            {c.expected}
                          </strong>{" "}
                          →{" "}
                          <strong className="rounded bg-[#FAE7EB] px-1.5 py-0.5 text-[#9E4555] dark:bg-[#3A2126] dark:text-[#F0A3B0]">
                            {c.typed}
                          </strong>
                        </span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {c.count}×
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Keyboard Heatmap + Progress Chart */}
        <div className="space-y-5">
          <KeyboardHeatmap
            mode={mode}
            profile={profile}
            focusKeys={focusTargets}
            onToggleFocusKey={handleToggleFocusTarget}
          />
          <ProgressChart sessions={profile.sessions} />
        </div>

        {/* Footer Data Controls */}
        <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-main)] pt-4 text-xs text-[var(--text-faint)]">
          <span>All stats stay locally in your browser (localStorage).</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="hover:text-[var(--text-main)] hover:underline"
            >
              Export JSON backup
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hover:text-[var(--text-main)] hover:underline"
            >
              Import backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleResetMode}
              className="text-[#B04456] hover:underline dark:text-[#F0A3B0]"
            >
              Reset {mode} stats
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
