// The session screens: choose, then follow a timer. The body acts out `demo`.
import { MOVES } from './moves.js';
import { TYPES, MINUTES, PARTS, plan, seconds } from './session.js';

export const demo = { id: 'march', left: false, t: 0, paused: false, run: false };
const SAVE = 'run-guide-session', KEEP = 8 * 3600e3; // a saved session is offered for 8 hours
const choice = { type: 'easy', mins: 20 };
let ui, live = null, timer = 0, audio = null, sound = true, lock = null;

const store = {
  get() { try { const s = JSON.parse(localStorage.getItem(SAVE)); return s && (s.own ? Array.isArray(s.own.steps) && s.i < s.own.steps.length : TYPES[s.type] && MINUTES.includes(s.mins)) && Date.now() - s.at < KEEP && s.i > 0 ? s : null; } catch { return null; } },
  set(v) { try { v ? localStorage.setItem(SAVE, JSON.stringify(v)) : localStorage.removeItem(SAVE); } catch { /* private window: no resume */ } },
};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const about = (s) => `${Math.max(1, Math.round(s / 60))} min`;

export function initSession(options) {
  ui = options;
  ui.panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    const [what, value] = b.dataset.do.split(':');
    ({
      type() { choice.type = value; setup(); refocus(b); }, mins() { choice.mins = +value; setup(); refocus(b); },
      demo() { act(value, false); for (const x of ui.panel.querySelectorAll('[data-do^=demo]')) x.setAttribute('aria-pressed', x === b); },
      start() { begin(choice.type, choice.mins, 0); }, resume() { const s = store.get(); s ? resumeSaved() : setup(); },
      pause() { toggle(); }, skip() { step(live.i + 1); }, back() { step(live.i - 1); }, done() { step(live.i + 1); },
      end() { const back = live.routine?.back; finish(); back ? (location.hash = back) : setup(); }, sound() { sound = !sound; b.textContent = sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', sound); if (sound) beep(880, .1); },
      again() { setup(); },
    })[what]();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && live && !live.paused) wake(); });
}
const refocus = (b) => ui.panel.querySelector(`[data-do="${b.dataset.do}"]`)?.focus({ preventScroll: true });

function act(id, left, run = false) {
  if (demo.id === id && demo.left === left && demo.run === run) return;
  Object.assign(demo, { id, left, run, t: 0 }); ui.onDemo();
}

/** Follow ready-made steps, which may include a run. `keep` saves the place, so the page can be closed during the run. */
export function startSteps({ steps, back, keep, name }) { begin(null, 0, 0, { steps, back, keep, name }); }
export const isLive = () => !!live;
export function savedSession() { const s = store.get(); return s && { name: s.own?.name ?? TYPES[s.type].name, back: s.own?.back ?? null }; }
export function resumeSaved() { const s = store.get(); if (s) begin(s.type ?? null, s.mins ?? 0, s.i, s.own); }
/** Show one move on the body, or none. */
export function watch(id) { demo.paused = false; id ? act(id, false) : ui.onDemo(); }
/** A timed run through a list of moves from the pain guide. */
export function startRoutine(title, back, moves) {
  const steps = [];
  for (let r = 1; r <= 2; r++) for (const [id, dose, cue] of moves) {
    const m = MOVES[id];
    for (const side of m?.sided ? ['right', 'left'] : [null])
      steps.push({ part: 'rebuild', id: m ? id : 'stand', name: m ? null : id, cue: cue ?? null, side, secs: m?.still ? 30 : 40, ready: side === 'left' ? 5 : 8, round: r, rounds: 2 });
  }
  begin(null, 0, 0, { title, back, steps });
}
const nameOf = (s) => s.name ?? MOVES[s.id].name;

export function showSession() { live ? player() : setup(); }
export function leaveSession() { if (live && !live.paused && live.steps[live.i]?.part !== 'run') toggle(); }

/* ---------- choosing ---------- */
function setup() {
  demo.paused = false;
  const steps = plan(choice.type, choice.mins, MOVES), type = TYPES[choice.type], saved = store.get();
  const chips = (list, on, key) => list.map(([v, n]) => `<button data-do="${key}:${v}" aria-pressed="${v === on}">${n}</button>`).join('');
  const parts = ['warm', 'run', 'strong', 'cool'].map((p) => {
    const own = steps.filter((s) => s.part === p); if (!own.length) return '';
    if (p === 'run') return `<h2>${PARTS.run}</h2><p class="cue">${type.run}</p>`;
    const first = own.filter((s) => s.round <= 1 && s.side !== 'left'), rounds = own[0].rounds;
    return `<h2>${PARTS[p]}<span>${rounds > 1 ? rounds + ' rounds, ' : ''}${about(seconds(own))}</span></h2>
      <ul class="list">${first.map((s) => `<li><button data-do="demo:${s.id}" aria-pressed="${demo.id === s.id}">${MOVES[s.id].name}<span>${s.secs} s${s.side ? ' each side' : ''}</span></button></li>`).join('')}</ul>`;
  }).join('');
  if (demo.run || !steps.some((s) => s.id === demo.id)) act(steps[0].id, false);
  ui.panel.innerHTML = `<h1>Build a session</h1>
    ${saved ? `<button class="big" data-do="resume">Carry on with ${saved.own ? esc(saved.own.name) : 'your ' + TYPES[saved.type].name.toLowerCase() + ' session'}</button>` : ''}
    <div class="choice"><h2>Today is</h2><div class="chips" role="group" aria-label="Run type">${chips(Object.entries(TYPES).map(([k, v]) => [k, v.name]), choice.type, 'type')}</div></div>
    <div class="choice"><h2>${type.run ? 'Time besides the run' : 'Time you have'}</h2><div class="chips" role="group" aria-label="Minutes">${chips(MINUTES.map((m) => [m, m + ' min']), choice.mins, 'mins')}</div></div>
    <button class="big" data-do="start">Start</button>
    <p class="note">${type.note} No equipment needed. Tap a move to see it.</p>
    <div class="parts">${parts}</div>
    <p class="note">Move within a comfortable range and stop if something hurts.</p>`;
}

/* ---------- doing ---------- */
function begin(type, mins, i, routine) {
  audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.();
  live = { type, mins, routine, steps: routine?.steps ?? plan(type, mins, MOVES), i: -1, paused: false, phase: 'ready', end: 0, said: 0 };
  clearInterval(timer); timer = setInterval(tick, 200);
  step(i); ui.panel.scrollTop = 0;
  if (matchMedia('(max-width: 899px)').matches) ui.panel.scrollIntoView({ block: 'start' });
}
function finish() { clearInterval(timer); if (live && (!live.routine || live.routine.keep)) store.set(null); live = null; demo.paused = false; lock?.release?.().catch(() => {}); lock = null; }

/** Go to step i, starting `late` seconds in when the timer ran on in the background. */
function step(i, late = 0) {
  if (i >= live.steps.length) return complete();
  live.i = Math.max(0, i); live.paused = false; demo.paused = false;
  const s = live.steps[live.i];
  if (!live.routine || live.routine.keep) store.set({ type: live.type, mins: live.mins, own: live.routine, i: live.i, at: Date.now() });
  if (s.part === 'run') { live.phase = 'run'; act('march', false, true); }
  else { live.phase = 'ready'; live.end = performance.now() + (s.ready - late) * 1000; act(s.id, s.side === 'left'); wake(); }
  live.said = 0; player(); tick();
}
function toggle() {
  live.paused = !live.paused; demo.paused = live.paused;
  if (live.paused) live.left = live.end - performance.now(); else { live.end = performance.now() + live.left; wake(); }
  player();
}
function tick() {
  if (!live || live.paused || live.phase === 'run') return;
  const s = live.steps[live.i], left = (live.end - performance.now()) / 1000;
  if (left <= 0) {
    if (live.phase === 'ready') { live.phase = 'work'; live.end += s.secs * 1000; live.said = 0; beep(880, .28); navigator.vibrate?.(120); player(); return tick(); }
    beep(587, .3); navigator.vibrate?.([80, 60, 80]); return step(live.i + 1, -left);
  }
  const shown = Math.ceil(left), out = ui.panel.querySelector('#count');
  if (out && out.textContent !== String(shown)) out.textContent = shown;
  if (shown <= 3 && live.said !== shown) { live.said = shown; beep(440, .07); }
  const done = seconds(live.steps.slice(0, live.i)) + (live.phase === 'work' ? s.ready + s.secs - left : s.ready - left);
  const line = ui.panel.querySelector('#line'); if (line) line.style.transform = `scaleX(${done / seconds(live.steps)})`;
  const rest = ui.panel.querySelector('#rest'); if (rest) rest.textContent = mmss(seconds(live.steps) - done) + ' left';
}

const label = (s) => (s.part === 'run' ? 'Your run' : nameOf(s) + (s.side ? `, ${s.side} side` : ''));
function player() {
  if (!ui.panel.isConnected || document.body.dataset.mode !== 'session') return;
  const s = live.steps[live.i], next = live.steps[live.i + 1], had = document.activeElement?.dataset?.do;
  const top = `<div class="where"><span>${live.routine?.title ?? PARTS[s.part]}${s.round ? `, round ${s.round} of ${s.rounds}` : ''}</span><span id="rest"></span></div><div class="line"><i id="line" style="transform:scaleX(${seconds(live.steps.slice(0, live.i)) / seconds(live.steps)})"></i></div>`;
  const foot = `<p class="next">${next ? 'Next: ' + label(next) : 'Last one'}</p><div class="foot"><button data-do="end">End session</button><button data-do="sound" aria-pressed="${sound}">${sound ? 'Sound on' : 'Sound off'}</button></div>`;
  ui.panel.innerHTML = s.part === 'run'
    ? `<div class="player">${top}<h1>Go for your run</h1><p class="cue">${s.text ? esc(s.text) : TYPES[live.type].run}</p>${s.lines?.length ? `<ul class="signs">${s.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}<p class="cue">You can lock your phone. This page keeps your place for 8 hours.</p><button class="big" data-do="done">I’m back</button>${foot}</div>`
    : `<div class="player">${top}<h1>${nameOf(s)}</h1><p class="cue">${s.cue ?? MOVES[s.id].cue}</p>
       <div class="clock ${live.phase}"><b id="count" role="timer" aria-live="off">${Math.max(1, Math.ceil((live.paused ? live.left : live.end - performance.now()) / 1000))}</b><span>${live.paused ? 'Paused' : live.phase === 'ready' ? (s.side === 'left' ? 'Switch sides' : 'Get ready') : s.side ? s.side[0].toUpperCase() + s.side.slice(1) + ' side' : MOVES[s.id].still ? 'Hold' : 'Go'}</span></div>
       <div class="controls"><button data-do="back" ${live.i ? '' : 'disabled'}>Back</button><button class="main" data-do="pause">${live.paused ? 'Resume' : 'Pause'}</button><button data-do="skip">Skip</button></div>${foot}</div>`;
  if (had) ui.panel.querySelector(`[data-do="${had}"]`)?.focus({ preventScroll: true });
}
function complete() {
  const total = seconds(live.steps), type = TYPES[live.type], routine = live.routine; finish();
  beep(660, .15); setTimeout(() => beep(990, .35), 180);
  if (document.body.dataset.mode !== 'session') return;
  if (routine) { ui.panel.innerHTML = `<h1>${routine.keep ? 'Session done' : 'Routine done'}</h1><p class="job">${about(total)} finished. ${routine.keep ? 'Drink something, and eat a proper meal within a couple of hours.' : 'See how it feels tomorrow morning before you add more.'}</p><a class="big link" href="#${routine.back}">${routine.keep ? 'Back to today' : 'Back to the plan'}</a>`; return; }
  ui.panel.innerHTML = `<h1>Session done</h1><p class="job">${about(total)} of ${type.name === 'Strength only' ? 'strength work' : 'warm-up, strength and cool-down'.replace(live0(type), '')} finished.</p><p class="cue">Drink something, and eat a proper meal within a couple of hours.</p><button class="big" data-do="again">Build another</button>`;
}
const live0 = (type) => (type.strong.length ? '' : ', strength');

function beep(hz, secs) {
  if (!sound || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = hz; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + secs);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + secs + .02);
}
/** Keep the phone's screen on while a timer runs. */
async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; } }
