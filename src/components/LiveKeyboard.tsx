import { useEffect, useMemo, useState } from "react";
import { PracticeMode } from "../data/wordlists";

export type FingerId = "LP" | "LR" | "LM" | "LI" | "LT" | "RT" | "RI" | "RM" | "RR" | "RP";

interface KeyDef {
  id: string;
  code: string;
  label: string;
  shiftLabel?: string;
  chars: string[];
  shiftChars?: string[];
  finger: FingerId;
  width?: number;
  isModifier?: boolean;
  homeKey?: boolean;
}

export interface LastTypedFlash {
  char: string;
  expected: string;
  correct: boolean;
  seq: number;
}

interface LiveKeyboardProps {
  mode: PracticeMode;
  nextChar: string | null;
  lastTypedFlash: LastTypedFlash | null;
  showHands: boolean;
  onToggleHands: (show: boolean) => void;
  onHide: () => void;
  focusTargets: string[];
  onToggleFocusTarget: (target: string) => void;
}

const FINGER_LABELS: Record<FingerId, string> = {
  LP: "Left pinky",
  LR: "Left ring",
  LM: "Left middle",
  LI: "Left index",
  LT: "Left thumb",
  RT: "Right thumb",
  RI: "Right index",
  RM: "Right middle",
  RR: "Right ring",
  RP: "Right pinky",
};

const FINGER_COLORS: Record<FingerId, { bar: string; fill: string; stroke: string }> = {
  LP: { bar: "bg-[#E29BA8]", fill: "#E29BA8", stroke: "#B04456" },
  LR: { bar: "bg-[#E2A57E]", fill: "#E2A57E", stroke: "#B25B3A" },
  LM: { bar: "bg-[#DFC06C]", fill: "#DFC06C", stroke: "#9A7420" },
  LI: { bar: "bg-[#7BB395]", fill: "#7BB395", stroke: "#3F6B54" },
  LT: { bar: "bg-[#A998CF]", fill: "#A998CF", stroke: "#695496" },
  RT: { bar: "bg-[#A998CF]", fill: "#A998CF", stroke: "#695496" },
  RI: { bar: "bg-[#7DA9C9]", fill: "#7DA9C9", stroke: "#3F6887" },
  RM: { bar: "bg-[#DFC06C]", fill: "#DFC06C", stroke: "#9A7420" },
  RR: { bar: "bg-[#E2A57E]", fill: "#E2A57E", stroke: "#B25B3A" },
  RP: { bar: "bg-[#E29BA8]", fill: "#E29BA8", stroke: "#B04456" },
};

const LEFT_FINGERS = new Set<FingerId>(["LP", "LR", "LM", "LI", "LT"]);

const NUMBER_ROW_EN: KeyDef[] = [
  { id: "Backquote", code: "Backquote", label: "`", shiftLabel: "~", chars: ["`"], shiftChars: ["~"], finger: "LP" },
  { id: "Digit1", code: "Digit1", label: "1", shiftLabel: "!", chars: ["1"], shiftChars: ["!"], finger: "LP" },
  { id: "Digit2", code: "Digit2", label: "2", shiftLabel: "@", chars: ["2"], shiftChars: ["@"], finger: "LR" },
  { id: "Digit3", code: "Digit3", label: "3", shiftLabel: "#", chars: ["3"], shiftChars: ["#"], finger: "LM" },
  { id: "Digit4", code: "Digit4", label: "4", shiftLabel: "$", chars: ["4"], shiftChars: ["$"], finger: "LI" },
  { id: "Digit5", code: "Digit5", label: "5", shiftLabel: "%", chars: ["5"], shiftChars: ["%"], finger: "LI" },
  { id: "Digit6", code: "Digit6", label: "6", shiftLabel: "^", chars: ["6"], shiftChars: ["^"], finger: "RI" },
  { id: "Digit7", code: "Digit7", label: "7", shiftLabel: "&", chars: ["7"], shiftChars: ["&"], finger: "RI" },
  { id: "Digit8", code: "Digit8", label: "8", shiftLabel: "*", chars: ["8"], shiftChars: ["*"], finger: "RM" },
  { id: "Digit9", code: "Digit9", label: "9", shiftLabel: "(", chars: ["9"], shiftChars: ["("], finger: "RR" },
  { id: "Digit0", code: "Digit0", label: "0", shiftLabel: ")", chars: ["0"], shiftChars: [")"], finger: "RP" },
  { id: "Minus", code: "Minus", label: "-", shiftLabel: "_", chars: ["-"], shiftChars: ["_"], finger: "RP" },
  { id: "Equal", code: "Equal", label: "=", shiftLabel: "+", chars: ["="], shiftChars: ["+"], finger: "RP" },
  { id: "Backspace", code: "Backspace", label: "⌫", chars: ["Backspace"], finger: "RP", width: 1.85, isModifier: true },
];

const EN_ROWS: KeyDef[][] = [
  [
    { id: "Tab", code: "Tab", label: "Tab", chars: ["Tab"], finger: "LP", width: 1.45, isModifier: true },
    { id: "KeyQ", code: "KeyQ", label: "q", chars: ["q"], shiftChars: ["Q"], finger: "LP" },
    { id: "KeyW", code: "KeyW", label: "w", chars: ["w"], shiftChars: ["W"], finger: "LR" },
    { id: "KeyE", code: "KeyE", label: "e", chars: ["e"], shiftChars: ["E"], finger: "LM" },
    { id: "KeyR", code: "KeyR", label: "r", chars: ["r"], shiftChars: ["R"], finger: "LI" },
    { id: "KeyT", code: "KeyT", label: "t", chars: ["t"], shiftChars: ["T"], finger: "LI" },
    { id: "KeyY", code: "KeyY", label: "y", chars: ["y"], shiftChars: ["Y"], finger: "RI" },
    { id: "KeyU", code: "KeyU", label: "u", chars: ["u"], shiftChars: ["U"], finger: "RI" },
    { id: "KeyI", code: "KeyI", label: "i", chars: ["i"], shiftChars: ["I"], finger: "RM" },
    { id: "KeyO", code: "KeyO", label: "o", chars: ["o"], shiftChars: ["O"], finger: "RR" },
    { id: "KeyP", code: "KeyP", label: "p", chars: ["p"], shiftChars: ["P"], finger: "RP" },
    { id: "BracketLeft", code: "BracketLeft", label: "[", shiftLabel: "{", chars: ["["], shiftChars: ["{"], finger: "RP" },
    { id: "BracketRight", code: "BracketRight", label: "]", shiftLabel: "}", chars: ["]"], shiftChars: ["}"], finger: "RP" },
    { id: "Backslash", code: "Backslash", label: "\\", shiftLabel: "|", chars: ["\\"], shiftChars: ["|"], finger: "RP", width: 1.35 },
  ],
  [
    { id: "CapsLock", code: "CapsLock", label: "Caps", chars: ["CapsLock"], finger: "LP", width: 1.75, isModifier: true },
    { id: "KeyA", code: "KeyA", label: "a", chars: ["a"], shiftChars: ["A"], finger: "LP" },
    { id: "KeyS", code: "KeyS", label: "s", chars: ["s"], shiftChars: ["S"], finger: "LR" },
    { id: "KeyD", code: "KeyD", label: "d", chars: ["d"], shiftChars: ["D"], finger: "LM" },
    { id: "KeyF", code: "KeyF", label: "f", chars: ["f"], shiftChars: ["F"], finger: "LI", homeKey: true },
    { id: "KeyG", code: "KeyG", label: "g", chars: ["g"], shiftChars: ["G"], finger: "LI" },
    { id: "KeyH", code: "KeyH", label: "h", chars: ["h"], shiftChars: ["H"], finger: "RI" },
    { id: "KeyJ", code: "KeyJ", label: "j", chars: ["j"], shiftChars: ["J"], finger: "RI", homeKey: true },
    { id: "KeyK", code: "KeyK", label: "k", chars: ["k"], shiftChars: ["K"], finger: "RM" },
    { id: "KeyL", code: "KeyL", label: "l", chars: ["l"], shiftChars: ["L"], finger: "RR" },
    { id: "Semicolon", code: "Semicolon", label: ";", shiftLabel: ":", chars: [";"], shiftChars: [":"], finger: "RP" },
    { id: "Quote", code: "Quote", label: "'", shiftLabel: "\"", chars: ["'"], shiftChars: ["\""], finger: "RP" },
    { id: "Enter", code: "Enter", label: "Enter", chars: ["Enter"], finger: "RP", width: 2.1, isModifier: true },
  ],
  [
    { id: "ShiftLeft", code: "ShiftLeft", label: "Shift", chars: ["Shift"], finger: "LP", width: 2.25, isModifier: true },
    { id: "KeyZ", code: "KeyZ", label: "z", chars: ["z"], shiftChars: ["Z"], finger: "LP" },
    { id: "KeyX", code: "KeyX", label: "x", chars: ["x"], shiftChars: ["X"], finger: "LR" },
    { id: "KeyC", code: "KeyC", label: "c", chars: ["c"], shiftChars: ["C"], finger: "LM" },
    { id: "KeyV", code: "KeyV", label: "v", chars: ["v"], shiftChars: ["V"], finger: "LI" },
    { id: "KeyB", code: "KeyB", label: "b", chars: ["b"], shiftChars: ["B"], finger: "LI" },
    { id: "KeyN", code: "KeyN", label: "n", chars: ["n"], shiftChars: ["N"], finger: "RI" },
    { id: "KeyM", code: "KeyM", label: "m", chars: ["m"], shiftChars: ["M"], finger: "RI" },
    { id: "Comma", code: "Comma", label: ",", shiftLabel: "<", chars: [","], shiftChars: ["<"], finger: "RM" },
    { id: "Period", code: "Period", label: ".", shiftLabel: ">", chars: ["."], shiftChars: [">"], finger: "RR" },
    { id: "Slash", code: "Slash", label: "/", shiftLabel: "?", chars: ["/"], shiftChars: ["?"], finger: "RP" },
    { id: "ShiftRight", code: "ShiftRight", label: "Shift", chars: ["Shift"], finger: "RP", width: 2.55, isModifier: true },
  ],
  [
    { id: "Space", code: "Space", label: "Space", chars: [" "], finger: "RT", width: 6.4 },
  ],
];

const TR_ROWS: KeyDef[][] = [
  [
    { id: "Tab", code: "Tab", label: "Tab", chars: ["Tab"], finger: "LP", width: 1.45, isModifier: true },
    { id: "KeyQ", code: "KeyQ", label: "q", chars: ["q"], shiftChars: ["Q"], finger: "LP" },
    { id: "KeyW", code: "KeyW", label: "w", chars: ["w"], shiftChars: ["W"], finger: "LR" },
    { id: "KeyE", code: "KeyE", label: "e", chars: ["e"], shiftChars: ["E"], finger: "LM" },
    { id: "KeyR", code: "KeyR", label: "r", chars: ["r"], shiftChars: ["R"], finger: "LI" },
    { id: "KeyT", code: "KeyT", label: "t", chars: ["t"], shiftChars: ["T"], finger: "LI" },
    { id: "KeyY", code: "KeyY", label: "y", chars: ["y"], shiftChars: ["Y"], finger: "RI" },
    { id: "KeyU", code: "KeyU", label: "u", chars: ["u"], shiftChars: ["U"], finger: "RI" },
    { id: "KeyI", code: "KeyI", label: "ı", chars: ["ı"], shiftChars: ["I"], finger: "RM" },
    { id: "KeyO", code: "KeyO", label: "o", chars: ["o"], shiftChars: ["O"], finger: "RR" },
    { id: "KeyP", code: "KeyP", label: "p", chars: ["p"], shiftChars: ["P"], finger: "RP" },
    { id: "BracketLeft", code: "BracketLeft", label: "ğ", chars: ["ğ"], shiftChars: ["Ğ"], finger: "RP" },
    { id: "BracketRight", code: "BracketRight", label: "ü", chars: ["ü"], shiftChars: ["Ü"], finger: "RP" },
    { id: "Backspace", code: "Backspace", label: "⌫", chars: ["Backspace"], finger: "RP", width: 1.5, isModifier: true },
  ],
  [
    { id: "CapsLock", code: "CapsLock", label: "Caps", chars: ["CapsLock"], finger: "LP", width: 1.75, isModifier: true },
    { id: "KeyA", code: "KeyA", label: "a", chars: ["a"], shiftChars: ["A"], finger: "LP" },
    { id: "KeyS", code: "KeyS", label: "s", chars: ["s"], shiftChars: ["S"], finger: "LR" },
    { id: "KeyD", code: "KeyD", label: "d", chars: ["d"], shiftChars: ["D"], finger: "LM" },
    { id: "KeyF", code: "KeyF", label: "f", chars: ["f"], shiftChars: ["F"], finger: "LI", homeKey: true },
    { id: "KeyG", code: "KeyG", label: "g", chars: ["g"], shiftChars: ["G"], finger: "LI" },
    { id: "KeyH", code: "KeyH", label: "h", chars: ["h"], shiftChars: ["H"], finger: "RI" },
    { id: "KeyJ", code: "KeyJ", label: "j", chars: ["j"], shiftChars: ["J"], finger: "RI", homeKey: true },
    { id: "KeyK", code: "KeyK", label: "k", chars: ["k"], shiftChars: ["K"], finger: "RM" },
    { id: "KeyL", code: "KeyL", label: "l", chars: ["l"], shiftChars: ["L"], finger: "RR" },
    { id: "Semicolon", code: "Semicolon", label: "ş", chars: ["ş"], shiftChars: ["Ş"], finger: "RP" },
    { id: "Quote", code: "Quote", label: "i", chars: ["i"], shiftChars: ["İ"], finger: "RP" },
    { id: "Enter", code: "Enter", label: "Enter", chars: ["Enter"], finger: "RP", width: 2.1, isModifier: true },
  ],
  [
    { id: "ShiftLeft", code: "ShiftLeft", label: "Shift", chars: ["Shift"], finger: "LP", width: 2.25, isModifier: true },
    { id: "KeyZ", code: "KeyZ", label: "z", chars: ["z"], shiftChars: ["Z"], finger: "LP" },
    { id: "KeyX", code: "KeyX", label: "x", chars: ["x"], shiftChars: ["X"], finger: "LR" },
    { id: "KeyC", code: "KeyC", label: "c", chars: ["c"], shiftChars: ["C"], finger: "LM" },
    { id: "KeyV", code: "KeyV", label: "v", chars: ["v"], shiftChars: ["V"], finger: "LI" },
    { id: "KeyB", code: "KeyB", label: "b", chars: ["b"], shiftChars: ["B"], finger: "LI" },
    { id: "KeyN", code: "KeyN", label: "n", chars: ["n"], shiftChars: ["N"], finger: "RI" },
    { id: "KeyM", code: "KeyM", label: "m", chars: ["m"], shiftChars: ["M"], finger: "RI" },
    { id: "Comma", code: "Comma", label: "ö", chars: ["ö"], shiftChars: ["Ö"], finger: "RM" },
    { id: "Period", code: "Period", label: "ç", chars: ["ç"], shiftChars: ["Ç"], finger: "RR" },
    { id: "Slash", code: "Slash", label: ".", shiftLabel: ":", chars: ["."], shiftChars: [":"], finger: "RP" },
    { id: "ShiftRight", code: "ShiftRight", label: "Shift", chars: ["Shift"], finger: "RP", width: 2.55, isModifier: true },
  ],
  [
    { id: "Space", code: "Space", label: "Space", chars: [" "], finger: "RT", width: 6.4 },
  ],
];

function getRowsForMode(mode: PracticeMode): KeyDef[][] {
  if (mode === "turkish") return TR_ROWS;
  if (mode === "code") return [NUMBER_ROW_EN, ...EN_ROWS];
  return EN_ROWS;
}

function findKeyForChar(rows: KeyDef[][], ch: string | null): { key: KeyDef; needsShift: boolean } | null {
  if (!ch) return null;
  for (const row of rows) {
    for (const k of row) {
      if (k.chars.includes(ch)) return { key: k, needsShift: false };
      if (k.shiftChars?.includes(ch)) return { key: k, needsShift: true };
    }
  }
  const lower = ch.replace(/İ/g, "i").toLowerCase();
  for (const row of rows) {
    for (const k of row) {
      if (k.chars.includes(lower)) return { key: k, needsShift: ch !== lower };
    }
  }
  return null;
}

const HAND_SILHOUETTE_PATH =
  "M 42 162 " +
  "C 34 140, 22 122, 22 92 " +
  "C 22 70, 22 50, 26 42 " +
  "C 29 34, 41 34, 44 42 " +
  "C 47 50, 48 68, 49 78 " +
  "C 49.5 82, 53.5 82, 54 77 " +
  "C 54.5 58, 55 32, 57 22 " +
  "C 59 13, 73 13, 75 22 " +
  "C 77 32, 77.5 56, 78 73 " +
  "C 78.5 78, 83.5 78, 84 73 " +
  "C 84.5 52, 85 24, 87 14 " +
  "C 89 5, 104 5, 106 14 " +
  "C 108 24, 108.5 52, 109 74 " +
  "C 109.5 79, 114.5 79, 115 74 " +
  "C 115.5 56, 116 32, 118 23 " +
  "C 120 14, 134 14, 136 23 " +
  "C 138 34, 139 62, 140 86 " +
  "C 141 98, 146 102, 154 94 " +
  "C 162 86, 171 76, 179 73 " +
  "C 188 70, 196 79, 191 88 " +
  "C 185 99, 174 114, 161 128 " +
  "C 151 139, 144 150, 140 162 Z";

interface FingerGeometry {
  slot: "P" | "R" | "M" | "I" | "T";
  path: string;
  tipX: number;
  tipY: number;
  nailPath: string;
  knucklePath: string;
}

const FINGER_SHAPES: FingerGeometry[] = [
  {
    slot: "P",
    path: "M 21 94 C 21 72, 22 50, 26 42 C 29 34, 41 34, 44 42 C 47 50, 48 68, 50 86 Q 36 96, 21 94 Z",
    tipX: 35,
    tipY: 45,
    nailPath: "M 30 45 Q 35 39, 40 45",
    knucklePath: "M 27 66 Q 35 64, 43 66",
  },
  {
    slot: "R",
    path: "M 53 84 C 54 62, 55 32, 57 22 C 59 13, 73 13, 75 22 C 77 32, 77.5 56, 79 80 Q 66 88, 53 84 Z",
    tipX: 66,
    tipY: 25,
    nailPath: "M 61 24 Q 66 18, 71 24",
    knucklePath: "M 59 52 Q 66 50, 73 52",
  },
  {
    slot: "M",
    path: "M 83 80 C 84 56, 85 24, 87 14 C 89 5, 104 5, 106 14 C 108 24, 108.5 52, 110 80 Q 96.5 87, 83 80 Z",
    tipX: 96.5,
    tipY: 17,
    nailPath: "M 91 16 Q 96.5 10, 102 16",
    knucklePath: "M 89 47 Q 96.5 45, 104 47",
  },
  {
    slot: "I",
    path: "M 114 82 C 115 60, 116 32, 118 23 C 120 14, 134 14, 136 23 C 138 34, 139 62, 141 88 Q 127 93, 114 82 Z",
    tipX: 127,
    tipY: 26,
    nailPath: "M 122 25 Q 127 19, 132 25",
    knucklePath: "M 120 53 Q 127 51, 134 53",
  },
  {
    slot: "T",
    path: "M 140 94 C 146 101, 149 99, 154 94 C 162 86, 171 76, 179 73 C 188 70, 196 79, 191 88 C 185 99, 174 114, 161 128 C 151 122, 142 108, 140 94 Z",
    tipX: 181,
    tipY: 83,
    nailPath: "M 176 79 Q 184 77, 185 86",
    knucklePath: "M 157 98 Q 164 103, 168 110",
  },
];

function SingleHandSvg({
  side,
  activeFingers,
}: {
  side: "left" | "right";
  activeFingers: Set<FingerId>;
}) {
  const prefix = side === "left" ? "L" : "R";
  const uid = `kc-hand-${side}`;

  return (
    <svg
      viewBox="0 0 210 165"
      className="h-[112px] w-[144px] select-none overflow-visible sm:h-[124px] sm:w-[162px]"
      aria-label={`${side === "left" ? "Left" : "Right"} hand guide`}
    >
      <defs>
        <clipPath id={`${uid}-clip`}>
          <path d={HAND_SILHOUETTE_PATH} />
        </clipPath>
        <linearGradient id={`${uid}-wrist-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="white" stopOpacity="1" />
          <stop offset="76%" stopColor="white" stopOpacity="1" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={`${uid}-mask`}>
          <rect x="0" y="0" width="210" height="165" fill={`url(#${uid}-wrist-fade)`} />
        </mask>
        <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-page)" stopOpacity="0.96" />
          <stop offset="100%" stopColor="var(--bg-subtle)" stopOpacity="0.88" />
        </linearGradient>
      </defs>

      <g
        transform={side === "right" ? "translate(210 0) scale(-1 1)" : undefined}
        mask={`url(#${uid}-mask)`}
      >
        {/* Base continuous hand fill */}
        <path d={HAND_SILHOUETTE_PATH} fill={`url(#${uid}-skin)`} />

        {/* Subtle resting finger zone tints + active finger highlight clipped cleanly to silhouette */}
        <g clipPath={`url(#${uid}-clip)`}>
          {FINGER_SHAPES.map((f) => {
            const fid = `${prefix}${f.slot}` as FingerId;
            const active = activeFingers.has(fid);
            const palette = FINGER_COLORS[fid];

            return (
              <g key={fid}>
                <path
                  d={f.path}
                  fill={palette.fill}
                  fillOpacity={active ? 0.85 : 0.14}
                  style={{ transition: "fill-opacity 130ms ease" }}
                />
                {/* Delicate fingernail & knuckle cues */}
                <path
                  d={f.nailPath}
                  fill="none"
                  stroke={active ? "#FFFFFF" : "var(--text-faint)"}
                  strokeOpacity={active ? 0.65 : 0.25}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <path
                  d={f.knucklePath}
                  fill="none"
                  stroke={active ? palette.stroke : "var(--text-faint)"}
                  strokeOpacity={active ? 0.35 : 0.18}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {/* Subtle palm contour line */}
          <path
            d="M 48 106 Q 92 98, 132 108"
            fill="none"
            stroke="var(--text-faint)"
            strokeOpacity="0.16"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>

        {/* Crisp unified hand outline */}
        <path
          d={HAND_SILHOUETTE_PATH}
          fill="none"
          stroke="var(--border-main)"
          strokeWidth="1.7"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Active fingertip halo + stroke accent */}
        {FINGER_SHAPES.map((f) => {
          const fid = `${prefix}${f.slot}` as FingerId;
          if (!activeFingers.has(fid)) return null;
          const palette = FINGER_COLORS[fid];
          return (
            <g key={`halo-${fid}`}>
              <circle
                cx={f.tipX}
                cy={f.tipY}
                r="11"
                fill={palette.fill}
                fillOpacity="0.24"
              />
              <circle
                cx={f.tipX}
                cy={f.tipY}
                r="4.5"
                fill="#FFFFFF"
                fillOpacity="0.92"
                stroke={palette.stroke}
                strokeWidth="2"
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function HandsGuide({ activeFingers }: { activeFingers: Set<FingerId> }) {
  return (
    <div className="mt-2.5 flex items-end justify-center gap-8 sm:gap-14">
      <SingleHandSvg side="left" activeFingers={activeFingers} />
      <SingleHandSvg side="right" activeFingers={activeFingers} />
    </div>
  );
}

export function LiveKeyboard({
  mode,
  nextChar,
  lastTypedFlash,
  showHands,
  onToggleHands,
  onHide,
  focusTargets,
  onToggleFocusTarget,
}: LiveKeyboardProps) {
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(() => new Set());
  const [activeFlash, setActiveFlash] = useState<LastTypedFlash | null>(null);

  const rows = useMemo(() => getRowsForMode(mode), [mode]);

  // Listen for physical keydown/keyup so pressed keys animate live
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      setPressedCodes((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });
      const normKey = e.key.length === 1 ? e.key.replace(/İ/g, "i").toLowerCase() : e.key;
      setPressedKeys((prev) => {
        if (prev.has(normKey)) return prev;
        const next = new Set(prev);
        next.add(normKey);
        return next;
      });
    };

    const onKeyUp = (e: globalThis.KeyboardEvent) => {
      setPressedCodes((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
      const normKey = e.key.length === 1 ? e.key.replace(/İ/g, "i").toLowerCase() : e.key;
      setPressedKeys((prev) => {
        if (!prev.has(normKey)) return prev;
        const next = new Set(prev);
        next.delete(normKey);
        return next;
      });
    };

    const onBlur = () => {
      setPressedCodes(new Set());
      setPressedKeys(new Set());
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Brief correct/wrong flash on typed key so rapid taps are always visible
  useEffect(() => {
    if (!lastTypedFlash) return;
    setActiveFlash(lastTypedFlash);
    const timer = window.setTimeout(() => {
      setActiveFlash((curr) => (curr?.seq === lastTypedFlash.seq ? null : curr));
    }, 170);
    return () => window.clearTimeout(timer);
  }, [lastTypedFlash]);

  const nextMatch = useMemo(() => findKeyForChar(rows, nextChar), [rows, nextChar]);
  const flashMatch = useMemo(
    () => (activeFlash ? findKeyForChar(rows, activeFlash.char) : null),
    [rows, activeFlash],
  );

  // Determine which Shift key (opposite hand) and which fingers should light up
  const neededShiftId = useMemo(() => {
    if (!nextMatch?.needsShift) return null;
    return LEFT_FINGERS.has(nextMatch.key.finger) ? "ShiftRight" : "ShiftLeft";
  }, [nextMatch]);

  const activeFingers = useMemo(() => {
    const set = new Set<FingerId>();
    if (!nextMatch) return set;
    if (nextMatch.key.id === "Space") {
      set.add("LT");
      set.add("RT");
    } else {
      set.add(nextMatch.key.finger);
    }
    if (neededShiftId === "ShiftLeft") set.add("LP");
    if (neededShiftId === "ShiftRight") set.add("RP");
    return set;
  }, [nextMatch, neededShiftId]);

  const nextDisplay = nextChar === " " ? "Space" : nextChar;
  const fingerHint = nextMatch
    ? nextMatch.key.id === "Space"
      ? "Thumb"
      : `${FINGER_LABELS[nextMatch.key.finger]}${neededShiftId ? ` + ${neededShiftId === "ShiftLeft" ? "Left" : "Right"} Shift` : ""}`
    : null;

  return (
    <section className="mb-6 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-4 py-3.5 shadow-2xs">
      {/* Compact Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-display font-medium text-[var(--text-main)]">Live Keyboard</span>
          {nextDisplay && (
            <span className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <span>· Next:</span>
              <kbd className="rounded-md border border-[#E5B8A5] bg-[#FBEBE2] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#8C452D] dark:border-[#634134] dark:bg-[#3A251E] dark:text-[#F0B49D]">
                {nextDisplay}
              </kbd>
              {showHands && fingerHint && (
                <span className="text-[var(--text-faint)]">({fingerHint})</span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-lg border border-[var(--border-main)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onToggleHands(true)}
              className={`rounded-md px-2 py-0.5 font-medium transition ${
                showHands
                  ? "bg-[var(--bg-surface)] text-[var(--text-main)] shadow-2xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              Hands
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onToggleHands(false)}
              className={`rounded-md px-2 py-0.5 font-medium transition ${
                !showHands
                  ? "bg-[var(--bg-surface)] text-[var(--text-main)] shadow-2xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              No hands
            </button>
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onHide}
            className="rounded-lg px-2 py-1 text-[11px] text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
          >
            Hide
          </button>
        </div>
      </div>

      {/* Keyboard Rows */}
      <div className="mx-auto max-w-[740px] space-y-1.5 select-none">
        {rows.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-1.5">
            {row.map((k) => {
              const isNext = nextMatch?.key.id === k.id || neededShiftId === k.id;
              const isPhysicallyPressed =
                pressedCodes.has(k.code) ||
                (!k.isModifier && k.chars.some((c) => pressedKeys.has(c)));
              const isFlashing = flashMatch?.key.id === k.id && activeFlash !== null;
              const flashWrong = isFlashing && !activeFlash.correct;
              const flashRight = isFlashing && activeFlash.correct;
              const isFocusedDrill =
                !k.isModifier && k.id !== "Space" && focusTargets.includes(k.label);

              let keyStyle =
                "border-[var(--border-main)] bg-[var(--bg-page)] text-[var(--text-main)] shadow-[0_2px_0_0_var(--border-main)]";

              if (flashWrong) {
                keyStyle =
                  "translate-y-[2px] border-[#D96B7E] bg-[#FAE7EB] text-[#9E4555] shadow-none dark:border-[#9E4555] dark:bg-[#4A222B] dark:text-[#F49AA8]";
              } else if (flashRight || isPhysicallyPressed) {
                keyStyle =
                  "translate-y-[2px] border-[#6BA386] bg-[#E3F2EA] text-[#2F5B44] shadow-none dark:border-[#4A8065] dark:bg-[#223A2E] dark:text-[#A3DEC0]";
              } else if (isNext) {
                keyStyle =
                  "border-[#C96B4B] bg-[#FBEBE2] text-[#8C452D] ring-2 ring-[#C96B4B]/40 shadow-[0_2px_0_0_#D89982] dark:border-[#D88265] dark:bg-[#422A21] dark:text-[#F5C0AC] dark:ring-[#D88265]/40 dark:shadow-[0_2px_0_0_#6B3E2E]";
              } else if (isFocusedDrill) {
                keyStyle =
                  "border-[#D88265] bg-[#FDF2EC] text-[#8C452D] shadow-[0_2px_0_0_#E5B8A5] dark:border-[#784838] dark:bg-[#33231D] dark:text-[#EBB098] dark:shadow-[0_2px_0_0_#523328]";
              } else if (k.isModifier) {
                keyStyle =
                  "border-[var(--border-main)] bg-[var(--bg-subtle)] text-[var(--text-faint)] shadow-[0_2px_0_0_var(--border-main)]";
              }

              const clickable = !k.isModifier && k.id !== "Space";

              return (
                <button
                  key={k.id}
                  type="button"
                  disabled={!clickable}
                  title={clickable ? `Click to focus-drill "${k.label}"` : undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (clickable) onToggleFocusTarget(k.label);
                  }}
                  style={{ flex: k.width ?? 1 }}
                  className={`relative flex h-10 min-w-[28px] flex-col items-center justify-center rounded-lg border font-mono text-xs font-medium transition-all duration-75 ${
                    clickable ? "cursor-pointer hover:border-[#C96B4B]/70" : "cursor-default"
                  } ${keyStyle}`}
                >
                  {k.shiftLabel && (
                    <span className="absolute top-0.5 left-1.5 text-[9px] leading-none opacity-55">
                      {k.shiftLabel}
                    </span>
                  )}
                  <span className={k.isModifier ? "font-sans text-[10px]" : ""}>{k.label}</span>
                  {/* Subtle tactile home-row bump on F and J */}
                  {k.homeKey && (
                    <span className="absolute bottom-1.5 h-[2px] w-2.5 rounded-full bg-current opacity-35" />
                  )}
                  {/* Subtle finger-zone bar when Hands guide is active */}
                  {showHands && !k.isModifier && (
                    <span
                      className={`absolute right-1.5 bottom-0.5 left-1.5 h-[2.5px] rounded-full opacity-65 ${FINGER_COLORS[k.finger].bar}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Optional Hands Overlay */}
      {showHands && <HandsGuide activeFingers={activeFingers} />}
    </section>
  );
}
