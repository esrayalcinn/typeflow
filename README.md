# Typeflow

I wanted a free, distraction-free typing trainer that actually noticed which letters I was slow on, which 2-letter combinations tripped my fingers up, and which keys I kept confusing—and then built practice rounds around *those* exact weak spots. Couldn't find one that felt right without paywalls or accounts, so I built my own.

No login, no backend, no ads. Just open it, type, and watch your weak keys turn green.
Try it live -> https://typeflow-six-beige.vercel.app/

### What it does
- **Adaptive Weakness Engine (`src/lib/adaptive.ts`):** Measures per-key speed (using an exponential moving average that ignores pauses > 1.8s), error rate, slow 2-letter pairs (bigrams), and recurring confusions (`expected → typed`). Each round focuses on the keys holding you back.
- **Click-to-Drill Anything:** Click any weak letter (`x`), tricky 2-letter pair (`ex`, `rk`, `nc`), or frequent confusion (`x → c`) to generate a round packed with words containing those exact combinations.
- **Live Interactive Keyboard (`Hands` / `No hands`):** Shows the next key to hit (including Shift for symbols), animates keys live as you press them, and includes a toggleable finger-guide hand overlay.
- **3 Separate Modes:** **English**, **Türkçe** (`ğ ü ş ı ö ç`), and **Code** (`=>`, `{}`, `[]`, `()`, common keywords)—each tracked independently.
- **Heatmap & WPM History:** Interactive speed/accuracy key heatmap, WPM progress chart, light/dark mode, and automatic local persistence (`localStorage`) with one-click JSON export/import backup.

### Run it locally
```bash
npm install
npm run dev
```
Then open `http://localhost:5173` and start typing. Press `Tab` or `Esc` anytime for a fresh set.

### Stack
Vite · React · TypeScript · Tailwind CSS
