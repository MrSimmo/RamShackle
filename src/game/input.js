// One pointer aims and throws; keys do the same. Everything ends up as three calls: pull, release, tap.
export class Input {
  constructor(el, on) {
    this.el = el; this.on = on; this.id = null; this.keys = new Set(); this.start = null;
    el.addEventListener('pointerdown', (e) => { if (e.button > 0 || this.id !== null) return; this.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer cannot be captured */ } this.start = [e.clientX, e.clientY]; on.down(e.clientX, e.clientY); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) on.move(e.clientX - this.start[0], e.clientY - this.start[1]); });
    el.addEventListener('pointerup', (e) => { if (e.pointerId === this.id) { this.id = null; on.up(); } }); for (const n of ['pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => { if (e.pointerId === this.id) { this.id = null; on.cancel(); } });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const used = on.key(e.code, e.repeat, e.target); if (used) { e.preventDefault(); this.keys.add(e.code); } }); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.reset());
  }
  reset() { this.keys.clear(); if (this.id !== null) { this.id = null; this.on.cancel(); } }
}
