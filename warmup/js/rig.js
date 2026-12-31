// Turns named joint angles into bone rotations for the human-muscle-rig skeleton.
// Shortened from viewer/src/engine/rig.ts in robin38n/human-muscle-rig (MIT, © 2026 Robin Neubauer).
import * as THREE from 'three';

const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const IDENTITY = new THREE.Quaternion();
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
const clamp = THREE.MathUtils.clamp;

export class Rig {
  constructor(meta) {
    this.index = new Map(meta.joints.map((j, i) => [j.name, i]));
    const at = (n) => this.index.get(n);
    this.joints = meta.joints.map((j, i) => {
      const parent = j.parent == null ? -1 : at(j.parent);
      const position = new THREE.Vector3(...j.position);
      return {
        name: j.name, index: i, parent, position,
        offset: parent < 0 ? position.clone() : position.clone().sub(new THREE.Vector3(...meta.joints[parent].position)),
        dof: Object.entries(j.dof).map(([n, a]) => [n, new THREE.Vector3(...a).normalize()]),
        ease: j.ease && { of: at(j.ease.of), share: j.ease.share },
        keeps: j.keeps === undefined ? undefined : at(j.keeps),
      };
    });
    const rule = this.rule = meta.drivers.shoulder_rhythm;
    this.arms = ['_r', '_l'].map((s) => {
      const arm = at('upper_arm' + s);
      return {
        arm, bone: this.joints[at('forearm' + s)].position.clone().sub(this.joints[arm].position).normalize(),
        girdle: ['girdle', 'shoulder', 'acromion', 'scapula'].map((n) => at(n + s)),
        turns: Object.entries(rule.split).map(([t, part]) => { const [j, dof] = t.split('.'); return { joint: at(j + s), dof, part }; }),
      };
    });
    this.follows = meta.drivers.follow.flatMap((f) => [['_r', 1], ['_l', -1]].map(([s, x]) => ({
      joint: at(f.joint + s), leader: at(f.of + s), point: new THREE.Vector3(f.point[0] * x, f.point[1], f.point[2]),
    })));
    this.q = this.joints.map(() => new THREE.Quaternion());
  }

  /** One joint's rotation: its axis rotations multiplied, outermost first. */
  compose(joint, angles, out = new THREE.Quaternion()) {
    out.identity();
    if (angles) for (const [n, axis] of this.joints[joint].dof) {
      const a = angles[n];
      if (a) out.multiply(_q.setFromAxisAngle(axis, a * RAD));
    }
    return out;
  }

  /** Local rotation of every joint. `fix(q)` may adjust limbs before the soft-tissue joints settle. */
  solve(angles, fix) {
    const { q, joints } = this;
    for (const j of joints) this.compose(j.index, angles[j.name], q[j.index]);
    for (const a of this.arms) {
      const turn = this.#rhythm(a, q[a.arm]);
      for (const t of a.turns) this.compose(t.joint, { [t.dof]: turn * t.part }, q[t.joint]);
      const carried = a.girdle.reduce((c, j) => c.multiply(q[j]), new THREE.Quaternion());
      q[a.arm].premultiply(carried.invert());
    }
    for (const { joint, leader, point } of this.follows) {
      const moved = point.clone();
      for (let j = leader; j !== joints[joint].parent; j = joints[j].parent)
        moved.sub(joints[j].position).applyQuaternion(q[j]).add(joints[j].position);
      const o = joints[joint].position;
      q[joint].setFromUnitVectors(point.clone().sub(o).normalize(), moved.sub(o).normalize());
    }
    fix?.(q);
    for (const j of joints) if (j.ease) q[j.index].slerpQuaternions(IDENTITY, q[j.ease.of], j.ease.share);
    for (const j of joints) if (j.keeps !== undefined) q[j.index].copy(this.#between(j.parent, j.keeps));
    return q;
  }

  #rhythm(a, rotation) {
    const { from, share, limit } = this.rule;
    const r = (d) => clamp((d - from) * share, 0, limit);
    const dir = _v.copy(a.bone).applyQuaternion(rotation);
    return r(Math.acos(clamp(a.bone.dot(dir), -1, 1)) * DEG) - 2 * r(Math.asin(clamp(-dir.z, 0, 1)) * DEG);
  }

  #between(a, b) {
    const { q, joints } = this, out = new THREE.Quaternion(), down = [];
    while (a !== b) {
      if (a > b) { out.multiply(_q.copy(q[a]).invert()); a = joints[a].parent; }
      else { down.push(b); b = joints[b].parent; }
    }
    for (const j of down.reverse()) out.multiply(q[j]);
    return out;
  }
}
