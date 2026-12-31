// Strength or mobility for a day without the run. Looks at the plan around the day; never changes it.
import { dayPlan, cleanName } from './plan.js';

const m = (id, name, cue) => ({ id, name, cue });
const WARM = ['march', 'cat-cow', 'swing-front', 'side-steps'].map((id) => m(id));
// Day A and B as in the running notes. Gym and home differ in load, not in the pattern.
const STRENGTH = {
  A: { gym: [m('squat', 'Goblet squat', 'Dumbbell at your chest. Down for three seconds, up strongly.'), m('hinge', 'Romanian deadlift', 'Dumbbells close to your legs. Hips back, flat back.'), m('lunge', 'Split squat', 'Dumbbells at your sides. Drop straight down.'), m('calf-single', 'Single-leg calf raise', 'Full height, three seconds down. Hold a weight when 12 is easy.'), m('side-plank'), m('step-down', 'Step-up', 'Push through the whole foot. Lower slowly.'), m('calf-bent'), m('row')],
    home: [m('squat', 'Slow squat', 'Four seconds down, pause, stand up.'), m('deadlift'), m('lunge'), m('calf-single'), m('side-plank'), m('step-down', 'Step-up', 'Use a stair. Lower slowly.'), m('calf-bent'), m('push-up')] },
  B: { gym: [m('bridge', 'Hip thrust', 'Shoulders on a bench, weight on your hips. Pause at the top.'), m('deadlift', 'Single-leg deadlift', 'Dumbbell in the opposite hand. Hips level.'), m('side-steps'), m('dead-bug'), m('row'), m('clamshell'), m('bridge-march'), m('push-up')],
    home: [m('bridge-single'), m('deadlift'), m('side-steps'), m('dead-bug'), m('clamshell'), m('bird-dog'), m('bridge-march'), m('push-up')] },
};
const LIGHT = { A: ['squat', 'lunge', 'calf-raise', 'side-plank'], B: ['bridge', 'side-steps', 'clamshell', 'dead-bug'] };
const AFTER = ['figure-four', 'hip-stretch', 'calf-stretch', 'cat-cow'].map((id) => m(id));
const MOBILITY = ['cat-cow', 'child-pose', 'open-book', 'hip-circles', 'lunge-twist', 'ankle-rock', 'deep-squat', 'frog-rock', 'side-lunge', 'hip-stretch', 'figure-four', 'hamstring-stretch', 'quad-stretch', 'calf-stretch', 'side-reach'].map((id) => m(id));
const READY = 8, SWITCH = 5;

function expand(part, list, secs, rounds, rest, moves) {
  const out = [];
  for (let r = 1; r <= rounds; r++) for (const x of list) for (const side of moves[x.id].sided ? ['right', 'left'] : [null])
    out.push({ part, id: x.id, name: x.name ?? null, cue: x.cue ?? null, side, secs, ready: side === 'left' ? SWITCH : rest, round: rounds > 1 ? r : 0, rounds });
  return out;
}
const time = (steps) => steps.reduce((a, s) => a + s.secs + s.ready, 0);

/** The option closest to `budget` seconds without going over by more than 20 s. */
function fit(options, budget) {
  let best = null;
  for (const o of options) { const t = time(o.steps); if (t > budget + 20) continue; const cost = (budget - t) / 60 + o.cost; if (!best || cost < best.cost) best = { ...o, cost, t }; }
  return best?.steps ?? [];
}

const DAY = 864e5, shift = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

/** What the days around `day` allow. */
export function around(plan, day) {
  const kind = (d) => (plan[d] ? dayPlan(plan[d]).kind : 'rest');
  const races = Object.keys(plan).filter((d) => plan[d].type === 'race').sort();
  const next = races.find((d) => d >= day && plan[d].status !== 'done'), last = races.filter((d) => d < day).at(-1);
  const toRace = next ? gap(day, next) : 99, since = last ? gap(last, day) : 99, tomorrow = shift(day, 1), hard = ['fast', 'long', 'race'].includes(kind(tomorrow));
  // the other one than the plan's last strength day
  let letter = 'A';
  for (let i = 1; i <= 10; i++) { const f = plan[shift(day, -i)]?.name?.match(/strength(?: day)? ([AB])/i); if (f) { letter = f[1].toUpperCase() === 'A' ? 'B' : 'A'; break; } }
  const planned = plan[day]?.name?.match(/strength(?: day)? ([AB])/i); if (planned) letter = planned[1].toUpperCase();
  const text = plan[day] ? cleanName(plan[day].name) + ' ' + (plan[day].notes ?? '') : '', noWeights = /no weights/i.test(text), says = /strength[^.\n]*\blight\b|no leg weights/i.test(text);
  const only = toRace <= 3 || since <= 3 || noWeights; // too close to a race for strength, or the plan says so
  const light = toRace <= 14 || since <= 7 || hard || says;
  if (/no leg weights/i.test(text)) letter = 'B';
  const why = toRace <= 3 ? `The race is ${toRace === 0 ? 'today' : toRace === 1 ? 'tomorrow' : `in ${toRace} days`}, so mobility only.`
    : since <= 3 ? 'You have just raced, so mobility only.'
    : noWeights ? 'Your plan says no weights today, so mobility only.'
    : toRace <= 14 ? `Strength is light and 30 minutes at most: your race is in ${toRace} days.`
    : since <= 7 ? 'Strength is the light version while you recover from the race.'
    : says ? 'Strength is the light version, as your plan says.'
    : hard ? `Strength is the light version, because tomorrow is ${cleanName(plan[tomorrow].name).split(' — ')[0]}.` : 'Nothing hard tomorrow, so this can be a full session.';
  const today = plan[day], key = today && ['fast', 'long'].includes(kind(day)) && today.status !== 'done';
  return { letter, light, only, max: { strength: toRace <= 14 ? 30 : 45, mobility: toRace <= 1 ? 30 : 45 }, why, race: toRace === 0,
    skips: key ? `This replaces ${cleanName(today.name).split(' — ')[0]}, a key session. Do not squeeze it in tomorrow; ask for the plan to be moved.` : '' };
}

export function offday({ kind, letter = 'A', mins, place = 'gym', light = false }, moves) {
  const total = mins * 60, sum = (...x) => time(x.flat());
  if (kind === 'mobility') {
    const options = [];
    for (let n = 10; n <= MOBILITY.length; n++) for (let secs = 30; secs <= 75; secs += 5) for (const again of [0, 2, 3, 4, 5]) {
      const steps = expand('mobility', MOBILITY.slice(0, n), secs, 1, READY, moves), more = again ? expand('cool', [m('figure-four'), m('hip-stretch'), m('open-book'), m('lunge-twist'), m('child-pose')].slice(0, again), secs, 1, READY, moves) : [];
      options.push({ steps: [...steps, ...more], cost: Math.abs(secs - 45) / 15 - n * .3 });
    }
    return fit(options, total);
  }
  const warm = expand('warm', WARM, 30, 1, READY, moves), coolSecs = light ? 45 : 30;
  if (light) {
    // short and easy, then the rest of the time goes to mobility
    const strong = expand('strong', LIGHT[letter].map((id) => m(id)), 30, 2, 15, moves), left = total - sum(warm, strong), options = [];
    for (let n = 3; n <= MOBILITY.length; n++) for (let secs = 30; secs <= 75; secs += 5) options.push({ steps: expand('mobility', [...MOBILITY].reverse().slice(0, n), secs, 1, READY, moves), cost: Math.abs(secs - 45) / 15 - n * .1 });
    return [...warm, ...strong, ...fit(options, left)];
  }
  const cool = expand('cool', AFTER, coolSecs, 1, READY, moves), list = STRENGTH[letter][place], left = total - sum(warm, cool), options = [];
  for (let n = 4; n <= list.length; n++) for (const rounds of [2, 3, 4]) for (const secs of [35, 40, 45]) for (const rest of [15, 20, 25, 30, 35, 40, 45])
    options.push({ steps: expand('strong', list.slice(0, n), secs, rounds, rest, moves), cost: Math.abs(rounds - 3) * .8 + Math.abs(rest - 30) / 20 + Math.abs(secs - 40) / 20 - n * .25 });
  return [...warm, ...fit(options, left), ...cool];
}
