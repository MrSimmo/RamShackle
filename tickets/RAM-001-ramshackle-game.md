---
id: RAM-001
title: Build "Ramshackle", an offline-first 3D physics-launcher game
status: for-review
priority: P0
created: 2026-12-26
updated: 2026-12-27
depends_on: []
spec: –
adrs: [ADR-0001, ADR-0002]
---

## Summary
The operator asked for a "fantastic top notch polished web app angry birds style game" for mobile, tablet and desktop browsers, ages 12 and up, with studio-quality 3D that pushes WebGPU on capable devices. The one firm requirement: a PWA that runs offline for an unlimited time and never needs to check in with a server. Deploying to GitHub Pages should be easy.

## Context
Genre only: pull back, launch, knock structures over. The name, cast, story, art, levels, abilities, goals and music are original (D1).

**The game.** The valley's bells have been walled up in rickety towers. You bend a giant shepherd's crook, fling the flock at the towers, and any knock hard enough rings a bell. Each bell has a pitch and adds a layer to the valley's music.

| Ram | Look | Tap in flight |
|---|---|---|
| Bram | Apricot fleece, cream muzzle, red collar and bell | Head down: a short, straight charge that splits timber |
| Echo | Small, golden | Becomes two, and tap again, four |
| Kid | A lean mountain goat | Kicks off thin air towards the point tapped |
| Nimbus | Storm-cloud wool | Lightning strikes straight down |
| Ingot | Steel wool | Turns to iron and drops |
| Umbra | The black sheep | A short-lived pull that drags everything in |

Three marks per level: all bells rung (wins it), done within par, and the clover collected by a ram. "Racket" is the score.

## Acceptance criteria
- [x] AC1 — Mouse, touch and keyboard can each aim, launch, use an ability, and finish a level.
- [x] AC2 — 36 levels across four places. For each, a recorded solution replayed by the test suite rings every bell within par.
- [x] AC3 — Six rams, each with a different ability, each covered by a simulation test.
- [x] AC4 — Every level stands still for 10 s before the first shot: nothing falls, breaks or rings. The simulation gives identical results for identical inputs, with no use of the clock, `Math.random` or machine-dependent maths.
- [x] AC5 — After one visit the game opens and plays with the server stopped, in Chromium and WebKit. It requests nothing from another origin and nothing expires.
- [x] AC6 — It is a static folder that works from a sub-path, with a GitHub Pages workflow.
- [x] AC7 — WebGPU is used where available and WebGL 2 otherwise. Tests draw on both.
- [x] AC8 — At 2560×1440 on this M4 Pro the highest quality tier costs under 16.6 ms a frame (median, GPU included) in every place. Quality adapts when a device cannot keep up.
- [x] AC9 — Every screen fits from 320×568 to 2560×1440, portrait and landscape: no overlap, no text under 12 px, touch targets at least 44 px.
- [x] AC10 — Menus work by keyboard with visible focus; reduced motion is respected; sound and music can be turned off.
- [x] AC11 — Progress is saved, and a damaged save does not stop the game.
- [x] AC12 — All sound is synthesised on the device, is never silent when it should play, and never clips (measured).

## Constraints
- Runtime dependency: three.js only, vendored (the operator suggested it).
- `src/sim/` never touches three.js, the DOM, the clock or `Math.random` (ADR-0002).

## Verification
- `npm test` (Node: physics, rules, every level) and `npm run test:e2e` (Playwright: Chromium on WebGPU and WebGL 2, WebKit).
- Screenshots read back for every place and screen size. Frame cost by `tools/perf.mjs`, sound by `tools/audio-check.mjs`.

## Adversarial checks
- Release outside the window, second finger during a pull, resize or rotate mid-pull, tab hidden mid-flight.
- Tap spam on ability, restart, next. Pause during the winning slow motion.
- Restart 50 times: memory and draw calls stay level.
- Storage full or blocked. Save from a future version.

## Out of scope
- Accounts, online scores, ads, purchases, a level editor.

## Open questions
- Is "Ramshackle" free to use as a commercial name? Not checked. It matters only if the game is sold.

## Activity

### 2026-12-26 20:52 — Opus 5.6 — Started
Plan: simulation and level solver first, in Node; then renderer, world, cast, effects, sound, interface, offline, tests, attack pass.
Assumptions: British English; landscape and portrait; no build step, as in the operator's other games.
Base branch: main → `ticket/RAM-001-ramshackle`

### 2026-12-26 20:52 — Opus 5.6 — Decision
**RAM-001 D1:** An original game in the genre: rams, a bending crook and bells to ring. **Rejected:** a likeness of Angry Birds (someone else's characters, art and levels, and it could not be published). **Deciding factor:** the operator asked for the style, and wants something to showcase. **Reverse by:** renaming; the name is in `index.html`, the manifest and `src/ui/planks.js`. **Review:** flagged

### 2026-12-26 20:52 — Opus 5.6 — Decision
**RAM-001 D2:** three.js 0.188.0 copied from another of the operator's projects, not downloaded. No other runtime library. Playwright resolves from the parent folder's existing install. **Rejected:** Rapier or Box2D (a new dependency, see ADR-0002). **Reverse by:** replacing `vendor/three`. **Review:** none

### 2026-12-26 21:38 — Opus 5.6 — Decision
**RAM-001 D3:** Par and level order come from a solver that plays every level (`tools/solve.mjs`), and its solutions are replayed by the tests. **Rejected:** judging difficulty by hand. **Deciding factor:** any physics change can make a level impossible without anyone noticing. **Reverse by:** editing `par` in `src/levels/levels.js`. **Review:** none

### 2026-12-26 21:38 — Opus 5.6 — Decision
**RAM-001 D4:** Bram was redrawn: apricot fleece, chestnut face with a cream muzzle, red collar. **Rejected:** his first look, white wool with a black face, because it sat too close to a well-known television sheep. **Deciding factor:** the cast must be recognisably this game's own. **Reverse by:** colours in `src/cast/ram.js` and `tools/bake-heads.mjs`. **Review:** none

### 2026-12-26 21:38 — Opus 5.6 — Decision
**RAM-001 D5:** On upright phones the camera swings round behind the crook, so the towers stay a useful size. **Rejected:** forcing landscape (iPhones ignore it for web apps); showing the side view (towers about 60 px tall). **Reverse by:** `tall` in `src/game/camera.js`. **Review:** none

### 2026-12-26 21:38 — Opus 5.6 — Finding
Frame cost on this M4 Pro at 2560×1440, Ultra: 8.0 to 9.4 ms at rest, 7.8 to 9.2 ms during a collapse (median, all four places). Earlier readings of 19 to 20 ms were a fault in the measuring: `docs/lessons/timing-webgpu-frames.md`.

### 2026-12-26 21:38 — Opus 5.6 — Finding
Offline play passes in Chromium and WebKit from a sub-path with the server process stopped. An earlier failure was the test's own setting: `docs/lessons/playwright-blocks-service-workers.md`.

### 2026-12-26 21:59 — Opus 5.6 — Finding
The attack pass (fresh reviewer, effort high) found 13 defects; all are fixed and kept as tests in `tests/unit/attack.test.mjs`, `tests/e2e/attack.spec.mjs` and `tests/e2e/offline.spec.mjs`. The serious ones: an automatic quality drop restarted the level; a last bell ringing after the level was called lost left it hanging; a win was saved only when its sign appeared; a second open copy overwrote progress.

### 2026-12-26 21:59 — Opus 5.6 — Test evidence
Commands: `npm test`, `npm run test:e2e`, `node tools/perf.mjs`
```
ℹ tests 65   ℹ pass 65   ℹ fail 0
43 passed (24.4s)
larkrise-9   {"rest":9.2,"busy":8.7,"busy95":9.5,"js":3.9,"calls":182,"tris":2863204,"size":"2560x1440","webgpu":true,"tier":"ultra"}
rustholt-9   {"rest":9.5,"busy":9.2,"busy95":10.4,"js":3.9,"calls":179,"tris":3000840,"size":"2560x1440","webgpu":true,"tier":"ultra"}
hoarfell-9   {"rest":8,"busy":7.9,"busy95":8.3,"js":3.8,"calls":186,"tris":1952700,"size":"2560x1440","webgpu":true,"tier":"ultra"}
emberhorn-9  {"rest":8.4,"busy":8.1,"busy95":8.7,"js":3.8,"calls":209,"tris":2555458,"size":"2560x1440","webgpu":true,"tier":"ultra"}
```
| Case | Expected | Actual | Result |
|---|---|---|---|
| 10,965 random matches over all 36 levels | Each ends won or lost | Longest 22.6 s, no NaN | Pass |
| Server stopped after one visit, sub-path, Chromium and WebKit | Opens and plays | Opens and plays | Pass |
| Quality changed in mid-level | Match goes on | Same match, rams and score | Pass |
| Seven sizes, 320×568 to 2560×1440 | No overlap, text ≥ 12 px, targets ≥ 44 px | None found | Pass |
| Damaged, foreign or blocked storage | Game runs | Game runs | Pass |

### 2026-12-26 21:59 — Opus 5.6 — What shipped
Behaviour: a complete offline 3D physics game: 36 levels, four places, six rams, three marks a level, sound and music, settings, install help.
Files: `index.html`, `sw.js`, `manifest.webmanifest`, `src/`, `css/`, `assets/`, `vendor/three/`, `tools/`, `tests/`, `docs/`, `.github/workflows/pages.yml`.
Verified by: the evidence above, and screenshots read back for all four places.
Known limits: not tried on a real phone or tablet, nor by ear, nor with a real screen reader. iOS may clear an unused site that is not on the Home Screen (README, Offline). "Ramshackle" has not been checked as a trademark.
Follow-ups: none opened.

### 2026-12-27 07:28 — operator — Review
"it looks like the screen is too zoomed in on desktop and mobile when testing. For example here is a screenshot of the mac, its the same on iphone". The screenshot shows only the top-left quarter of the title scene; the menu is the right size.

### 2026-12-27 07:28 — Opus 5.6 — Finding
Reproduced: at 2x density a 1232×710 window shows the canvas at 2464×1420, and WebKit at 3x is also twice too large. `src/core/gfx.js` sizes the drawing without setting a CSS size, and `css/main.css` gave none, so the browser used one point per drawn pixel. Every earlier test and screenshot ran at density 1, where the two sizes are equal, so AC9 was passed on evidence that could not show this.

### 2026-12-27 07:34 — Opus 5.6 — Finding
Found while fixing the review, and fixed: the title's Play button covered the name and flock at 390×664 (iPhone with Safari's bars) and clipped the R at 1232×710; Umbra stood off the right edge on every landscape title; "Keep it offline" was hidden on computers whenever `display-mode: fullscreen` matched, which a full-screen browser window also does (inferred from the operator's screenshot, not reproduced).

### 2026-12-27 07:34 — Opus 5.6 — Test evidence
Commands: `npm test`, `npm run test:e2e` (now at pixel density 2)
```
ℹ tests 65 ℹ pass 65 ℹ fail 0
49 passed (29.4s)
```
| Case | Before | After | Result |
|---|---|---|---|
| Canvas on the page fills the window at 1x, 1.5x, 2x (Chromium), 2x, 3x (WebKit), also after a quality change, a slowdown and a turn | 5 of 5 failed | 5 of 5 pass | Pass |
| Title: name and flock clear of the menu and the edges, 12 window sizes | Umbra off screen at 7 | Clear at all | Pass |

### 2026-12-27 07:34 — Opus 5.6 — What shipped
Behaviour: the scene fits the window on dense screens; the title is framed round the menu; all six rams are in shot; the creak and grab sounds are louder.
Files: `css/main.css`, `src/main.js`, `src/game/game.js`, `src/audio/audio.js`, `sw.js`, `playwright.config.mjs`, `tests/e2e/density.spec.mjs`, `tests/e2e/helpers.mjs`, `docs/lessons/test-at-retina-density.md`.
Verified by: the evidence above, and screenshots read back at 1232×710 2x, 844×334 2x and 390×664 3x.
Known limits: still to be confirmed on the operator's own Mac and iPhone.

### 2026-12-27 07:39 — operator — Review
"That works much better thanks! Please check that there is no private info such as ips or names in here, commit all, merge to main ready for me to push to github and deploy to pages."

### 2026-12-27 07:39 — Opus 5.6 — Finding
Privacy check over every commit, commit messages and author details, current files and icon metadata: no network address, real name, email address, computer name, home folder path or key. `.lan/` and `test-results/` were never committed. One earlier note named another of the operator's projects; the name is out of the current file and remains in earlier commits.

### 2026-12-27 07:41 — Opus 5.6 — Decision
**RAM-001 D6:** The Pages workflow uses the Node 24 releases of GitHub's own actions (checkout v7, setup-node v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5). **Rejected:** the earlier set, whose actions run on Node 20, which GitHub is retiring. **Deciding factor:** read from each action's `action.yml`; another of the operator's projects uses the same set. **Reverse by:** the version tags in `.github/workflows/pages.yml`. **Review:** none

### 2026-12-27 07:41 — Opus 5.6 — Test evidence
The workflow's steps, run in a fresh clone:
```
sw.js is up to date
ℹ pass 65   ℹ fail 0
site: 63 files, 7.3M
chromium published folder starts, offline ready, problems: none
webkit published folder starts, offline ready, problems: none
```
Also: no import differs from its file only in capitals, and all level and ram tests pass with every inexact maths function nudged, as on another kind of processor. Not run: the workflow on GitHub itself.

### 2026-12-27 07:41 — Opus 5.6 — Decision
**RAM-001 D7:** Merged to `main` by fast-forward, as the operator asked. Not pushed; the ticket branch is kept. **Review:** none
