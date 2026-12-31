import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/addons/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/three/addons/meshopt_decoder.module.js';
import { OrbitControls } from '../vendor/three/addons/OrbitControls.js';
import { clone } from '../vendor/three/addons/SkeletonUtils.js';
import { Rig } from './rig.js';
import { Gait, FAULTS, MIN_SPEED, MAX_SPEED, strideAt } from './gait.js';
import { MUSCLES, workAt } from './muscles.js';
import { ZONES, REBUILD, STAGES, RUNWALK, zoneAt, questionsFor, advice } from './pain.js';
import { Treadmill, FLOOR, BELT } from './treadmill.js';
import { FORM, LABELS } from './form.js';
import { seconds } from './session.js';
import { MOVES, Acting } from './moves.js';
import { initSession, showSession, leaveSession, watch, startRoutine, startSteps, savedSession, resumeSaved, isLive, demo } from './player.js';

const $ = (id) => document.getElementById(id);
const byId = new Map(MUSCLES.map((m) => [m.id, m]));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 900px)');
const state = { treadmill: false, mode: 'muscles', zone: null, answer: null, stage: 'calm', watch: null, fault: null, phase: 0.02, speed: 3.03, playing: !still, slow: false, muscle: null, tab: 'warm', scrub: false };
const mod1 = (x) => ((x % 1) + 1) % 1;
const effort = () => (state.speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);

// A page may add one tab of its own (`data-extra` on <html> names a module). It then opens first.
let ext = null, HOME = '';

/* ---------- words ---------- */
const TABS = [['warm', 'Warm up'], ['strong', 'Strengthen'], ['stretch', 'Stretch']];
const bars = new Map();
let attribution = '';

function overview() {
  const peak = (m) => { let a = 0; for (let i = 0; i < 40; i++) a = Math.max(a, workAt(m, i / 40, effort())); return a; };
  const order = MUSCLES.map((m) => [m, peak(m)]).sort((a, b) => b[1] - a[1]);
  $('panel').innerHTML = `
    <h1>Tap a muscle</h1>
    <p class="lead">The runner glows where the work is happening. Change the pace and the order below changes too.</p>
    <ul class="list">${order.map(([m]) => `<li><button data-muscle="${m.id}">${m.name}<span class="bar"><i></i></span></button></li>`).join('')}</ul>
    <details><summary>About the model and sources</summary>
      <p>The glow shows typical timing for an average runner, drawn from muscle-activity and modelling studies. It is a teaching picture, not a measurement of you. Main source for the change with speed: <a href="https://pubmed.ncbi.nlm.nih.gov/22573774/">Dorn, Schache and Pandy, 2012</a>. Exercise advice is general coaching guidance.</p>
      <p id="credit">${attribution}</p></details>`;
  bars.clear();
  for (const b of $('panel').querySelectorAll('[data-muscle]')) bars.set(b.dataset.muscle, b.querySelector('i'));
}

function detail(m) {
  $('panel').innerHTML = `
    <button class="back" data-back>← All muscles</button>
    <h1>${m.name}</h1><p class="sub">${m.sub}</p><p class="job">${m.job}</p>
    <h2>Signs it needs work</h2><ul class="signs">${m.signs.map((s) => `<li>${s}</li>`).join('')}</ul>
    <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" id="tab-${k}" data-tab="${k}" aria-controls="moves" aria-selected="${k === state.tab}" tabindex="${k === state.tab ? 0 : -1}">${n}</button>`).join('')}</div>
    <ul class="moves" id="moves" role="tabpanel" aria-labelledby="tab-${state.tab}">${m[state.tab].map(([n, d, c]) => `<li><div><span>${n}</span><span>${d}</span></div><p>${c}</p></li>`).join('')}</ul>
    <p class="note">Stop if a move hurts. Pain that is sharp, getting worse or changing how you run needs a physio or doctor.</p>`;
  bars.clear();
}

function painList() {
  $('panel').innerHTML = `
    <h1>Where does it hurt?</h1>
    <p class="lead">Tap the sore spot on the body, or choose it here.</p>
    <ul class="list plain">${ZONES.map((z) => `<li><button data-zone="${z.id}">${z.name}</button></li>`).join('')}</ul>
    <p class="note">This is general guidance, not a diagnosis. If you are worried, or pain started with a fall or a pop, see a doctor.</p>
    <details><summary>Sources</summary><p>Bone stress injuries: <a href="https://www.aafp.org/afp/2024/1200/bone-stress-injuries">American Family Physician, 2024</a>. Running with mild tendon pain: <a href="https://pubmed.ncbi.nlm.nih.gov/17307888/">Silbernagel and colleagues, 2007</a>. Kneecap pain: <a href="https://www.aafp.org/pubs/afp/issues/2020/1001/p442.html">physical therapy guideline summary, 2020</a>. Heel pain: <a href="https://blogs.bmj.com/bjsm/2014/09/15/plantar-fasciitis-important-new-research-by-michael-rathleff/">Rathleff’s heel-raise trial</a>. High hamstring pain: <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11065772">case report, 2024</a>. Return to running: <a href="https://www.ouh.nhs.uk/media/tinj0s3i/86729running.pdf">Oxford University Hospitals programme</a> and a <a href="https://link.springer.com/article/10.1007/s40279-024-02051-y">2024 review</a>.</p></details>`;
}

const items = (list) => list.map(([n, d, c]) => `<li><div><span>${n}</span>${c ? `<span>${d}</span>` : ''}</div><p>${c ?? d}</p></li>`).join('');
function verdict() {
  if (!state.answer) return '';
  const [level, title, text] = advice(state.zone, state.answer);
  return `<div class="verdict ${level}"><strong>${title}</strong><p>${text}</p></div>`;
}
/** The staged plan. It folds away when the advice above is to stop. */
function rebuild() {
  const z = state.zone, [key, , how, gate] = STAGES.find(([k]) => k === state.stage);
  const stop = state.answer && advice(z, state.answer)[0] === 'stop';
  const row = ([id, dose, cue]) => {
    const m = MOVES[id];
    return m ? `<li><button data-watch="${id}" aria-pressed="${state.watch === id}"><span class="top"><span>${m.name}</span><span>${dose}</span></span><span class="say">${m.cue}</span><span class="see">${state.watch === id ? 'Showing now. Tap to stop' : 'Watch'}</span></button></li>`
      : `<li><div><span>${id}</span><span>${dose}</span></div><p>${cue}</p></li>`;
  };
  $('rebuild').innerHTML = `<details class="plan" ${stop ? '' : 'open'}><summary><h2>${stop ? 'Rebuild plan, for after you have been checked' : 'Rebuild plan'}</h2></summary>
    ${z.bone ? '<p class="text">If a bone injury is possible, get cleared before you start any of this.</p>' : ''}
    <div class="tabs" role="tablist" aria-label="Stage">${STAGES.map(([k, n]) => `<button role="tab" id="stage-${k}" data-stage="${k}" aria-controls="stage" aria-selected="${k === key}" tabindex="${k === key ? 0 : -1}">${n}</button>`).join('')}</div>
    <div id="stage" role="tabpanel" aria-labelledby="stage-${key}"><p class="text">${how}</p>
    <ul class="moves">${REBUILD[z.id][key].map(row).join('')}</ul>
    ${key === 'back' ? `<h2>Bring running back</h2><ol class="signs">${RUNWALK.map((x) => `<li>${x}</li>`).join('')}</ol><p class="text">Run every other day, easy and flat. Do each step twice before the next. If pain comes back, drop a step. Add distance first and speed last.</p>` : `<p class="gate">${gate}</p>`}
    <button class="big" data-routine>Start with the timer</button></div></details>`;
}
function painDetail(z) {
  $('panel').innerHTML = `
    <button class="back" data-back>← All spots</button>
    <h1>${z.name}</h1>
    <h2 id="q">How does it behave?</h2>
    <div class="answers" role="radiogroup" aria-labelledby="q">${questionsFor(z).map(([k, t]) => `<label><input type="radio" name="answer" value="${k}" ${state.answer === k ? 'checked' : ''}>${t}</label>`).join('')}</div>
    <div id="verdict" aria-live="polite">${verdict()}</div>
    <h2>Get medical help if</h2><ul class="signs flags">${z.flags.map((s) => `<li>${s}</li>`).join('')}</ul>
    <h2>Common causes</h2><ul class="moves">${items(z.causes)}</ul>
    <h2>What helps now</h2><ul class="signs">${z.now.map((s) => `<li>${s}</li>`).join('')}</ul>
    <div id="rebuild"></div>
    <p class="note">Any flare-up should settle by the next morning. If it does not, go back a stage. This is general guidance, not a diagnosis.</p>`;
  rebuild();
}

function formDetail(f) {
  $('panel').innerHTML = `
    <div class="chips" role="group" aria-label="Form fault">${FORM.map((x) => `<button data-fault="${x.id}" aria-pressed="${x === f}">${x.name}</button>`).join('')}</div>
    <h1>${f.name}</h1><p class="job">${f.look}</p>
    <table><thead><tr><td></td><th scope="col">Good form</th><th scope="col">${f.name}</th></tr></thead><tbody id="numbers"></tbody></table>
    <h2>Why it matters</h2><p class="text">${f.why}</p>
    <h2>Check yourself</h2><p class="text">${f.check}</p>
    <h2>How to fix it</h2><ul class="moves">${items(f.fix)}</ul>
    <p class="note">Everyone runs a little differently. If you run well and pain-free, you may not need to change anything. The numbers are from these two model runners, not targets.</p>
    <details><summary>Sources</summary><p>Cadence and joint load: <a href="https://pubmed.ncbi.nlm.nih.gov/20581720/">Heiderscheit and colleagues, 2011</a>. Hip drop, trunk lean and injury: <a href="https://pubmed.ncbi.nlm.nih.gov/30193080/">Bramah and colleagues, 2018</a>.</p></details>`;
  numbers();
}
function numbers() {
  if (state.mode !== 'form' || !gait || !$('numbers')) return;
  const a = gait.metrics(), b = faultGait.metrics();
  $('numbers').innerHTML = state.fault.show.map((k) => `<tr><th scope="row">${LABELS[k][0]}</th><td>${LABELS[k][1](a[k])}</td><td>${LABELS[k][1](b[k])}</td></tr>`).join('');
}

function render() {
  bars.clear();
  if (state.mode === 'pain') state.zone ? painDetail(state.zone) : painList();
  else if (state.mode === 'form') formDetail(state.fault);
  else if (state.mode === 'session') showSession();
  else if (ext && state.mode === ext.id) ext.render($('panel'));
  else state.muscle ? detail(state.muscle) : overview();
  drawChart();
}

/** Show what the address says: #glutes, #pain, #pain/shin, #form/hip-drop, #session. */
function route() {
  const [a, b] = location.hash.slice(1).split('/');
  const mode = (a === 'pain' && ZONES.length) || a === 'form' || a === 'session' ? a : ext && (!a || a === ext.id) ? ext.id : 'muscles', was = state.mode;
  if (state.watch) hero?.fade();
  Object.assign(state, {
    mode, answer: null, stage: 'calm', watch: null, tab: 'warm', muscle: mode === 'muscles' ? byId.get(a) ?? null : null,
    zone: mode === 'pain' ? ZONES.find((z) => z.id === b) ?? null : null,
    fault: mode === 'form' ? FORM.find((f) => f.id === b) ?? FORM[0] : null,
  });
  if (ext && mode === ext.id) ext.route(b);
  document.body.dataset.mode = mode;
  if (was !== mode && (was === 'session' || mode === 'session')) hero?.fade();
  if (was === 'session' && mode !== 'session') leaveSession();
  for (const l of document.querySelectorAll('nav a')) l.dataset.mode === mode ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current');
  if (mode === 'form' && state.treadmill) setPlace(false); // the comparison is on the track
  setFault(); render();
  const name = (state.muscle ?? state.zone ?? state.fault)?.name ?? { muscles: '', pain: 'Where does it hurt?', session: 'Build a session', [ext?.id]: ext?.title }[mode];
  document.title = name ? name + ' | Run Guide' : 'Run Guide | See which muscles run you';
  $('tip').hidden = true;
  if (wide.matches) $('panel').scrollTop = 0;
  else if (state.muscle || state.zone) $('panel').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  else if (was !== mode || mode === ext?.id) scrollTo({ top: 0 });
  if (renderer) resize();
  aim();
}
function go(hash) { history.pushState(null, '', hash ? '#' + hash : location.pathname + location.search); route(); }

$('panel').addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); return go(a.getAttribute('href').slice(1)); }
  if (ext && state.mode === ext.id) return ext.click(e, $('panel'));
  const b = e.target.closest('button'); if (!b) return;
  const focus = (q) => $('panel').querySelector(q)?.focus({ preventScroll: true });
  if (b.dataset.muscle) { go(b.dataset.muscle); focus('.back'); }
  else if (b.dataset.zone) { go('pain/' + b.dataset.zone); focus('.back'); }
  else if (b.dataset.stage) { state.stage = b.dataset.stage; if (state.watch) show(null); rebuild(); $('stage-' + state.stage).focus({ preventScroll: true }); }
  else if (b.dataset.watch) { show(state.watch === b.dataset.watch ? null : b.dataset.watch); const id = b.dataset.watch; rebuild(); focus(`[data-watch="${id}"]`); }
  else if ('routine' in b.dataset) {
    const z = state.zone, name = STAGES.find(([k]) => k === state.stage)[1];
    startRoutine(`${z.name}: ${name.toLowerCase()}`, 'pain/' + z.id, REBUILD[z.id][state.stage]); go('session');
  }
  else if (b.dataset.fault) { go('form/' + b.dataset.fault); focus(`[data-fault="${b.dataset.fault}"]`); }
  else if ('back' in b.dataset) {
    const was = state.zone ? `[data-zone="${state.zone.id}"]` : `[data-muscle="${state.muscle.id}"]`;
    go(state.zone ? 'pain' : HOME); focus(was);
  }
  else if (b.dataset.tab) { state.tab = b.dataset.tab; detail(state.muscle); $('tab-' + state.tab).focus({ preventScroll: true }); }
});
function show(id) { state.watch = id; watch(id); }
$('panel').addEventListener('keydown', (e) => {
  if (e.target.dataset?.stage && /^Arrow(Left|Right)$/.test(e.key)) {
    const i = STAGES.findIndex(([k]) => k === state.stage); e.preventDefault();
    return $('stage-' + STAGES[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3][0]).click();
  }
  if (!e.target.dataset?.tab || !/^Arrow(Left|Right)$/.test(e.key)) return;
  const i = TABS.findIndex(([k]) => k === state.tab);
  $('tab-' + TABS[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3][0]).click(); e.preventDefault();
});
$('panel').addEventListener('change', (e) => { if (e.target.name === 'answer') { state.answer = e.target.value; $('verdict').innerHTML = verdict(); if (state.watch) show(null); rebuild(); } });
addEventListener('popstate', route);
for (const l of document.querySelectorAll('.brand, nav a')) l.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); go(l.getAttribute('href').slice(1));
});

/* ---------- stride and pace ---------- */
function drawChart() {
  const m = state.muscle, n = 100, pts = [];
  for (let i = 0; i <= n; i++) {
    const p = i / n;
    // with no muscle chosen: how hard the right leg as a whole is working
    const a = m ? workAt(m, p, effort()) : Math.max(...MUSCLES.slice(0, 11).map((x) => workAt(x, p, effort())));
    pts.push(`${p * 1000},${100 - a * 92}`);
  }
  $('what').textContent = m ? `${m.name}, right side` : state.mode === 'form' ? 'Right leg, good form' : 'Right leg, all muscles';
  $('area').setAttribute('d', `M0,100L${pts.join('L')}L1000,100Z`);
}
function pace() {
  const s = strideAt(state.speed), sec = Math.round(1000 / state.speed);
  const text = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  // a treadmill is set in km/h, a run outside is thought of in min/km
  const kmh = (state.speed * 3.6).toFixed(1), tm = state.treadmill;
  $('paceOut').textContent = tm ? kmh : text; $('unit').textContent = tm ? 'km/h' : 'min/km';
  $('speed').setAttribute('aria-valuetext', tm ? `${kmh} kilometres per hour` : `${text} minutes per kilometre`);
  $('otherName').textContent = tm ? 'Pace' : 'Speed'; $('kmh').textContent = tm ? text + ' min/km' : kmh + ' km/h';
  for (const b of document.querySelectorAll('[data-place]')) b.setAttribute('aria-pressed', (b.dataset.place === 'treadmill') === tm);
  $('cad').textContent = Math.round(s.cad) + ' spm';
  $('step').textContent = s.step.toFixed(2) + ' m';
  $('contact').textContent = Math.round(s.contact * 1000) + ' ms';
  const air = 0.5 - s.duty;
  $('bands').innerHTML = [[s.duty, 'Right foot<b> down</b>', 1], [air, '<b>In the </b>air'], [s.duty, 'Left foot<b> down</b>', 1], [air, '<b>In the </b>air']]
    .map(([w, t, d]) => `<span class="${d ? 'down' : ''}" style="width:${w * 100}%">${t}</span>`).join('');
}
/** Set the running speed in m/s everywhere it shows. */
function setSpeed(v) {
  state.speed = v; $('speed').value = v; gait?.setSpeed(v); faultGait?.setSpeed(v);
  if (state.mode === 'form') aim();
  pace(); drawChart(); numbers();
}
const beltSpeed = (kmh) => Math.min(BELT.max, Math.max(BELT.min, Math.round(kmh * 10) / 10)) / 3.6;
function setPlace(treadmill) {
  state.treadmill = treadmill; const s = $('speed');
  [s.min, s.max, s.step] = treadmill ? [BELT.min / 3.6, BELT.max / 3.6, .1 / 3.6] : [MIN_SPEED, MAX_SPEED, .02];
  setSpeed(treadmill ? beltSpeed(state.speed * 3.6) : state.speed);
  if (['muscles', ext?.id].includes(state.mode) && !state.muscle) aim();
}
document.querySelector('.where-run').addEventListener('click', (e) => { if (e.target.dataset.place) setPlace(e.target.dataset.place === 'treadmill'); });
for (const [id, by] of [['slower', -1], ['faster', 1]]) $(id).addEventListener('click', () => {
  if (state.treadmill) return setSpeed(beltSpeed(state.speed * 3.6 + by * BELT.step));
  // outside: five seconds per kilometre at a time
  const sec = Math.round(1000 / state.speed / 5) * 5 - by * 5; setSpeed(Math.min(MAX_SPEED, Math.max(MIN_SPEED, 1000 / sec)));
});
$('speed').addEventListener('input', (e) => setSpeed(state.treadmill ? beltSpeed(+e.target.value * 3.6) : +e.target.value));
$('speed').addEventListener('change', () => { if (state.mode === 'muscles' && !state.muscle) overview(); });
function play(on) {
  state.playing = on; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
  $('playIcon').setAttribute('d', on ? 'M5 3h4v14H5zM11 3h4v14h-4z' : 'M5 2.5v15l12-7.5z');
}
$('play').addEventListener('click', () => play(!state.playing));
$('slow').addEventListener('click', () => { state.slow = !state.slow; $('slow').setAttribute('aria-pressed', state.slow); if (state.slow) play(true); });
const track = $('track');
const scrub = (e) => { const r = track.getBoundingClientRect(); state.phase = Math.floor(state.phase) + Math.min(.999, Math.max(0, (e.clientX - r.left) / r.width)); };
track.addEventListener('pointerdown', (e) => { track.setPointerCapture(e.pointerId); state.scrub = true; play(false); scrub(e); });
track.addEventListener('pointermove', (e) => { if (state.scrub) scrub(e); });
for (const t of ['pointerup', 'pointercancel']) track.addEventListener(t, () => { state.scrub = false; });
track.addEventListener('keydown', (e) => {
  const d = { ArrowRight: .02, ArrowUp: .02, ArrowLeft: -.02, ArrowDown: -.02 }[e.key];
  if (d) { play(false); state.phase += d; e.preventDefault(); }
});

/* ---------- 3D ---------- */
const stage = $('stage'), canvas = $('view');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
let renderer, controls, rig, gait, faultGait, palette, faultPalette, meta, ground, floors, belt, sun, hero, twin, standing, acting;
let W = 1, H = 1, shift = [0, 0], move = null, drawn = false, stand = 0;

const VIEWS = { side: 80, front: 22, back: 156, hip: 118 };
const HEIGHTS = { feet: .22, ankle: .34, shins: .36, soleus: .36, calves: .42, hamstrings: .68, quads: .7, adductors: .74, 'hip-flexors': .88, glutes: .9, 'side-hip': .92, back: 1.12, core: 1.12, 'upper-back': 1.24, arms: 1.24 };

/** Ease the camera to a direction (degrees), height and distance. */
function frame({ theta, y = .9, phi = 1.43, radius }, view) {
  if (!controls) return;
  const now = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  let to = theta == null ? now.theta : THREE.MathUtils.degToRad(theta);
  to = now.theta + Math.atan2(Math.sin(to - now.theta), Math.cos(to - now.theta));
  move = { t: still || !drawn ? 1 : 0, from: { target: controls.target.clone(), theta: now.theta, phi: now.phi, radius: now.radius },
    to: { target: new THREE.Vector3(0, y, 0), theta: to, phi, radius } };
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === view);
}
/** Point the camera at what is being read about. */
function aim(view) {
  const full = wide.matches ? 5.4 : 4.6, m = state.muscle, z = state.zone;
  if (state.mode === 'form') {
    const side = state.fault.view === 'side';
    // both runners must fit the width that the panel leaves free
    const free = Math.max(1, W - 2 * (shift[0] || 0)) / H, need = side ? gap() * 2 + 1.5 : 2.3;
    const radius = Math.max(full * (wide.matches ? 1.08 : side ? .98 : 1.08), need / free / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
    return frame({ theta: side ? 88 : 180, y: wide.matches ? .98 : .92, phi: 1.46, radius });
  }
  if (state.mode === 'session' || state.watch) {
    const [theta, y, r] = demo.run && !state.watch ? (demo.belt ? [48, .72, wide.matches ? 1.2 : 1.16] : [50, .9, 1.06]) : MOVES[demo.id].look;
    return frame({ theta: view ? VIEWS[view] : demo.left ? -theta : theta, y, phi: 1.42, radius: full * r * (wide.matches ? .9 : 1.02) }, view);
  }
  view ??= m?.view;
  if (state.mode === 'pain') {
    if (z && !view) return frame({ theta: z.look[0], y: z.look[1], phi: 1.46, radius: full * z.look[2] });
    return frame({ theta: view ? VIEWS[view] : 30, y: .88, radius: full * (wide.matches ? .88 : .97) }, view);
  }
  // the whole treadmill in the picture
  if (!m && onBelt()) return frame({ theta: view ? VIEWS[view] : 48, y: .72, phi: 1.36, radius: full * (wide.matches ? 1.12 : 1.22) }, view);
  if (!m) return frame({ theta: view ? VIEWS[view] : null, radius: full }, view);
  const h = HEIGHTS[m.id];
  frame({ theta: view ? VIEWS[view] : null, y: h < .3 ? .32 : h * .6 + .36, phi: h < .5 ? 1.5 : 1.43, radius: full * (h < .3 ? .52 : .72) }, view);
}
const gap = () => .5 + strideAt(state.speed).step * .22; // half the distance between the two runners seen from the side
document.querySelector('.views').addEventListener('click', (e) => { if (e.target.dataset.view) aim(e.target.dataset.view); });

function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
  camera.aspect = W / H;
  // on a wide screen the runner stands left of the panel and above the dock
  shift = wide.matches ? [$('panel').offsetWidth / 2, document.querySelector('.dock').offsetHeight ? document.querySelector('.dock').offsetHeight / 2 - 6 : 0] : [0, -8];
  camera.fov = wide.matches ? 31 : 27;
  camera.setViewOffset(W, H, shift[0], shift[1], W, H);
}

const BASE = [158, 118, 114], QUIET = [201, 184, 177], HOT = [255, 58, 10], WARM = [226, 152, 122], BONE = [240, 234, 219], TENDON = [226, 220, 212], HEAD = [122, 138, 148];
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
let cellOwners = [], laneAt = 0;

function paint(palette, cell, rgb) {
  const { cellPixels, rows, width, shadeMin } = meta.palette, d = palette.image.data;
  for (let row = 0; row < rows; row++) {
    const f = shadeMin + (1 - shadeMin) * row / (rows - 1);
    for (let p = 0; p < cellPixels; p++) {
      const i = (row * width + cell * cellPixels + p) * 4;
      d[i] = rgb[0] * f; d[i + 1] = rgb[1] * f; d[i + 2] = rgb[2] * f; d[i + 3] = 255;
    }
  }
}

function owners() {
  const owner = new Map();
  for (const m of MUSCLES) for (const p of [...m.parts, ...(m.tendons ?? []), ...(m.surface ?? [])]) for (const s of ['r', 'l'])
    owner.set(`${p}_${s}`, { m, side: s, soft: !m.parts.includes(p) });
  const base = { muscles: BASE, bones: BONE, connective: TENDON, shell: HEAD };
  const cells = meta.structures.map((s) => ({ cell: s.cell, base: base[s.layer], id: s.id, own: owner.get(s.id), muscle: s.layer === 'muscles' }));
  // a patch shows a deep muscle on the one that covers it
  for (const p of meta.patches) {
    const deep = p.deep.map((d) => owner.get(d)).find(Boolean);
    cells.push({ cell: p.cell, id: p.covering, base: BASE, own: owner.get(p.covering), deep, muscle: true });
  }
  return cells;
}

/** Whether the body is acting out a move rather than running or standing. */
/** Whether the runner is on the treadmill now. */
const onBelt = () => (state.mode === 'session' ? demo.run && !!demo.belt : ['muscles', ext?.id].includes(state.mode) && state.treadmill && !state.watch);
const acts = () => !!state.watch || (state.mode === 'session' && !demo.run);
function glow() {
  const e = effort(), live = new Map(), chosen = state.muscle, { mode, zone } = state;
  for (const m of MUSCLES) live.set(m, { r: workAt(m, state.phase, e), l: workAt(m, state.phase + .5, e) });
  const moving = acts() ? MOVES[demo.id] : null;
  const heat = (own) => mix(WARM, HOT, Math.min(1, .1 + live.get(own.m)[own.side] * 1.15));
  for (const c of cellOwners) {
    const own = chosen && c.deep?.m === chosen ? c.deep : c.own;
    let rgb = c.base;
    if (mode === 'pain' && !moving) {
      if (c.muscle) rgb = QUIET;
      if (zone?.parts.includes(c.id.replace(/_[rl]$/, ''))) rgb = mix(c.muscle ? QUIET : c.base, HOT, .62);
    } else if (mode === 'form') { if (c.muscle) rgb = QUIET; }
    else if (moving) {
      if (c.muscle) rgb = QUIET;
      const hit = [c.own, c.deep].find((o) => o && !o.soft && moving.loads.includes(o.m.id));
      if (hit) rgb = mix(WARM, HOT, moving.still ? .35 : .8);
    } else if (chosen) {
      if (own?.m === chosen) { rgb = heat(own); if (own.soft) rgb = mix(TENDON, rgb, .65); }
      else if (c.muscle) rgb = QUIET;
    } else if (own && !own.soft) rgb = mix(BASE, HOT, Math.min(1, 1.15 * Math.pow(live.get(own.m)[own.side], 1.4)));
    paint(palette, c.cell, rgb);
    // the runner with the fault shows the muscles that pay for it
    if (mode === 'form') paint(faultPalette, c.cell, c.own && !c.own.soft && state.fault.loads.includes(c.own.m.id) ? heat(c.own) : c.muscle ? QUIET : c.base);
  }
  palette.needsUpdate = true; if (mode === 'form') faultPalette.needsUpdate = true;
  for (const [id, bar] of bars) { const a = live.get(byId.get(id)); bar.style.transform = `scaleX(${Math.max(a.r, a.l).toFixed(3)})`; }
}

function makeGround() {
  // 1.22 m lanes, 5 m of track that repeats under the runner
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024;
  const g = c.getContext('2d'); g.fillStyle = '#2b70b4'; g.fillRect(0, 0, 256, 1024);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.13)' : 'rgba(8,30,70,.2)'; g.fillRect(rnd() * 256, rnd() * 1024, 1 + rnd() * 1.6, 2 + rnd() * 4); }
  g.fillStyle = '#f4f7f7'; g.fillRect(0, 0, 11, 1024); g.fillRect(11, 0, 34, 14); g.fillRect(222, 0, 34, 14);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  const size = 16; map.repeat.set(size / 1.22, size / 5); laneAt = .5 - (size / 1.22 / 2) % 1;
  const a = document.createElement('canvas'); a.width = a.height = 256; const ag = a.getContext('2d');
  const grad = ag.createRadialGradient(128, 128, 12, 128, 128, 126); grad.addColorStop(0, '#fff'); grad.addColorStop(.35, '#ccc'); grad.addColorStop(1, '#000');
  ag.fillStyle = grad; ag.fillRect(0, 0, 256, 256);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map, alphaMap: new THREE.CanvasTexture(a), transparent: true, roughness: .95 }));
  // a plain gym floor for the treadmill, fading out the same way
  floors = { track: ground.material, gym: new THREE.MeshStandardMaterial({ color: '#b9c8ce', alphaMap: ground.material.alphaMap, transparent: true, roughness: .9 }) };
  belt = new Treadmill(); scene.add(belt.root);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
}

/** The step and the ball that a few moves need. */
const props = {};
function makeProps() {
  const mat = new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: .8 });
  props.step = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .42), mat); props.step.position.set(0, .1, .05);
  props.ball = new THREE.Mesh(new THREE.SphereGeometry(.085, 32, 20), new THREE.MeshStandardMaterial({ color: '#1f63a8', roughness: .6 }));
  props.ball.position.set(0, .45, .37);
  // one in each hand, so they move with it
  props.dumbbells = ['hand_r', 'hand_l'].map((n) => {
    const g = new THREE.Group(), bar = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .16, 12), mat); g.add(bar);
    for (const y of [-.085, .085]) { const end = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .055, 20), new THREE.MeshStandardMaterial({ color: '#12222d', roughness: .5 })); end.position.y = y; g.add(end); }
    g.traverse((o) => { o.castShadow = true; }); g.rotation.x = Math.PI / 2; g.position.set(0, -.09, .02); g.visible = false;
    hero.bones[rig.index.get(n)].add(g); return g;
  });
  for (const p of [props.step, props.ball]) { p.castShadow = p.receiveShadow = true; p.visible = false; scene.add(p); }
}

/* what is under a point: draw each pixel's cell number, height (y) and depth (z) into a few pixels */
let pickTarget, pickMaterial;
const P = 13;
function makePicker() {
  const n = meta.palette.cells, d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) d.set([i & 255, i >> 8, 0, 255], i * 4);
  const tex = new THREE.DataTexture(d, n, 1); tex.needsUpdate = true;
  pickMaterial = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  pickMaterial.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vAt;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 at = modelMatrix * vec4(transformed, 1.); vAt = at.yz;');
    // red: cell, low byte. green: high bit and z from -0.3 to 0.3 m in 127 steps. blue: y up to 2 m
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vAt;\nvoid main() {')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.g = (step(.5 / 255., gl_FragColor.g) * 128. + floor(clamp((vAt.y + .3) / .6, 0., 1.) * 127.)) / 255.;
        gl_FragColor.b = clamp(vAt.x / 2., 0., 1.);`);
  };
  pickTarget = new THREE.WebGLRenderTarget(P, P);
}
/** The muscle, or in the pain guide the zone, nearest to a point of the picture. */
function pick(x, y) {
  if (state.mode === 'form' || state.mode === 'session' || state.watch) return null;
  camera.setViewOffset(W, H, shift[0] + x - P / 2, shift[1] + y - P / 2, P, P);
  const beltShown = belt.root.visible; belt.root.visible = false;
  ground.visible = false; scene.overrideMaterial = pickMaterial; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(pickTarget); renderer.clear(); renderer.render(scene, camera);
  const px = new Uint8Array(P * P * 4); renderer.readRenderTargetPixels(pickTarget, 0, 0, P, P, px);
  renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true; scene.overrideMaterial = null; ground.visible = true; belt.root.visible = beltShown;
  camera.setViewOffset(W, H, shift[0], shift[1], W, H);
  let best = null, near = 1e9;
  for (let i = 0; i < P * P; i++) if (px[i * 4 + 3]) {
    const [r, g, b] = px.subarray(i * 4), c = cellOwners.byCell.get(r + (g >> 7) * 256);
    const dist = Math.hypot(i % P - P / 2 + .5, Math.floor(i / P) - P / 2 + .5);
    if (!c || dist >= near) continue;
    const hit = state.mode === 'pain' ? zoneAt(c.id, b / 255 * 2, (g & 127) / 127 * .6 - .3) : c.own?.m;
    if (hit) { near = dist; best = hit; }
  }
  return best;
}

function pointer() {
  let start = null, hover = 0;
  canvas.addEventListener('pointerdown', (e) => { start = [e.clientX, e.clientY]; $('tip').hidden = true; });
  canvas.addEventListener('pointerup', (e) => {
    if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 7) { start = null; return; }
    start = null;
    const r = canvas.getBoundingClientRect(), m = pick(e.clientX - r.left, e.clientY - r.top);
    if (m) go((state.mode === 'pain' ? 'pain/' : '') + m.id);
  });
  canvas.addEventListener('pointercancel', () => { start = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || performance.now() - hover < 60) return;
    hover = performance.now();
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, m = pick(x, y), tip = $('tip');
    canvas.classList.toggle('over', !!m); tip.hidden = !m;
    if (m) { tip.textContent = m.name; tip.style.transform = `translate(${x + 16}px,${y - 14}px)`; }
  });
  canvas.addEventListener('pointerleave', () => { $('tip').hidden = true; });
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -.2, ArrowRight: .2 }[e.key];
    if (e.key === ' ') { play(!state.playing); e.preventDefault(); }
    if (d) { const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); s.theta += d; camera.position.setFromSpherical(s).add(controls.target); e.preventDefault(); }
  });
}

let before = 0;
function tick(now) {
  const dt = Math.min(.05, (now - before) / 1000 || 0); before = now;
  const wanted = state.mode === 'pain' || (state.mode === 'session' && demo.run && demo.belt && !demo.belt.on) ? 1 : 0;
  stand = still ? wanted : THREE.MathUtils.clamp(stand + Math.sign(wanted - stand) * dt / .7, Math.min(stand, wanted), Math.max(stand, wanted));
  const calm = stand * stand * (3 - 2 * stand);
  const session = acts();
  if (!session && (state.playing || stand > 0) && stand < 1) state.phase += dt / gait.s.cycle * (state.slow ? .16 : 1) * (1 - calm);
  const p = mod1(state.phase), form = state.mode === 'form';
  if (session) { if (!demo.paused) demo.t += dt; hero.show(acting.pose(demo.id, demo.t, demo.left), 0, dt); }
  else hero.show(gait.pose(p), calm, dt);
  twin.root.visible = form;
  const prop = session ? MOVES[demo.id].prop : null, sideOf = demo.left ? 1 : -1;
  props.step.visible = prop === 'step'; props.step.position.x = sideOf * .1; props.ball.visible = prop === 'ball'; for (const d of props.dumbbells) d.visible = prop === 'dumbbells';
  const far = state.phase * gait.s.cycle * state.speed; // metres run
  if (form) {
    const side = state.fault.view === 'side', d = side ? gap() : .61;
    hero.root.position.set(side ? 0 : d, 0, side ? d : 0); twin.root.position.set(side ? 0 : -d, 0, side ? -d : 0);
    twin.show(faultGait.pose(far / state.speed / faultGait.s.cycle), 0);
  } else hero.root.position.set(0, 0, 0);
  const gym = onBelt(); belt.root.visible = gym; ground.material = gym ? floors.gym : floors.track; ground.position.y = gym ? FLOOR : 0;
  belt.update(far, state.speed * 3.6, calm < .5);
  floors.track.map.offset.set(laneAt + (form && state.fault.view === 'back' ? .5 : 0), -(far / 5) % 1); // the track passes backwards under the runner
  if (move) {
    move.t = Math.min(1, move.t + dt / .75);
    const k = 1 - Math.pow(1 - move.t, 3), { from: a, to: b } = move, L = THREE.MathUtils.lerp;
    controls.target.lerpVectors(a.target, b.target, k);
    camera.position.setFromSphericalCoords(L(a.radius, b.radius, k), L(a.phi, b.phi, k), L(a.theta, b.theta, k)).add(controls.target);
    if (move.t === 1) move = null;
  }
  controls.update(); glow();
  $('head').style.left = p * 100 + '%'; track.setAttribute('aria-valuenow', Math.round(p * 100));
  renderer.render(scene, camera); drawn = true; marks(form);
}

/** Words and rings that sit on the picture. */
const _p = new THREE.Vector3();
function put(el, x, y, z, low = 0) {
  _p.set(x, y, z).project(camera);
  el.style.transform = `translate(${(_p.x + 1) / 2 * W}px,${Math.max(low, (1 - _p.y) / 2 * H)}px) translate(-50%,-50%)`;
}
function marks(form) {
  $('labelA').hidden = $('labelB').hidden = !form;
  if (form) {
    $('labelB').textContent = state.fault.name;
    for (const [l, f] of [['labelA', hero], ['labelB', twin]]) put($(l), f.root.position.x, 1.86, f.root.position.z, wide.matches ? 84 : 70);
  }
  const z = state.mode === 'pain' && stand === 1 && !state.watch ? state.zone : null;
  $('ring').hidden = !z;
  if (z) put($('ring'), z.spot[0], z.spot[1] + .0735, z.spot[2]);
}

async function addExtra() {
  const src = document.documentElement.dataset.extra; if (!src) return;
  try {
    const { default: extend } = await import(new URL(src, document.baseURI).href);
    ext = extend({
      moves: MOVES, seconds, go, show, mode: () => state.mode, busy: () => isLive() || !!state.watch, refresh: render,
      saved: savedSession, resume: () => { resumeSaved(); go('session'); }, start: (x) => { startSteps(x); go('session'); },
      run(v, treadmill) { setPlace(!!treadmill); setSpeed(treadmill ? beltSpeed(v * 3.6) : v); },
    });
  } catch (e) { return console.error('Extra tab not loaded', e); }
  HOME = 'muscles';
  document.querySelector('[data-mode=muscles][href]').setAttribute('href', '#muscles');
  const link = document.createElement('a'); link.href = '#' + ext.id; link.dataset.mode = ext.id; link.textContent = ext.label;
  document.querySelector('nav').prepend(link);
  link.addEventListener('click', (e) => { e.preventDefault(); go(ext.id); });
}

/** One figure in the scene: its bones, and how a pose is put on it. */
class Figure {
  constructor(root, material) {
    this.root = root;
    root.traverse((o) => { if (o.isSkinnedMesh) { o.material = material; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
    this.bones = rig.joints.map((j) => root.getObjectByName(j.name));
    scene.add(root);
  }
  /** Melt from what is on screen now into whatever is shown next. */
  fade() { this.from = { q: this.bones.map((b) => b.quaternion.clone()), root: this.bones[0].position.clone(), k: 0 }; }
  show({ q, root }, still, dt = 0) {
    this.bones.forEach((b, i) => { b.quaternion.copy(q[i]); if (still) b.quaternion.slerp(standing.q[i], still); });
    this.bones[0].position.copy(root); if (still) this.bones[0].position.lerp(standing.root, still);
    const f = this.from; if (!f) return;
    f.k = Math.min(1, f.k + dt / .65); const e = 1 - f.k * f.k * (3 - 2 * f.k);
    this.bones.forEach((b, i) => b.quaternion.slerp(f.q[i], e)); this.bones[0].position.lerp(f.root, e);
    if (f.k === 1) this.from = null;
  }
}
function setFault() {
  if (!rig || !state.fault) return;
  faultGait = new Gait(rig, FAULTS[state.fault.id]); faultGait.setSpeed(state.speed);
}

async function start() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableDamping: true, minDistance: 1.9, maxDistance: 8, minPolarAngle: .6, maxPolarAngle: 1.55 });
  canvas.style.touchAction = 'pan-y'; // a phone still scrolls the page over the runner
  controls.addEventListener('start', () => { move = null; for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', false); });

  const [json, gltf] = await Promise.all([
    fetch('model/body.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('model/body.glb'),
  ]);
  meta = json; attribution = meta.attribution; if ($('credit')) $('credit').textContent = attribution;
  rig = new Rig(meta); gait = new Gait(rig); gait.setSpeed(state.speed);
  const arm = { flexion: 2, abduction: -8 }, bend = { flexion: 8 }, palm = { supination: -75 };
  standing = { root: new THREE.Vector3(0, .0735, 0), q: rig.solve({ upper_arm_r: arm, upper_arm_l: arm, forearm_r: bend, forearm_l: bend, radius_r: palm, radius_l: palm }).map((x) => x.clone()) };
  const { width, height } = meta.palette;
  const skin = () => {
    const map = new THREE.DataTexture(new Uint8Array(width * height * 4), width, height);
    map.colorSpace = THREE.SRGBColorSpace; map.minFilter = map.magFilter = THREE.LinearFilter;
    return new THREE.MeshStandardMaterial({ map, roughness: .62 });
  };
  const a = skin(), b = skin(), copy = clone(gltf.scene);
  palette = a.map; faultPalette = b.map; hero = new Figure(gltf.scene, a); twin = new Figure(copy, b);
  cellOwners = owners(); cellOwners.byCell = new Map(cellOwners.map((c) => [c.cell, c]));
  makeGround(); makePicker(); makeProps();
  scene.add(new THREE.HemisphereLight('#f4fbff', '#7f9bb5', 1.9));
  sun = new THREE.DirectionalLight('#fff3e2', 3.1); sun.position.set(3.2, 5, 2.4); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(wide.matches ? 2048 : 1024); sun.shadow.radius = 5; sun.shadow.normalBias = .012;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.3, bottom: -2.1, near: 1, far: 12 }); scene.add(sun);
  const rim = new THREE.DirectionalLight('#cfe6ff', 1.5); rim.position.set(-3, 2.5, -4); scene.add(rim);

  camera.position.setFromSphericalCoords(5.4, 1.43, THREE.MathUtils.degToRad(52)).add(controls.target.set(0, .9, 0));
  new ResizeObserver(resize).observe(stage); resize(); pointer();
  acting = new Acting(rig, meta.poses);
  setFault(); numbers(); stand = state.mode === 'pain' ? 1 : 0; aim();
  $('status').hidden = true;
  try { delete sessionStorage.retried; } catch { /* private window */ }
  renderer.setAnimationLoop(tick);
}

initSession({ panel: $('panel'), onBelt: (kmh) => setSpeed(beltSpeed(kmh)), onDemo: () => { hero?.fade(); if (state.mode !== 'muscles' && state.mode !== 'form') aim(); } });
await addExtra();
if (!ZONES.length) document.querySelector('nav [data-mode=pain]').remove(); // a copy without the pain guide
play(state.playing); pace(); route();
start().catch((e) => { console.error(e); $('status').textContent = 'The 3D runner could not load here. Every muscle is still in the list.'; });
