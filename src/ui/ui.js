// Every screen and sign over the scene. One screen at a time lives in #ui; the scene never waits for it.
import { LEVELS, PLACES, byId } from '../levels/levels.js';
import { RAMS } from '../sim/materials.js';
import { TIERS } from '../core/quality.js';
import { face, icon } from './icons.js';
import { crookedClip, planks } from './planks.js';

const HINTS = {
  aim: ['Pull back anywhere on the screen, aim, then let go.', 'Hold an arrow key to aim, then press Space.'], charge: ['Tap while Bram is in the air. He charges straight through timber.'], double: ['Tap to turn one Echo into two. Tap again for four.'], kick: ['Tap where you want Kid to go. Two kicks each.'], iron: ['Tap to turn Ingot to iron. He drops like an anvil.'], charges: ['Red canisters are avalanche charges. One good knock sets them off.'], bolt: ['Tap to strike straight down. Lightning runs through iron and bells.'], pull: ['Tap to make Umbra drag everything towards her.'],
};
const TALK = { bram: 'Bram: tap to charge', echo: 'Echo: tap to double, twice', kid: 'Kid: tap where to kick', nimbus: 'Nimbus: tap for lightning', ingot: 'Ingot: tap to drop', umbra: 'Umbra: tap to pull' };
const ABOUT = { bram: 'Tap and he charges, straight and hard.', echo: 'Tap and there are two of her. Tap again: four.', kid: 'Not strictly a ram. Tap anywhere and Kid kicks off thin air to get there. Twice.', nimbus: 'Tap for a bolt straight down. It runs through iron and bells.', ingot: 'Steel wool. Tap and he turns to solid iron.', umbra: 'The black sheep. Tap and everything nearby falls towards her.' };
const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), nice = (n) => n.toLocaleString('en-GB');

export class UI {
  constructor(root, say, store, act) {
    this.root = root; this.sayer = say; this.store = store; this.act = act; this.screen = null; this.sign = null; this.shown = 0;
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
      // Someone still tapping Space for an ability must not dismiss the sign that has just dropped in.
      if (e.detail === 0 && this.sign && performance.now() - this.opened < this.guard) return; act.sound('tap'); this.go(b.dataset.do, b.dataset.arg, b); });
  }
  board(label, act, { arg = '', look = 'light', ico = '', key = label, extra = '' } = {}) { return `<button class="board ${look}" data-do="${act}" data-arg="${h(arg)}" style="--clip:${crookedClip(key)}" ${extra}>${ico ? icon(ico) : '<i class="nail"></i>'}<span>${label}</span></button>`; }
  tool(ico, act, label) { return `<button class="tool" data-do="${act}" aria-label="${label}" title="${label}" style="--clip:${crookedClip(label, 4)}">${icon(ico)}</button>`; }
  show(name, html, focus) { this.screen = name; this.sign = null; this.root.innerHTML = html; this.root.dataset.screen = name; if (focus && this.act.keyboard()) this.root.querySelector(focus)?.focus({ preventScroll: true }); }
  open(html, label) { this.closeSign(); const d = document.createElement('div'); d.className = 'veil'; d.innerHTML = `<section class="sign" role="dialog" aria-modal="true" aria-label="${h(label)}" style="--clip:${crookedClip(label, 7)}">${html}</section>`; this.opened = performance.now(); this.guard = 0; this.before = document.activeElement; for (const c of this.root.children) c.inert = true; this.root.append(d); this.sign = d; (d.querySelector('.rose') || d.querySelector('button'))?.focus({ preventScroll: true }); }
  closeSign() { if (!this.sign) return; this.sign.remove(); this.sign = null; for (const c of this.root.children) c.inert = false; if (this.screen === 'play') this.act.focusGame(); else if (this.before?.isConnected) this.before.focus({ preventScroll: true }); }
  say(t) { this.sayer.textContent = ''; requestAnimationFrame(() => { this.sayer.textContent = t; }); }

  go(what, arg, el) {
    const a = this.act, s = this.store; switch (what) {
      case 'play': a.play(s.data.last && !s.level(s.data.last).won && s.open(s.data.last) ? s.data.last : s.resume()); break; case 'map': this.closeSign(); a.map(arg || null); break; case 'level': a.play(arg); break; case 'title': a.title(); break;
      case 'pause': a.pause(true); this.pauseSign(); break; case 'resume': this.closeSign(); a.pause(false); break; case 'again': this.closeSign(); a.again(); break; case 'next': this.closeSign(); a.play(arg); break;
      case 'settings': this.settings(); break; case 'flock': this.flockSign(); break; case 'close': this.closeSign(); if (this.screen === 'play') { this.pauseSign(); } break; case 'install': a.install(); break; case 'erase': this.eraseSign(); break; case 'erase-yes': s.erase(); a.settings(); this.closeSign(); a.title(); this.say('Progress erased'); break;
      case 'toggle': { const v = !s.data[arg]; s.set(arg, v); el.setAttribute('aria-checked', v); a.settings(arg); break; } case 'choose': { const [k, v] = arg.split(':'); s.set(k, v); for (const b of el.parentElement.children) b.setAttribute('aria-checked', b === el); a.settings(k); const note = this.sign?.querySelector('.small'); if (note) note.textContent = a.about(); break; } case 'place': this.map(arg); a.look(arg); break; case 'update': a.update(); break; default:
    }
  }
  back() { if (this.sign) { if (this.sign.querySelector('[data-do=resume]')) this.go('resume'); else if (this.sign.querySelector('[data-do=close]')) this.go('close'); else if (this.sign.querySelector('[data-do=map]')) this.go('map'); return true; } if (this.screen === 'play') { this.go('pause'); return true; } if (this.screen === 'map') { this.act.title(); return true; } return false; }

  title() {
    const n = this.store.marks(), going = Object.keys(this.store.data.levels).length > 0;
    this.show('title', `<h1 class="unseen">Ramshackle</h1><nav class="menu" aria-label="Main menu">${this.board(going ? 'Carry on' : 'Play', 'play', { look: 'rose', key: 'play' })}${this.board('Levels', 'map')}${this.board('The flock', 'flock')}${this.board('Settings', 'settings')}${this.act.canInstall() ? this.board('Keep it offline', 'install') : ''}</nav>${going ? `<p class="tally" style="--clip:${crookedClip('tally', 4)}"><b class="num">${n}</b> of ${LEVELS.length * 3} marks</p>` : ''}<p class="ready" id="offline" hidden>Ready to play offline</p>`, '.rose'); if (this.offlineReady) this.offline(); if (this.fresh) this.updateReady();
  }
  offline() { this.offlineReady = true; const o = document.getElementById('offline'); if (o) o.hidden = false; }
  // A new version is stored and waiting; it takes over when the player says so, or the next time the game is opened.
  updateReady() { this.fresh = true; if (this.screen !== 'title' || document.getElementById('fresh')) return; this.root.querySelector('.menu')?.insertAdjacentHTML('beforeend', `<button id="fresh" class="board spruce" data-do="update" style="--clip:${crookedClip('fresh')}"><i class="nail"></i><span>Update is ready: restart</span></button>`); }

  map(placeId) {
    const s = this.store, p = PLACES.find((x) => x.id === placeId) || PLACES[0], open = s.placeOpen(p.id), list = LEVELS.filter((l) => l.place === p.id), i = PLACES.indexOf(p);
    this.show('map', `<header class="bar">${this.tool('back', 'title', 'Back to title')}<div class="places" role="tablist" aria-label="Places">${PLACES.map((q) => `<button role="tab" class="place ${q.id}" aria-selected="${q === p}" data-do="place" data-arg="${q.id}" style="--clip:${crookedClip(q.id, 4)}">${q.name}${s.placeOpen(q.id) ? '' : '<span class="unseen">, closed</span>'}</button>`).join('')}</div></header>
      <main class="hill ${p.id}"><h2>${planks(p.name, { edge: 'var(--bark)' })}</h2><p class="line">${open ? h(p.line) : `Opens when you have won six levels in ${PLACES[i - 1].name}. You have ${s.won(PLACES[i - 1].id)}.`}</p><ol class="levels">${list.map((l) => { const r = s.level(l.id), o = s.open(l.id), did = [r.won && 'bells', r.par && 'par', r.clover && 'clover'].filter(Boolean); return `<li><button class="level ${r.won ? 'won' : ''}" data-do="level" data-arg="${l.id}" ${o ? '' : 'disabled'} style="--clip:${crookedClip(l.id, 6)};--tilt:${((l.number * 37) % 7 - 3) * 0.5}deg" aria-label="${o ? `Level ${l.number}, ${h(l.name)}. ${did.length ? 'Earned: ' + did.join(', ') : r.tries ? 'Not won yet' : 'New'}` : `Level ${l.number}, locked`}">${o ? `<b class="num">${l.number}</b><span class="name">${h(l.name)}</span><span class="marks">${['bell', 'crook', 'clover'].map((k, n) => `<i class="${[r.won, r.par, r.clover][n] ? 'on' : ''}">${icon(k)}</i>`).join('')}</span>` : '<i class="nail"></i><i class="nail far"></i>'}</button></li>`; }).join('')}</ol></main>`, '.level:not(.won):not(:disabled)'); }

  play(m, level) {
    this.show('play', `<header class="hud"><div class="left">${this.tool('pause', 'pause', 'Pause')}${this.tool('again', 'again', 'Start again')}</div><p class="hint" id="hint" hidden></p><div class="goal" style="--clip:${crookedClip('goal', 4)}"><span class="bells" id="bells"></span><span class="leaf" id="leaf" role="img">${icon('clover')}</span><span class="num" id="racket" aria-label="Racket">0</span></div></header><div class="who" id="who" style="--clip:${crookedClip('who', 4)}"></div>`); this.last = -1; this.bells(m); this.clover(false); this.shown = 0; this.want = 0; this.flock(m); this.hintOff();
    const hint = level.hint && (!this.store.level(level.id).won) ? HINTS[level.hint] : null; this.waiting = null; if (hint) { this.hint(hint[this.act.keyboard() && hint[1] ? 1 : 0], level.hint === 'aim' || level.hint === 'charges' ? 'launch' : 'tap', m.queue[0]); } this.measure(); this.say(`${hint ? hint[0] + ' ' : ''}${level.name}. ${m.bells.length} ${m.bells.length === 1 ? 'bell' : 'bells'} to ring with ${m.queue.length} rams.`);
  }
  bells(m) { const e = document.getElementById('bells'); if (!e) return; const n = m.bells.filter((b) => b.data.rung).length; e.innerHTML = m.bells.map((b, i) => `<i class="${i < n ? 'on' : ''}">${icon('bell')}</i>`).join(''); e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${n} of ${m.bells.length} bells rung`); if (n) this.say(`${n} of ${m.bells.length} bells rung`); }
  clover(on) { const e = document.getElementById('leaf'); if (!e) return; e.classList.toggle('on', on); e.setAttribute('aria-label', on ? 'Clover collected' : 'Clover not collected yet'); if (on) this.say('Clover collected'); }
  // Tells the camera how much of the view the top row covers.
  measure() { const e = this.root.querySelector('.hud'); this.act.cover(e ? e.getBoundingClientRect().bottom / innerHeight : 0); }
  racket(n) { this.want = n; }
  flock(m) { const e = document.getElementById('who'); if (!e) return; e.innerHTML = m.queue.length ? `<span class="unseen">Rams left: ${m.queue.map((k) => RAMS[k].name).join(', ')}</span>${m.queue.map((k) => face(k)).join('')}<span class="next">${TALK[m.queue[0]]}</span>` : '<span class="next">That was the last ram</span>'; }
  // A hint about one ram goes when that ram has gone, unless the next is the same kind.
  nextRam(kind) { if (this.waiting === 'tap' && this.about !== kind) this.hintOff(); if (kind && !this.waiting && this.store.meet('ram-' + kind)) { this.hint(ABOUT[kind], 'tap', kind); this.say(ABOUT[kind]); } }
  hint(text, until, about = null) { const e = document.getElementById('hint'); if (!e) return; e.textContent = text; e.hidden = false; e.style.setProperty('--clip', crookedClip(text, 5)); this.waiting = until; this.about = about; this.measure(); }
  hintOff() { const e = document.getElementById('hint'); if (e) e.hidden = true; this.waiting = null; this.measure(); }
  did(what) { if (this.waiting === what) this.hintOff(); }
  frame(dt) { if (this.screen !== 'play') return; const w = this.want ?? 0; if (this.shown !== w) { const step = Math.max(10, (w - this.shown) * Math.min(1, dt * 7)); this.shown = w < this.shown ? w : Math.min(w, this.shown + step); const n = Math.round(this.shown); const e = document.getElementById('racket'); if (e && n !== this.last) { this.last = n; e.textContent = nice(n); } } }

  pauseSign() { this.open(`<h2>${planks('Paused')}</h2>${this.board('Keep playing', 'resume', { look: 'rose' })}${this.board('Start again', 'again')}${this.board('Levels', 'map', { arg: this.act.place() })}${this.board('Settings', 'settings')}`, 'Paused'); }
  result(m, level, { best, marks }) {
    this.hintOff(); const won = m.phase === 'won', left = m.bells.filter((b) => !b.data.rung).length, nextId = this.store.next(level.id), rows = won ? [['bell', true, 'Every bell rung'], ['crook', m.marks.par, m.marks.par ? `Done with ${m.used} ${m.used === 1 ? 'ram' : 'rams'}` : `Use ${m.par} ${m.par === 1 ? 'ram' : 'rams'} or fewer (you used ${m.used})`], ['clover', m.marks.clover, m.marks.clover ? 'Clover collected' : 'Send a ram through the clover']] : [];
    const last = level.id === LEVELS[LEVELS.length - 1].id && won, head = won ? (last ? 'The mountain wakes' : ['Rung out', 'What a racket', 'Clean ringer', 'Down it came'][level.number % 4]) : 'Still standing';
    this.open(`<h2>${won && !last ? planks(head, { paint: 'var(--brass)', edge: '#c98a12', nail: 'var(--bark)' }) : last ? `<span class="two">${planks('The mountain', { paint: 'var(--brass)', edge: '#c98a12', nail: 'var(--bark)', label: 'The mountain' })}${planks('wakes', { paint: 'var(--brass)', edge: '#c98a12', nail: 'var(--bark)' })}</span>` : planks(head)}</h2>${won ? `<ul class="earned">${rows.map(([i, on, t], n) => `<li class="${on ? 'on' : ''}" style="--n:${n}"><i>${icon(i)}</i><span>${t}</span></li>`).join('')}</ul><p class="score"><b class="num">${nice(m.racket)}</b><span>${best ? 'racket, your loudest yet' : `racket, best ${nice(marks.racket)}`}</span></p>` : `<p>${left === 1 ? 'One bell is still quiet.' : `${left} bells are still quiet.`} ${marks.tries >= 3 && !marks.won ? 'You can leave a level and come back: the next two are open.' : 'Try a different angle, or save the tap for later in the flight.'}</p>`}<div class="row">${won && nextId ? this.board('Next', 'next', { look: 'rose', arg: nextId }) : ''}${this.board(won ? 'Again' : 'Try again', 'again', { look: won ? 'light' : 'rose' })}${this.board('Levels', 'map', { arg: level.place })}</div>`, head); this.guard = 700;
    if (won) rows.forEach(([, on], n) => { if (on) setTimeout(() => this.sign && this.act.sound('mark', n), 420 + n * 260); }); this.say(won ? `${head}. ${rows.filter((r) => r[1]).length} of 3 marks. Racket ${m.racket}.` : `${head}. ${left} left.`);
  }
  settings() {
    const d = this.store.data, sw = (k, t) => `<button class="switch" role="switch" aria-checked="${!!d[k]}" data-do="toggle" data-arg="${k}"><span>${t}</span><i></i></button>`, choose = (k, t, list) => `<fieldset><legend>${t}</legend><div class="choices" role="radiogroup" aria-label="${t}">${list.map(([v, n]) => `<button role="radio" aria-checked="${d[k] === v}" data-do="choose" data-arg="${k}:${v}">${n}</button>`).join('')}</div></fieldset>`;
    this.open(`<h2>${planks('Settings')}</h2>${sw('sound', 'Sound')}${sw('music', 'Music')}${choose('quality', 'Picture', [['auto', 'Auto'], ...Object.entries(TIERS).map(([k, t]) => [k, t.label])])}${choose('motion', 'Camera shake and slow motion', [['auto', 'Auto'], ['full', 'On'], ['less', 'Off']])}<p class="small">${h(this.act.about())}</p><div class="row">${this.board('Done', 'close', { look: 'rose' })}${this.screen === 'title' ? this.board('Erase progress', 'erase') : ''}</div>`, 'Settings');
  }
  eraseSign() { this.open(`<h2>${planks('Erase it all?')}</h2><p>This removes every mark and score on this device. It cannot be undone.</p><div class="row">${this.board('Keep my progress', 'close', { look: 'rose' })}${this.board('Erase', 'erase-yes')}</div>`, 'Erase progress?'); }
  flockSign() { this.open(`<h2>${planks('The flock')}</h2><ul class="cast">${Object.entries(RAMS).map(([k, r]) => `<li>${face(k)}<div><b>${r.name}</b><p>${ABOUT[k]}</p></div></li>`).join('')}</ul><div class="row">${this.board('Back', 'close', { look: 'rose' })}</div>`, 'The flock'); }
  installSign(ios) { this.open(`<h2>${planks('Keep it')}</h2><p>${ios ? 'In Safari, tap Share, then Add to Home Screen. The game then stays on this device and needs no connection.' : 'Open your browser’s menu and choose Install, or Add to Home Screen. The game then stays on this device and needs no connection.'}</p><div class="row">${this.board('Got it', 'close', { look: 'rose' })}</div>`, 'Keep it offline'); }
}
