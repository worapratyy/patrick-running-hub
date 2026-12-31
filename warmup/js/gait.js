// A running stride made from gait mechanics, not from a recorded clip.
// One cycle: phase 0 = right foot lands, 0.5 = left foot lands.
//  - In stance the foot is pinned to ground moving back at running speed; hip and knee are solved to reach it.
//  - In the air the pelvis follows free fall for the real flight time.
//  - In swing the leg goes through key angles, joined to stance without a jump in speed.
import * as THREE from 'three';

const RAD = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const mod1 = (x) => ((x % 1) + 1) % 1;

// speed m/s, cadence steps/min, duty = share of the cycle one foot is down, then posture and swing keys in degrees
const KEYS = [
  { v: 2.0, cad: 158, duty: .390, lean: 4, land: 8, off: -48, hipPeak: 34, kneePeak: 72, arm: 20, elbow: 88 },
  { v: 2.8, cad: 168, duty: .350, lean: 5, land: 7, off: -54, hipPeak: 41, kneePeak: 88, arm: 25, elbow: 92 },
  { v: 3.8, cad: 177, duty: .305, lean: 6, land: 4, off: -58, hipPeak: 49, kneePeak: 102, arm: 31, elbow: 95 },
  { v: 5.2, cad: 192, duty: .245, lean: 7, land: -2, off: -66, hipPeak: 58, kneePeak: 114, arm: 39, elbow: 96 },
  { v: 7.6, cad: 232, duty: .195, lean: 8, land: -8, off: -70, hipPeak: 70, kneePeak: 124, arm: 48, elbow: 94 },
];
export const MIN_SPEED = KEYS[0].v, MAX_SPEED = KEYS.at(-1).v;

// Common form faults, as changes to the same stride.
export const FAULTS = {
  overstride: { reach: 0.09, land: 13, knee: 8 },
  'hip-drop': { drop: 2.9 },
  'low-cadence': { cadence: 0.86 },
  'waist-lean': { waist: 27 },
};

export function strideAt(v, fault = {}) {
  let i = 0;
  while (i < KEYS.length - 2 && v > KEYS[i + 1].v) i++;
  const t = Math.min(1, Math.max(0, (v - KEYS[i].v) / (KEYS[i + 1].v - KEYS[i].v)));
  const s = Object.fromEntries(Object.keys(KEYS[0]).map((k) => [k, lerp(KEYS[i][k], KEYS[i + 1][k], t)]));
  s.v = v;
  s.cad *= fault.cadence ?? 1;
  s.land += fault.land ?? 0;
  s.cycle = 120 / s.cad;                  // seconds for two steps
  s.contact = s.duty * s.cycle;           // seconds a foot is down
  s.flight = (0.5 - s.duty) * s.cycle;    // seconds in the air per step
  s.step = v * s.cycle / 2;               // metres per step
  return s;
}

const N = 120; // samples of the cycle

export class Gait {
  constructor(rig, fault = {}) {
    this.rig = rig;
    this.fault = fault;
    const at = (n) => rig.joints[rig.index.get(n)];
    const [pelvis, thigh, shin, foot, toes] = ['pelvis', 'thigh_r', 'shin_r', 'foot_r', 'toes_r'].map(at);
    this.id = { pelvis: pelvis.index, thigh: thigh.index, shin: shin.index, foot: foot.index, toes: toes.index };
    this.leg = { pelvis, thigh, shin, foot };
    this.floor = -0.0735; // height of the soles at rest
    this.l1 = Math.hypot(thigh.position.y - shin.position.y, thigh.position.z - shin.position.z);
    this.l2 = Math.hypot(shin.position.y - foot.position.y, shin.position.z - foot.position.z);
    // ankle seen from the ground under the ball of the foot, and under the heel, with the foot flat
    this.fromBall = [foot.position.y - this.floor, foot.position.z - toes.position.z];
    this.fromHeel = [foot.position.y - this.floor, 0.045];
    this.ballToHeel = this.fromBall[1] - this.fromHeel[1];
    this.table = [];
  }

  /** Pelvis turn, drop and tilt over the cycle, in degrees. */
  pelvisAngles(p) {
    const s = this.s, w = 2 * Math.PI;
    const k = Math.min(1.4, 0.7 + s.v / 9);
    return {
      flexion: s.lean * 0.9 + 2 + (this.fault.waist ?? 0) * 0.2,
      rotation: 6 * k * Math.cos(w * (p - 0.02)),                   // right side forward as the right foot lands
      side_bend: 3.2 * k * (this.fault.drop ?? 1) * Math.sin(w * (p + 0.04)), // the side in the air drops a little
    };
  }

  /** Height of the pelvis joint above the ground. */
  height(p) {
    const s = this.s, u = mod1(p * 2) / 2; // both steps alike
    const rise = 9.81 * s.flight / 2;      // take-off speed that gives this flight time
    if (u < s.duty) return this.top - rise * s.contact / Math.PI * Math.sin(Math.PI * u / s.duty);
    const t = (u - s.duty) * s.cycle;
    return this.top + rise * t - 9.81 * t * t / 2;
  }

  /** Foot in stance, t from 0 (lands) to 1 (leaves): ankle [y, z] and pitch in degrees, toes up positive. */
  stanceFoot(t) {
    const s = this.s, D = s.v * s.contact;
    const ball = D * 0.5 + s.ahead - D * t;
    const down = s.land * (1 - smooth(t / 0.18));
    const lift = t < 0.38 ? 0 : s.off * Math.pow((t - 0.38) / 0.62, 1.7);
    const pitch = down + lift;
    const heel = pitch > 0, [y, z] = heel ? this.fromHeel : this.fromBall;
    const c = Math.cos(pitch * RAD), n = Math.sin(pitch * RAD);
    // toes up by `pitch` turns +z towards +y
    return { y: y * c + z * n, z: ball + (heel ? this.ballToHeel : 0) + z * c - y * n, pitch };
  }

  /** Ankle in the world for given hip and knee angles of the right leg. */
  ankle(p, hip, knee) {
    const { rig, leg, id } = this;
    const qp = rig.compose(id.pelvis, this.pelvisAngles(p));
    const qt = rig.compose(id.thigh, { flexion: hip, abduction: this.abduction(p) });
    const qs = rig.compose(id.shin, { flexion: knee });
    const v = leg.foot.offset.clone().applyQuaternion(qs).add(leg.shin.offset).applyQuaternion(qt).add(leg.thigh.offset).applyQuaternion(qp);
    v.y += this.height(p);
    return v;
  }

  // Feet land near the midline, so the thigh angles in while the foot is down.
  abduction(p) {
    const d = this.s.duty;
    return -this.pelvisAngles(p).side_bend - 4.5 + 1.5 * Math.cos(2 * Math.PI * (p - d / 2 - 0.5));
  }

  /** Hip and knee angles that put the ankle at (y, z). */
  reach(p, y, z, guess) {
    // damped least squares: stays calm where the leg is almost straight
    let [h, k] = guess, mu = 1e-9;
    const miss = (h, k) => { const a = this.ankle(p, h, k); return [y - a.y, z - a.z]; };
    let r = miss(h, k), size = Math.hypot(...r);
    for (let i = 0; i < 40 && size > 2e-5; i++) {
      const e = 0.05, rh = miss(h + e, k), rk = miss(h, k + e);
      const a = (r[0] - rh[0]) / e, b = (r[0] - rk[0]) / e, c = (r[1] - rh[1]) / e, d = (r[1] - rk[1]) / e;
      const m11 = a * a + c * c + mu, m22 = b * b + d * d + mu, m12 = a * b + c * d, g1 = a * r[0] + c * r[1], g2 = b * r[0] + d * r[1];
      const det = m11 * m22 - m12 * m12;
      const h2 = h + (g1 * m22 - g2 * m12) / det, k2 = Math.max(5, k + (g2 * m11 - g1 * m12) / det);
      const r2 = miss(h2, k2), size2 = Math.hypot(...r2);
      if (size2 < size) { h = h2; k = k2; r = r2; size = size2; mu = Math.max(1e-10, mu / 5); } else mu *= 8;
    }
    return [h, k];
  }

  setSpeed(v) {
    const s = this.s = strideAt(v, this.fault), { l1, l2, id, rig } = this;
    // stand as tall as the leg allows at its longest moment, keeping a soft knee
    const R = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos((this.fault.knee ?? 17) * RAD));
    const tallest = (ahead) => {
      s.ahead = ahead; this.top = 0;
      let top = 9;
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, p = t * s.duty, f = this.stanceFoot(t);
        const hip = this.leg.thigh.offset.clone().applyQuaternion(rig.compose(id.pelvis, this.pelvisAngles(p)));
        const dz = f.z - hip.z;
        top = Math.min(top, f.y + Math.sqrt(Math.max(0, R * R - dz * dz)) - hip.y - this.height(p));
      }
      return top;
    };
    // where the foot lands: as far ahead as lets the runner stand tallest, then a touch closer
    let best = 0, top = -1;
    for (let a = -0.14; a <= 0.1; a += 0.01) { const h = tallest(a); if (h > top) { top = h; best = a; } }
    top = tallest(best - 0.012 + (this.fault.reach ?? 0));
    this.top = top - 0.007; // the leg also slants inwards, which costs a little reach

    const stance = (p) => {
      const f = this.stanceFoot(p / s.duty);
      const [hip, knee] = this.reach(p, f.y, f.z, this.last ?? [25, 25]);
      this.last = [hip, knee];
      const tilt = this.pelvisAngles(p).flexion;
      return [hip, knee, f.pitch - (hip - tilt - knee)]; // last: foot against shin, about the ankle
    };
    const d = s.duty, e = 0.008;
    this.last = [30, 20];
    const land = stance(0), land2 = stance(e);
    const table = [];
    const last = Math.floor(d * N);
    for (let i = 0; i <= last; i++) table[i] = stance(i / N);
    const off2 = stance(d - e), off = stance(d);

    // swing: angles at take-off and landing with their speeds, and three keys between
    const tilt = this.pelvisAngles(0).flexion;
    const at = (u) => d + (1 - d) * u;
    const fast = (s.v - 2) / 5.6;
    const keys = [
      { p: d, a: off, m: off.map((x, i) => (x - off2[i]) / e * 0.55) },
      { p: at(0.36), a: [lerp(14, 24, fast) + tilt * .5, s.kneePeak, lerp(-6, 0, fast)] },
      { p: at(0.70), a: [s.hipPeak + tilt * .6, lerp(62, 88, fast), 4] },
      { p: at(0.90), a: [lerp(s.hipPeak + tilt * .6, land[0], 0.62), lerp(20, 26, fast), 4] },
      { p: 1, a: land, m: land.map((x, i) => (land2[i] - x) / e * 0.55) },
    ];
    for (let i = 1; i < keys.length - 1; i++)
      keys[i].m = keys[i].a.map((_, c) => (keys[i + 1].a[c] - keys[i - 1].a[c]) / (keys[i + 1].p - keys[i - 1].p));
    keys[1].m[1] = 0; // the knee is most bent here
    keys[2].m[0] = 0; // the thigh is highest here
    for (let i = last + 1; i < N; i++) {
      const p = i / N;
      let k = 0;
      while (p > keys[k + 1].p) k++;
      const A = keys[k], B = keys[k + 1], h = B.p - A.p, t = (p - A.p) / h, t2 = t * t, t3 = t2 * t;
      table[i] = A.a.map((_, c) => (2 * t3 - 3 * t2 + 1) * A.a[c] + (t3 - 2 * t2 + t) * h * A.m[c] + (3 * t2 - 2 * t3) * B.a[c] + (t3 - t2) * h * B.m[c]);
      table[i][1] = Math.max(6, table[i][1]);
    }
    this.table = table;
    this.offAnkle = off[2];
    return s;
  }

  legAt(p) {
    const x = mod1(p) * N, i = Math.floor(x), a = this.table[i % N], b = this.table[(i + 1) % N];
    return a.map((v, c) => lerp(v, b[c], x - i));
  }

  /** What a coach would measure on this stride. */
  metrics() {
    const s = this.s, ps = Array.from({ length: 60 }, (_, i) => i / 60), hs = ps.map((p) => this.height(p));
    const hip = this.leg.thigh.offset.clone().applyQuaternion(this.rig.compose(this.id.pelvis, this.pelvisAngles(0)));
    return {
      cadence: s.cad, step: s.step * 100, knee: this.table[0][1],
      reach: (this.stanceFoot(0).z - hip.z) * 100,
      bounce: (Math.max(...hs) - Math.min(...hs)) * 100,
      drop: Math.max(...ps.map((p) => this.pelvisAngles(p).side_bend)),
      lean: s.lean + (this.fault.waist ?? 0),
    };
  }

  /** Pose for phase p: bone rotations and where the root sits. */
  pose(p) {
    const s = this.s, w = 2 * Math.PI, { rig } = this;
    const pel = this.pelvisAngles(p);
    const right = this.legAt(p), left = this.legAt(p + 0.5);
    // the arm swings with the opposite leg: right hand furthest back as the right foot lands
    const swing = Math.cos(w * (p + 0.04));
    const arm = (side) => {
      const c = side === 'r' ? swing : -swing; // 1 = back, -1 = front
      return {
        ['upper_arm_' + side]: { flexion: 2 - s.arm * c - (c > 0 ? s.arm * .25 * c : 0), abduction: 7 + 5 * Math.max(0, c), rotation: -16 },
        ['forearm_' + side]: { flexion: s.elbow - 9 * c },
        ['radius_' + side]: { supination: -68 },
        ['hand_' + side]: { flexion: 4 },
        ['thumb_02_' + side]: { flexion: 18 },
      };
    };
    const waist = this.fault.waist ?? 0;
    const turn = (-pel.rotation * 2.3) / 5, bend = -pel.side_bend * 1.05 / 5, back = (s.lean * .15 - 2 + waist * .8) / 5;
    const spine = { rotation: turn, side_bend: bend, flexion: back };
    const angles = {
      pelvis: pel, spine_01: spine, spine_02: spine, spine_03: spine, spine_04: spine, spine_05: spine,
      neck_01: { rotation: pel.rotation * .45, flexion: -2 - waist * .2 }, neck_02: { rotation: pel.rotation * .45, flexion: -2 - waist * .2 }, head: { rotation: pel.rotation * .4, flexion: -1 },
      thigh_r: { flexion: right[0], abduction: this.abduction(p) }, thigh_l: { flexion: left[0], abduction: this.abduction(p + .5) },
      shin_r: { flexion: right[1] }, shin_l: { flexion: left[1] },
      ...arm('r'), ...arm('l'),
    };
    for (const f of ['index', 'middle', 'ring', 'little']) for (const side of ['r', 'l']) {
      angles[`${f}_01_${side}`] = { flexion: 38 }; angles[`${f}_02_${side}`] = { flexion: 52 }; angles[`${f}_03_${side}`] = { flexion: 28 };
    }
    const q = rig.solve(angles, (q) => {
      for (const [side, leg, ph] of [['r', right, p], ['l', left, p + .5]]) {
        const id = (n) => rig.index.get(`${n}_${side}`);
        const u = mod1(ph), worldPitch = leg[0] - pel.flexion - leg[1] + leg[2];
        const above = q[this.id.pelvis].clone().multiply(q[id('thigh')]).multiply(q[id('shin')]).invert();
        q[id('foot')].copy(above).multiply(new THREE.Quaternion().setFromAxisAngle(X, -worldPitch * RAD));
        // toes stay flat on the ground while the heel lifts, then relax
        let toe = 4;
        if (u < s.duty) toe = Math.max(4 * (1 - smooth(u / s.duty * 6)), -worldPitch * (s.land < 0 && u < s.duty * .3 ? .8 : .85));
        else toe = lerp(-s.off * .85, 6, smooth((u - s.duty) / 0.16));
        rig.compose(id('toes'), { extension: Math.min(56, toe) }, q[id('toes')]);
      }
    });
    const root = new THREE.Vector3(0, this.height(p) - this.leg.pelvis.position.y, -this.leg.pelvis.position.z);
    return { q, root };
  }
}
