# ADR-0001 — three.js WebGPURenderer, vendored, native modules, no build step

Date: 2026-12-26
Status: Accepted
Supersedes: –
Ticket: RAM-001
Spec: –

## Context
The game must run offline for ever, deploy to GitHub Pages, use WebGPU where it exists and still run where it does not. Each tool between source and site is one more thing that can break.

## Decision
three.js 0.188.0 sits in `vendor/three/` and is resolved by an import map. `WebGPURenderer` with TSL materials is the only renderer: it compiles to WGSL or to GLSL for WebGL 2. Source is plain ES modules and the repository is the site. `sw.js` stores every file on install and answers every request from that store; `tools/build-sw.mjs` writes its file list.

## Alternatives Considered
- Vite: smaller download, but adds dependencies and a build.
- `WebGLRenderer` and GLSL: no WebGPU, so no compute.
- Babylon.js: comparable, but the operator suggested three.js.

## Consequences
About 1 MB (compressed) of engine is fetched once. Browsers own their storage: a player can clear it, and iOS may clear a site that is not on the Home Screen, so the game says how to install it.
