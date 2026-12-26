// Exterior details traced from the Glocal campus tour and oblique campus photo.
// One unit is about 2.18 m. Work parallel to each facade, with +z facing out.
const ivory = '#f9f5e9',
  stone = '#dfdcd4',
  glass = '#37647d',
  dark = '#264357';
const brick = '#a85849',
  trim = '#e6dcc9',
  red = '#914358';

// Octagonal timber canopy surrounding the commemorative stone.
export function pavilion(parts, x, z) {
  parts.cylinder(stone, x, 0.18, z, 2.6, 0.36);
  parts.box('#616b74', x, 1.53, z, 0.95, 2.43, 0.62);
  const at = (i, r, y) => [x + r * Math.sin((i * Math.PI) / 4), y, z + r * Math.cos((i * Math.PI) / 4)];
  for (let i = 0; i < 8; i++) {
    parts.cylinder('#b86a32', ...at(i, 1.94, 1.77), 0.14, 2.94);
    parts.box('#c98343', ...at(i + 0.5, 1.83, 3.12), 1.6, 0.41, 0.34, (-(i + 0.5) * Math.PI) / 4);
    const tip = at(i, 2.97, 3.69),
      eave = at(i + 0.5, 2.64, 3.31),
      next = at(i + 1, 2.97, 3.69);
    const a = at(i, 1.35, 3.96),
      b = at(i + 1, 1.35, 3.96);
    parts.face(i % 2 ? '#435573' : '#35435d', tip, eave, a, eave, b, a, eave, next, b, a, b, at(0, 0, 5.04));
  }
  parts.cylinder('#35435d', x, 5.15, z, 0.19, 0.65);
}

function frame(parts, ox, oz, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const point = (x, y, z) => [ox + c * x - s * z, y, oz + s * x + c * z];
  const box = (col, x, y, z, w, h, d, angle = 0) => parts.box(col, ...point(x, y, z), w, h, d, yaw + angle);
  const post = (col, x, y, z, r, h) => parts.cylinder(col, ...point(x, y, z), r, h);
  const face = (col, ...pts) => parts.face(col, ...pts.map((p) => point(...p)));
  return { box, post, face };
}

// Shallow curved front, with a solid interior all the way to the back wall.
function bow(f, col, x, y, z, width, h, rise, count = 16) {
  const curve = (i) => rise * (1 - ((2 * i) / count - 1) ** 2);
  for (let i = 0; i < count; i++) {
    const a = x + width * (i / count - 0.5),
      b = a + width / count;
    const left = curve(i),
      right = curve(i + 1);
    const A = [a, y, z + left],
      B = [b, y, z + right],
      C = [b, y + h, z + right],
      D = [a, y + h, z + left];
    f.face(col, A, B, C, A, C, D, [x, y + h, z - 0.12], D, C, [x, y, z - 0.12], B, A);
  }
}

function arch(f, col, x, bottom, z, width, height) {
  const r = width / 2,
    rise = Math.min(r, height * 0.44),
    y = bottom + height - rise;
  f.box(col, x, (bottom + y) / 2, z, width, y - bottom, 0.09);
  const rim = (a) => [x + r * Math.cos(a), y + rise * Math.sin(a), z + 0.045];
  for (let i = 0; i < 12; i++)
    f.face(col, [x, y, z + 0.045], rim((i * Math.PI) / 12), rim(((i + 1) * Math.PI) / 12));
}

function gable(f, x, y, z, width, depth, rise) {
  const half = width / 2;
  for (const sign of [-1, 1]) {
    const end = z + (sign * depth) / 2;
    f.face(ivory, [x - half, y, end], [x + half, y, end], [x, y + rise, end]);
    const A = [x + sign * (half + 0.32), y - 0.06, z - depth / 2 - 0.3],
      B = [A[0], A[1], z + depth / 2 + 0.3];
    const C = [x, y + rise + 0.21, B[2]],
      D = [x, y + rise + 0.21, A[2]];
    f.face(sign > 0 ? red : '#a74d5c', A, B, C, A, C, D);
    f.box(ivory, A[0], y - 0.14, z, 0.19, 0.24, depth + 0.65);
    for (const t of [-1, 1]) {
      const u = z + t * (depth / 2 + 0.28);
      f.face(
        ivory,
        [A[0], y - 0.05, u],
        [x, y + rise + 0.2, u],
        [x, y + rise - 0.12, u],
        [A[0], y - 0.05, u],
        [A[0], y - 0.38, u],
        [x, y + rise - 0.12, u]
      );
    }
  }
  f.box('#7b364a', x, y + rise + 0.21, z, 0.17, 0.16, depth + 0.7);
}

// Myeonggok Information Center. The middle bay projects beyond both wings.
function library(parts, h) {
  const f = frame(parts, 18.2, -20.55, -0.052);
  f.box(ivory, 0, h / 2 + 0.4, 0.35, 10.4, h + 0.8, 1.55);
  f.box(ivory, 0, h + 0.36, -3.85, 10.38, 0.86, 9.25);
  gable(f, 0, h + 0.78, -3.95, 10.5, 10.2, 3.35);
  for (let i = -2; i <= 2; i++)
    arch(f, glass, i * 1.8, h + 0.43, 1.21, i === 0 ? 1.48 : 0.86, i === 0 ? 2.45 : 1.21);
  for (let i = -4; i <= 4; i++)
    for (let j = 0; j < 5; j++) {
      const x = 1.04 * i,
        y = 3.9 + 2.03 * j;
      f.box(glass, x, y, 1.15, 0.8, 1.14, 0.14);
      f.box('#97c4d6', x, y + 0.15, 1.23, 0.72, 0.62, 0.04);
      f.box(ivory, x, y, 1.27, 0.055, 1.09, 0.05);
    }
  for (const side of [-1, 1]) {
    f.box(ivory, side * 11.51, h - 2.45, 0.13, 12.47, 4.76, 0.36);
    for (let i = 0; i < 6; i++) {
      const x = side * (6.32 + 2.06 * i);
      arch(f, stone, x, h - 4.5, 0.34, 1.76, 3.99);
      arch(f, glass, x, h - 4.47, 0.4, 1.35, 3.68);
      f.box('#74a3b6', x, h - 3.28, 0.46, 1.23, 2.22, 0.08);
      f.box(ivory, x, h - 2.87, 0.53, 0.075, 3.18, 0.07);
      f.box(ivory, x, h - 1.95, 0.54, 1.32, 0.09, 0.08);
      arch(f, dark, x, 0.05, 0.3, 1.54, 2.63);
      f.box(glass, x, 0.84, 0.37, 1.39, 1.54, 0.1);
      f.box(trim, x, 0.84, 0.44, 0.074, 1.56, 0.08);
    }
    f.box(ivory, side * 11.5, h - 4.75, 0.29, 12.6, 0.24, 0.62);
    f.box(ivory, side * 5.2, h / 2, 0.88, 0.39, h + 0.63, 0.84);
  }
  // Wide entrance with a vaulted opening.
  f.box(stone, 0, 0.17, 1.9, 10, 0.34, 4.5);
  f.box(ivory, 0, 1.74, 2.49, 9.5, 3.05, 2.95);
  arch(f, dark, 0, 0.34, 3.99, 8.2, 2.81);
  f.box(glass, 0, 1.17, 4.07, 6.32, 1.65, 0.11);
  for (let i = -3; i <= 3; i++) f.box(stone, i, 1.17, 4.15, 0.072, 1.66, 0.06);
  for (const i of [-1, 1]) f.post(ivory, i * 4.46, 1.78, 4, 0.23, 2.95);
  f.box(trim, 0, 3.28, 2.42, 9.94, 0.31, 3.32);
}

function concert(parts, h) {
  const roof = frame(parts, 48.6, 0.6, -0.067);
  // The auditorium under the red pitched roof and the tall fly tower to its east.
  roof.box(ivory, -2.34, h + 0.54, -7.7, 14.3, 1.35, 11.62);
  gable(roof, -2.34, h + 1.17, -7.7, 14.35, 11.74, 2.16);
  roof.box('#e0dad2', 7.23, h / 2 + 0.84, -8.15, 5.02, h + 1.68, 13.5);
  roof.box(ivory, 7.23, h + 1.76, -8.15, 5.17, 0.27, 13.7);
  // The curved foyer faces the library plaza on the short west side.
  const f = frame(parts, 37.94, -6.5, Math.PI / 2 - 0.067);
  for (const side of [-1, 1]) {
    f.box(stone, side * 6.84, h / 2, 0.18, 2.08, h, 0.7);
    f.box(glass, side * 6.84, h * 0.47, 0.6, 1.05, h * 0.73, 0.16);
    f.box('#417589', side * 7.86, h * 0.47, -10.1, 0.2, h * 0.76, 20);
    for (let j = 0; j < 8; j++) f.box(ivory, side * 7.98, h * 0.46, -1.32 - j * 2.5, 0.27, h * 0.9, 1.7);
    f.box('#396681', side * 8, h * 0.52, -2.48, 0.26, h * 0.94, 0.76);
  }
  f.box(glass, 0, 1.52, 0.18, 10.5, 3.02, 0.85);
  for (let i = -4; i <= 4; i++) f.box(trim, i * 1.14, 1.45, 0.63, 0.09, 2.87, 0.14);
  for (let i = 0; i < 5; i++) f.box(stone, 0, 0.08 + i * 0.13, 2.9 - i * 0.29, 15, 0.16, 0.47);
  for (const side of [-1, 1]) f.post(ivory, side * 4.19, 1.65, 1.46, 0.34, 3);
  for (const [col, y, dy, rise] of [
    [stone, 2.98, 0.3, 2.21],
    [ivory, 3.28, 1.37, 2.1],
    [glass, 4.65, 2.48, 2.11],
    [ivory, 7.13, h - 6.86, 2.1],
  ])
    bow(f, col, 0, y, 0.38, 11.68, dy, rise);
  for (let i = -5; i <= 5; i++) f.box(dark, i, 5.88, 0.4 + 2.11 * (1 - (i / 5.84) ** 2), 0.088, 2.49, 0.12);
  bow(f, trim, 0, h + 0.27, 0.38, 11.88, 0.16, 2.19);
}

function assemblyHall(parts, h) {
  const f = frame(parts, 31.17, 30.28, -0.084);
  f.box(dark, 0, h * 0.44, 0.53, 4.65, h * 0.88, 1.47);
  for (const i of [-1, 1]) {
    f.box(brick, 2.94 * i, h * 0.5, 0.6, 1.14, h + 0.16, 1.58);
    f.box('#82a4b4', 0.93 * i, h * 0.5, 1.29, 0.08, h * 0.74, 0.13);
  }
  f.box(stone, 0, 0.15, 1.83, 7.63, 0.3, 4.46);
  f.box('#54443d', 0, 2.18, 1.8, 7.2, 0.3, 4.2);
  for (const s of [-1, 1]) f.post('#8d6658', 3.3 * s, 1.12, 3.51, 0.14, 2.14);
  // The round wing steps back twice below the main roof.
  const wing = frame(parts, 45.68, 31.45, -0.085);
  for (const [y, r, dy] of [
    [0, 6.24, 2.12],
    [2.12, 5.45, 2.05],
    [4.17, 4.03, 2.03],
    [6.2, 3.76, 1.77],
  ]) {
    wing.post(brick, 0, y + dy / 2, 0, r, dy);
    wing.post(glass, 0, y + dy * 0.55, 0, r + 0.06, dy * 0.49);
    wing.post(trim, 0, y + dy - 0.05, 0, r + 0.16, 0.19);
    for (let i = -6; i <= 6; i++)
      wing.box(
        '#78534a',
        r * Math.sin(i * 0.223),
        y + dy * 0.52,
        r * Math.cos(i * 0.223),
        0.115,
        dy * 0.69,
        0.2,
        -i * 0.223
      );
  }
  for (const x of [-12.6, -4.3, 4.14, 20.7]) {
    f.box(brick, x, h + 0.58, -5, 3.28, 1.2, 3.33);
    f.box(stone, x, h + 1.25, -5, 3.52, 0.16, 3.52);
  }
}

function sportsHall(parts, h) {
  const f = frame(parts, -74.9, -13.3, 0.244);
  // Continuous curved roof with a ribbed metal finish, not stacked slabs.
  const top = (x) => h + 0.48 + 1.16 * (1 - (x / 14.95) ** 2);
  for (let i = -12; i < 12; i++) {
    const a = i * 1.25,
      b = a + 1.25;
    const A = [a, top(a), -29.7],
      B = [b, top(b), -29.7],
      C = [b, top(b), 0.98],
      D = [a, top(a), 0.98];
    f.face(i % 2 ? '#d7e0e3' : '#dfe7e9', A, B, C, A, C, D);
    for (const [z, col] of [
      [0.94, glass],
      [-29.65, stone],
    ])
      f.face(
        col,
        [a, h - 0.18, z],
        [b, h - 0.18, z],
        [b, top(b), z],
        [a, h - 0.18, z],
        [b, top(b), z],
        [a, top(a), z]
      );
    f.box(ivory, (a + b) / 2, (top(a) + top(b)) / 2 - 0.1, 1, 1.29, 0.41, 0.22);
  }
  f.box('#296786', 0, h / 2, 0.45, 28.5, h, 0.94);
  for (let i = -14; i <= 14; i++) f.box('#85bacb', i, h * 0.51, 0.96, 0.064, h, 0.1);
  for (let i = 1; i <= 5; i++) f.box('#488aa6', 0, (i * h) / 5, 0.98, 28.32, 0.08, 0.1);
  f.box(dark, 1.7, 1.47, 1.08, 7, 2.84, 0.35);
  f.box('#b2d2dc', 1.7, 2.97, 1.69, 8.4, 0.19, 2.5);
  for (let i = -2; i <= 2; i++) f.box('#bfd0d2', 1.7 + i * 1.33, 1.53, 1.28, 0.09, 2.72, 0.09);
  for (const s of [-1, 1]) {
    f.box(ivory, s * 14.55, h / 2, -14.33, 0.94, h + 0.7, 30.7);
    f.box('#658f9e', s * 15.04, h * 0.4, -14.33, 0.13, h * 0.48, 28.4);
    for (let i = 0; i < 9; i++) f.box(stone, s * 15.1, h * 0.4, -2.1 - i * 3.12, 0.26, h * 0.5, 0.34);
  }
}

function stairTower(parts, x, z, h, n) {
  const f = frame(parts, x, z, 0);
  f.post(brick, 0, h / 2 + 0.32, 0, 2.03, h + 0.67);
  for (let i = 1; i < n; i++) {
    f.post(glass, 0, (i * h) / n, 0, 2.07, 1.02);
    f.post(trim, 0, (i * h) / n - 0.5, 0, 2.1, 0.09);
  }
  f.post(trim, 0, h + 0.69, 0, 2.13, 0.14);
  f.post('#9ba8a3', 0, h + 0.77, 0, 1.91, 0.06);
}

function roofAccess(f, x, z, h, w = 3.3) {
  f.box('#954e44', x, h + 0.52, z, w, 1.04, 2.42);
  f.box('#e6e5dc', x, h + 1.11, z, w + 0.25, 0.16, 2.74);
  f.box('#65686a', x, h + 0.51, z + 1.24, w * 0.55, 0.57, 0.12);
}

function porch(f, w) {
  f.box(dark, 0, 1.12, 0.12, w * 0.9, 2.24, 0.63);
  f.box(stone, 0, 0.12, 1.27, w + 0.5, 0.24, 3.6);
  f.box(ivory, 0, 2.32, 1.35, w, 0.32, 3.46);
  for (const i of [-1, 1]) f.box('#b0a293', i * (w / 2 - 0.42), 1.17, 2.66, 0.32, 2.34, 0.32);
  for (let i = -2; i <= 2; i++) f.box('#bec7c8', i * w * 0.13, 1.13, 0.48, 0.1, 2.22, 0.11);
}

export function landmark(p, parts, h) {
  const [x, z] = p.pos;
  switch (p.id) {
    case 'c0':
      return library(parts, h);
    case 'c4':
      return assemblyHall(parts, h);
    case 'c7':
      return concert(parts, h);
    case 'c13':
      return sportsHall(parts, h);
    case 'c1': {
      stairTower(parts, -8.26, 51.66, h, 4);
      const f = frame(parts, -26, 56.08, -0.066);
      porch(frame(parts, -16.5, 55.4, -0.066), 8.2);
      roofAccess(f, 12, -3.5, h);
      roofAccess(f, -9, -3.6, h);
      return;
    }
    case 'c2': {
      stairTower(parts, -61.73, 59.21, h, 5);
      stairTower(parts, -43.4, 70.6, h, 5);
      const f = frame(parts, -43.45, 78.34, -0.024);
      roofAccess(f, -21, -8, h);
      roofAccess(f, 7, -4, h);
      return;
    }
    case 'c3': {
      porch(frame(parts, -35, 26.72, -0.031), 9.6);
      porch(frame(parts, -57.1, 27.33, -0.031), 5.47);
      const f = frame(parts, -45, 26.98, -0.031);
      for (const i of [-19, -1, 19]) roofAccess(f, i, -4.6, h);
      return;
    }
    case 'c5': {
      const f = frame(parts, 87, -6.49, -0.073);
      porch(frame(parts, 82, -6.14, -0.073), 6.62);
      porch(frame(parts, 101.1, 6, Math.PI / 2 - 0.073), 4.8);
      porch(frame(parts, 108.3, 5.3, -Math.PI / 2 - 0.073), 4.8);
      for (const i of [-6.4, 10.5]) roofAccess(f, i, -5, h);
      roofAccess(f, 8.2, 23, h);
      f.box(dark, 17.6, h / 2, 27.9, 2.25, h, 0.62);
      for (let j = 1; j < 5; j++) f.box(trim, 17.6, (h * j) / 5, 28.22, 2.3, 0.1, 0.11);
      return;
    }
    case 'c6': {
      const f = frame(parts, 83, -33.29, -0.04);
      porch(frame(parts, 85, -33.42, -0.04), 6.3);
      roofAccess(f, -6, -5, h);
      roofAccess(f, 16, -4, h);
      return;
    }
    case 'c8': {
      const f = frame(parts, 44.6, -37.71, -0.066);
      f.box(ivory, 0, h / 2, 0.14, 8.15, h, 0.64);
      f.box(dark, 0, h * 0.74, 0.49, 7.25, h * 0.44, 0.14);
      for (let i = -3; i <= 3; i++) f.box(trim, 1.1 * i, h * 0.74, 0.6, 0.3, h * 0.46, 0.37);
      arch(f, glass, 0, 0, 0.5, 4.86, 3.76);
      f.box('#7c685a', 0, h * 0.5, 0.62, 7.87, 0.56, 0.16);
      f.box(ivory, 0, h + 0.19, 0.51, 8.64, 0.44, 1.31);
      return;
    }
    case 'c9':
    case 'c28': {
      const f = p.id === 'c9' ? frame(parts, 69, -77.76, -0.03) : frame(parts, 37, -85.3, -0.012);
      f.box('#845340', 0, h / 2, 0.14, 3.42, h, 0.55);
      f.box(glass, 0, h / 2, 0.43, 2.51, h - 0.33, 0.13);
      porch(f, 4.86);
      return;
    }
    case 'c10': {
      for (const [u, v] of [
        [50.45, -103.64],
        [63.55, -100.64],
      ]) {
        const f = frame(parts, u, v, -0.021);
        for (const i of [-1, 1]) {
          const a = 4.94 * i;
          f.box('#edaa50', a, h / 2, 0.05, 2.85, h, 0.32);
          for (let j = 0; j < 5; j++) f.box(dark, a, (h * (j + 0.5)) / 5, 0.22, 1.04, 0.97, 0.09);
        }
        f.box(stone, 0, h + 0.29, -2.5, 13.47, 0.33, 5.62);
      }
      const f = frame(parts, 57.2, -100.68, -0.021);
      f.box(glass, 0, h * 0.5, -1.44, 2.02, h, 3.4);
      porch(f, 4.18);
      return;
    }
    case 'c11': {
      const f = frame(parts, 7, -90.13, -0.025);
      f.box(dark, 0, h * 0.5, 0.12, 18.28, h, 0.41);
      for (let i = -5; i <= 5; i++) f.box(ivory, i * 1.76, h / 2, 0.4, 0.63, h, 0.76);
      for (let i = 1; i < 4; i++) f.box('#789fae', 0, (h * i) / 4, 0.34, 18.2, 0.18, 0.12);
      f.box(ivory, 0, h, 0.27, 19.2, 0.68, 1.32);
      f.box('#55827b', 0, h + 0.44, -3.64, 16.27, 0.38, 5.92);
      porch(f, 3.4);
      return;
    }
    case 'c12': {
      const f = frame(parts, x, z, -1.116);
      f.box(stone, 0, h + 0.41, -0.4, 4.56, 0.82, 3);
      f.box('#594740', 0, 1.94, 3.98, 5.78, 0.52, 2.56);
      f.box(glass, 0, 0.86, 3, 4.76, 1.72, 0.43);
      return;
    }
    case 'c14': {
      const f = frame(parts, x, z, 0.25);
      for (const i of [-1, 1]) {
        const a = i * 0.48;
        f.box(brick, i * 4.91, h / 2, 4.24, 4.94, h, 2.95, a);
        f.box(trim, i * 4.91, h + 0.09, 4.24, 5.12, 0.23, 3.14, a);
        for (let j = 0; j < 3; j++)
          for (const k of [-1, 1]) {
            f.box(
              glass,
              i * 4.91 + k * 1.1 * Math.cos(a) - 1.51 * Math.sin(a),
              (h * (j + 0.5)) / 3,
              4.24 + k * 1.1 * Math.sin(a) + 1.51 * Math.cos(a),
              1.27,
              1.05,
              0.09,
              a
            );
          }
      }
      f.box(dark, 0, h / 2, 4.56, 5.65, h, 0.41);
      f.box(ivory, 0, 1.91, 5.41, 4, 0.24, 1.99);
      return;
    }
    case 'c24': {
      const f = frame(parts, x, z, -0.04);
      f.box(stone, 0, h / 2 + 0.6, -2.91, 6.18, h + 1.2, 3.07);
      f.box(glass, 0, h * 0.52, -4.54, 3.61, h, 0.19);
      f.box(dark, 0, 1.98, -4.99, 7.41, 0.55, 2.45);
      f.box(trim, -14.45, h / 2, 0, 1.87, h + 0.45, 8.45);
    }
  }
}
