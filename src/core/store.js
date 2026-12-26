// Progress and settings, kept on the device. A damaged or foreign save is read for whatever still makes sense.
import { LEVELS, PLACES } from '../levels/levels.js';
const KEY = 'ramshackle/save', VERSION = 1, num = (v, max = 1e9) => (Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : 0), pick = (v, list, or) => (list.includes(v) ? v : or);
const blank = () => ({ won: false, par: false, clover: false, racket: 0, tries: 0 });
export class Store {
  constructor() { this.data = this.read(); this.ok = true; globalThis.addEventListener?.('storage', (e) => { if (e.key === KEY) this.join(this.read()); }); }
  read() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable: start again */ } const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, d = { v: VERSION, era: num(o.era), levels: {}, met: [], count: {}, sound: o.sound !== false, music: o.music !== false, motion: pick(o.motion, ['auto', 'full', 'less'], 'auto'), quality: pick(o.quality, ['auto', 'low', 'medium', 'high', 'ultra'], 'auto'), last: LEVELS.some((l) => l.id === o.last) ? o.last : null };
    for (const l of LEVELS) { const s = o.levels?.[l.id]; if (s && typeof s === 'object') d.levels[l.id] = { won: s.won === true, par: s.won === true && s.par === true, clover: s.won === true && s.clover === true, racket: num(s.racket), tries: num(s.tries) }; }
    if (Array.isArray(o.met)) d.met = o.met.filter((k) => typeof k === 'string').slice(0, 20); for (const k of ['throws', 'bells']) d.count[k] = num(o.count?.[k]); return d;
  }
  // Another open copy of the game may have saved since we last looked: keep the best of both. Erasing starts a new
  // `era`, so progress from before it never comes back.
  join(o) {
    const d = this.data; if (o.era < d.era) return; if (o.era > d.era) { d.era = o.era; d.levels = o.levels; d.met = o.met; d.count = o.count; d.last = o.last; return; }
    for (const [id, b] of Object.entries(o.levels)) { const a = d.levels[id] || blank(); d.levels[id] = { won: a.won || b.won, par: a.par || b.par, clover: a.clover || b.clover, racket: Math.max(a.racket, b.racket), tries: Math.max(a.tries, b.tries) }; }
    d.met = [...new Set([...d.met, ...o.met])]; for (const k of Object.keys(o.count)) d.count[k] = Math.max(d.count[k] || 0, o.count[k]);
  }
  save() { this.join(this.read()); this.write(); }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); this.ok = true; } catch { this.ok = false; } }
  set(k, v) { this.data[k] = v; this.save(); }
  count(k, n = 1) { this.data.count[k] = (this.data.count[k] || 0) + n; }
  meet(id) { if (this.data.met.includes(id)) return false; this.data.met.push(id); this.save(); return true; }
  level(id) { return this.data.levels[id] || blank(); }
  // Safe to call again as the same attempt goes on: everything is worked out from `before`, how things stood when it began.
  result(id, m, before = this.level(id)) { const s = { ...before }, won = m.phase === 'won', best = won && m.racket > before.racket; s.tries++; if (won) { s.won = true; s.par ||= m.marks.par; s.clover ||= m.marks.clover; s.racket = Math.max(s.racket, m.racket); } this.data.levels[id] = s; this.save(); return { best, marks: this.level(id) }; }
  won(place) { return LEVELS.filter((l) => l.place === place && this.level(l.id).won).length; }
  // You can always leave two levels for later; six wins open the next place.
  open(id) { const l = LEVELS.find((x) => x.id === id); return !!l && this.placeOpen(l.place) && l.number <= this.won(l.place) + 2; }
  placeOpen(place) { const i = PLACES.findIndex((p) => p.id === place); return i === 0 || this.won(PLACES[i - 1].id) >= 6; }
  next(id) { const i = LEVELS.findIndex((l) => l.id === id), l = LEVELS[i + 1]; return l && this.open(l.id) ? l.id : null; }
  resume() { const l = LEVELS.find((x) => this.open(x.id) && !this.level(x.id).won); return (l || LEVELS[0]).id; }
  marks() { let n = 0; for (const l of LEVELS) { const s = this.level(l.id); n += s.won + s.par + s.clover; } return n; }
  erase() { const { sound, music, motion, quality } = this.data; this.data = { v: VERSION, era: Math.max(this.data.era, this.read().era) + 1, levels: {}, met: [], count: {}, sound, music, motion, quality, last: null }; this.write(); }
}
