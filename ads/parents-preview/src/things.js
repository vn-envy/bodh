import { THREE, RoundedBoxGeometry, paint } from './engine.js';
import GLYPHS from '../data/glyphs.json'; import EL from '../data/elephant.json';
export const C = { whole: '#8fa6b8', tray: '#f6e3c3', pick: '#ffcf33', mark: '#bd3e66', d2: '#e2718f', d3: '#9aac57', d4: '#f0995c', d5: '#57aea3', d6: '#6fc0dc', d8: '#a48bcb', d10: '#6d9bd8', d12: '#cf8a5b', ink: '#33292f', paper: '#fdf7ec', cream: '#fff6e2' };
/* movement */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const mix = (a, b, k) => a + (b - a) * k;
export const mix3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }; export const ease5 = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
/** 0 to 1 with a springy landing; t in seconds since the start. */
export const spring = (t, speed = 11, damp = 0.42) => { if (t <= 0) return 0; const w = speed * Math.sqrt(1 - damp * damp); return 1 - Math.exp(-damp * speed * t) * (Math.cos(w * t) + (damp * speed / w) * Math.sin(w * t)); };
/** Falls from height h, lands at time `at` and hops a little. Height above the resting place. */
export const drop = (t, at, h = 14, g = 90) => { const f = Math.sqrt((2 * h) / g); if (t < at) { const k = t - (at - f); return k < 0 ? h : h - (g * k * k) / 2; } let v = g * f * 0.26, k = t - at; for (let i = 0; i < 3; i += 1) { const d = (2 * v) / g; if (k < d) return v * k - (g * k * k) / 2; k -= d; v *= 0.3; } return 0; };
/** Squash when landing at `at`. */
export const squash = (t, at, a = 0.16) => { const k = t - at; return k < 0 ? 0 : a * Math.exp(-k * 9) * Math.cos(k * 26); };
/* pictures drawn in the browser, so every script is shaped correctly */
export function picture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.premultiplyAlpha = false; return t; }
export const FACE = '"Baloo 2","Baloo Tammudu 2",sans-serif';
export function writeOn(g, text, x, y, size, color = C.ink, weight = 800) { // "1/4" is written as a stacked fraction
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = /^(\d+)\/(\d+)$/.exec(text);
  if (!m) { g.font = `${weight} ${size}px ${FACE}`; g.fillText(text, x, y + size * 0.33); return; }
  g.font = `${weight} ${size * 0.62}px ${FACE}`; g.fillText(m[1], x, y - size * 0.10); g.fillText(m[2], x, y + size * 0.53); g.fillRect(x - size * 0.24, y - size * 0.005, size * 0.48, size * 0.06);
}
const boxes = new Map();
export function box(w, h, d, look = {}, r = 0.16) {
  r = Math.min(r, w * 0.45, h * 0.45, d * 0.45); const k = [w, h, d, r].join(); if (!boxes.has(k)) boxes.set(k, new RoundedBoxGeometry(w, h, d, 4, r));
  const m = new THREE.Mesh(boxes.get(k), paint({ gloss: 0.4, ...look })); m.layers.enable(1); return m;
}
/** A label laid just above a face. */
export function decal(w, h, texture, look = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint({ color: '#000', map: texture, gloss: 0, ...look })); const u = m.material; u.fragmentShader = u.fragmentShader.replace('vec3 base=color;', 'vec3 base=color; if(hasMap>.5&&texture2D(map,vUv).a<.4)discard;'); return m; }
const labels = new Map(); const labelMap = (text, w, h, size, color) => { const k = [text, w, h, size, color].join('|'); if (!labels.has(k)) labels.set(k, picture(Math.round(w * 90), Math.round(h * 90), (g, x, y) => writeOn(g, text, x / 2, y / 2, size * 90, color))); return labels.get(k); };
/** A toy block; `top` and `front` are words printed on it. */
export function block(w, h, d, color, { top, front, size = 1.5, ink = C.ink, gloss, r } = {}) {
  const b = new THREE.Group(); b.add(box(w, h, d, { color, gloss }, r));
  if (top) { const p = decal(w * 0.92, d * 0.92, labelMap(top, w * 0.92, d * 0.92, size, ink)); p.rotation.x = -Math.PI / 2; p.position.y = h / 2 + 0.012; b.add(p); }
  if (front) { const p = decal(w * 0.94, h * 0.96, labelMap(front, w * 0.94, h * 0.96, size, ink)); p.position.z = d / 2 + 0.012; b.add(p); }
  return b;
}
/* solid letters */
const lettersMade = new Map();
export function letters(word, { height = 3, deep = 0.7, color = C.ink, gloss = 0.5, bevel = 0.055, at = 'ground' } = {}) {
  const G = GLYPHS[word], key = [word, deep, bevel, height].join('|');
  if (!lettersMade.has(key)) {
    const all = G.glyphs.map((cmds) => { const p = new THREE.ShapePath(); for (const [k, ...a] of cmds) { if (k === 'M') p.moveTo(a[0], a[1]); else if (k === 'L') p.lineTo(a[0], a[1]); else if (k === 'Q') p.quadraticCurveTo(...a); else if (k === 'C') p.bezierCurveTo(...a); } return new THREE.ExtrudeGeometry(p.toShapes(false), { depth: deep / height, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.45, bevelOffset: -bevel * 0.1, bevelSegments: 4, curveSegments: 10 }); });
    lettersMade.set(key, all);
  }
  const g = new THREE.Group(), m = paint({ color, gloss }); g.inner = new THREE.Group(); g.add(g.inner);
  for (const geo of lettersMade.get(key)) { const x = new THREE.Mesh(geo, m); x.layers.enable(1); g.inner.add(x); }
  const bb = new THREE.Box3(); for (const geo of lettersMade.get(key)) { geo.computeBoundingBox(); bb.union(geo.boundingBox); } g.tall = (bb.max.y - bb.min.y) * height;
  g.inner.position.set((-(bb.min.x + bb.max.x) / 2) * height, -(at === 'ground' ? bb.min.y : (bb.min.y + bb.max.y) / 2) * height, -deep / 2); g.inner.scale.setScalar(height); g.width = (bb.max.x - bb.min.x) * height; g.mat = m; return g;
}
/** 1 over 4, standing up. Origin at the middle of its line. */
export function standingFraction(a, b, { height = 2.4, deep = 0.7, color } = {}) {
  const g = new THREE.Group(), t = letters(a, { height, deep, color, at: 'centre' }), u = letters(b, { height, deep, color, at: 'centre' }), line = height * 0.115, gap = height * 0.1; g.swing = line / 2 + gap + t.tall / 2; t.position.y = g.swing; u.position.y = -g.swing;
  const bar = box(height * 0.86, line, deep, { color, gloss: 0.5 }, 0.1); g.add(t, u, bar); g.top = t; g.bottom = u; g.bar = bar; g.tall = g.swing * 2 + t.tall; return g;
}
/* the elephant */
const un = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i += 1) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const made = {}; const clay = (n) => { if (!made[n]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(un(EL[n].p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(un(EL[n].n, Float32Array), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(EL[n].p.length), 2)); g.setIndex(new THREE.BufferAttribute(un(EL[n].i, Uint32Array), 1)); made[n] = g; } return made[n]; };
export function elephant() {
  const SKIN = '#6d78ab', E = new THREE.Group(), skin = paint({ color: SKIN, gloss: 0.22, rim: 0.12 }), orange = paint({ color: '#f58a55', gloss: 0.2 }), nail = paint({ color: '#f3d9ab', gloss: 0.5 }), dark = paint({ color: '#1b2433', gloss: 0.95 }), white = paint({ color: '#fffdf6', gloss: 0.8 }), brow = paint({ color: '#2f3757', gloss: 0.2 });
  const mesh = (g, m, shadow = true) => { const x = new THREE.Mesh(g, m); if (shadow) x.layers.enable(1); return x; };
  const all = new THREE.Group(); E.add(all); all.add(mesh(clay('body'), skin)); const ball = new THREE.SphereGeometry(1, 28, 20);
  const nails = (g, y, z) => [-0.27, 0, 0.27].forEach((x) => { const n = mesh(ball, nail); n.scale.set(0.125, 0.15, 0.07); n.position.set(x, y, z - Math.abs(x) * 0.28); n.rotation.y = x * 1.5; g.add(n); });
  for (const s of [-1, 1]) { const f = new THREE.Group(); f.position.set(s * 0.72, 0, -0.73); nails(f, 0.18, 0.5); all.add(f); }
  E.legs = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.66, 1.62, 0.42); g.add(mesh(clay('leg'), skin)); nails(g, -1.45, 0.545); all.add(g); return g; });
  const H = (E.head = new THREE.Group()); H.position.set(0, 3.3, 0.3); all.add(H); H.add(mesh(clay('head'), skin));
  E.ears = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.95, 0.28, -0.12); const e = new THREE.Group(); e.scale.x = s; const m1 = mesh(clay('ear'), skin.clone()), m2 = mesh(clay('earin'), orange.clone()); m1.material.uniforms = skin.uniforms; m2.material.uniforms = orange.uniforms; m1.material.side = m2.material.side = THREE.DoubleSide; e.add(m1, m2); g.add(e); H.add(g); return g; });
  E.eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.5, 0.2, 0.86); g.rotation.set(-0.12, s * 0.42, 0); const w = mesh(ball, white, false), d = mesh(ball, dark, false), l = mesh(ball, paint({ color: '#ffffff', glow: 1 }), false); w.scale.set(0.2, 0.245, 0.12); d.scale.set(0.135, 0.175, 0.08); d.position.z = 0.065; l.scale.setScalar(0.042); l.position.set(0.045, 0.075, 0.143); g.add(w, d, l); g.pupil = d; g.light = l; H.add(g); return g; });
  E.brows = [-1, 1].map((s) => { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.16, -0.02, 0), new THREE.Vector3(0, 0.1, 0.03), new THREE.Vector3(0.16, -0.02, 0)); const b = mesh(new THREE.TubeGeometry(c, 14, 0.035, 8), brow, false); b.position.set(s * 0.47, 0.57, 0.86); b.rotation.set(-0.45, s * 0.4, -s * 0.12); H.add(b); return b; });
  const smile = new THREE.CubicBezierCurve3(new THREE.Vector3(-0.72, -0.3, 0.83), new THREE.Vector3(-0.66, -0.56, 0.99), new THREE.Vector3(-0.42, -0.72, 1.04), new THREE.Vector3(-0.2, -0.74, 1.02));
  for (const s of [-1, 1]) { const m = mesh(new THREE.TubeGeometry(smile, 20, 0.028, 8), brow, false); m.scale.x = s; if (s < 0) m.material = Object.assign(brow.clone(), { side: THREE.DoubleSide, uniforms: brow.uniforms }); H.add(m); }
  // the trunk is rebuilt for each pose
  const SEG = 44, RING = 22, tg = new THREE.BufferGeometry(), tp = new Float32Array((SEG + 2) * (RING + 1) * 3), tn = new Float32Array(tp.length), ti = [];
  for (let i = 0; i <= SEG; i += 1) for (let j = 0; j < RING; j += 1) { const a = i * (RING + 1) + j, b = a + RING + 1; ti.push(a, a + 1, b, b, a + 1, b + 1); }
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('normal', new THREE.BufferAttribute(tn, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((tp.length / 3) * 2), 2)); tg.setIndex(ti); const tm = Object.assign(skin.clone(), { side: THREE.DoubleSide, uniforms: skin.uniforms }); const trunk = mesh(tg, tm); trunk.frustumCulled = false; H.add(trunk);
  E.trunk = (pts) => { const c = new THREE.CatmullRomCurve3([[0, -0.12, 0.75], [0, -0.17, 1.2], ...pts].map((p) => new THREE.Vector3(...p)), false, 'centripetal'); let n = new THREE.Vector3(1, 0, 0), q = 0;
    for (let i = 0; i <= SEG + 1; i += 1) { const u = Math.min(1, i / SEG), p = c.getPointAt(u), T = c.getTangentAt(u); n.addScaledVector(T, -n.dot(T)).normalize(); const b = new THREE.Vector3().crossVectors(T, n); let r = mix(0.4, 0.17, Math.pow(u, 0.8)) + 0.16 * Math.exp(-u * 14); r *= 1 - 0.035 * Math.pow(Math.max(0, Math.sin(u * 62)), 3) * (u > 0.12 && u < 0.72 ? 1 : 0); if (u > 0.93) r *= mix(1, 1.12, (u - 0.93) / 0.07); if (i === SEG + 1) r = 0.02;
      for (let j = 0; j <= RING; j += 1, q += 3) { const a = (j / RING) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); tn[q] = n.x * x + b.x * y; tn[q + 1] = n.y * x + b.y * y; tn[q + 2] = n.z * x + b.z * y; tp[q] = p.x + tn[q] * r; tp[q + 1] = p.y + tn[q + 1] * r; tp[q + 2] = p.z + tn[q + 2] * r; } }
    tg.attributes.position.needsUpdate = tg.attributes.normal.needsUpdate = true; };
  /** Everything about a pose in one call; every field may move over time. */
  E.pose = ({ t = 0, trunk: k = TRUNK.curl, turn = 0, nod = 0, tilt = 0, legL = 0, legR = 0, legLside = 0, gaze = [0, 0], joy = 0, ears = 0.12, lift = 0, lean = 0 } = {}) => {
    const breath = Math.sin(t * 2.1) * 0.012; all.scale.set(1 - breath * 0.5, 1 + breath, 1 - breath * 0.5); all.position.y = lift; all.rotation.x = lean; H.rotation.set(nod + Math.sin(t * 1.3) * 0.015, turn, tilt); E.legs[0].rotation.set(-legL, 0, -legLside); E.legs[1].rotation.set(-legR, 0, 0);
    E.ears.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.y = -s * (0.32 + ears * Math.sin(t * 3.1 + 0.3) - joy * 0.28); g.rotation.z = s * joy * 0.12; });
    const ph = (t + 0.7) % 3.4, bl = ph < 0.16 ? Math.abs(ph - 0.08) / 0.08 : 1; E.eyes.forEach((g) => { g.scale.y = Math.max(0.08, bl); g.pupil.position.x = gaze[0] * 0.055; g.pupil.position.y = gaze[1] * 0.055; g.light.position.x = 0.045 + gaze[0] * 0.05; g.light.position.y = 0.075 + gaze[1] * 0.05; }); E.brows.forEach((b) => { b.position.y = 0.57 + joy * 0.07; }); E.trunk(k); };
  E.pose(); return E;
}
export const TRUNK = {
  curl: [[0.12, -0.5, 1.72], [0.42, -0.86, 2.0], [0.86, -0.86, 2.06], [1.12, -0.52, 2.02], [1.0, -0.26, 1.98]],
  up: [[0.18, -0.34, 1.85], [0.5, -0.2, 2.3], [0.78, 0.4, 2.42], [0.84, 1.05, 2.25], [0.66, 1.42, 2.15]],
  down: [[0, -0.55, 1.62], [0.02, -1.1, 1.78], [0.03, -1.65, 1.8], [0.02, -2.05, 1.95], [0, -2.2, 2.2]],
  reach: [[0, -0.5, 1.8], [0, -0.95, 2.35], [0, -1.4, 2.85], [0, -1.85, 3.2], [0, -2.1, 3.6]],
};
export const between = (a, b, k) => a.map((p, i) => mix3(p, b[i], k));
export const floor = () => { const f = new THREE.Mesh(new THREE.CircleGeometry(170, 64), paint({ color: '#ffffff', gloss: 0.02, floorish: 1 })); f.rotation.x = -Math.PI / 2; return f; };
/** A clear glass or jug: thin bright shell with drink inside. r1 bottom, r2 top. */
export function vessel(r1, r2, h, drink, { handle = false } = {}) {
  const g = new THREE.Group(); const pts = []; const W = 0.05; pts.push([0.001, 0.02], [r1, 0.02], [r1 + 0.03, 0.08]); for (let i = 1; i <= 10; i += 1) pts.push([mix(r1, r2, i / 10) + 0.03, 0.08 + (h - 0.08) * (i / 10)]); pts.push([r2 - W, h]); for (let i = 9; i >= 0; i -= 1) pts.push([mix(r1, r2, i / 10) - W, 0.12 + (h - 0.12) * (i / 10)]);
  const shell = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40), paint({ color: '#e6f4f7', gloss: 1, alpha: 0.3, rim: 1.0, side: THREE.DoubleSide })); shell.renderOrder = 5; g.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r2 - 0.01, 0.045, 10, 44), paint({ color: '#e9f6fa', gloss: 1, alpha: 0.75, rim: 0.8 })); rim.rotation.x = Math.PI / 2; rim.position.y = h; rim.renderOrder = 6; g.add(rim);
  const m = paint({ color: drink, gloss: 0.45 }); const liquid = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), m); liquid.layers.enable(1); g.add(liquid); const foam = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12, 0, 6.3, 0, 1.571), paint({ color: '#fffaf0', gloss: 0.3 })); g.add(foam); const pos = liquid.geometry.attributes.position, base = pos.array.slice();
  if (handle) { const c = new THREE.CatmullRomCurve3([[r2 * 0.94, h * 0.84, 0], [r2 + 0.62, h * 0.8, 0], [r2 + 0.72, h * 0.45, 0], [mix(r1, r2, 0.2) + 0.02, h * 0.22, 0]].map((p) => new THREE.Vector3(...p))); const hd = new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.1, 10), paint({ color: '#d9edf3', gloss: 1, alpha: 0.6, rim: 0.8 })); hd.renderOrder = 6; g.add(hd); }
  g.fill = (k) => { k = clamp(k); liquid.visible = foam.visible = k > 0.012; const top = 0.13 + (h * 0.86 - 0.13) * k, rt = mix(r1, r2, top / h) - 0.065, rb = r1 - 0.05; for (let i = 0; i < pos.count; i += 1) { const y = base[i * 3 + 1] > 0; const r = y ? rt : rb; pos.array[i * 3] = base[i * 3] * r; pos.array[i * 3 + 2] = base[i * 3 + 2] * r; pos.array[i * 3 + 1] = y ? top : 0.13; } pos.needsUpdate = true; foam.position.y = top - 0.01; foam.scale.set(rt * 0.99, 0.07, rt * 0.99); }; g.fill(1); return g;
}
