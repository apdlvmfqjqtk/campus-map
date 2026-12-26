import * as T from '../vendor/three.module.min.js';
import { distance, between } from './paths.js';
import { createRelief } from './relief.js';
import { terrain, randomSource } from './terrain.js';
import { landmark, pavilion } from './landmarks.js';
import { elevations, windowRuns, elevationMap, lettering } from './facades.js';

const cube = new T.BoxGeometry().toNonIndexed();
const round = new T.CylinderGeometry(1, 1, 1, 24).toNonIndexed();
const sphere = new T.DodecahedronGeometry(1, 0);
const cone = new T.ConeGeometry(1, 1, 8).toNonIndexed();
const color = new T.Color();
const stem = new T.CylinderGeometry(0.66, 1, 1, 6);
// A shared crown with irregular edges and small sprays catching the light.
// Only entrance plantings use this geometry. The distant woods stay simple.
function foliage() {
  const rng = randomSource(390);
  const base = new T.IcosahedronGeometry(1, 1);
  const v = base.attributes.position;
  const pos = [], colors = [];
  function vertex(p, tone) {
    pos.push(p.x, p.y, p.z);
    colors.push(tone, tone, tone);
  }
  for (let i = 0; i < v.count; i += 3) {
    const a = new T.Vector3().fromBufferAttribute(v, i);
    const b = new T.Vector3().fromBufferAttribute(v, i + 1);
    const c = new T.Vector3().fromBufferAttribute(v, i + 2);
    const mid = a.clone().add(b).add(c).normalize();
    const light = 0.72 + mid.y * 0.37;
    for (const p of [a, b, c])
      vertex(p.clone().multiplyScalar(0.87 + 0.12 * Math.sin(p.x * 34 + p.y * 21 + p.z * 19)), light);
    const u = b.clone().sub(a), w = c.clone().sub(a);
    for (let j = 0; j < 3; j++) {
      const q = mid.clone().multiplyScalar(0.89 + rng() * 0.21)
        .addScaledVector(u, rng() - 0.54).addScaledVector(w, rng() - 0.56);
      const tone = light * (0.51 + rng() * 1.47);
      vertex(q.clone().addScaledVector(u, -0.44), tone * 0.76);
      vertex(q.clone().addScaledVector(u, 0.46), tone);
      vertex(q.clone().addScaledVector(mid, 0.14).addScaledVector(w, 0.58), tone * 1.27);
    }
  }
  base.dispose();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
const leaves = foliage();

// Bake small architectural details into a single mesh per landmark.
class Parts {
  pos = [];
  colors = [];
  signs = [];
  sign(info) {
    this.signs.push(info);
  }
  solid(geo, col, x, y, z, w, h, d, angle = 0) {
    const arr = geo.attributes.position.array,
      c = Math.cos(angle),
      s = Math.sin(angle);
    color.set(col);
    for (let i = 0; i < arr.length; i += 3) {
      this.pos.push(
        x + arr[i] * w * c - arr[i + 2] * d * s,
        y + arr[i + 1] * h,
        z + arr[i] * w * s + arr[i + 2] * d * c
      );
      this.colors.push(color.r, color.g, color.b);
    }
  }
  box(...args) {
    this.solid(cube, ...args);
  }
  cylinder(col, x, y, z, r, h) {
    this.solid(round, col, x, y, z, r, h, r);
  }
  shrub(col, x, y, z, r, h) {
    this.solid(sphere, col, x, y, z, r, h, r);
  }
  face(col, ...points) {
    color.set(col);
    for (const p of points) {
      this.pos.push(...p);
      this.colors.push(color.r, color.g, color.b);
    }
  }
  mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

const facades = {
  classic: ['#fff5e1', '#52829a'],
  stone: ['#eee9db', '#58849a'],
  brick: ['#c67c66', '#466983'],
  hall: ['#be6a56', '#47738e'],
  dorm: ['#d8a28b', '#567a90'],
  tower: ['#faf5ea', '#537890'],
  concert: ['#f8e9d7', '#49809f'],
  hospital: ['#f7faf7', '#408f92'],
  gym: ['#e9ece7', '#5087a5'],
};
function facade(style) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d'),
    [wall, glass] = facades[style];
  function rect(fill, ...p) {
    ctx.fillStyle = fill;
    ctx.fillRect(...p);
  }
  const modern = ['concert', 'gym', 'hospital'].includes(style);
  const masonry = ['brick', 'hall', 'dorm'].includes(style);
  rect(wall, 0, 0, 256, 128);
  if (masonry)
    for (let j = 0; j < 128; j += 5) {
      rect('#8c49341a', 0, j, 256, 1);
      for (let i = (j % 2) * 8; i < 256; i += 16) rect('#8c493419', i, j, 1, 5);
    }
  for (let i = 0; i < 2; i++) {
    const x = 128 * i + (modern ? 3 : 19),
      w = modern ? 122 : 90;
    if (!masonry && !modern) rect('#ceccc3', 128 * i, 0, 2, 128);
    rect('#493c36a4', x - 2, 21, w + 4, 81);
    rect('#eceddf', x, 24, w, 78);
    rect('#294658', x + 4, 27, w - 8, 70);
    const grad = ctx.createLinearGradient(0, 30, 0, 95);
    grad.addColorStop(0, glass);
    grad.addColorStop(0.98, i ? '#95c8d6' : '#87b8cb');
    rect(grad, x + 6, 31, w - 12, 62);
    rect('#fcfbf4', x + w / 2 - 2, 26, 4, 70);
    rect('#c9d4d1', x + 3, 48, w - 6, 3);
    rect('#82584633', x - 4, 102, w + 8, 6);
    rect('#fffdf4', x - 5, 97, w + 10, 5);
  }
  rect('#63564535', 0, 0, 256, 5);
  if (!masonry) rect('#ffffff', 0, 122, 256, 6);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function structure(p, parts, texture, rng) {
  const { style, levels } = p,
    [x, z] = p.pos;
  const h = levels * (style === 'tower' ? 1.48 : 1.95) + (style === 'gym' ? 4 : style === 'concert' ? 3 : 0);
  const glocal = p.id.startsWith('c');
  const elevation = elevations[p.id];
  // The circular terraces are lower than the main block. Keep the full footprint for plans.
  const outline =
    p.id === 'c4'
      ? [p.outline[3], p.outline[4], p.outline[5], [55.55, 29.76], p.outline[16], p.outline[17]]
      : p.outline;
  const coords = [],
    uv = [];
  const contour = outline.map(([a, b]) => new T.Vector2(a, b));
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(contour, [])) {
    parts.face(
      style === 'hospital' ? '#b8d9d2' : ['c1', 'c2', 'c5', 'c6'].includes(p.id) ? '#8bb49d' : '#c8cfd0',
      ...[a, b, c].map((i) => [outline[i][0], h, outline[i][1]])
    );
  }
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length],
      len = distance(a, b);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]),
      [u, v] = between(a, b, 0.5);
    // Short end walls have one narrow window, not a stretched copy of a bay.
    const narrow = (p.id === 'c28' && len < 8.5) || (p.id === 'c9' && (i === 0 || i === 3)) ||
      (p.id === 'c14' && (i === 1 || i === 5));
    const bays = windowRuns[p.id]?.[i] ?? Math.round(len / (elevation?.[3] ?? 1.78));
    const w = Math.max(1, bays) / (elevation ? 1 : 2), rows = elevation ? 1 : levels;
    const A = [a[0], 0, a[1]],
      B = [b[0], 0, b[1]],
      C = [b[0], h, b[1]],
      D = [a[0], h, a[1]];
    if (narrow) {
      const offsets = p.id === 'c14' ? [0.18, 0.82] : [0.5];
      const half = Math.min(0.45, (p.id === 'c14' ? 0.28 : 0.91) / len);
      const strip = (t1, t2, left, right) => {
        const [x1, z1] = between(a, b, t1), [x2, z2] = between(a, b, t2);
        coords.push(x1,0,z1, x2,0,z2, x2,h,z2, x1,0,z1, x2,h,z2, x1,h,z1);
        uv.push(left,0, right,0, right,1, left,0, right,1, left,1);
      };
      let last = 0;
      for (const center of offsets) {
        strip(last, center - half, 0.012, 0.135);
        strip(center - half, center + half, 0, 1);
        last = center + half;
      }
      strip(last, 1, 0.865, 0.988);
    } else {
      coords.push(...A, ...B, ...C, ...A, ...C, ...D);
      uv.push(0, 0, w, 0, w, rows, 0, 0, w, rows, 0, rows);
    }
    if (elevation && ['brick', 'dorm', 'hall'].includes(style)) {
      const cap = ['c9', 'c10'].includes(p.id) ? '#48454a' : '#71635b';
      parts.box('#aaa59e', u, 0.14, v, len + 0.14, 0.28, 0.2, ang);
      parts.box(elevation[0], u, h + 0.08, v, len + 0.1, 0.24, 0.24, ang);
      parts.box(cap, u, h + 0.22, v, len + 0.24, 0.1, 0.36, ang);
      continue;
    }
    parts.box('#a8a9a3', u, 0.26, v, len + 0.14, 0.5, 0.24, ang);
    parts.box('#faf7e9', u, h + 0.13, v, len + 0.22, 0.46, 0.36, ang);
    parts.box('#efeddd', u, h - 0.29, v, len + 0.32, 0.17, 0.44, ang);
    if (['classic', 'stone', 'hospital', 'hall'].includes(style))
      parts.box('#fff9ed', u, 2.02, v, len + 0.28, 0.17, 0.4, ang);
    if (!elevation && len > 9) {
      for (let j = 1; j < len / 6; j++) {
        const [a1, b1] = between(a, b, j / Math.ceil(len / 6));
        parts.box(
          ['brick', 'dorm', 'hall'].includes(style) ? '#ba7160' : '#f9f4e8',
          a1,
          h / 2,
          b1,
          0.26,
          h,
          0.39,
          ang
        );
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const walls = new T.Mesh(geo, new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide }));
  walls.castShadow = walls.receiveShadow = true;
  if (!glocal) {
    const [u, v] = p.door;
    let best = Infinity,
      base,
      angle;
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i],
        b = outline[(i + 1) % outline.length],
        len = distance(a, b);
      const t = Math.max(
        0.13,
        Math.min(0.87, ((u - a[0]) * (b[0] - a[0]) + (v - a[1]) * (b[1] - a[1])) / len ** 2)
      );
      const q = between(a, b, t);
      if (distance(p.door, q) < best && len > 4) {
        best = distance(p.door, q);
        base = q;
        angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      }
    }
    if (base) {
      const [a, b] = base;
      parts.box('#45708a', a, 1.15, b, 4.6, 2.3, 1, angle);
      parts.box('#fdf9ea', a, 2.45, b, 6, 0.4, 3.6, angle);
      parts.box('#e6e4dc', a, 0.21, b, 6, 0.36, 3.5, angle);
      parts.box('#f2efe7', a, 0.12, b, 6.4, 0.22, 4.3, angle);
      for (const i of [-2.55, 2.55])
        for (const j of [-1.35, 1.35])
          parts.cylinder(
            '#fbf7ea',
            a + i * Math.cos(angle) - j * Math.sin(angle),
            1.3,
            b + i * Math.sin(angle) + j * Math.cos(angle),
            0.16,
            2.25
          );
    }
  }
  if (glocal) landmark(p, parts, h);
  else if (style === 'classic') {
    const a = z - 1.1,
      b = z + 4.9;
    parts.box('#fff9ea', x, h + 0.16, z, 10.6, 1.55, 8.8, -0.02);
    for (const end of [a - 3.4, b]) {
      parts.face('#fff6e5', [x - 5.6, h + 0.6, end], [x + 5.6, h + 0.6, end], [x, h + 4.5, end]);
      parts.box('#507895', x, h + 1.8, end, 1.4, 1.9, 0.32);
    }
    for (const side of [-1, 1]) {
      const left = x + side * 6.55;
      const A = [left, h + 0.45, a - 4],
        B = [left, h + 0.45, b + 0.4],
        C = [x, h + 4.8, b + 0.4],
        D = [x, h + 4.8, a - 4];
      parts.face('#a85244', A, B, C, A, C, D);
      for (let i = 0; i < 3; i++)
        parts.box('#fff6e0', x + side * (6 + i * 3.5), h / 2, z + 3.6 - i * side * 0.16, 0.54, h, 1.75);
    }
    for (const s of [-1, 1]) {
      parts.box('#f5efdf', x + 5.7 * s, h * 0.51, z + 4, 0.9, h, 2.4);
      parts.box('#f9f4e8', x + 5.7 * s, h - 0.1, z + 4, 1.4, 0.48, 2.8);
    }
  } else {
    // Mechanical rooms, roof vents, and skylights follow the longest wing.
    let edge,
      longest = 0;
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i],
        b = outline[(i + 1) % outline.length];
      if (distance(a, b) > longest) {
        edge = [a, b];
        longest = distance(a, b);
      }
    }
    const [a, b] = edge;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const normal = Math.sign((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) || 1;
    for (let i = 0; i < Math.max(1, Math.floor(longest / 8)); i++) {
      const [m, n] = between(a, b, (i + 0.6) / Math.max(1, Math.floor(longest / 8)));
      const u = m - 3 * Math.sin(angle) * normal,
        v = n + 3 * Math.cos(angle) * normal;
      if (!i) {
        parts.box('#eeeae0', u, h + 0.82, v, 4.25, 1.65, 3.1, angle);
        parts.box('#fcf9ef', u, h + 1.7, v, 4.58, 0.19, 3.36, angle);
      } else if (i % 2) {
        for (let j = -1; j <= 1; j++) {
          const k = u + 1.45 * j * Math.cos(angle),
            l = v + 1.45 * j * Math.sin(angle);
          parts.box('#f0f2f1', k, h + 0.35, l, 1.18, 0.65, 1.22, angle);
          parts.cylinder('#9baeb5', k, h + 0.69, l, 0.39, 0.06);
        }
      } else if (rng() > 0.15) parts.box('#8098a6', u, h + 0.26, v, 5, 0.48, 2, angle);
    }
  }
  return { walls, h };
}

function outdoor(p, parts) {
  const [x, z] = p.pos;
  switch (p.style) {
    case 'gate':
      for (const side of [-1, 1]) {
        const pts = Array.from({ length: 33 }, (_, i) => {
          const t = (i * Math.PI) / 32,
            dx = 6 * Math.cos(t);
          return new T.Vector3(
            x + dx * 0.925 + side * (1.7 - Math.sin(t) * 2),
            8 * Math.sin(t),
            z - dx * 0.4 + side * (1.6 - Math.sin(t) * 2)
          );
        });
        const arc = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.48, 8).toNonIndexed();
        parts.solid(arc, side < 0 ? '#068fc3' : '#f1d232', 0, 0, 0, 1, 1, 1);
        arc.dispose();
      }
      parts.box('#fffbf0', 22, 1.3, 87, 4.3, 2.6, 3, -0.41);
      parts.box('#6e8693', 22, 2.7, 87, 5, 0.32, 3.7, -0.41);
      return 8;
    case 'entry':
      for (const i of [-1, 1]) parts.box('#aa8877', x + i * 3.2, 1.35, z + i * 2, 1, 2.7, 1);
      return 3;
    case 'bus':
      parts.box('#60a0b8', x, 1, z, 10, 2, 0.4);
      parts.box('#f8f9f5', x, 2.2, z, 11, 0.35, 2);
      parts.box('#fff7e7', x, 0.85, z - 2, 5, 1.7, 1.35);
      parts.box('#448298', x, 1, z - 2, 4.9, 0.68, 1.4);
      return 2.5;
    case 'fountain':
      parts.cylinder('#e5dfcd', x, 0.13, z, 3.2, 0.26);
      parts.cylinder('#65bfce', x, 0.26, z, 2.9, 0.1);
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10;
        const u = Math.sin(a),
          v = Math.cos(a);
        const jet = new T.TubeGeometry(
          new T.QuadraticBezierCurve3(
            new T.Vector3(2.5 * u, 0.33, 2.5 * v),
            new T.Vector3(2.31 * u, 4.3, 2.31 * v),
            new T.Vector3(u, 0.33, v)
          ),
          8,
          0.056,
          4,
          false
        ).toNonIndexed();
        parts.solid(jet, '#c6f2ff', x, 0, z, 1, 1, 1);
        jet.dispose();
      }
      parts.cylinder('#e1faff', x, 1.87, z, 0.27, 3.27);
      return 3.6;
    case 'monument':
      pavilion(parts, x, z);
      return 5.6;
    case 'stadium':
      parts.box('#e4e6df', x + 25, 1, z + 2, 5.4, 2, 42);
      parts.box('#fafaf5', x + 25, 3.1, z + 2, 5.8, 0.42, 43);
      for (let i = -18; i <= 22; i += 4) {
        parts.box('#abb9b7', x + 27, 2.4, z + i, 0.27, 1.2, 0.27);
      }
      for (const t of [-1, 1]) {
        for (const j of [-1, 1]) {
          parts.cylinder('#b2bbb9', x + 17 * t, 4, z + 21 * j, 0.11, 8);
          parts.box('#f8f7ee', x + 17 * t, 8, z + 21 * j, 2, 1, 0.46);
        }
      }
      return 1;
    case 'forum':
      for (let i = 0; i < 12; i++) {
        const a = (i - 5.5) * 0.19;
        for (const r of [3, 3.8, 4.6])
          parts.box(
            '#b9926c',
            x + r * Math.sin(a),
            (r - 2.3) * 0.24,
            z - r * Math.cos(a),
            r * 0.196,
            (r - 2.3) * 0.48,
            0.82,
            a
          );
      }
      return 1.2;
    case 'golf':
      for (const t of [-1, 1]) {
        for (let i = -5; i <= 5; i++)
          parts.box('#41765e', x + i * 3.42, 3.88, z + t * 6.1 - i * 0.205, 0.13, 7.76, 0.13);
        for (let j = 1; j <= 8; j++) parts.box('#509a75', x, j * 0.96, z + t * 6.1, 34.3, 0.072, 0.08, -0.06);
      }
      parts.box('#d9f1ea', x + 15.97, 2.13, z - 0.97, 3.32, 4.26, 12, -0.06);
      parts.box('#7ba79f', x + 15.97, 4.37, z - 0.97, 3.72, 0.29, 12.52, -0.06);
      return 7.8;
    default:
      return 0.35;
  }
}

function vegetation(trees, group, heightAt) {
  const rng = randomSource(275);
  const clusters = new Map();
  function add(geo, color, x, y, z, w, h, d, rotation) {
    if (!clusters.has(geo)) clusters.set(geo, []);
    clusters.get(geo).push([color, x, y, z, w, h, d, rotation]);
  }
  const greens = ['#76af62', '#89bc68', '#5a9e6a', '#a5c962', '#69aa66', '#91bf66', '#5f9f54', '#b3cf70'];
  function specimen(x, z, r, kind, h) {
    const ground = heightAt(x, z), pine = kind === 'pine', shrub = kind === 'bush';
    const needle = kind === 'spire';
    const palette = pine ? ['#2f5439', '#416842', '#547a3f', '#527336'] :
      needle ? (r > 0.8 ? ['#244832', '#427533', '#527f38', '#446c2c'] : ['#6b7426', '#949839', '#acaa45', '#56712c']) :
      shrub ? ['#354f2d', '#4c6c32', '#648338', '#738e47'] :
      ['#355b35', '#4d723c', '#638439', '#83a04a'];
    const point = (u, y, v) => new T.Vector3(x + u, ground + y, z + v);
    function branch(a, b, size) {
      const dir = b.clone().sub(a), mid = a.clone().lerp(b, 0.5);
      const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
      add(stem, pine ? '#624436' : '#4d4034', mid.x, mid.y, mid.z, size, dir.length(), size, rotation);
    }
    function crown(u, y, v, w, rise, shade) {
      add(leaves, palette[shade], x + u, ground + y, z + v, w, rise, w * 0.91);
    }
    if (shrub || needle) {
      crown(0, h * 0.44, 0, r * 0.88, h * 0.55, 0);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4, t = i / 7;
        const offset = r * (needle ? (1 - t) * 0.52 : 0.49);
        crown(offset * Math.cos(a), h * (0.3 + 0.41 * t), offset * Math.sin(a),
          r * (needle ? 0.66 - t * 0.29 : 0.57), h * 0.33, 1 + (i % 3));
      }
      return;
    }
    const trunk = r * 0.054;
    branch(point(0, -0.08, 0), point(0, h * 0.47, 0), trunk);
    branch(point(0, h * 0.46, 0), point(r * 0.09, h * 0.91, 0), trunk * 0.69);
    const start = rng() * Math.PI;
    for (let i = 0; i < 10; i++) {
      const angle = start + 2.4 * i, t = i / 10, a = Math.cos(angle), b = Math.sin(angle);
      const d = r * (0.69 + rng() * 0.18) * (1 - t * t * 0.91);
      const y = h * ((pine ? 0.54 : 0.61) + t * (pine ? 0.44 : 0.37) + rng() * 0.055);
      const elbow = point(a * d * 0.56, y - 0.105 * h, b * d * 0.56);
      branch(point(0, y - h * 0.26, 0), elbow, trunk * 0.57);
      branch(elbow, point(a * d, y, b * d), trunk * 0.34);
      const width = r * (pine ? 0.37 : 0.43), dy = width * (pine ? 0.36 : 0.87);
      crown(a * d, y, b * d, width, dy, i % 3);
      for (const s of [-1, 1])
        crown(a * d + b * width * s * 0.63, y + dy * 0.48, b * d - a * width * s * 0.63,
          width * 0.64, dy * 0.83, 1 + Math.floor(rng() * 3));
    }
  }
  for (const [x, z, r, avenue, height] of trees) {
    if (height) {
      specimen(x, z, r, avenue, height);
      continue;
    }
    const pine = !avenue && rng() < 0.28;
    const h = r * (avenue ? 2.35 : 1.8) + 0.35;
    const c = greens[Math.floor(rng() * greens.length)];
    add(cube, '#97785a', x, h * 0.34, z, 0.21 * r, h * 0.68, 0.21 * r);
    if (pine) {
      const shade = rng() < 0.5 ? '#468c68' : '#599968';
      add(cone, shade, x, h * 0.79, z, r * 0.85, h * 1.27, r * 0.85);
      add(cone, shade, x, h * 1.18, z, r * 0.68, h * 1.17, r * 0.68);
    } else {
      add(sphere, c, x, h * 0.77, z, r, r * (avenue ? 1.2 : 0.97), r * 0.96);
      if (!avenue && r > 1.6)
        add(sphere, c, x + r * 0.54, h * 0.68, z + r * 0.41, r * 0.65, r * 0.69, r * 0.67);
    }
  }
  for (const [geometry, items] of clusters) {
    const m = new T.InstancedMesh(geometry, new T.MeshLambertMaterial({
      flatShading: true, vertexColors: geometry === leaves,
    }), items.length);
    const obj = new T.Object3D();
    items.forEach(([col, x, y, z, w, h, d, rotation], i) => {
      obj.position.set(x, geometry === stem || geometry === leaves ? y : y + heightAt(x, z), z);
      obj.scale.set(w, h, d);
      if (rotation) obj.quaternion.copy(rotation);
      else obj.rotation.y = rng() * 6;
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
      m.setColorAt(i, color.set(col));
    });
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
}

// At street height the campus-sized texture alone blurs the parking lines.
// Bake narrow strips into the vehicle mesh so the two refresh together.
function parkingPaint(parts, spaces) {
  const ink = '#f2f1e8';
  for (const { outline, center, angle, designation } of spaces) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const point = (u, v) => [center[0] + u * c - v * s, center[1] + u * s + v * c];
    function stripe([x, z], [u, v], width = 0.058) {
      if (Math.hypot(u - x, v - z) > 0.6) {
        const mid = [(x + u) / 2, (z + v) / 2];
        stripe([x, z], mid, width);
        stripe(mid, [u, v], width);
        return;
      }
      const k = width * 0.5 / Math.hypot(u - x, v - z);
      const dx = k * (z - v), dz = k * (u - x);
      const a = [x + dx, -0.015, z + dz], b = [x - dx, -0.015, z - dz];
      const d = [u + dx, -0.015, v + dz], e = [u - dx, -0.015, v - dz];
      parts.face(ink, a, b, d, b, e, d);
    }
    for (let i = 0; i < 4; i++) stripe(outline[i], outline[(i + 1) % 4]);
    if (designation !== 'accessible') continue;
    // Face the driveway on the east side of Bongso.
    const wheel = (a) => point(0.14 + 0.29 * Math.cos(a), -0.09 + 0.29 * Math.sin(a));
    for (let j = 0; j < 18; j++) stripe(wheel(j * 0.3), wheel((j + 1) * 0.3), 0.073);
    const rider = [[0.17,0.33], [0.12,-0.04], [-0.26,-0.04], [-0.42,-0.36], [-0.55,-0.28]];
    for (let i = 1; i < rider.length; i++) stripe(point(...rider[i-1]), point(...rider[i]), 0.086);
    const [x, z] = point(0.17, 0.47);
    parts.cylinder(ink, x, -0.015, z, 0.091, 0.01);
  }
}

// Low stone borders, tree wells and paver joints are visible from the street.
// All points follow the same triangulated ground as the parking stripes.
function landscapeDetails(parts, trees) {
  function edging(points, width, h, color) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], len = distance(a, b);
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.ceil(len / 0.74);
      for (let j = 0; j < n; j++) {
        const [x, z] = between(a, b, (j + 0.5) / n);
        parts.box(color, x, h / 2 - 0.026, z, len / n, h, width, angle);
      }
    }
  }
  for (const [x,z,r,kind,height] of trees) {
    if (!height || kind === 'spire') continue;
    const size = kind === 'bush' ? r * 0.88 : Math.min(0.46, r * 0.34);
    parts.cylinder('#594f40', x, -0.014, z, size, 0.024);
  }
  for (const x of [12, 26]) {
    for (const z of [-7, -1, 4]) {
      const a = x - 2.43, b = x + 2.43, u = z - 1.79, v = z + 1.79;
      edging([[a,u], [b,u], [b,v], [a,v], [a,u]], 0.13, 0.139, '#afa69a');
    }
  }
  edging([[20.9,6.67], [33.08,6.23]], 0.18, 0.142, '#948e85');
  edging([[7.99,-88.14], [18.06,-88.35]], 0.13, 0.1, '#beb9af');
  edging([[47.91,-32.98], [52.69,-33.31], [54.39,-33.98]], 0.19, 0.116, '#e0ded4');
  edging([[-87.84,99.87], [-87.66,96.3], [-87.4,95.55], [-86.8,95], [-86,94.66], [-82,94.33], [-79.15,94.04], [-77.5,93.54], [-76.24,92.8]], 0.18, 0.17, '#bdbbb4');
  // Paver joints along the southern edge of the plaza beds.
  for (const [x,z] of [[12,4], [26,4]]) {
    for (const u of [-1.5, -0.5, 0.5, 1.5])
      edging([[x + u, z + 1.8], [x + u, z + 2.37]], 0.022, 0.02, '#b0a595');
  }
  for (const [x, z, height] of [[-83.37,95.22,4.26], [52.57,-98.96,3.96], [-14.12,58.54,3.45]]) {
    parts.cylinder('#adaead', x, height / 2, z, 0.049, height);
    parts.cylinder('#717479', x, height, z, 0.156, 0.18);
    parts.cylinder('#f6e7d0', x, height - 0.12, z, 0.136, 0.07);
  }
}

function parkedCars(cars, spaces, heightAt, trees) {
  const parts = new Parts(),
    rng = randomSource(65);
  parkingPaint(parts, spaces);
  if (trees) landscapeDetails(parts, trees);
  // Small tapered cabins and wheels keep cars readable at street height.
  const palette = ['#f6f5ef', '#b7bec0', '#373b42', '#262a33', '#f7f6ee', '#f6f4ed', '#737e89'];
  for (const [x, z, a] of cars) {
    const body = palette[Math.floor(rng() * palette.length)];
    const angle = a + (rng() < 0.5 ? 0 : Math.PI);
    const c = Math.cos(angle), s = Math.sin(angle);
    const p = (u, y, v) => [x + u * c - v * s, y, z + u * s + v * c];
    const box = (col, u, y, v, w, h, d) => parts.box(col, ...p(u, y, v), w, h, d, angle);
    const quad = (col, a, b, c, d) => parts.face(col, a, b, c, a, c, d);
    const tall = rng() < 0.38;
    const roof = tall ? 0.77 : 0.67, rear = tall ? -0.76 : -0.52;
    box(body, 0, 0.3, 0, 0.86, 0.37, 2.02);
    box('#30343a', 0, 0.24, 1.014, 0.54, 0.14, 0.017);
    for (const k of [-1, 1]) {
      const edge = k * 0.42, top = k * 0.353;
      quad('#263542', p(edge, 0.48, -0.89), p(edge, 0.48, 0.63),
        p(top, roof, 0.22), p(top, roof, rear));
      box(body, k * 0.393, (roof + 0.48) / 2, -0.1, 0.066, roof - 0.47, 0.038);
      box('#fff8de', k * 0.317, 0.396, 1.018, 0.2, 0.067, 0.025);
      box('#af3635', k * 0.316, 0.389, -1.018, 0.19, 0.071, 0.025);
      for (const v of [-0.62, 0.62]) {
        const rim = (j) => p(k * 0.446, 0.135 + 0.153 * Math.sin(j), v + 0.153 * Math.cos(j));
        for (let j = 0; j < 8; j++)
          parts.face('#23252a', p(k * 0.447, 0.135, v), rim(j * Math.PI / 4), rim((j + 1) * Math.PI / 4));
        box('#a2a5a6', k * 0.446, 0.135, v, 0.02, 0.136, 0.136);
      }
    }
    quad('#3e515e', p(-0.42, 0.48, 0.63), p(0.42, 0.48, 0.63), p(0.353, roof, 0.22), p(-0.353, roof, 0.22));
    quad('#394751', p(-0.42, 0.48, -0.89), p(0.42, 0.48, -0.89), p(0.353, roof, rear), p(-0.353, roof, rear));
    box(body, 0, roof, (0.22 + rear) / 2, 0.73, 0.041, 0.25 - rear);
  }
  for (let i = 0; i < parts.pos.length; i += 3)
    parts.pos[i + 1] += heightAt(parts.pos[i], parts.pos[i + 2]);
  return parts.mesh();
}

export function build(campus, links, webgl) {
  const group = new T.Group(),
    grove = new T.Group();
  const { canvas, cars, trees, size, spaces } = terrain(campus, links, !webgl);
  const ground = new T.CanvasTexture(canvas);
  ground.colorSpace = T.SRGBColorSpace;
  ground.anisotropy = 4;
  const { divisions, heightAt, bottom } = createRelief(campus, webgl, size);
  const surface = new T.PlaneGeometry(size, size, divisions, divisions);
  const vertices = surface.attributes.position;
  for (let i = 0; i < vertices.count; i++)
    vertices.setZ(i, heightAt(vertices.getX(i), -vertices.getY(i)));
  surface.computeVertexNormals();
  const field = new T.Mesh(surface, new T.MeshLambertMaterial({ map: ground }));
  field.rotation.x = -Math.PI / 2;
  field.receiveShadow = true;
  field.position.y = -0.03;
  const surroundings = new T.Mesh(
    new T.PlaneGeometry(2500, 2500),
    new T.MeshLambertMaterial({ color: '#dce9cf' })
  );
  surroundings.rotation.x = -Math.PI / 2;
  surroundings.position.y = bottom;
  group.add(field, grove, surroundings);
  const rng = randomSource(65);
  const textures = {},
    targets = [];
  for (const p of campus.places) {
    const parts = new Parts();
    p.objects = [];
    if (p.levels) {
      const skin = elevations[p.id] ? p.id : p.style;
      textures[skin] ??= elevations[p.id] ? elevationMap(p) : facade(p.style);
      const { walls, h } = structure(p, parts, textures[skin], rng);
      p.objects.push(walls);
      if (parts.signs.length) p.objects.push(lettering(parts.signs));
      p.wallHeight = h;
      p.height = h + (p.style === 'classic' ? 4.4 : p.style === 'concert' ? 3.6 : 1.6);
    } else p.height = outdoor(p, parts);
    if (parts.pos.length) p.objects.push(parts.mesh());
    if (!p.levels) {
      const shape = new T.Shape(p.outline.map(([x, z]) => new T.Vector2(x, -z)));
      const hit = new T.Mesh(
        new T.ShapeGeometry(shape),
        new T.MeshBasicMaterial({ visible: false, side: T.DoubleSide })
      );
      hit.rotation.x = -Math.PI / 2;
      p.objects.push(hit);
    }
    p.baseHeight = heightAt(...p.pos);
    p.objects.forEach((m) => {
      m.position.y += p.baseHeight;
      m.userData.place = p;
      group.add(m);
      targets.push(m);
    });
  }
  let vehicles = parkedCars(cars, spaces, heightAt, campus.key === 'ns' && trees);
  group.add(vehicles);
  vegetation(trees, grove, heightAt);
  // Keep the new door approach clear of parked cars and trees.
  function refreshAccess(links) {
    const next = terrain(campus, links, !webgl);
    ground.image = next.canvas;
    ground.needsUpdate = true;
    group.remove(vehicles);
    vehicles.geometry.dispose();
    vehicles.material.dispose();
    vehicles = parkedCars(next.cars, next.spaces, heightAt, campus.key === 'ns' && next.trees);
    group.add(vehicles);
    for (const mesh of grove.children) {
      mesh.dispose();
      mesh.material.dispose();
    }
    grove.clear();
    vegetation(next.trees, grove, heightAt);
  }
  return { group, grove, targets, refreshAccess, heightAt };
}
