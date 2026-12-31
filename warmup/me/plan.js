// Reads the training plan and turns a day into warm-up, run, strength and cool-down. No numbers are kept here: targets come from the plan.
export const HUB = '../';
export const PLAN_URL = '../training-plan.html';

/** Sessions by date from training-plan.html, where each one is a single line. Read as text, never run as code. */
export function readPlan(html) {
  const a = html.indexOf('const PLAN = {'), b = html.indexOf('\n};', a);
  if (a < 0 || b < 0) throw new Error('PLAN not found in training-plan.html');
  const plan = {};
  for (const line of html.slice(a, b).split('\n')) {
    const day = line.match(/^\s*"(\d{4}-\d\d-\d\d)"\s*:\s*\{(.*)\}\s*,?\s*(?:\/\/.*)?$/); if (!day) continue;
    const s = {};
    for (const [, k, v] of day[2].matchAll(/(\w+)\s*:\s*("(?:[^"\\]|\\.)*"|-?[\d.]+)/g)) s[k] = v[0] === '"' ? JSON.parse(v) : +v;
    plan[day[1]] = s;
  }
  if (!Object.keys(plan).length) throw new Error('No sessions found in the plan');
  return plan;
}

const M = (id, name, cue) => ({ id, name, cue });
// words in the plan → moves the body can show, in the order they are done
const WORDS = [
  [/split squat/i, M('lunge')],
  [/goblet squat/i, M('squat', 'Goblet squat', 'Hold the weight at your chest. Hips back and down, heels heavy.')],
  [/(?<!split |goblet )squats?\b/i, M('squat')],
  [/step-ups?/i, M('step-down', 'Step-up', 'Push through the whole foot on the step. Lower slowly.')],
  [/hip thrust/i, M('bridge', 'Hip thrust', 'Shoulders on a bench if you have one. Finish with ribs down.')],
  [/glute bridge/i, M('bridge')],
  [/single-leg RDL/i, M('deadlift')],
  [/clamshell/i, M('clamshell')],
  [/band walk/i, M('side-steps')],
  [/calf raises|calf work/i, M('calf-raise')],
  [/dead bug/i, M('dead-bug')],
  [/side plank/i, M('side-plank')],
  [/light core/i, M('dead-bug')], [/light core/i, M('side-plank')],
];
const MOBILITY = [M('cat-cow'), M('figure-four'), M('hip-stretch'), M('swing-side')];
const list = (...ids) => ids.map((id) => M(id));

export const cleanName = (n) => String(n ?? '').replace(/^✅\s*/, '');
const bullets = (s) => (s.notes ?? '').split('\n').filter((l) => /^\s*[•-]\s/.test(l)).join('\n').replace(/\bno (?!hr)[^.;\n]*/gi, ''); // "no fast finish" is not a fast finish

/** What to do around a session. kind: easy, recovery, long, fast, race, strength, mobility or rest. */
export function dayPlan(s) {
  const name = cleanName(s.name), notes = s.notes ?? '', steps = bullets(s), run = s.type !== 'rest';
  const strongText = run ? (notes.split('\n').filter((l) => /^strength/i.test(l.trim())).join('\n') || (/strength/i.test(name) ? notes : '')) : notes;
  let strong = /strength|core|calf work/i.test(name + strongText) ? WORDS.filter(([re]) => re.test(strongText + ' ' + (run ? '' : name))).map(([, m]) => m) : [];
  strong = strong.filter((m, i) => strong.findIndex((x) => x.id === m.id) === i);
  const rounds = /\b2 sets/i.test(strongText) || /light/i.test(name + strongText) ? 2 : 3;
  if (!run) {
    const mobility = /mobility/i.test(name + notes), kind = strong.length && /strength/i.test(name) ? 'strength' : mobility || strong.length ? 'mobility' : 'rest';
    if (kind === 'strength') return { kind, warm: list('march', 'swing-front', 'side-steps'), strong, rounds, cool: [...(mobility ? [M('cat-cow')] : []), ...list('figure-four', 'hip-stretch')] };
    return { kind, warm: kind === 'mobility' ? MOBILITY : [], strong: kind === 'mobility' ? strong : [], rounds: 1, cool: [], optional: kind === 'rest' ? list('cat-cow', 'figure-four', 'hip-stretch') : null };
  }
  const strides = /strides/i.test(name + steps);
  const hard = s.type === 'tempo' || /HM pace|VO2|4×4|over\/unders|time trial|\bmin at\b/i.test(name + steps);
  const kind = s.type === 'race' ? 'race' : hard ? 'fast' : s.type === 'long' ? 'long' : /recovery/i.test(name) ? 'recovery' : 'easy';
  const warm = { race: list('march', 'swing-front', 'swing-side', 'calf-raise', 'bounces'), fast: list('march', 'swing-front', 'swing-side', 'side-steps', 'lunge', 'bounces'),
    long: list('march', 'swing-front', 'side-steps', 'calf-raise'), easy: list('march', 'swing-front', 'side-steps', ...(strides ? ['bounces'] : ['calf-raise'])), recovery: list('march', 'swing-front') }[kind];
  // the piriformis stretch is in every cool-down
  const cool = list('calf-stretch', 'hip-stretch', 'figure-four', ...(kind === 'fast' || kind === 'long' ? ['hamstring-stretch', 'quad-stretch'] : []));
  return { kind, warm, strong, rounds, cool, run: true, strides };
}

export function daySteps(d, moves) {
  const out = [], add = (part, ms, secs, rounds = 1) => {
    for (let r = 1; r <= rounds; r++) for (const m of ms) for (const side of moves[m.id].sided ? ['right', 'left'] : [null])
      out.push({ part, id: m.id, name: m.name ?? null, cue: m.cue ?? null, side, secs, ready: side === 'left' ? 5 : 8, round: rounds > 1 ? r : 0, rounds });
  };
  add('warm', d.warm, 30); if (d.run) out.push({ part: 'run' }); add('strong', d.strong, 40, d.rounds); add('cool', d.cool, 30);
  return out;
}

/** Belt speeds the plan names for a treadmill session, in the order it names them; empty for a run outside. */
export function beltsOf(s) {
  const notes = s.notes ?? ''; if (!/^treadmill/im.test(notes) || /^treadmill[^\n]*\b(or|if)\b[^\n]*park/im.test(notes) && s.type === 'long') return [];
  const all = [...notes.matchAll(/(?<![\d.:])(\d{1,2}\.\d)(?!\d|:| ?km\b(?!\/h)| ?%)/g)].map((m) => +m[1]).filter((v) => v >= 7.5 && v <= 20);
  return [...new Set(all)].slice(0, 6);
}

/** Start speed and speed buttons for a day. It always starts easy: at the easy speed of the nearest easy treadmill day, never faster. */
export function beltFor(plan, day) {
  const own = beltsOf(plan[day]); if (!own.length) return null;
  const near = Object.keys(plan).filter((d) => plan[d].type === 'easy' && !/HM|min at/i.test(cleanName(plan[d].name)) && beltsOf(plan[d]).length).sort((a, b) => Math.abs(Date.parse(a) - Date.parse(day)) - Math.abs(Date.parse(b) - Date.parse(day)))[0];
  const easy = near ? Math.min(...beltsOf(plan[near])) : Math.min(...own), start = Math.min(easy, own.filter((v) => v >= 8.8).sort((a, b) => a - b)[0] ?? easy);
  return { start, speeds: [...new Set([start, ...own])].sort((a, b) => a - b) };
}

/** The session's own running speed in m/s: its belt speed, else its pace, else an easy pace. */
export function speedOf(s) {
  const belt = (s.notes ?? '').match(/min at (1\d\.\d)(?:–(1\d\.\d))?/) ?? (s.notes ?? '').match(/\b((?:8|9|1\d)\.\d)(?:–(\d+\.\d))? km\/h/), pace = String(s.pace ?? '').match(/(\d):(\d\d)/);
  const v = pace ? 1000 / (pace[1] * 60 + +pace[2]) : belt ? (+belt[1] + +(belt[2] ?? belt[1])) / 2 / 3.6 : 2.6;
  return Math.min(5, Math.max(2.1, v));
}
