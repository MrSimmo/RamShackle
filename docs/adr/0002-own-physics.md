# ADR-0002 — Our own 2D rigid-body simulation, separate from rendering

Date: 2026-12-26
Status: Accepted
Supersedes: –
Ticket: RAM-001
Spec: –

## Context
Towers must stand dead still, fall convincingly and break into pieces. Every level must be proved winnable, on every device, without playing each by hand.

## Decision
`src/sim/` is a 2D solver in plain JavaScript: convex polygons and circles, soft contact constraints solved in small substeps, pins and ropes, sleeping, and fracture by cutting polygons. It advances in fixed 1/120 s steps and uses only `+ - * /` and `Math.sqrt`, which IEEE 754 defines exactly, with its own sine and cosine. The same shots therefore give the same result on every machine. The renderer reads its state and events and never writes to it.

## Alternatives Considered
- Rapier (WebAssembly): fast and proven, but a new dependency, and 1–2 MB for a scene of 150 bodies.
- Box2D or Planck: the same, and fracture would still be ours to write.
- 3D physics: towers fall towards the camera and aiming needs a third axis.

## Consequences
A whole level plays in Node in well under a second, so a solver can search for solutions and tests can replay them. Any change to the solver or a level can invalidate recorded solutions: run `npm run solve` afterwards.
