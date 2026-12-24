// Shared by index.html and training-plan.html. Bump the ?v= in both pages when this file changes.
'use strict';
const HUB = (() => {
  const TODAY = new Date().toLocaleDateString('en-CA', {timeZone:'Asia/Bangkok'}); // Bangkok date, not UTC or device time
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const at = s => new Date(s + 'T12:00:00');
  const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const addDays = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); };
  const monday = s => { const w = at(s).getDay(); return addDays(s, w === 0 ? -6 : 1 - w); };
  const fmt = (s, o) => at(s).toLocaleDateString('en-GB', o);
  const sdt = s => fmt(s, {day:'numeric', month:'short'});
  const dow = s => fmt(s, {weekday:'short'});
  const long = s => fmt(s, {weekday:'long', day:'numeric', month:'long'});
  const daysUntil = s => Math.round((at(s) - at(TODAY)) / 86400000);
  const isRun = s => !!s && s.type !== 'rest';
  const clean = n => String(n || '').replace(/^✅\s*/, '');
  const shortName = n => clean(n).split(' — ')[0];
  const typeName = t => t === 'rest' ? 'rest / strength' : t;

  // Heart-rate zones by date. Current values come from claude-config CURRENT.md; older runs keep the zones they were run with.
  const zonesOn = d => d >= '2026-12-01' ? [112,138,154,163,172,189] : [109,136,152,162,170,189];
  const zoneNo = (hr, d) => { const z = zonesOn(d); let n = 1; for (let i = 1; i < 5; i++) if (hr >= z[i]) n = i + 1; return n; };
  const ZC = ['', 'var(--rest)', 'var(--ok)', 'var(--warn)', 'var(--track)', 'var(--bad)'];

  function targetOf(s) {
    const m = (s.notes || '').match(/Target A:\s*([^\n]+)/i) || (s.notes || '').match(/(?:Provisional )?target:\s*([^\n]+)/i);
    return m ? m[1].replace(/\s*\(.*?\)\s*$/, '').trim() : (s.pace ? `${s.pace}/km` : '');
  }

  // Plan notes: "• step: target" lines become a set list, the rest paragraphs. The "COMPLETED" line is shown as status instead.
  function notes(text) {
    let h = '', list = [];
    const flush = () => { if (list.length) h += `<ul class="steps">${list.join('')}</ul>`; list = []; };
    for (const raw of String(text || '').replace(/^✅ COMPLETED[^\n]*\n?/, '').split('\n')) {
      const l = raw.trim(); if (!l) continue;
      if (/^[•\-]\s/.test(l)) {
        const t = l.slice(1).trim(), i = t.indexOf(': ');
        const say = i > 0 && i <= 13 && t.length - i > 18;
        list.push(say ? `<li class="say"><span>${esc(t.slice(0, i))}</span><span>${esc(t[i+2].toUpperCase() + t.slice(i + 3))}</span></li>` : i > 0 && t.length < 90 ? `<li><span>${esc(t.slice(0, i))}</span><span>${esc(t.slice(i + 2))}</span></li>` : `<li><span>${esc(t)}</span></li>`);
      } else { flush(); h += `<p>${esc(l)}</p>`; }
    }
    flush();
    return h ? `<div class="notes">${h}</div>` : '';
  }

  // days: [{date, s (plan session), act (km run), ran, href}]
  function week(days) {
    const top = Math.max(8, ...days.map(x => Math.max(isRun(x.s) ? +x.s.km || 0 : 0, x.act || 0)));
    return days.map(({date, s, act, attrs = ''}) => {
      const rest = !isRun(s), plan = rest ? 0 : +s.km || 0, miss = !rest && !act && date < TODAY;
      const cls = ['d', `t-${s ? s.type : 'rest'}`, date === TODAY && 'now', act ? 'ran' : 'todo', miss && 'miss'].filter(Boolean).join(' ');
      const km = act ? act.toFixed(1) : plan ? String(plan) : '';
      const tag = attrs.startsWith('href') ? 'a' : 'button';
      return `<${tag} class="${cls}" ${attrs} style="--p:${(plan/top).toFixed(3)};--a:${((act||0)/top).toFixed(3)}">
        <span class="km">${km}</span><span class="bar">${plan && !act ? '<i class="p"></i>' : ''}${act ? '<i class="a"></i>' : ''}</span>
        <span class="dt">${date === TODAY ? 'Today' : `${dow(date)} ${at(date).getDate()}`}</span><span class="nm">${esc(s ? shortName(s.name) : 'Nothing planned')}</span></${tag}>`;
    }).join('');
  }

  function bib(date, s, attrs) {
    const n = daysUntil(date);
    return `<a class="bib" ${attrs}><span class="pin"></span><span class="pin"></span>
      <div class="top">${esc(shortName(s.name))}</div>
      <div class="n ${n === 0 ? 'word' : ''}">${n === 0 ? 'TODAY' : n}</div>
      ${n === 0 ? '' : `<div class="u">${n === 1 ? 'day' : 'days'} to go</div>`}
      <div class="bot"><div>Race day<b>${dow(date)} ${sdt(date)}</b></div><div>Target<b>${esc(nd(targetOf(s))) || '—'}</b></div></div></a>`;
  }

  function zoneStrip(hr, date) {
    const z = zonesOn(date), n = zoneNo(hr, date), span = z[5] - z[0], w = i => (z[i+1] - z[i]) / span * 100;
    const x = Math.min(96, Math.max(4, (hr - z[0]) / span * 100)), ix = [0,1,2,3,4];
    return `<div class="zs" style="--zc:${ZC[n]}" role="img" aria-label="Average heart rate ${Math.round(hr)}, zone ${n}"><div class="m" style="left:${x}%">${Math.round(hr)}</div>
      <div class="z">${ix.map(i => `<i class="${i+1 === n ? 'on' : ''}" style="width:${w(i)}%"></i>`).join('')}</div>
      <div class="l">${ix.map(i => `<span style="width:${w(i)}%">Z${i+1}</span>`).join('')}</div></div>`;
  }

  const nd = s => String(s ?? '').replace(/(\d)\s?-\s?(?=\d)/g, '$1–').replace(/ -> /g, ' → ').replace(/ - /g, ', ');
  const ps = (m, s) => `${m}:${String(s).padStart(2, '0')}`;
  const secs = r => r.pM*60 + r.pS;
  const clock = t => { t = Math.round(t); const h = Math.floor(t/3600), m = Math.floor(t%3600/60); return h ? `${h}:${String(m).padStart(2,'0')}:${String(t%60).padStart(2,'0')}` : ps(m, t%60); };

  // ── Data: the plan lives in training-plan.html, races and paces in data/race.json, runs in data/runs.json
  const get = async f => { const r = await fetch(f + '?_=' + Date.now()); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r; };
  async function loadPlan() {
    const html = await (await get('training-plan.html')).text(), a = html.indexOf('const PLAN = {'), b = html.indexOf('\n};', a);
    if (a < 0) throw new Error('PLAN not found in training-plan.html');
    const plan = new Function('return ' + html.slice(a + 'const PLAN = '.length, b + 2))();
    try { const ov = JSON.parse(localStorage.getItem('tp_overrides') || '{}'); for (const d in ov) plan[d] = {...(plan[d] || {}), ...ov[d]}; } catch (e) {}
    return plan;
  }
  async function loadRuns() {
    const d = await (await get('data/runs.json')).json();
    const runs = (d.runs || []).filter(r => r.date >= '2026-01-14' && r.sport_type !== 'Walk').sort((a, b) => a.date.localeCompare(b.date));
    return {runs, synced: d.last_synced_at};
  }
  const loadRace = async () => (await get('data/race.json')).json();

  // All runs of one day as one: total distance, pace and heart rate weighted by distance
  function dayRun(runs, date) {
    const rs = runs.filter(r => r.date === date); if (rs.length < 2) return rs[0] || null;
    const dist = rs.reduce((t, r) => t + r.dist, 0), p = Math.round(rs.reduce((t, r) => t + r.dist*secs(r), 0) / dist), h = rs.filter(r => r.hr);
    return {...rs.reduce((a, b) => b.dist > a.dist ? b : a), dist, pM:Math.floor(p/60), pS:p%60, hr:h.length ? h.reduce((t, r) => t + r.hr*r.dist, 0) / h.reduce((t, r) => t + r.dist, 0) : null, splits:rs.flatMap(r => r.splits || [])};
  }
  const avgHr = sp => { const s = sp.filter(x => x.hr && x.dist >= .5); return s.length ? s.reduce((t, x) => t + x.hr, 0) / s.length : null; };
  const drift = r => { const s = (r.splits || []).filter(x => x.hr && x.dist >= .9).slice(1), h = Math.floor(s.length/2); return s.length < 6 ? null : avgHr(s.slice(h)) - avgHr(s.slice(0, h)); };

  // Did the run do its job? s = plan session, r = the day's run, j = data/race.json judge[date] (coach's call wins)
  function verdict(date, s, r, j = {}) {
    if (!r) return !isRun(s) ? null : date < TODAY ? {cls:'bad', label:'Missed'} : null;
    if (!isRun(s)) return {cls:'hi', label:'Extra run', detail:'This was a rest day. Fine now and then, but it costs recovery for the next key session.'};
    if (j.verdict) return j.verdict;
    const z = zonesOn(date);
    if (s.type === 'race') return {cls:'ok', label:'Raced', detail:`${clock(secs(r)*r.dist)} on the watch.`};
    if (s.type === 'tempo') {
      const q = (r.splits || []).filter(x => x.hr >= z[2] && x.dist >= .5).length, need = j.qualKm || 3, d = `${q} of about ${need} hard km were at HR ${z[2]} or higher. An estimate, because each km mixes reps and jogs.`;
      return q >= Math.round(need*.75) ? {cls:'ok', label:'Quality hit', detail:d} : q >= Math.ceil(need/2) ? {cls:'hi', label:'Partial', detail:d} : {cls:'bad', label:'Too easy', detail:d};
    }
    const hr = j.easyKm && r.splits?.length ? avgHr(r.splits.slice(1, j.easyKm)) : r.hr, cap = z[2] - 1, dr = s.type === 'long' ? drift(r) : null;
    if (!hr) return {cls:'mute', label:'No heart rate'};
    const t = `${j.easyKm ? 'The easy part averaged' : 'Averaged'} ${Math.round(hr)}, and the easy limit is ${cap}.` + (dr == null ? '' : ` Heart rate ${dr > 0 ? 'rose' : 'fell'} ${Math.abs(dr).toFixed(0)} in the second half${dr > 8 ? ', so the start was too fast or it was hot' : ''}.`);
    return hr <= cap + .5 ? {cls:'ok', label:'On target', detail:t} : hr <= cap + 4 ? {cls:'hi', label:'Slightly hot', detail:t + ' Slow down 10–15 s/km next time.'} : {cls:'bad', label:'Too hard', detail:t + ' That eats into the next hard session.'};
  }

  // one bar per km, height and colour by heart rate
  function kmBars(r) {
    const s = (r.splits || []).filter(x => x.dist >= .5 && x.hr); if (s.length < 2) return '';
    const lo = Math.min(...s.map(x => x.hr)) - 14, hi = Math.max(...s.map(x => x.hr));
    return `<div class="kb" role="img" aria-label="Heart rate for each km: ${s.map(x => Math.round(x.hr)).join(', ')}">${s.map(x => `<div title="Km ${x.km}: ${ps(x.pM, x.pS)}/km, ${Math.round(x.hr)} bpm"><b>${Math.round(x.hr)}</b><i style="height:${((x.hr-lo)/(hi-lo)*100).toFixed(0)}%;background:${ZC[zoneNo(x.hr, r.date)]}"></i><span>${x.km}</span></div>`).join('')}</div>`;
  }

  const isLight = () => { const t = document.documentElement.dataset.theme; return t ? t === 'light' : matchMedia('(prefers-color-scheme: light)').matches; };
  function toggleTheme() {
    const t = isLight() ? 'dark' : 'light';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch (e) {}
    document.dispatchEvent(new Event('themechange'));
  }
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (!document.documentElement.dataset.theme) document.dispatchEvent(new Event('themechange')); });

  return {TODAY, esc, at, iso, addDays, monday, fmt, sdt, dow, long, daysUntil, isRun, clean, shortName, typeName, zonesOn, zoneNo, ZC, targetOf, notes, week, bib, zoneStrip, toggleTheme, nd, ps, secs, clock, loadPlan, loadRuns, loadRace, dayRun, drift, verdict, kmBars};
})();
