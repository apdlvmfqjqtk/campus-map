import * as T from '../vendor/three.module.min.js';
import { distance, between } from './paths.js';
import { terrain, randomSource } from './terrain.js';
import { landmark, pavilion } from './landmarks.js';
import { elevations, elevationMap, lettering } from './facades.js';

const cube = new T.BoxGeometry().toNonIndexed();
const round = new T.CylinderGeometry(1, 1, 1, 24).toNonIndexed();
const sphere = new T.DodecahedronGeometry(1, 0);
const cone = new T.ConeGeometry(1, 1, 8).toNonIndexed();
const color = new T.Color();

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
    const bays = p.id === 'c28' && len < 8.5 ? 1 : Math.round(len / (elevation?.[3] ?? 1.78));
    const w = Math.max(1, bays) / (elevation ? 1 : 2), rows = elevation ? 1 : levels;
    const A = [a[0], 0, a[1]],
      B = [b[0], 0, b[1]],
      C = [b[0], h, b[1]],
      D = [a[0], h, a[1]];
    coords.push(...A, ...B, ...C, ...A, ...C, ...D);
    uv.push(0, 0, w, 0, w, rows, 0, 0, w, rows, 0, rows);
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

function vegetation(trees, group) {
  const rng = randomSource(275);
  const clusters = new Map();
  function add(geo, color, x, y, z, w, h, d) {
    if (!clusters.has(geo)) clusters.set(geo, []);
    clusters.get(geo).push([color, x, y, z, w, h, d]);
  }
  const greens = ['#76af62', '#89bc68', '#5a9e6a', '#a5c962', '#69aa66', '#91bf66', '#5f9f54', '#b3cf70'];
  for (const [x, z, r, avenue] of trees) {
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
    const m = new T.InstancedMesh(geometry, new T.MeshLambertMaterial({ flatShading: true }), items.length);
    const obj = new T.Object3D();
    items.forEach(([col, x, y, z, w, h, d], i) => {
      obj.position.set(x, y, z);
      obj.scale.set(w, h, d);
      obj.rotation.y = rng() * 6;
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
      m.setColorAt(i, color.set(col));
    });
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
}

function parkedCars(cars) {
  const parts = new Parts(),
    rng = randomSource(65);
  for (const [x, z, a] of cars) {
    const body = ['#f8f8f3', '#88a0b7', '#f2f4ef', '#58788d', '#f7f6ee', '#bc6658'][Math.floor(rng() * 6)];
    parts.box(body, x, 0.37, z, 0.98, 0.6, 2.1, a);
    parts.box('#668192', x, 0.73, z, 0.9, 0.31, 1.34, a);
    parts.box(body, x, 0.91, z, 0.8, 0.09, 0.97, a);
  }
  return parts.mesh();
}

export function build(campus, links, webgl) {
  const group = new T.Group(),
    grove = new T.Group();
  const { canvas, cars, trees, size } = terrain(campus, links, !webgl);
  const ground = new T.CanvasTexture(canvas);
  ground.colorSpace = T.SRGBColorSpace;
  ground.anisotropy = 4;
  const field = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshLambertMaterial({ map: ground }));
  field.rotation.x = -Math.PI / 2;
  field.receiveShadow = true;
  field.position.y = -0.03;
  const surroundings = new T.Mesh(
    new T.PlaneGeometry(2500, 2500),
    new T.MeshLambertMaterial({ color: '#dce9cf' })
  );
  surroundings.rotation.x = -Math.PI / 2;
  surroundings.position.y = -0.15;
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
    p.objects.forEach((m) => {
      m.userData.place = p;
      group.add(m);
      targets.push(m);
    });
  }
  let vehicles = parkedCars(cars);
  group.add(vehicles);
  vegetation(trees, grove);
  // Keep the new door approach clear of parked cars and trees.
  function refreshAccess(links) {
    const next = terrain(campus, links, !webgl);
    ground.image = next.canvas;
    ground.needsUpdate = true;
    group.remove(vehicles);
    vehicles.geometry.dispose();
    vehicles.material.dispose();
    vehicles = parkedCars(next.cars);
    group.add(vehicles);
    for (const mesh of grove.children) {
      mesh.dispose();
      mesh.material.dispose();
    }
    grove.clear();
    vegetation(next.trees, grove);
  }
  return { group, grove, targets, refreshAccess };
}
