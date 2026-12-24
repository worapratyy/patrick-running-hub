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
        list.push(i > 0 && t.length < 90 ? `<li><span>${esc(t.slice(0, i))}</span><span>${esc(t.slice(i + 2))}</span></li>` : `<li><span>${esc(t)}</span></li>`);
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
      <div class="bot"><div>Race day<b>${dow(date)} ${sdt(date)}</b></div><div>Target<b>${esc(targetOf(s)) || '—'}</b></div></div></a>`;
  }

  function zoneStrip(hr, date) {
    const z = zonesOn(date), n = zoneNo(hr, date), span = z[5] - z[0], w = i => (z[i+1] - z[i]) / span * 100;
    const x = Math.min(96, Math.max(4, (hr - z[0]) / span * 100)), ix = [0,1,2,3,4];
    return `<div class="zs" style="--zc:${ZC[n]}" role="img" aria-label="Average heart rate ${Math.round(hr)}, zone ${n}"><div class="m" style="left:${x}%">${Math.round(hr)}</div>
      <div class="z">${ix.map(i => `<i class="${i+1 === n ? 'on' : ''}" style="width:${w(i)}%"></i>`).join('')}</div>
      <div class="l">${ix.map(i => `<span style="width:${w(i)}%">Z${i+1}</span>`).join('')}</div></div>`;
  }

  const isLight = () => { const t = document.documentElement.dataset.theme; return t ? t === 'light' : matchMedia('(prefers-color-scheme: light)').matches; };
  function toggleTheme() {
    const t = isLight() ? 'dark' : 'light';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch (e) {}
    document.dispatchEvent(new Event('themechange'));
  }
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (!document.documentElement.dataset.theme) document.dispatchEvent(new Event('themechange')); });

  return {TODAY, esc, at, iso, addDays, monday, fmt, sdt, dow, long, daysUntil, isRun, clean, shortName, typeName, zonesOn, zoneNo, ZC, targetOf, notes, week, bib, zoneStrip, toggleTheme};
})();
