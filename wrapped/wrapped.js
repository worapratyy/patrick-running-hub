'use strict';
/* Year in running. Every chapter is a pure function of time, so the page, the saved image and the video are the same drawing.
   Canvas is 1080 x 1920. Keep text at 38px or more (about 14px on a phone). */
const WRAPPED = (() => {
  const W = 1080, H = 1920, M = 84;
  const INK = '#141210', CREAM = '#f6eee1', RED = '#ff5c38', GREEN = '#8ecb9b', BLUE = '#7fb0ff', LILAC = '#cda2ee', GOLD = '#f3b545';
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const RACES = [
    ['Siriraj Half', '3 May', '2:24:51', ''],
    ['ASICS META 10K', '16 Aug', '59:05', 'First 10K under an hour'],
    ['Thailand Post 10K', '18 Oct', '59:31', ''],
    ['Saucony BKK 10K', '25 Oct', '54:39', 'Personal best'],
    ['ATM Bangkok 10K', '29 Nov', '54:38', 'Watch time, at 12 bpm less'],
  ];
  let D, c;

  // ---------- helpers
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const out = x => 1 - Math.pow(1 - cl(x), 4), io = x => (x = cl(x), x < .5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3) / 2);
  const seg = (t, from, dur) => cl((t - from) / dur);
  const n0 = x => Math.round(x).toLocaleString('en-US');
  const pace = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const fill = col => { c.fillStyle = col; c.fillRect(0, 0, W, H); };
  const disp = (s, w = 900) => `${w} ${s}px "Big Shoulders Display","Arial Narrow",sans-serif`, body = (s, w = 600) => `${w} ${s}px "Instrument Sans",system-ui,sans-serif`;
  function text(s, x, y, font, col, align = 'left', a = 1) { c.globalAlpha = a; c.font = font; c.fillStyle = col; c.textAlign = align; c.fillText(s, x, y); c.globalAlpha = 1; }
  // a line of type that rises out of its own baseline
  function rise(s, x, y, size, col, p, align = 'left', font = disp(size)) {
    if (p <= 0) return; c.save(); c.beginPath(); c.rect(0, y - size * .98, W, size * 1.24); c.clip();
    text(s, x, y + (1 - out(p)) * size * 1.2, font, col, align); c.restore();
  }
  const fit = (s, max, size) => { c.font = disp(size); const w = c.measureText(s).width; return w > max ? Math.floor(size * max / w) : size; };
  function line(pts, p, width, col, close) {
    if (p <= 0 || pts.length < 2) return; const n = p * (pts.length - 1), k = Math.floor(n), f = n - k;
    c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i <= k; i++) c.lineTo(...pts[i]);
    let end = pts[k]; if (f && pts[k+1]) { end = [pts[k][0] + (pts[k+1][0]-pts[k][0])*f, pts[k][1] + (pts[k+1][1]-pts[k][1])*f]; c.lineTo(...end); }
    if (close && p >= 1) c.closePath();
    c.lineWidth = width; c.strokeStyle = col; c.lineJoin = 'round'; c.stroke(); return end;
  }
  const dot = (x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); };
  const bar = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  function route(r, cx, cy, size, p, width, col, head) {
    c.lineCap = 'round'; const e = line(r.pts.map(q => [cx + q[0]*size, cy + q[1]*size]), p, width, col); c.lineCap = 'butt';
    if (e && head && p < 1) dot(...e, width * 1.7, head);
  }

  // ---------- numerals drawn as running-track lanes
  const arc = (x, y, r, a, b) => Array.from({length: 41}, (_, i) => { const q = (a + (b - a) * i / 40) * Math.PI / 180; return [x + r*Math.cos(q), y + r*Math.sin(q)]; });
  const to = (a, b, n = 24) => Array.from({length: n}, (_, i) => [a[0] + (b[0]-a[0])*(i+1)/n, a[1] + (b[1]-a[1])*(i+1)/n]);
  const DIG = {
    2: (() => { const a = arc(0, -100, 120, 180, 398); return [...a, ...to(a[40], [-120, 220]), ...to([-120, 220], [220, 220])]; })(),
    0: [...arc(0, -100, 120, 180, 360), ...to([120, -100], [120, 100]), ...arc(0, 100, 120, 0, 180), ...to([-120, 100], [-120, -100])],
    6: [...arc(0, -100, 120, -12, -180), ...to([-120, -100], [-120, 100]), ...arc(0, 100, 120, 180, 540)],
  };
  function lanes(d, cx, cy, s, p, fg, bg) {
    if (p <= 0) return; const pts = DIG[d].map(q => [cx + q[0]*s, cy + q[1]*s]);
    [196, 172, 124, 100, 52, 28].forEach((w, i) => line(pts, p, w * s, i % 2 ? bg : fg, d == 0));
  }

  // ---------- chapters: [seconds, ground, name, spoken text, draw(t)]
  const CH = [
    [4, RED, 'title', () => `Patrick's year in running, ${D.year}.`, t => {
      fill(RED); const y = String(D.year);
      [[290, 560], [790, 560], [290, 1240], [790, 1240]].forEach(([x, yy], i) => lanes(y[i], x - (y[i] == 2 ? 12 : 0), yy, 1, io(seg(t, .15 + i*.28, 1.7)), CREAM, RED));
      rise('Patrick’s year in running', M, 1735, fit('Patrick’s year in running', W - 2*M, 130), INK, seg(t, 1.9, .8));
    }],

    [6, INK, 'distance', () => `${n0(D.km)} km, about the straight line from Bangkok to Kuala Lumpur. ${D.runs} runs, ${Math.round(D.sec/3600)} hours, ${(D.steps/1e6).toFixed(1)} million steps.`, t => {
      fill(INK); const p = io(seg(t, .5, 3.2)), km = D.km * p, x = 900, y0 = 800, y1 = 1640, Y = k => y0 + (y1 - y0) * k / D.kl;
      const big = n0(D.km), s = fit(big, W - 2*M, 520); text(n0(km), M - 8, 230 + s * .74, disp(s), CREAM);
      rise('kilometres', M, 230 + s * .74 + 158, 110, RED, seg(t, .5, .7));
      for (let i = -2; i <= 2; i++) bar(x + i*22 - 1.5, y0, 3, y1 - y0, 'rgba(246,238,225,.28)');
      let sum = 0; for (const r of D.list) { const a = sum; sum += r[1]; if (a >= km) break; bar(x - 44, Y(a), 88, Math.max(1.5, Y(Math.min(sum, km)) - Y(a) - 1.6), r[2] ? RED : CREAM); }
      bar(x - 62, y0 - 6, 124, 6, CREAM); bar(x - 62, y1, 124, 6, CREAM);
      text('Bangkok', x - 86, y0 + 18, body(44), CREAM, 'right', out(seg(t, .4, .5))); text('Kuala Lumpur', x - 86, y1 + 12, body(44), CREAM, 'right', out(seg(t, .4, .5)));
      [[n0(D.runs), 'runs'], [n0(D.sec / 3600), 'hours'], [(D.steps / 1e6).toFixed(1) + 'M', 'steps']].forEach(([v, l], i) => {
        const q = seg(t, 1.3 + i*.55, .7), y = 1010 + i*225; rise(v, M, y, 190, CREAM, q); c.font = disp(190); text(l, M + c.measureText(v).width + 24, y, body(52), '#bdb1a0', 'left', out(q)); });
      text(`In a straight line, ${n0(D.kl - D.km)} km short of the city.`, M, 1765, body(44, 500), '#bdb1a0', 'left', out(seg(t, 3.7, .6)));
    }],

    [5.5, CREAM, 'year', () => `Ran on ${D.days} days: ${D.treadmill} on a treadmill and ${D.runs - D.treadmill} outside.`, t => {
      fill(CREAM); const cx = 540, cy = 930, r = 262, L = 330, per = 4*L + 2*Math.PI*r, p = io(seg(t, .3, 3));
      const at = d => { const q = Math.PI * r; let u = (d / 365 * per + per - q / 2) % per; // clockwise from the middle of the top
        if (u < 2*L) return [cx + r, cy - L + u, 1, 0]; u -= 2*L;
        if (u < q) { const a = u / r; return [cx + r*Math.cos(a), cy + L + r*Math.sin(a), Math.cos(a), Math.sin(a)]; } u -= q;
        if (u < 2*L) return [cx - r, cy + L - u, -1, 0]; u -= 2*L;
        const a = Math.PI + u / r; return [cx + r*Math.cos(a), cy - L + r*Math.sin(a), Math.cos(a), Math.sin(a)]; };
      for (let d = 0; d < 365; d++) { if (d / 365 > p) break; const [x, y, nx, ny] = at(d); dot(x + nx*4, y + ny*4, 2.6, 'rgba(20,18,16,.35)'); }
      c.lineCap = 'butt';
      for (const [d, km, o] of D.list) { const g = out(seg(p * 365, d, 14)); if (g <= 0) continue; const [x, y, nx, ny] = at(d - 1), l = (14 + km * 8) * g;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + nx*l, y + ny*l); c.lineWidth = 6.4; c.strokeStyle = o ? '#cb3713' : INK; c.stroke(); }
      let acc = 0; [31,28,31,30,31,30,31,31,30,31,30,31].forEach((n, i) => { const [x, y, nx, ny] = at(acc + n/2); acc += n; text(MON[i], x - nx*50, y - ny*40 + 13, body(38), INK, 'center', out(seg(p * 12, i, 1))); });
      const k = Math.round(D.days * p); text(k, cx, cy + 30, disp(230), INK, 'center'); text('days with a run', cx, cy + 98, body(42), INK, 'center');
      const a = out(seg(t, 2.8, .6)); c.globalAlpha = a; bar(M, 1762, 44, 14, INK); bar(600, 1762, 44, 14, '#cb3713'); c.globalAlpha = 1;
      text(`${D.treadmill} treadmill`, M + 62, 1784, body(46), INK, 'left', a); text(`${D.runs - D.treadmill} outside`, 662, 1784, body(46), INK, 'left', a);
    }],

    [5, GREEN, 'growth', () => `From ${n0(D.months[0][1])} km in January to ${n0(D.months[11][1])} km in December.`, t => {
      fill(GREEN); const a = D.months[0], z = D.months[11];
      rise(`${a[0]} runs in January.`, M, 330, 132, INK, seg(t, .2, .7)); rise(`${z[0]} in December.`, M, 460, 132, INK, seg(t, .5, .7));
      const x0 = M, w = (W - 2*M) / 12, y0 = 1660, top = 960, mx = Math.max(...D.months.map(m => m[1]));
      D.months.forEach(([, km], i) => { const g = out(seg(t, .8 + i*.14, .8)), h = top * km / mx * g, x = x0 + i*w;
        bar(x, y0 - h, w - 10, h, i == 11 ? RED : INK); text(n0(km * g), x + (w - 10)/2, y0 - h - 18, disp(50, 800), INK, 'center', cl(g * 3)); text(MON[i][0], x + (w - 10)/2, y0 + 56, body(40), INK, 'center'); });
      text('Kilometres each month', M, 1790, body(44), INK, 'left', out(seg(t, .8, .5)));
    }],

    [6, GOLD, 'clock', () => `${D.hours[7]} of ${D.runs} runs started between 7 and 8 in the morning. ${D.weekday[6]} were on a Sunday, none on a Saturday.`, t => {
      fill(GOLD); rise('7 a.m.', M - 6, 520, fit('7 a.m.', W - 2*M, 420), INK, seg(t, .15, .8));
      text(`${D.hours[7]} of ${D.runs} runs started between 7 and 8.`, M, 620, body(48), INK, 'left', out(seg(t, .7, .5)));
      const h0 = 3, n = 16, w = (W - 2*M) / n, y0 = 1180; let k = 0;
      D.hours.slice(h0, h0 + n).forEach((v, i) => { for (let j = 0; j < v; j++, k++) { const q = out(seg(t, .8 + k*.013, .35)); if (q <= 0) continue;
        dot(M + i*w + 9 + (j % 4)*14.4, y0 - 12 - Math.floor(j / 4)*21 - (1 - q)*260, 6.4, i + h0 == 7 ? '#a82c0c' : INK); } });
      bar(M, y0 + 6, W - 2*M, 4, INK); [[3,'3 am'],[7,'7 am'],[12,'noon'],[17,'5 pm']].forEach(([h, l]) => text(l, M + (h - h0)*w + w/2, y0 + 62, body(40), INK, h == 3 ? 'left' : 'center'));
      const dw = (W - 2*M) / 7, yy = 1490;
      D.weekday.forEach((v, i) => { const q = out(seg(t, 3 + i*.12, .6)), x = M + dw*(i + .5); if (q <= 0) return;
        if (v) { dot(x, yy, Math.sqrt(v) * 10.6 * q, i == 6 ? '#a82c0c' : INK); } else { c.beginPath(); c.arc(x, yy, 42*q, 0, 7); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); }
        text(v, x, yy + (v > 9 || !v ? 17 : 15), disp(v > 9 || !v ? 50 : 40, 800), v ? GOLD : INK, 'center', q); text(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i], x, yy + 118, body(40), INK, 'center', q); });
      text('Not one run on a Saturday.', M, 1770, body(48), INK, 'left', out(seg(t, 4.1, .5)));
    }],

    [5.5, INK, 'routes', () => `${D.routes.length} routes outside, ${n0(D.routes.reduce((a, r) => a + r.km, 0))} km in total.`, t => {
      fill(INK); rise(`${D.routes.length} routes outside`, M, 330, fit(`${D.routes.length} routes outside`, W - 2*M, 190), CREAM, seg(t, .15, .7));
      const km = n0(D.routes.reduce((a, r) => a + r.km, 0)), cw = (W - 2*M + 40) / 4, ch = 190, cols = [CREAM, RED, GREEN, BLUE, LILAC, GOLD];
      text(`${km} km in the open air`, M, 410, body(48, 500), '#bdb1a0', 'left', out(seg(t, .5, .5)));
      D.routes.forEach((r, i) => route(r, M - 20 + cw*(i % 4 + .5), 555 + ch*Math.floor(i / 4), 158, io(seg(t, .5 + i*.075, 1.8)), 5, r.city == 'Bangkok' ? CREAM : RED, RED));
      const q = out(seg(t, 3.2, .6)), x = M - 20 + cw*3.06; text('Red: away', x, 555 + ch*6 - 6, body(38), RED, 'left', q); text('from home', x, 555 + ch*6 + 40, body(38), RED, 'left', q);
    }],

    [6, BLUE, 'places', () => 'Four places: Beijing in March, Prachin Buri in May, Tokyo in November, and Bangkok all year.', t => {
      const last = k => [...D.routes].reverse().find(r => r.city == k), P = [['Beijing', LILAC, 'March'], ['Prachin Buri', GREEN, 'May'], ['Tokyo', BLUE, 'November'], ['Bangkok', RED, 'Home']];
      fill(INK); P.forEach(([k, col, when], i) => { const q = io(seg(t, i ? i*.75 : -1, .55)), x = (i % 2)*540, y = Math.floor(i / 2)*960; if (q <= 0) return;
        c.save(); c.beginPath(); c.rect(x, y + 960*(1 - q), 540, 960*q); c.clip(); c.fillStyle = col; c.fillRect(x, y, 540, 960);
        const r = last(k), n = D.routes.filter(z => z.city == k).length, top = y + (i < 2 ? 200 : 90), s = fit(k, 440, 150);
        route(r, x + 270, top + 240, 390, io(seg(t, .3 + i*.75, 2)), 8, INK, CREAM);
        text(k, x + 50, top + 590, disp(s), INK); text(when, x + 50, top + 666, body(42), INK);
        text(n > 1 ? `${n} runs` : `${r.km.toFixed(1)} km${r.temp != null ? `, ${Math.round(r.temp)}°C` : ''}`, x + 50, top + 718, body(42), INK); c.restore(); });
    }],

    [5.5, RED, 'races', () => 'Races. ' + RACES.map(r => `${r[0]}, ${r[2]}`).join('. ') + '.', t => {
      fill(RED); rise('Five start lines', M, 340, fit('Five start lines', W - 2*M, 190), INK, seg(t, .15, .7));
      RACES.forEach(([n, d, v, note], i) => { const q = out(seg(t, .7 + i*.45, .6)), y = 420 + i*258, pb = i == 3; if (q <= 0) return; c.save(); c.translate((1 - q)*W, 0);
        if (pb) { c.fillStyle = CREAM; c.beginPath(); c.roundRect(M - 34, y + 10, W - 2*M + 68, 238, 22); c.fill(); [[M - 8, y + 36], [W - M + 8, y + 36], [M - 8, y + 222], [W - M + 8, y + 222]].forEach(z => dot(...z, 9, RED)); } else bar(M, y, W - 2*M, 4, INK);
        const x = pb ? M + 22 : M; text(n, x, y + 100, disp(68, 800), INK); text(d, x, y + 156, body(42), INK); if (note) text(note, x, y + 210, body(42, pb ? 700 : 500), INK);
        text(v, W - M - (pb ? 22 : 0), y + 178, disp(pb ? 178 : 150), INK, 'right'); c.restore(); });
    }],

    [5.5, CREAM, 'heart', () => { const [a, b] = D.pair; return `Same ${Math.round(b.hr)} heart rate: ${pace(a.sec/a.km)} per km in May, ${pace(b.sec/b.km)} in December.`; }, t => {
      fill(CREAM); const [a, b] = D.pair, pa = a.sec/a.km, pb = b.sec/b.km, beat = Math.pow(Math.max(0, Math.sin(t * b.hr / 60 * Math.PI)), 6);
      rise('Same heart rate.', M, 330, fit('Same heart rate.', W - 2*M, 170), INK, seg(t, .15, .7)); rise(`${Math.floor(pa) - Math.floor(pb)} seconds faster.`, M, 490, fit(`${Math.floor(pa) - Math.floor(pb)} seconds faster.`, W - 2*M, 170), '#cb3713', seg(t, 1.6, .7));
      const s = 1 + beat*.06; c.save(); c.translate(540, 745); c.scale(s, s); c.beginPath(); c.moveTo(0, 150); c.bezierCurveTo(-250, -10, -170, -190, -70, -160); c.bezierCurveTo(-30, -150, -8, -120, 0, -95); c.bezierCurveTo(8, -120, 30, -150, 70, -160); c.bezierCurveTo(170, -190, 250, -10, 0, 150); c.fillStyle = '#cb3713'; c.fill(); c.restore();
      text(Math.round(b.hr), 540, 755, disp(130), CREAM, 'center'); text('bpm', 540, 805, body(40), CREAM, 'center');
      const go = seg(t, .9, 3.6), X = W - 2*M;
      [[a, pa, INK, 1010], [b, pb, '#cb3713', 1360]].forEach(([r, p, col, y], i) => { const run = cl(go * pb / p), q = out(seg(t, .6 + i*.2, .5)); c.globalAlpha = q;
        for (let k = 0; k < 4; k++) bar(M, y + k*26, X, 2, 'rgba(20,18,16,.25)'); bar(M, y, X*run, 80, col); c.globalAlpha = 1;
        text(MON[r.month-1] == 'May' ? 'May' : 'December', M, y - 24, disp(74, 800), INK, 'left', q); text(`${pace(p)} /km`, W - M, y - 24, disp(92), col, 'right', q);
        text(`${r.km.toFixed(1)} km, ${r.city}, ${Math.round(r.temp)}°C`, M, y + 138, body(44, 500), INK, 'left', q); });
      text('Two outdoor runs, same average heart rate.', M, 1690, body(44), INK, 'left', out(seg(t, 3.6, .5))); text('The December morning was also cooler.', M, 1750, body(44, 500), INK, 'left', out(seg(t, 3.8, .5)));
    }],

    [5, LILAC, 'shoes', () => 'Shoes. ' + D.shoes.map(s => `${s[0]}, ${s[1]} km`).join('. ') + '.', t => {
      fill(LILAC); const [n, km] = D.shoes[0]; rise(`${km} km`, M - 6, 480, fit(`${km} km`, W - 2*M, 360), INK, seg(t, .15, .8));
      text(`in one pair of ${n}. Now retired.`, M, 580, body(48), INK, 'left', out(seg(t, .6, .5)));
      D.shoes.forEach(([s, k], i) => { const y = 760 + i*195, g = io(seg(t, .7 + i*.16, 1.6)), q = out(seg(t, .6 + i*.16, .5)); text(s, M, y, disp(66, 800), INK, 'left', q); text(`${n0(k*g)} km`, W - M, y, disp(66, 800), INK, 'right', q);
        bar(M, y + 22, W - 2*M, 64, 'rgba(20,18,16,.12)'); bar(M, y + 22, Math.max(6, (W - 2*M)*k/km*g), 64, i ? INK : '#a82c0c'); });
    }],

    [5.5, INK, 'finish', () => `${n0(D.km)} km, ${D.runs} runs, a 54:39 10K. Next: Pocari half marathon, 17 January 2027, goal under two hours.`, t => {
      fill(INK); [...String(D.year)].forEach((d, i) => lanes(d, M + 100 + i*237 - (d == 2 ? 9 : 0), 400, .52, io(seg(t, .1 + i*.15, 1.2)), RED, INK));
      [[n0(D.km), 'kilometres'], [n0(D.runs), 'runs'], ['54:39', 'best 10K race'], [`${Math.floor(D.longest)} km`, 'longest run']].forEach(([v, l], i) => { const x = M + (i % 2)*480, y = 860 + Math.floor(i / 2)*290, q = seg(t, .8 + i*.2, .7);
        rise(v, x, y, 180, CREAM, q); text(l, x, y + 62, body(44), '#bdb1a0', 'left', out(q)); });
      const q = out(seg(t, 2, .7)); c.save(); c.translate(0, (1 - q)*700); c.fillStyle = CREAM; c.beginPath(); c.roundRect(M - 24, 1330, W - 2*M + 48, 410, 26); c.fill(); [[M + 8, 1362], [W - M - 8, 1362], [M + 8, 1708], [W - M - 8, 1708]].forEach(z => dot(...z, 11, INK));
      text('Next: Pocari 21K', 540, 1412, disp(80, 800), INK, 'center'); text('Sub 2:00', 540, 1620, disp(236), '#cb3713', 'center'); text('17 January 2027', 540, 1696, body(48), INK, 'center'); c.restore();
    }],
  ];

  // chapter change: five lanes of the next ground sweep up over the finished chapter
  function draw(ctx, i, t) {
    c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.textBaseline = 'alphabetic'; const wipe = i && t < .62;
    if (!wipe) return CH[i][4](Math.max(0, t - (i ? .3 : 0)));
    CH[i-1][4](99); c.save(); c.beginPath(); for (let k = 0; k < 5; k++) { const h = H * io(seg(t, k*.05, .42)); c.rect(k*216, H - h, 217, h); } c.clip(); CH[i][4](Math.max(0, t - .3)); c.restore();
  }
  async function load(base = '') {
    D = await fetch(base + 'data.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
    D.kl = 1188; // Bangkok to Kuala Lumpur, great circle, km
    D.pair = [D.routes.find(r => r.city == 'Prachin Buri'), D.routes[D.routes.length - 1]];
    await Promise.all(['900 50px "Big Shoulders Display"', '800 50px "Big Shoulders Display"', '500 50px "Instrument Sans"', '600 50px "Instrument Sans"', '700 50px "Instrument Sans"'].map(f => document.fonts.load(f, 'A1'))).catch(() => {});
    return D;
  }
  return { load, draw, chapters: CH.map(([sec, ground, name, say]) => ({ sec, ground, name, say })) };
})();
