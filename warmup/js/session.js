// Turns a run type and a number of minutes into timed steps.
export const TYPES = {
  easy: { name: 'Easy run', share: [.25, .45, .30], warm: ['march', 'swing-front', 'calf-raise', 'squat'], strong: ['squat', 'deadlift', 'calf-single', 'bridge', 'plank', 'lunge', 'dead-bug'],
    run: 'Start slower than feels natural. You should be able to talk in full sentences.', note: 'A good day for strength work, done after the run.' },
  long: { name: 'Long run', share: [.30, .25, .45], warm: ['march', 'swing-front', 'swing-side', 'calf-raise'], strong: ['bridge', 'dead-bug', 'plank'],
    run: 'Hold back for the first few kilometres, and drink before you are thirsty in the heat.', note: 'Strength stays light. Your legs have done the work already.' },
  fast: { name: 'Speed or hills', share: [.40, .32, .28], warm: ['march', 'swing-front', 'swing-side', 'squat', 'lunge', 'bounces'], strong: ['deadlift', 'calf-single', 'bridge', 'plank', 'dead-bug'],
    run: 'Jog easily for 10 minutes, then 4 relaxed 15-second pick-ups before the hard part.', note: 'A longer warm-up, because fast running asks more of cold muscles.' },
  race: { name: 'Race', share: [.62, 0, .38], warm: ['march', 'swing-front', 'swing-side', 'calf-raise', 'squat', 'bounces'], strong: [],
    run: 'Jog a little and add 3–4 short pick-ups. Finish about 10 minutes before the start.', note: 'No strength today. Do nothing new on race day.' },
  gym: { name: 'Strength only', share: [.18, .62, .20], warm: ['march', 'swing-front', 'squat'], strong: ['squat', 'deadlift', 'lunge', 'calf-single', 'bridge', 'plank', 'dead-bug'],
    note: 'Two of these a week is plenty for most runners. Keep a day between heavy legs and fast running.' },
};
export const MINUTES = [10, 20, 30];
export const PARTS = { warm: 'Warm up', run: 'Run', strong: 'Strength', cool: 'Cool down' };
const COOL = ['calf-stretch', 'hip-stretch', 'hamstring-stretch', 'quad-stretch', 'figure-four'];
export const READY = 8, SWITCH = 5; // seconds before a new move, and before the other side
const RULES = { warm: { lo: 20, hi: 45, aim: 30, rounds: 2 }, strong: { lo: 30, hi: 45, aim: 40, rounds: 4 }, cool: { lo: 25, hi: 60, aim: 35, rounds: 2 } };

/** Fill `budget` seconds with moves from the list: as many different ones as fit, for sensible lengths. */
function fill(part, list, budget, sided) {
  const { lo, hi, aim, rounds } = RULES[part];
  let best = null;
  for (let n = 1; n <= list.length; n++) for (let r = 1; r <= rounds; r++) {
    const ids = list.slice(0, n), two = ids.filter(sided).length;
    const pauses = r * (n * READY + two * SWITCH), secs = Math.min(hi, Math.floor((budget - pauses) / (r * (n + two)) / 5) * 5);
    if (secs < lo) continue;
    const left = budget - pauses - secs * r * (n + two);
    const cost = left / budget * 6 + Math.abs(secs - aim) / 20 - n * .22 + (r - 1) * .05;
    if (!best || cost < best.cost) best = { cost, ids, r, secs };
  }
  if (!best) return [];
  const steps = [];
  for (let r = 1; r <= best.r; r++) for (const id of best.ids) for (const side of sided(id) ? ['right', 'left'] : [null])
    steps.push({ part, id, side, secs: best.secs, ready: side === 'left' ? SWITCH : READY, round: best.r > 1 ? r : 0, rounds: best.r });
  return steps;
}

export function plan(type, minutes, moves) {
  const t = TYPES[type], total = minutes * 60, sided = (id) => !!moves[id].sided;
  const [w, s, c] = t.share;
  const warm = fill('warm', t.warm, total * w, sided);
  const used = (l) => l.reduce((a, x) => a + x.secs + x.ready, 0);
  const strong = s ? fill('strong', t.strong, total * (w + s) - used(warm), sided) : [];
  const cool = fill('cool', COOL, total - used(warm) - used(strong), sided);
  return [...warm, ...(t.run ? [{ part: 'run' }] : []), ...strong, ...cool];
}
export const seconds = (steps) => steps.reduce((a, s) => a + (s.secs ?? 0) + (s.ready ?? 0), 0);
