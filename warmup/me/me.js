// Patrick's own page: today's session from the live training plan, with its warm-up ready to start.
import { HUB, PLAN_URL, readPlan, dayPlan, daySteps, speedOf, beltFor, cleanName } from './plan.js';

import { around, offday } from './offday.js';

const KEEP = 'run-guide-plan', TZ = 'Asia/Bangkok';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
const at = (d) => new Date(d + 'T12:00:00Z');
const fmt = (d, o) => at(d).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
const plus = (d, n) => new Date(at(d).getTime() + n * 864e5).toISOString().slice(0, 10);
const days = (a, b) => Math.round((at(b) - at(a)) / 864e5);
const TITLES = { mobility: 'Mobility', warm: 'Warm up', run: 'Run', strong: 'Strength', cool: 'Cool down' };

export default function extend(app) {
  let plan = null, from = '', shown = today(), arg = '', seen = '';
  const old = () => { try { return JSON.parse(localStorage.getItem(KEEP)); } catch { return null; } };

  async function load() {
    try {
      const r = await fetch(PLAN_URL, { cache: 'no-cache', signal: AbortSignal.timeout?.(8000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      plan = readPlan(await r.text()); from = 'live';
      const t = today(), near = Object.fromEntries(Object.entries(plan).filter(([d, s]) => (d >= plus(t, -7) && d <= plus(t, 28)) || s.type === 'race'));
      try { localStorage.setItem(KEEP, JSON.stringify({ on: t, plan: near })); } catch { /* no offline copy */ }
    } catch (e) {
      console.warn('Plan not loaded:', e.message);
      const o = old(); if (o?.plan) { plan = o.plan; from = o.on; } else if (!plan) from = 'none';
    }
    if (app.mode() === 'today' && !app.busy()) app.refresh();
  }

  const row = (m) => `<li><button data-show="${m.id}" aria-pressed="false">${esc(m.name ?? app.moves[m.id].name)}<span>${app.moves[m.id].sided ? 'each side' : ''}</span></button></li>`;
  const mins = (steps) => Math.max(1, Math.round(app.seconds(steps) / 60));

  function notes(s) {
    let html = '', ul = [];
    const flush = () => { if (ul.length) html += `<ul class="signs">${ul.join('')}</ul>`; ul = []; };
    for (const l of (s.notes ?? '').split('\n').map((x) => x.trim()).filter(Boolean)) /^[•-]\s/.test(l) ? ul.push(`<li>${esc(l.slice(1).trim())}</li>`) : (flush(), (html += `<p class="text">${esc(l)}</p>`));
    flush(); return html;
  }

  const other = { kind: 'strength', mins: 30, place: 'gym', letter: null, day: '' };

  /** Strength or mobility in place of the day's session. */
  function instead(panel, d) {
    const a = around(plan, d), s = plan[d];
    if (other.day !== d) Object.assign(other, { day: d, letter: a.letter, kind: a.only ? 'mobility' : 'strength' });
    if (a.only) other.kind = 'mobility';
    const cap = a.max[other.kind]; if (other.mins > cap) other.mins = cap;
    const steps = offday({ ...other, light: a.light }, app.moves);
    const chips = (key, list) => `<div class="chips" role="group">${list.map(([v, n, off]) => `<button data-pick="${key}:${v}" aria-pressed="${String(other[key]) === String(v)}" ${off ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
    const parts = ['warm', 'strong', 'mobility', 'cool'].map((k) => {
      const own = steps.filter((x) => x.part === k); if (!own.length) return '';
      const once = own.filter((x) => x.round <= 1 && x.side !== 'left');
      return `<h2>${TITLES[k]}<span>${own[0].rounds > 1 ? own[0].rounds + ' rounds, ' : ''}${mins(own)} min</span></h2><ul class="list">${once.map((x) => `<li><button data-show="${x.id}" aria-pressed="false">${esc(x.name ?? app.moves[x.id].name)}<span>${x.secs} s${x.side ? ' each side' : ''}</span></button></li>`).join('')}</ul>`;
    }).join('');
    const strength = other.kind === 'strength';
    panel.innerHTML = `<button class="back" data-day="${d === today() ? '' : d}">← ${s ? esc(cleanName(s.name).split(' — ')[0]) : 'Back'}</button>
      <h1>Not running?</h1><p class="lead">${esc(a.why)}</p>${a.skips ? `<p class="gate">${esc(a.skips)}</p>` : ''}
      <div class="choice"><h2>Do this instead</h2>${chips('kind', [['strength', 'Strength', a.only], ['mobility', 'Mobility']])}</div>
      <div class="choice"><h2>Time</h2>${chips('mins', [[30, '30 min'], [45, '45 min', cap < 45]])}</div>
      ${strength ? `<div class="choice"><h2>Focus</h2>${chips('letter', [['A', 'A: legs'], ['B', 'B: glutes and core']])}</div>` : ''}
      ${strength && !a.light ? `<div class="choice"><h2>Where</h2>${chips('place', [['gym', 'Gym'], ['home', 'Home']])}</div>` : ''}
      <button class="big" data-go="other">Start ${mins(steps)} min</button>
      ${strength ? `<p class="note">${a.light ? 'Easy effort: finish every set feeling you could do 4 or more extra reps.' : 'Pick a weight that leaves 2 good reps in reserve. Stop a set if your form slips.'}</p>` : '<p class="note">Slow breaths, mild stretch only. Nothing should pinch or tingle.</p>'}
      <div class="parts">${parts}</div>
      <p class="note">This does not change your training plan.</p>`;
  }

  function render(panel) {
    const t = today(), d = /^\d{4}-\d\d-\d\d$/.test(arg) ? arg : t; shown = t;
    if (!plan) {
      panel.innerHTML = from === 'none' ? '<h1>Plan not available</h1><p class="lead">Your training plan could not be reached and there is no saved copy yet. Check the connection.</p><button class="big" data-retry>Try again</button><p class="cue">The Session tab works without it.</p>'
        : '<h1>Today</h1><p class="lead">Reading your training plan</p>';
      return;
    }
    if (/^(\d{4}-\d\d-\d\d-)?instead$/.test(arg)) return instead(panel, arg.length > 10 ? arg.slice(0, 10) : t);
    const s = plan[d], race = Object.keys(plan).sort().find((x) => x >= d && plan[x].type === 'race' && plan[x].status !== 'done');
    const until = race ? days(d, race) : null, when = d === t ? 'Today' : d === plus(t, 1) ? 'Tomorrow' : fmt(d, { weekday: 'long' });
    const top = `${d !== t ? '<button class="back" data-day="">← Today</button>' : ''}<p class="where"><span>${when}, ${fmt(d, { day: 'numeric', month: 'long' })}</span>${until ? `<span>${until} day${until > 1 ? 's' : ''} to race</span>` : ''}</p>`;
    const next = `<h2>Coming up</h2><ul class="list">${[...Array(7)].map((_, i) => plus(t, i + (d === t ? 1 : 0))).filter((x) => plan[x] && x !== d).slice(0, 6).map((x) => `<li><button data-day="${x}">${esc(cleanName(plan[x].name).split(' — ')[0])}<span>${fmt(x, { weekday: 'short', day: 'numeric' })}</span></button></li>`).join('')}</ul>`;
    const foot = `${next}<p class="note">${from === 'live' ? 'Read live from your training plan. <a href="' + HUB + 'index.html">Open the running hub</a>' : `Offline. This is the plan as saved on ${fmt(from, { day: 'numeric', month: 'long' })}.`}</p>`;
    if (!s) { panel.innerHTML = `${top}<h1>Nothing planned</h1><p class="lead">Your plan has no session for this day.</p>${foot}`; return; }

    const p = dayPlan(s), steps = daySteps(p, app.moves), done = s.status === 'done', saved = app.saved();
    const belts = p.run ? beltFor(plan, d) : null; app.run(speedOf(s), !!belts);
    const facts = [p.run && s.km ? `${s.km} km` : '', s.pace && p.run ? (/\d:\d\d/.test(s.pace) ? `${s.pace}/km` : '') : '', s.hr && p.run ? (/\d/.test(s.hr) ? `HR ${s.hr}` : s.hr) : ''].filter(Boolean);
    const part = (k) => (p[k].length ? `<h2>${TITLES[k]}<span>${k === 'strong' && p.rounds > 1 ? p.rounds + ' rounds, ' : ''}${mins(steps.filter((x) => x.part === k))} min</span></h2><ul class="list">${p[k].map(row).join('')}</ul>` : '');
    const first = p.kind === 'strength' ? 'Start strength' : p.kind === 'mobility' ? 'Start mobility' : 'Start warm-up';
    const start = done && d <= t ? (p.cool.length ? '<button class="big" data-go="cool">Start cool-down</button>' : '')
      : steps.some((x) => x.secs) ? `<button class="big" data-go="all">${first}</button><p class="next">${mins(steps)} min${p.run ? ' besides the run' : ''}. ${p.run ? 'It waits while you run, then carries on.' : ''}</p>` : '';
    const long = (s.notes ?? '').length > 750;
    panel.innerHTML = `${top}<h1>${esc(cleanName(s.name))}</h1>${done ? '<p class="sub">Done</p>' : ''}${facts.length ? `<p class="job">${facts.map(esc).join(', ')}</p>` : ''}
      ${saved?.back === 'today' ? '<button class="big" data-carry>Carry on where you stopped</button>' : ''}${start}
      ${p.optional ? `<button class="plain-btn" data-go="optional">Optional: 5 min of easy mobility</button>` : ''}
      ${!done && s.type !== 'race' && d >= t ? `<button class="plain-btn" data-other>${p.run ? 'Not running? Strength or mobility instead' : 'Do 30 or 45 min instead'}</button>` : ''}
      ${s.notes ? (long ? `<details><summary>Plan notes</summary>${notes(s)}</details>` : `<h2>From your plan</h2>${notes(s)}`) : ''}
      <div class="parts">${part('warm')}${part('strong')}${part('cool')}</div>${foot}`;
  }

  function click(e, panel) {
    const b = e.target.closest('button'); if (!b) return;
    if ('retry' in b.dataset) { from = ''; app.refresh(); load(); }
    else if ('day' in b.dataset) app.go(b.dataset.day ? 'today/' + b.dataset.day : 'today');
    else if ('carry' in b.dataset) app.resume();
    else if ('other' in b.dataset) app.go('today/' + (/^\d/.test(arg) ? arg + '-' : '') + 'instead');
    else if (b.dataset.pick) {
      const [k, v] = b.dataset.pick.split(':'); other[k] = k === 'mins' ? +v : v; app.show(null); render(panel);
      panel.querySelector(`[data-pick="${b.dataset.pick}"]`)?.focus({ preventScroll: true });
    } else if (b.dataset.go === 'other') {
      const a = around(plan, other.day), name = other.kind === 'mobility' ? `${other.mins} min mobility` : `${other.mins} min strength ${other.letter}`;
      app.start({ steps: offday({ ...other, light: a.light }, app.moves), back: 'today', keep: true, name });
    }
    else if (b.dataset.show) {
      const on = b.getAttribute('aria-pressed') !== 'true'; app.show(on ? b.dataset.show : null);
      for (const x of panel.querySelectorAll('[data-show]')) x.setAttribute('aria-pressed', on && x === b);
    } else if (b.dataset.go) {
      const d = /^\d/.test(arg) ? arg : today(), s = plan[d], p = dayPlan(s);
      const steps = b.dataset.go === 'optional' ? daySteps({ warm: p.optional, strong: [], cool: [] }, app.moves) : daySteps(p, app.moves).filter((x) => b.dataset.go === 'all' || x.part === 'cool');
      const target = s.notes ? s.notes.split('\n').filter((l) => /^\s*•/.test(l)).map((l) => l.replace(/^\s*•\s*/, '')).slice(0, 6) : [];
      for (const x of steps) if (x.part === 'run') x.text = `${cleanName(s.name)}${s.hr && /\d/.test(s.hr) ? `, HR ${s.hr}` : ''}`, x.lines = s.type === 'race' ? [] : target, x.belts = beltFor(plan, d)?.speeds, x.belt = beltFor(plan, d)?.start ?? null;
      app.start({ steps, back: 'today', keep: true, name: cleanName(s.name) });
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden || app.busy()) return;
    if (today() !== shown || performance.now() - seen > 6e5) { seen = performance.now(); load(); }
  });
  seen = performance.now(); load();
  return { id: 'today', label: 'Today', title: 'Today', route: (a) => { arg = a ?? ''; }, render, click };
}
