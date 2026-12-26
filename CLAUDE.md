# CLAUDE.md — Ramshackle

A 3D physics-launcher game: static PWA, three.js, no build step. `README.md` has the layout, `DESIGN.md` the look, `docs/adr/` the two decisions that shape the code.

- In non-interactive shells `node` is a broken nvm function: start with `. tools/env.sh`.
- Run `npm run sw` after any change to a shipped file, and `npm run solve` after any change to `src/sim` or `src/levels`. Tests fail if you forget.
- `src/sim/` uses only `+ - * /` and `Math.sqrt`, and never the clock, `Math.random`, the DOM or three.js (ADR-0002; tested).
- Many lines are long. A `//` comment goes on its own line or at the very end: in the middle it swallows the rest.
- A material that moves its own vertices must set `positionPrevious`, or the temporal filter smears it.
- Time frames with `tools/perf.mjs`, alone, when `uptime` shows the machine is quiet.
- British English in player-facing text. Characters, names, art and music stay original.
