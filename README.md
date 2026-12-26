# Ramshackle

Bend a giant shepherd's crook, fling the flock at rickety mountain towers, and ring every bell. A 3D physics game for phones, tablets and computers. It plays offline for ever.

36 levels in four places, six rams with an ability each, three marks a level. Everything in it is original and made by code in this folder: levels, characters, sculpted heads, mountains, sounds and music. The two exceptions are three.js (MIT, `vendor/three/LICENSE`) and the Commissioner typeface (OFL, `assets/fonts/OFL.txt`).

## Play
```
npm start            # http://localhost:8160
```
| | Aim and throw | Ability in flight | Other |
|---|---|---|---|
| Touch or mouse | Pull back anywhere, let go | Tap (for Kid, tap where to go) | |
| Keyboard | Arrows (Shift for fine), Space | Space | R again, P or Esc pause |

## Publish on GitHub Pages
The folder is the site; there is no build step. Push it to a repository, choose **Settings → Pages → Source: GitHub Actions**, and `.github/workflows/pages.yml` publishes each push to `main` after running the unit tests. Any other static host works too, from any path, but it must be HTTPS: browsers allow offline play and WebGPU nowhere else.

## Offline
The first visit stores the whole game (7.5 MB). After that every file comes from the device. Nothing expires and nothing asks a server for permission. When a device happens to be online the browser may find a newer version; it waits until the player accepts it or next opens the game.

One limit is outside any website's control: browsers own their storage. A person can clear it, and iPhones and iPads may clear sites that go unused for weeks **unless the game is on the Home Screen**. "Keep it offline" on the title screen explains how to add it.

## Other devices on your network
`npm run lan` serves the game to them. Over plain HTTP they get WebGL 2 and no offline install; put a certificate they trust in `.lan/cert.pem` and `.lan/key.pem` for the full game.

## Picture quality
Chosen from the device, lowered if frames run slow, and adjustable in Settings. With WebGPU, High and Ultra add ambient occlusion, depth of field, light shafts, motion blur and temporal upscaling.

## Working on it
```
npm test             # physics, rules, every level, offline list: 1 s
npm run test:e2e     # real browsers, needs Playwright (npm i -D @playwright/test)
npm run solve        # after changing physics or a level: proves each can be won
npm run sw           # after changing any shipped file: rewrites the offline list
npm run bake         # rebuilds the mountains and heads
```
| Folder | Holds |
|---|---|
| `src/sim` | The game's rules and physics, with no graphics (ADR-0002) |
| `src/levels` | All 36 levels |
| `src/game` | Turns simulation events into pictures and sound; camera, input |
| `src/world`, `src/cast`, `src/fx` | Places, characters, effects |
| `src/ui`, `css` | Interface; read `DESIGN.md` first |
| `tools` | Server, solver, bakers, screenshots, `perf.mjs` |
