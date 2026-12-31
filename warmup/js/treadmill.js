// A treadmill under the runner. The top of the belt is at height 0, where the feet land, so the floor sits lower.
import * as THREE from 'three';

export const FLOOR = -0.17;                       // height of the gym floor
export const BELT = { min: 7.5, max: 20, step: .1 }; // km/h
const LOOP = 1.5;                                 // metres of belt before its pattern repeats

export class Treadmill {
  constructor() {
    this.root = new THREE.Group(); this.root.visible = false;
    const body = new THREE.MeshStandardMaterial({ color: '#e8ecec', roughness: .55 }), dark = new THREE.MeshStandardMaterial({ color: '#1b2a34', roughness: .5 });
    const add = (geometry, material, x, y, z, rx = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; this.root.add(m); return m; };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#26333c'; g.fillRect(0, 0, 128, 512);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.22)'; g.fillRect(rnd() * 128, rnd() * 512, 1.5, 3); }
    g.fillStyle = '#dfe8ea'; g.fillRect(0, 0, 128, 9); g.fillRect(56, 250, 16, 34); // marks that show the belt moving
    this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace; this.map.wrapT = THREE.RepeatWrapping; this.map.anisotropy = 8;
    const length = 1.8; this.map.repeat.y = length / LOOP;
    const belt = add(new THREE.PlaneGeometry(.56, length), new THREE.MeshStandardMaterial({ map: this.map, roughness: .9 }), 0, .001, -.08, -Math.PI / 2); belt.castShadow = false;

    add(box(.56, .1, length), dark, 0, -.055, -.08);
    for (const x of [-.36, .36]) {
      add(box(.15, .15, 2), body, x, -.07, -.03);
      add(box(.06, 1.3, .09), body, x + Math.sign(x) * .05, .5, .93, .1);
      add(box(.045, .045, .5), dark, x + Math.sign(x) * .05, .93, .74);
    }
    add(box(.86, .2, .26), body, 0, -.06, .95);
    add(box(.86, .3, .06), body, 0, 1.2, 1.0, .45);
    // the display, facing the runner
    const s = this.screen = document.createElement('canvas'); s.width = 512; s.height = 160;
    this.face = new THREE.CanvasTexture(s); this.face.colorSpace = THREE.SRGBColorSpace;
    const show = add(new THREE.PlaneGeometry(.62, .2), new THREE.MeshBasicMaterial({ map: this.face, toneMapped: false }), 0, 1.215, .967);
    show.rotation.set(.45, Math.PI, 0); show.castShadow = false;
    this.text = '';
  }

  /** metres run, and the speed on the display */
  update(metres, kmh, on) {
    this.map.offset.y = -(metres / LOOP) % 1;
    const text = on ? kmh.toFixed(1) : '0.0'; if (text === this.text) return; this.text = text;
    const g = this.screen.getContext('2d'); g.fillStyle = '#12222d'; g.fillRect(0, 0, 512, 160);
    g.fillStyle = '#ff7a4d'; g.font = '800 128px Archivo, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillText(text, 320, 86);
    g.fillStyle = '#dfe8ea'; g.font = '600 48px Archivo, sans-serif'; g.textAlign = 'left'; g.fillText('km/h', 344, 104); this.face.needsUpdate = true;
  }
}
