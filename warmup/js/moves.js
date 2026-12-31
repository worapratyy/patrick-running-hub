// The session moves, acted out by the body. Each `act(t)` gives, for second t, where the hips are and what each limb does:
//   hip [height, forward], tilt (pelvis pitch, 90 = face down, -90 = on the back), legs either planted
//   ({ at: [ankle height, forward], pitch }) and solved, or free ({ hip, knee, out, turn }).
// Written for the right side; the left is its mirror image.
import * as THREE from 'three';

const RAD = Math.PI / 180, X = new THREE.Vector3(1, 0, 0);
const wave = (t, period) => .5 - .5 * Math.cos(2 * Math.PI * t / period);      // 0 → 1 → 0
const hold = (t, period, share = .3) => Math.min(1, Math.max(0, (wave(t, period) - share / 2) / (1 - share))); // with a pause at each end
const mix = (a, b, k) => a + (b - a) * k;
const ANKLE = .0635, STAND = .885;                                              // heights with straight legs
const flat = (z, y = ANKLE) => ({ at: [y, z], pitch: 0 });
/** Ankle when the foot tips forward on its ball by `deg`. */
const onBall = (z, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return { at: [ANKLE * c + .101 * s, z + .101 - .101 * c + ANKLE * s], pitch: -deg }; };
const HANG = { up: 3, out: -6, elbow: 10 }, CARRY = { up: -16, out: 2, elbow: 66 }, WALL = { up: 72, out: 2, elbow: 24 };

export const MOVES = {
  march: { name: 'Marching high knees', cue: 'Stand tall. Knee to hip height, opposite arm forward.', loads: ['hip-flexors', 'core'], look: [62, .95, 1],
    act(t) { const a = Math.max(0, Math.sin(Math.PI * 2 * t / 1.7)), b = Math.max(0, -Math.sin(Math.PI * 2 * t / 1.7)), arm = (k) => ({ up: -14 + 52 * k, out: -2, elbow: 80 });
      return { hip: [STAND, 0], r: a > .01 ? { hip: 84 * a, knee: 92 * a, foot: 5 } : flat(0), l: b > .01 ? { hip: 84 * b, knee: 92 * b, foot: 5 } : flat(0), armR: arm(b), armL: arm(a) }; } },
  'swing-front': { name: 'Leg swings, front to back', cue: 'Hold a wall or rail. Swing loosely from the hip.', sided: true, loads: ['hip-flexors', 'hamstrings', 'glutes'], look: [-72, .95, 1],
    act(t) { const k = wave(t, 1.9); return { hip: [STAND, 0], l: flat(0), r: { hip: mix(-24, 52, k), knee: mix(28, 12, k), out: 4, foot: 0 }, tilt: mix(5, -3, k), armL: { up: 20, out: 62, elbow: 12 }, armR: CARRY }; } },
  'swing-side': { name: 'Leg swings, side to side', cue: 'Face a wall for support. Keep your hips square.', sided: true, loads: ['side-hip', 'adductors'], look: [14, .95, 1],
    act(t) { const k = wave(t, 1.9); return { hip: [STAND, 0], l: flat(0), r: { hip: 14, knee: 6, out: mix(-22, 42, k), foot: 0 }, armR: { up: 62, out: 6, elbow: 38 }, armL: { up: 62, out: 6, elbow: 38 } }; } },
  squat: { name: 'Squat', cue: 'Hips back and down, heels heavy, chest up.', loads: ['quads', 'glutes'], look: [58, .85, 1],
    act(t) { const k = hold(t, 4); return { hip: [mix(STAND, .47, k), mix(0, -.2, k)], tilt: mix(0, 34, k), spine: mix(0, -6, k), neck: mix(0, -14, k), wide: mix(3, 12, k), toe: 12, r: flat(0), l: flat(0), armR: { up: mix(3, 112, k), out: -4, elbow: 10 }, armL: { up: mix(3, 112, k), out: -4, elbow: 10 } }; } },
  lunge: { name: 'Split squat', cue: 'Long stance. Drop the back knee towards the floor, push up through the front foot.', sided: true, loads: ['quads', 'glutes'], look: [-66, .8, 1],
    act(t) { const k = hold(t, 3.6); return { hip: [mix(.80, .47, k), 0], tilt: mix(3, 10, k), r: flat(.33), l: onBall(-.55, 46), armR: CARRY, armL: CARRY }; } },
  'calf-raise': { name: 'Calf raise', cue: 'Rise as high as you can, then lower for three seconds.', loads: ['calves', 'soleus', 'feet'], look: [128, .7, .9],
    act(t) { const u = t % 4.4, k = u < 1 ? wave(u, 2) : u < 1.5 ? 1 : wave(u - 1.5 + 2.9, 5.8), f = onBall(0, 40 * k); return { hip: [STAND + f.at[0] - ANKLE, f.at[1] + .01], r: f, l: f, armR: HANG, armL: HANG }; } },
  'calf-single': { name: 'Single-leg calf raise', cue: 'Fingertips on a wall. Full height, slow down. Use both legs if you need to.', sided: true, loads: ['calves', 'soleus', 'ankle'], look: [128, .7, .9],
    act(t) { const u = t % 4.4, k = u < 1 ? wave(u, 2) : u < 1.5 ? 1 : wave(u - 1.5 + 2.9, 5.8), f = onBall(0, 38 * k); return { hip: [STAND + f.at[0] - ANKLE, f.at[1] + .01], drop: -3, r: f, l: { hip: 14, knee: 62, foot: -8 }, armR: { up: 58, out: 8, elbow: 44 }, armL: { up: 58, out: 8, elbow: 44 } }; } },
  bounces: { name: 'Ankle bounces', cue: 'Small and quick, like a skipping rope. Stiff ankles, soft landing.', loads: ['calves', 'soleus', 'feet'], look: [62, .9, 1],
    act(t) { const u = (t / .46) % 1, air = u > .45, h = air ? .045 * Math.sin(Math.PI * (u - .45) / .55) : 0, k = air ? 1 : 1 - .62 * Math.sin(Math.PI * u / .45), f = onBall(0, 26 * k);
      f.at[0] += h; return { hip: [STAND - .022 + f.at[0] - ANKLE - (air ? 0 : .02 * Math.sin(Math.PI * u / .45)), f.at[1]], r: f, l: f, armR: { up: 4, out: 4, elbow: 72 }, armL: { up: 4, out: 4, elbow: 72 } }; } },
  deadlift: { name: 'Single-leg deadlift', cue: 'Push the free heel behind you. Flat back, hips level.', sided: true, loads: ['hamstrings', 'glutes', 'side-hip'], look: [-74, .8, 1.06],
    act(t) { const k = hold(t, 4.4); return { hip: [mix(STAND - .01, .845, k), mix(0, -.11, k)], tilt: mix(2, 74, k), neck: mix(0, -14, k), r: flat(0), l: { hip: mix(10, 4, k), knee: mix(26, 8, k), foot: 0 }, armR: { up: mix(4, 74, k), out: -4, elbow: 8 }, armL: { up: mix(4, 74, k), out: -4, elbow: 8 } }; } },
  bridge: { name: 'Glute bridge', cue: 'Push through your heels, squeeze, pause, lower slowly.', loads: ['glutes', 'hamstrings'], look: [60, .4, .9],
    act(t) { const k = hold(t, 3.4, .4), a = 27 * k; return { hip: [.105 + .5 * Math.sin(a * RAD), .22 - .5 * (1 - Math.cos(a * RAD))], tilt: -90 - a, neck: a / 2.3, lying: true, r: flat(.58), l: flat(.58), armR: { up: -a * 1.3, out: 12, elbow: 2, palm: -110 }, armL: { up: -a * 1.3, out: 12, elbow: 2, palm: -110 } }; } },
  'dead-bug': { name: 'Dead bug', cue: 'Lower back stays on the floor. Reach opposite arm and leg, breathe out.', loads: ['core', 'hip-flexors'], look: [50, .42, 1.06],
    act(t) { const p = t / 5 % 1 * 2, k = wave(p % 1, 1), a = p < 1 ? k : 0, b = p < 1 ? 0 : k, leg = (x) => ({ hip: mix(90, 20, x), knee: mix(90, 12, x), foot: 8 }), arm = (x) => ({ up: mix(90, 160, x), out: 0, elbow: 4 });
      return { hip: [.105, .22], tilt: -90, lying: true, r: leg(a), l: leg(b), armR: arm(b), armL: arm(a) }; } },
  plank: { name: 'Plank', cue: 'One straight line from head to heels. Squeeze your glutes and breathe.', loads: ['core', 'arms'], look: [58, .42, 1], baked: 'plank', shift: -.78 },
  'calf-stretch': { name: 'Calf stretch', cue: 'Hands on a wall or your hips. Back heel down, back knee straight.', still: true, sided: true, loads: ['calves', 'soleus'], look: [-70, .8, 1],
    act(t) { const k = .5 + .5 * wave(t, 6); return { hip: [mix(.815, .80, k), mix(.0, .05, k)], tilt: 9, l: flat(.30), r: flat(-.33), armR: WALL, armL: WALL }; } },
  'hip-stretch': { name: 'Half-kneeling hip stretch', cue: 'Tuck your pelvis under, then ease forward. Feel it at the front of the back hip.', still: true, sided: true, loads: ['hip-flexors', 'quads'], look: [-64, .62, .86], baked: 'half_kneeling_stretch', other: true },
  'hamstring-stretch': { name: 'Hamstring stretch', cue: 'Front heel down, knee soft. Bow from the hips with a flat back.', still: true, sided: true, loads: ['hamstrings'], look: [-72, .8, 1],
    act(t) { const k = .6 + .4 * wave(t, 6); return { hip: [.745, -.14], tilt: mix(10, 52, k), neck: -8, r: { at: [.07, .30], pitch: 18 }, l: flat(-.06), armR: CARRY, armL: CARRY }; } },
  'quad-stretch': { name: 'Quad stretch', cue: 'Knees together, pelvis tucked. Hold a wall if you wobble.', still: true, sided: true, loads: ['quads'], look: [-118, .9, 1],
    act(t) { return { hip: [STAND, 0], tilt: -4 - 2 * wave(t, 6), l: flat(0), r: { hip: -10, knee: 128, foot: -38 }, armR: { up: -40, out: 2, turn: 4, elbow: 14 }, armL: { up: 18, out: 58, elbow: 12 } }; } },
  'figure-four': { name: 'Figure four', cue: 'Ankle over the other knee. Draw the lower thigh towards you.', still: true, sided: true, loads: ['glutes'], look: [40, .45, .9],
    act(t) { const k = wave(t, 6), h = mix(86, 98, k); return { hip: [.105, .22], tilt: -90, lying: true, l: { hip: h, knee: 88, foot: 5 }, r: { hip: h - 8, knee: 96, out: 30, turn: 52, foot: 10 }, armR: { up: 44, out: -4, elbow: 30 }, armL: { up: 44, out: -4, elbow: 30 } }; } },

  stand: { name: 'Standing', cue: '', loads: [], look: [30, .9, 1], act: () => ({ hip: [STAND, 0], r: flat(0), l: flat(0), armR: HANG, armL: HANG }) },

  /* rebuilding after pain */
  'wall-sit': { name: 'Wall sit', cue: 'Back on a wall, slide down to a depth that stays comfortable, and hold.', still: true, loads: ['quads'], look: [66, .75, 1],
    act(t) { const k = .85 + .15 * wave(t, 6); return { hip: [mix(.8, .50, k), -.40], tilt: 0, r: flat(0), l: flat(0), armR: HANG, armL: HANG }; } },
  'step-down': { name: 'Step-down', cue: 'Stand on a low step. Tap the other heel to the floor, slowly. Knee stays over your toes.', sided: true, loads: ['quads', 'side-hip'], look: [-48, .95, 1.08], prop: 'step',
    act(t) { const k = hold(t, 4); return { hip: [mix(1.075, .84, k), mix(0, -.08, k)], tilt: mix(2, 14, k), r: flat(0, ANKLE + .2), l: { at: [mix(.30, .075, k), mix(.12, .22, k)], pitch: 10 }, armR: CARRY, armL: CARRY }; } },
  'hip-hitch': { name: 'Hip hitch', cue: 'Stand on a step on one leg. Let the free hip sink, then lift it with the standing hip. Both knees straight.', sided: true, loads: ['side-hip'], look: [172, 1.05, 1.02], prop: 'step',
    act(t) { const k = hold(t, 3.4); return { hip: [1.07, 0], drop: mix(-6, 12, k), r: flat(0, ANKLE + .2), l: { hip: 3, knee: 6, foot: 5 }, armR: HANG, armL: HANG }; } },
  'calf-bent': { name: 'Bent-knee calf raise', cue: 'Keep both knees bent the whole time. This works the lower calf.', loads: ['soleus', 'feet'], look: [118, .7, .95],
    act(t) { const u = t % 4.4, k = u < 1 ? wave(u, 2) : u < 1.5 ? 1 : wave(u - 1.5 + 2.9, 5.8), f = onBall(0, 34 * k); return { hip: [.775 + f.at[0] - ANKLE, f.at[1] - .07], tilt: 9, r: f, l: f, armR: WALL, armL: WALL }; } },
  'calf-hold': { name: 'Calf raise hold', cue: 'Rise halfway and hold still. Lean on a wall for balance.', still: true, loads: ['calves', 'soleus'], look: [122, .7, .95],
    act(t) { const f = onBall(0, 22 + 2 * wave(t, 5)); return { hip: [STAND + f.at[0] - ANKLE - .004, f.at[1] + .01], r: f, l: f, armR: WALL, armL: WALL }; } },
  'toe-raise': { name: 'Wall toe raises', cue: 'Lean back on a wall, feet a step out. Pull your toes up, lower slowly.', loads: ['shins'], look: [52, .7, .95],
    act(t) { const k = hold(t, 2.6), a = 24 * k, c = Math.cos(a * RAD), n = Math.sin(a * RAD); const f = { at: [ANKLE * c + .045 * n, .22 - .045 + .045 * c - ANKLE * n], pitch: a }; return { hip: [.855, 0], tilt: -5, r: f, l: f, armR: HANG, armL: HANG }; } },
  'side-steps': { name: 'Banded side steps', cue: 'Band above the knees. Stay low, toes forward, and do not let the feet snap together.', loads: ['side-hip', 'glutes'], look: [168, .85, 1.12],
    act(t) { const L = .76, lo = Math.sin(6 * RAD), hi = Math.sin(19 * RAD), u = (t / 4.4 % 1) * 4, n = Math.floor(u), k = .5 - .5 * Math.cos(Math.PI * (u - n)), D = L * (hi - lo);
      const w = n % 2 ? mix(hi, lo, k) : mix(lo, hi, k), x = n === 0 ? -D * k : n === 1 ? -D - D * k : n === 2 ? -2 * D + D * k : -D + D * k, up = .035 * Math.sin(Math.PI * (u - n)), right = n === 0 || n === 3;
      return { hip: [.79, -.06], x, tilt: 16, wide: Math.asin(w) / RAD, r: flat(0, ANKLE + (right ? up : 0)), l: flat(0, ANKLE + (right ? 0 : up)), armR: CARRY, armL: CARRY }; } },
  clamshell: { name: 'Clamshell', cue: 'On your side, feet together. Open the top knee without rolling back.', sided: true, loads: ['side-hip', 'glutes'], look: [14, .38, 1.02],
    act(t) { const k = hold(t, 3); return { hip: [.165, 0], x: -.05, roll: 90, neck: 6, r: { hip: 46, knee: 82, out: mix(0, 22, k), turn: mix(0, 34, k), foot: 0 }, l: { hip: 46, knee: 82, foot: 0 }, armR: { up: 42, out: -4, elbow: 40 }, armL: { up: 92, out: -14, elbow: 8 } }; } },
  'side-raise': { name: 'Side-lying leg raise', cue: 'Top leg in line with your body, toes forward. Lift to about 30 degrees.', sided: true, loads: ['side-hip'], look: [14, .42, 1.1],
    act(t) { const k = hold(t, 3); return { hip: [.165, 0], x: .06, roll: 90, neck: 6, r: { hip: -4, knee: 3, out: mix(0, 32, k), foot: 10 }, l: { hip: 28, knee: 62, foot: 0 }, armR: { up: 42, out: -4, elbow: 40 }, armL: { up: 92, out: -14, elbow: 8 } }; } },
  'side-plank': { name: 'Side plank', cue: 'Straight line from ear to ankle, hips high. Use your forearm, or bend your knees, to make it easier.', still: true, sided: true, loads: ['side-hip', 'core'], look: [12, .5, 1.02],
    act(t) { const h = .012 * wave(t, 4); return { hip: [.41 + h, 0], x: 0, roll: 69, r: { hip: 0, knee: 2, out: 4, foot: 12 }, l: { hip: 0, knee: 2, out: -2, foot: 12 }, armL: { up: 0, out: 60, elbow: 2, palm: -90, wrist: -78 }, armR: { up: 4, out: -4, elbow: 6 } }; } },
  'bird-dog': { name: 'Bird dog', cue: 'On hands and knees. Reach the opposite arm and leg long, back flat, hips level.', loads: ['back', 'glutes', 'core'], look: [62, .5, 1.08],
    act(t) { const p = t / 7 % 1 * 2, k = Math.min(1, 1.5 * wave(p % 1, 1)), a = p < 1 ? k : 0, b = p < 1 ? 0 : k, leg = (x) => ({ hip: mix(86, 0, x), knee: mix(86, 5, x), foot: -40 }), arm = (x) => ({ up: mix(86, 164, x), out: 0, elbow: mix(2, 4, x), palm: -140, wrist: mix(-84, -5, x) });
      return { hip: [.49, -.24], tilt: 86, neck: -8, r: leg(a), l: leg(b), armR: arm(b), armL: arm(a) }; } },
  'cat-cow': { name: 'Cat–cow', cue: 'Round your back towards the ceiling, then let it sink. Slow and easy.', loads: ['back', 'core'], look: [62, .5, 1.08],
    act(t) { const k = 2 * wave(t, 6) - 1; return { hip: [.49, -.24], tilt: 86 - 9 * k, spine: 24 * k, neck: 12 * k, r: { hip: 86 - 9 * k, knee: 86, foot: -40 }, l: { hip: 86 - 9 * k, knee: 86, foot: -40 }, ...Object.fromEntries(['armR', 'armL'].map((n) => [n, { up: 86 + 15 * k, out: 0, elbow: 2, palm: -140, wrist: -84 }])) }; } },
  'heel-slide': { name: 'Sliding leg curl', cue: 'In a bridge, slide your heels out on a towel, then pull them back. Hips stay up.', loads: ['hamstrings', 'glutes'], look: [50, .4, 1.06],
    act(t) { const k = hold(t, 4.6), a = mix(24, 12, k), f = { at: [.075, mix(.56, .88, k)], pitch: 16 }; return { hip: [.105 + .5 * Math.sin(a * RAD), .22 - .5 * (1 - Math.cos(a * RAD))], tilt: -90 - a, neck: a / 2.3, r: f, l: f, armR: { up: -a * 1.3, out: 12, elbow: 2, palm: -110 }, armL: { up: -a * 1.3, out: 12, elbow: 2, palm: -110 } }; } },
  'bridge-single': { name: 'Single-leg bridge', cue: 'One foot down, the other leg long. Lift without letting a hip sink.', sided: true, loads: ['glutes', 'hamstrings'], look: [-52, .42, 1.06],
    act(t) { const a = 26 * hold(t, 3.4, .4); return { hip: [.105 + .5 * Math.sin(a * RAD), .22 - .5 * (1 - Math.cos(a * RAD))], tilt: -90 - a, neck: a / 2.3, r: flat(.56), l: { hip: 40 - a, knee: 8, foot: 5 }, armR: { up: -a * 1.3, out: 12, elbow: 2, palm: -110 }, armL: { up: -a * 1.3, out: 12, elbow: 2, palm: -110 } }; } },
  hinge: { name: 'Romanian deadlift', cue: 'Soft knees. Push your hips back with a flat back, then stand tall. Add weight over time.', loads: ['hamstrings', 'glutes', 'back'], look: [64, .8, 1.02],
    act(t) { const k = hold(t, 4.2); return { hip: [mix(STAND - .005, .80, k), mix(0, -.21, k)], tilt: mix(2, 66, k), neck: mix(0, -12, k), r: flat(0), l: flat(0), armR: { up: mix(4, 62, k), out: -5, elbow: 4 }, armL: { up: mix(4, 62, k), out: -5, elbow: 4 } }; } },
  'knee-squeeze': { name: 'Knee squeeze', cue: 'On your back, ball or cushion between your knees. Press in gently and hold.', still: true, loads: ['adductors'], look: [38, .4, .88], prop: 'ball',
    act(t) { const p = wave(t, 5); return { hip: [.105, .22], tilt: -90, r: { ...flat(.58), out: 5 - 1.5 * p }, l: { ...flat(.58), out: 5 - 1.5 * p }, armR: { up: 0, out: 14, elbow: 2, palm: -110 }, armL: { up: 0, out: 14, elbow: 2, palm: -110 } }; } },
  hop: { name: 'Single-leg hops', cue: 'Small, quiet hops on the spot. Stop if it brings the pain back.', sided: true, loads: ['calves', 'soleus', 'quads'], look: [-52, .9, 1],
    act(t) { const u = (t / .56) % 1, air = u > .48, h = air ? .06 * Math.sin(Math.PI * (u - .48) / .52) : 0, d = air ? 0 : Math.sin(Math.PI * u / .48), f = onBall(0, air ? 26 : 26 * (1 - .75 * d)); f.at[0] += h;
      return { hip: [STAND - .025 + f.at[0] - ANKLE - .05 * d, f.at[1] - .02 * d], tilt: 5, r: f, l: { hip: 26, knee: 70, foot: -5 }, armR: CARRY, armL: CARRY }; } },

  /* strength and mobility days */
  row: { name: 'Bent-over row', cue: 'Flat back, soft knees. Pull your elbows to your hips, lower slowly.', loads: ['upper-back', 'arms'], look: [64, .8, 1.02], prop: 'dumbbells',
    act(t) { const k = hold(t, 2.8), arm = { up: mix(56, -28, k), out: 6, elbow: mix(6, 88, k) }; return { hip: [.80, -.20], tilt: 58, neck: -14, r: flat(0), l: flat(0), armR: arm, armL: arm }; } },
  'push-up': { name: 'Push-up', cue: 'One straight line from head to heels. Use a bench or your knees to make it easier.', loads: ['arms', 'core'], look: [64, .42, 1.02],
    act(t) { const k = hold(t, 3, .2), a = mix(71, 83, k) * RAD, far = -.86, foot = [.135, far], leg = .82, hip = [foot[0] + leg * Math.cos(a), far + leg * Math.sin(a)];
      // shoulders sit .5 m up the trunk; the hands stay where they were with straight arms
      const top = [hip[0] + .47 * Math.cos(a), hip[1] + .47 * Math.sin(a)], hand = [.075, far + 1.29 * Math.sin(71 * RAD) + .02], dy = top[0] - hand[0], dz = hand[1] - top[1], d = Math.min(.505, Math.hypot(dy, dz));
      const bend = Math.PI - Math.acos((.27 * .27 + .24 * .24 - d * d) / (2 * .27 * .24)), lead = Math.acos((.27 * .27 + d * d - .24 * .24) / (2 * .27 * d));
      const up = (Math.atan2(dz, dy) - lead + a) / RAD, elbow = bend / RAD, arm = { up, out: 12, elbow, palm: -150, wrist: up + elbow - a / RAD - 90 };
      return { hip, tilt: a / RAD, neck: -10, r: { hip: 0, knee: 0, foot: 18 }, l: { hip: 0, knee: 0, foot: 18 }, armR: arm, armL: arm }; } },
  'bridge-march': { name: 'Bridge march', cue: 'Hold the bridge and lift one foot at a time. Hips stay level.', loads: ['glutes', 'hamstrings', 'core'], look: [60, .4, .95],
    act(t) { const a = 24, p = t / 3.4 % 1 * 2, k = wave(p % 1, 1), x = p < 1 ? k : 0, y = p < 1 ? 0 : k, foot = (v) => ({ at: [ANKLE + .22 * v, .58 - .12 * v], pitch: 0 });
      return { hip: [.105 + .5 * Math.sin(a * RAD), .22 - .5 * (1 - Math.cos(a * RAD))], tilt: -90 - a, neck: a / 2.3, r: foot(x), l: foot(y), armR: { up: -a * 1.3, out: 12, elbow: 2, palm: -110 }, armL: { up: -a * 1.3, out: 12, elbow: 2, palm: -110 } }; } },
  'side-lunge': { name: 'Side lunge', cue: 'Wide stance. Sit into one hip, other leg straight, then change sides.', loads: ['adductors', 'glutes', 'quads'], look: [14, .8, 1.1],
    act(t) { const p = t / 7 % 1 * 2, k = Math.min(1, 1.35 * wave(p % 1, 1)), side = p < 1 ? -1 : 1, x = side * .23 * k, y = mix(.76, .60, k), W = .42, lean = (f) => Math.atan2(f * W - x - f * .087, y - ANKLE) / RAD * f;
      return { hip: [y, -.13 * k - .03], x, tilt: mix(8, 38, k), neck: -10 * k, r: { ...flat(0), out: lean(-1), x: -W - x }, l: { ...flat(0), out: lean(1), x: W - x }, armR: { up: mix(20, 86, k), out: -4, elbow: 30 }, armL: { up: mix(20, 86, k), out: -4, elbow: 30 } }; } },
  'child-pose': { name: 'Child’s pose', cue: 'Sit your hips back to your heels and reach forward. Breathe into your back.', still: true, loads: ['back', 'upper-back'], look: [66, .35, .92],
    act(t) { const k = wave(t, 7); return { hip: [mix(.27, .25, k), -.42], tilt: 88, spine: 4, neck: 4, r: { hip: 147, knee: 149, out: 8, foot: -50 }, l: { hip: 147, knee: 149, out: 8, foot: -50 }, armR: { up: 154, out: 0, elbow: 4, palm: -140, wrist: -22 }, armL: { up: 154, out: 0, elbow: 4, palm: -140, wrist: -22 } }; } },
  'open-book': { name: 'Upper-back rotation', cue: 'On hands and knees, one hand behind your head. Turn your elbow to the ceiling, then down.', sided: true, loads: ['upper-back', 'core'], look: [-66, .5, 1.02],
    act(t) { const k = hold(t, 5); return { hip: [.49, -.24], tilt: 86, twist: mix(14, -46, k), neck: 0, r: { hip: 86, knee: 86, foot: -40 }, l: { hip: 86, knee: 86, foot: -40 }, armL: { up: 86, out: mix(-6, 22, k), elbow: mix(6, 2, k), palm: -140, wrist: -84 }, armR: { up: 96, out: 62, elbow: 138 } }; } },
  'hip-circles': { name: 'Standing hip circles', cue: 'Lift the knee, open it out, and draw a slow, big circle. Hold a wall.', sided: true, loads: ['hip-flexors', 'side-hip', 'glutes'], look: [-38, .95, 1.02],
    act(t) { const a = 2 * Math.PI * t / 4.5; return { hip: [STAND, 0], l: flat(0), r: { hip: 42 - 44 * Math.cos(a), knee: 78 - 14 * Math.cos(a), out: 20 - 20 * Math.sin(a + .9), turn: 14 - 14 * Math.sin(a), foot: 0 }, armL: { up: 20, out: 60, elbow: 12 }, armR: CARRY }; } },
  'lunge-twist': { name: 'Lunge with rotation', cue: 'Long, low lunge. Same-side arm reaches to the ceiling and your eyes follow it.', sided: true, loads: ['hip-flexors', 'upper-back', 'glutes'], look: [-62, .62, 1.06],
    act(t) { const k = hold(t, 5); return { hip: [.46, -.04], tilt: 46, twist: mix(0, -48, k), spine: 6, neck: -6, r: flat(.36), l: onBall(-.62, 50), armL: { up: mix(56, 48, k), out: 4, elbow: 6 }, armR: { up: mix(50, 70, k), out: mix(4, 88, k), elbow: 8 } }; } },
  'ankle-rock': { name: 'Knee-to-wall ankle rocks', cue: 'Drive your knee over your toes towards a wall. The heel stays down.', sided: true, loads: ['soleus', 'ankle'], look: [-74, .7, 1],
    act(t) { const k = hold(t, 2.8); return { hip: [mix(.79, .75, k), mix(-.06, .10, k)], tilt: 6, r: flat(.16), l: onBall(-.42, mix(18, 34, k)), armR: WALL, armL: WALL }; } },
  'deep-squat': { name: 'Deep squat hold', cue: 'Sit low, heels down, elbows gently pressing your knees out. Hold a post if you need to.', still: true, loads: ['adductors', 'glutes', 'soleus'], look: [44, .6, .95],
    act(t) { const k = wave(t, 6); return { hip: [mix(.32, .30, k), -.20], tilt: 40, spine: 8, neck: -18, wide: 24, toe: 22, r: flat(0), l: flat(0), armR: { up: 74, out: -6, elbow: 84 }, armL: { up: 74, out: -6, elbow: 84 } }; } },
  'frog-rock': { name: 'Rocking frog', cue: 'On hands and knees with your knees wide. Rock your hips back slowly and return.', loads: ['adductors'], look: [58, .45, 1.02],
    act(t) { const k = hold(t, 5), h = mix(80, 112, k); return { hip: [mix(.44, .37, k), mix(-.18, -.36, k)], tilt: mix(88, 94, k), neck: -8, r: { hip: h, knee: h, out: 34, foot: -40 }, l: { hip: h, knee: h, out: 34, foot: -40 }, armR: { up: mix(130, 153, k), out: 0, elbow: 4, palm: -140, wrist: mix(-44, -27, k) }, armL: { up: mix(130, 153, k), out: 0, elbow: 4, palm: -140, wrist: mix(-44, -27, k) } }; } },
  'side-reach': { name: 'Standing side reach', cue: 'Arm overhead, lean away and lengthen your whole side. Do not twist.', still: true, sided: true, loads: ['upper-back', 'core'], look: [14, 1, 1.04],
    act(t) { const k = .6 + .4 * wave(t, 6); return { hip: [STAND, 0], wide: 4, bend: 34 * k, neck: 0, r: flat(0), l: flat(0), armR: { up: 20, out: 158, elbow: 12 }, armL: HANG }; } },
};

export class Acting {
  constructor(rig, poses) {
    this.rig = rig;
    const at = (n) => rig.joints[rig.index.get(n)], hip = at('thigh_r'), knee = at('shin_r'), foot = at('foot_r');
    this.pelvis = at('pelvis');
    this.off = new THREE.Vector3(0, hip.offset.y, hip.offset.z); // from the pelvis joint to the middle of the hips
    this.l1 = Math.hypot(hip.position.y - knee.position.y, hip.position.z - knee.position.z);
    this.l2 = Math.hypot(knee.position.y - foot.position.y, knee.position.z - foot.position.z);
    this.twin = rig.joints.map((j) => rig.index.get(j.name.replace(/_([rl])$/, (_, s) => (s === 'r' ? '_l' : '_r'))));
    this.baked = Object.fromEntries(Object.entries(poses).map(([n, p]) => [n, {
      q: rig.joints.map((j) => new THREE.Quaternion(...(p.rotations[j.name] ?? [0, 0, 0, 1])).normalize()), root: new THREE.Vector3(...p.rootTranslation),
    }]));
  }

  mirrored({ q, root }) {
    return { q: q.map((_, i) => { const o = q[this.twin[i]]; return new THREE.Quaternion(o.x, -o.y, -o.z, o.w); }), root: new THREE.Vector3(-root.x, root.y, root.z) };
  }

  /** Hip and knee angles for an ankle at [y, z], the hips at `hip`, the pelvis pitched by `tilt`. */
  plant([y, z], hip, tilt, out) {
    const dy = (y - hip[0]) / Math.cos(out * RAD), dz = z - hip[1], { l1, l2 } = this;
    const d = Math.min(Math.hypot(dy, dz), (l1 + l2) * .9995);
    const knee = Math.PI - Math.acos((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2));
    const lead = Math.acos(Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    return [(Math.atan2(dz, -dy) + lead) / RAD + tilt, knee / RAD];
  }

  /** The same for a foot well out to the side: settles hip, knee and spread together until the ankle is there. */
  spread(side, [x, y, z], pelvis, start) {
    const { rig } = this, at = (n) => rig.index.get(`${n}_${side}`), [thigh, shin, foot] = ['thigh', 'shin', 'foot'].map(at);
    const qp = rig.compose(this.pelvis.index, pelvis), top = rig.joints[thigh].offset.clone().sub(this.off).applyQuaternion(qp);
    const miss = ([h, k, o]) => {
      const v = rig.joints[foot].offset.clone().applyQuaternion(rig.compose(shin, { flexion: k })).add(rig.joints[shin].offset).applyQuaternion(rig.compose(thigh, { flexion: h, abduction: o })).applyQuaternion(qp).add(top);
      return [x - v.x, y - v.y, z - v.z];
    };
    let a = [...start], m = miss(a), size = Math.hypot(...m), mu = 1e-8;
    for (let i = 0; i < 25 && size > 1e-3; i++) {
      const J = [0, 1, 2].map((c) => miss(a.map((v, j) => v + (j === c ? .05 : 0))).map((v, j) => (m[j] - v) / .05));
      const A = new THREE.Matrix3().set(...J.flatMap((p, i) => J.map((q, j) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + (i === j ? mu : 0)))).invert();
      const g = new THREE.Vector3(...J.map((p) => p[0] * m[0] + p[1] * m[1] + p[2] * m[2])).applyMatrix3(A);
      const b = [a[0] + g.x, Math.max(1, a[1] + g.y), a[2] + g.z], n = miss(b), s = Math.hypot(...n);
      if (s < size) { a = b; m = n; size = s; mu = Math.max(1e-9, mu / 4); } else mu *= 6;
    }
    return a;
  }

  pose(id, t, left) {
    const m = MOVES[id];
    if (m.baked) { const p = this.baked[m.baked]; const shown = left !== !!m.other ? this.mirrored(p) : p; return { q: shown.q, root: shown.root.clone().setZ(shown.root.z + (m.shift ?? 0)) }; }
    const s = m.act(t), { rig } = this, tilt = s.tilt ?? 0, pitch = {};
    const angles = { root: { side_bend: s.roll ?? 0 }, pelvis: { flexion: tilt, side_bend: s.drop ?? 0 } };
    for (const n of ['spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05']) angles[n] = { flexion: (s.spine ?? 0) / 5, side_bend: ((s.bend ?? 0) - (s.drop ?? 0)) / 5, rotation: (s.twist ?? 0) / 5 };
    for (const n of ['neck_01', 'neck_02', 'head']) angles[n] = { flexion: s.neck ?? 0 };
    for (const [side, leg, arm] of [['r', s.r, s.armR], ['l', s.l, s.armL]]) {
      // a tipped pelvis lifts one hip and lowers the other; the legs stay upright under it
      const tip = (side === 'r' ? 1 : -1) * (s.drop ?? 0), out = leg.out ?? s.wide ?? 0;
      let spreadOut = out - tip;
      let [hip, knee] = leg.at ? this.plant(leg.at, [s.hip[0] + .087 * Math.sin(tip * RAD), s.hip[1]], tilt, out) : [leg.hip, leg.knee];
      if (leg.x !== undefined) [hip, knee, spreadOut] = this.spread(side, [leg.x, leg.at[0] - s.hip[0], leg.at[1] - s.hip[1]], angles.pelvis, [hip, knee, out]);
      angles['thigh_' + side] = { flexion: hip, abduction: spreadOut, rotation: leg.turn ?? s.toe ?? 0 };
      angles['shin_' + side] = { flexion: knee };
      angles['foot_' + side] = { dorsiflexion: leg.foot ?? 0 };
      if (leg.at) pitch[side] = leg.pitch;
      angles['upper_arm_' + side] = { flexion: arm.up, abduction: arm.out, rotation: arm.turn ?? 0 };
      angles['forearm_' + side] = { flexion: arm.elbow };
      angles['hand_' + side] = { flexion: arm.wrist ?? 0 };
      angles['radius_' + side] = { supination: arm.palm ?? -75 };
      for (const f of ['index', 'middle', 'ring', 'little']) for (const [n, a] of [['01', 12], ['02', 20], ['03', 12]]) angles[`${f}_${n}_${side}`] = { flexion: a };
    }
    const q = rig.solve(angles, (q) => {
      for (const side of Object.keys(pitch)) {
        const id = (n) => rig.index.get(`${n}_${side}`);
        const leg = q[0].clone().multiply(q[this.pelvis.index]).multiply(q[id('thigh')]).multiply(q[id('shin')]);
        const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (side === 'r' ? -1 : 1) * (s.toe ?? 0) * RAD);
        q[id('foot')].copy(leg.invert()).multiply(yaw).multiply(new THREE.Quaternion().setFromAxisAngle(X, -pitch[side] * RAD));
        rig.compose(id('toes'), { extension: Math.min(50, Math.max(0, -pitch[side] * .9)) }, q[id('toes')]);
      }
    }).map((x) => x.clone());
    const o = this.off.clone().applyQuaternion(q[this.pelvis.index]).add(this.pelvis.position).applyQuaternion(q[0]);
    const root = new THREE.Vector3(s.x ?? 0, s.hip[0], s.hip[1]).sub(o);
    return left ? this.mirrored({ q, root }) : { q, root };
  }
}
