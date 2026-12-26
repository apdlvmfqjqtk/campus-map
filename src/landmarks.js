// Glocal campus tour, oblique campus photo and Naver street views (September 2025).
// One unit is about 2.18 m. Work parallel to each facade, with +z facing out.
const ivory = '#f9f5e9',
  stone = '#dfdcd4',
  glass = '#37647d',
  dark = '#264357';
const brick = '#a85849',
  trim = '#e6dcc9',
  red = '#914358';

// Front elevation targets: ground point, camera bearing, tilt and visible width.
// The camera looks through gaps in adjacent buildings, independent of edited doors.
export const frontViews = {
  c0: [18, -20.5, -0.19, 0.42, 43],
  c1: [-18.9, 55.6, 0.26, 0.37, 31],
  c2: [-51, 70.6, 3.07, 0.42, 28],
  c3: [-36, 26.7, 0.16, 0.45, 35],
  c4: [35.2, 19.2, 3.29, 0.45, 36],
  c5: [100.5, 4, -1.64, 0.43, 34],
  c6: [86, -33, 0.2, 0.62, 37],
  c7: [38, -6.5, -1.29, 0.42, 27],
  c8: [44.6, -37.7, 0.14, 0.56, 28],
  c9: [71.5, -89.2, -1.84, 0.51, 24],
  c10: [57, -101.4, -0.29, 0.48, 32],
  c11: [7, -90, 0.15, 0.42, 24],
  c12: [-8, -88, 0.98, 0.47, 26],
  c13: [-75, -13.3, -0.48, 0.36, 42],
  c14: [-97.7, -67, 0.88, 0.44, 23],
  c24: [-98, 106, 3.35, 0.44, 36],
  c28: [38, -85.4, 0.22, 0.56, 30],
};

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
  const shrub = (col, x, y, z, r, h) => parts.shrub(col, ...point(x, y, z), r, h);
  const face = (col, ...pts) => parts.face(col, ...pts.map((p) => point(...p)));
  const sign = (text, x, y, z, width, height, ink = '#e9bb62') =>
    parts.sign({ text, point: point(x, y, z), width, height, yaw, ink });
  return { box, post, face, sign, shrub };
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

// A hollow opening with a visible soffit and returns, rather than a painted arch.
function archReveal(f, x, base, back, front, width, height, rim, finish) {
  const r = width / 2, rise = Math.min(r, height * 0.44);
  const y = base + height - rise;
  const point = (i, extra, z) => {
    const a = Math.PI * i / 24;
    return [x + (r + extra) * Math.cos(a), y + (rise + extra) * Math.sin(a), z];
  };
  for (let i = 0; i < 24; i++) {
    const a = point(i, 0, front), b = point(i + 1, 0, front);
    for (const [color, w, z] of [[finish, rim, front], ['#877d73', 0, back]]) {
      const c = point(i + 1, w, z), d = point(i, w, z);
      f.face(color, a, b, c, a, c, d);
    }
  }
  for (const side of [-1, 1])
    f.box(finish, x + side * (r + rim / 2), (base + y) / 2, (front + back) / 2,
      rim, y - base, front - back);
}

function gable(f, x, y, z, width, depth, rise, wall = ivory) {
  const half = width / 2;
  for (const sign of [-1, 1]) {
    const end = z + (sign * depth) / 2;
    f.face(wall, [x - half, y, end], [x + half, y, end], [x, y + rise, end]);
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
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 4; j++) {
      const x = (i - 4.5) * 0.95 + (Math.floor(i / 2) - 2) * 0.11,
        y = 5.15 + 2.29 * j;
      f.box(glass, x, y, 1.15, 0.8, 1.14, 0.14);
      f.box((i + j) % 3 ? '#9fc2c9' : '#64838e', x, y + 0.15, 1.23, 0.71, 0.63, 0.04);
      f.box('#253842', x, y - 0.13, 1.27, 0.75, 0.049, 0.05);
      f.box('#cfc8bf', x, y - 0.58, 1.25, 0.86, 0.056, 0.19);
    }
  for (const side of [-1, 1]) {
    f.box(ivory, side * 11.51, h - 2.62, 0.13, 12.47, 5.12, 0.36);
    f.box(stone, side * 11.51, 1.02, 0.06, 12.47, 2.04, 0.27);
    f.box('#e5ded2', side * 11.52, 5.6, 0.13, 12.44, 6.9, 0.27);
    for (let i = 0; i < 6; i++) {
      const x = side * (6.41 + 2 * i);
      arch(f, '#374551', x, h - 4.45, 0.365, 1.22, 3.29);
      arch(f, '#789ba4', x, h - 4.39, 0.425, 1.08, 3.13);
      archReveal(f, x, h - 4.49, 0.42, 0.55, 1.23, 3.37, 0.15, ivory);
      for (const y of [h - 3.48, h - 2.1]) f.box(dark, x, y, 0.5, 1.11, 0.066, 0.07);
      for (const dx of [-0.48, 0.48]) {
        for (let j = 0; j < 3; j++) {
          const y = 3.76 + j * 2.08;
          f.box(dark, x + dx, y, 0.3, 0.9, 1.34, 0.09);
          f.box((i + j) % 2 ? '#7e9ba7' : '#597680', x + dx, y, 0.36, 0.81, 1.22, 0.04);
          f.box('#343f45', x + dx, y - 0.23, 0.41, 0.86, 0.055, 0.07);
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = side * (6.61 + 2.42 * i);
      arch(f, dark, x, 0.05, 0.3, 1.74, 2.63);
      archReveal(f, x, 0.05, 0.32, 0.57, 1.76, 2.62, 0.15, stone);
      f.box(glass, x, 0.84, 0.37, 1.56, 1.54, 0.1);
      f.box(trim, x, 0.84, 0.44, 0.074, 1.56, 0.08);
    }
    f.box(ivory, side * 11.5, h - 4.75, 0.29, 12.6, 0.24, 0.62);
    f.box(ivory, side * 5.2, h / 2, 0.88, 0.39, h + 0.63, 0.84);
  }
  // Stone belt courses, quoins and recessed voussoirs on the upper storeys.
  for (const side of [-1, 1]) {
    for (const y of [2.68, 4.85, 6.93, 8.98, h - 0.05])
      f.box('#d0c6b8', side * 11.52, y, 0.29, 12.5, 0.13, 0.46);
    for (let j = 0; j < 21; j++)
      f.box(j % 2 ? '#e2dbcf' : '#cec7bc', side * 17.58, 0.33 + 0.645 * j, 0.23,
        j % 2 ? 0.43 : 0.66, 0.62, 0.6);
    for (let i = 0; i < 6; i++)
      f.box('#dccfbb', side * (6.41 + i * 2), h - 0.68, 0.46, 0.27, 0.45, 0.22);
  }
  for (let j = 0; j < 4; j++) f.box('#dad2c6', 0, 4.05 + 2.29 * j, 1.21, 10.3, 0.092, 0.24);
  // Wide entrance with a vaulted opening.
  const rise = stairs(f, 9.55, 4, 3.91, stone, 0.09);
  for (const side of [-1, 1]) f.box(ivory, side * 4.36, 1.7, 2.43, 0.92, 2.84, 2.84);
  arch(f, dark, 0, rise, 1.22, 8.22, 2.82);
  archReveal(f, 0, rise, 1.26, 4, 7.92, 2.64, 0.28, ivory);
  doors(f, 6.13, rise, 1.33, 8);
  for (const i of [-1, 1]) f.post(ivory, i * 4.46, 1.78, 4, 0.23, 2.95);
  f.box(trim, 0, 3.28, 2.42, 9.94, 0.31, 3.32);
  f.box(stone, 0, 3.46, 3.94, 9.84, 0.95, 0.47);
  f.sign('명곡정보관', 0, 3.46, 4.21, 5.42, 0.68, '#bb8432');
  for (let i = -2; i <= 2; i++) {
    const height = i === 0 ? 2.05 : 1.06;
    f.box(ivory, 1.8 * i, h + 0.43 + height / 2, 1.27, 0.06, height, 0.04);
  }
}

function concert(parts, h) {
  const roof = frame(parts, 48.6, 0.6, -0.067);
  // The auditorium under the red pitched roof and the tall fly tower to its east.
  roof.box(ivory, -2.34, h + 0.54, -7.7, 14.3, 1.35, 11.62);
  gable(roof, -2.34, h + 1.17, -7.7, 14.35, 11.74, 2.16);
  roof.box('#e0dad2', 7.23, h / 2 + 1.82, -8.15, 5.02, h + 3.64, 13.5);
  roof.box(ivory, 7.23, h + 3.71, -8.15, 5.26, 0.28, 13.8);
  // The curved foyer faces the library plaza on the short west side.
  const f = frame(parts, 37.94, -6.5, Math.PI / 2 - 0.067);
  for (const side of [-1, 1]) {
    f.box(stone, side * 6.84, h / 2, 0.37, 2.08, h, 1.04);
    f.box('#d2cbc2', side * 6.84, h + 0.05, 0.47, 2.29, 0.28, 1.23);
    glazing(f, side * 6.84, h * 0.48, 0.92, 1.33, h * 0.74, 2, 6);
    f.box('#25404a', side * 7.86, h * 0.47, -10.1, 0.2, h * 0.76, 20);
    for (let j = 0; j < 7; j++)
      f.box('#d7d2c7', side * 7.98, h * 0.46, -1.37 - j * 2.86, 0.35, h * 0.9, 1.69);
    for (let j = 1; j <= 6; j++)
      f.box('#1d3039', side * 8, 1.12 * j, -10, 0.12, 0.06, 19.85);
    f.box('#396681', side * 8, h * 0.52, -2.48, 0.26, h * 0.94, 0.76);
  }
  f.box(glass, 0, 1.52, 0.18, 10.5, 3.02, 0.85);
  for (let i = -4; i <= 4; i++) f.box(trim, i * 1.14, 1.45, 0.63, 0.09, 2.87, 0.14);
  const base = stairs(f, 12.74, 6, 2.15, stone);
  doors(f, 8.89, base, 0.69, 10, 2.03);
  for (const side of [-1, 1]) f.post(ivory, side * 4.19, 1.65, 1.77, 0.34, 3);
  for (const [col, y, dy, rise] of [
    [stone, 2.98, 0.3, 2.21],
    [ivory, 3.28, 1.37, 2.1],
    [glass, 4.65, 2.48, 2.11],
    [ivory, 7.13, h - 6.86, 2.1],
  ])
    bow(f, col, 0, y, 0.38, 11.68, dy, rise);
  for (let i = -5; i <= 5; i++) f.box(dark, i, 5.88, 0.4 + 2.11 * (1 - (i / 5.84) ** 2), 0.088, 2.49, 0.12);
  bow(f, trim, 0, h + 0.27, 0.38, 11.88, 0.16, 2.19);
  for (const [i, char] of [...'콘서트홀'].entries()) {
    const x = 2 * i - 3;
    f.sign(char, x, 3.98, 0.61 + 2.1 * (1 - (x / 5.84) ** 2), 0.85, 0.85, '#604638');
  }
}

function assemblyHall(parts, h) {
  const f = frame(parts, 31.17, 30.28, -0.084);
  f.box(dark, 0, h * 0.44, 0.53, 4.65, h * 0.88, 1.47);
  for (const i of [-1, 1]) {
    f.box(brick, 2.94 * i, h * 0.5, 0.6, 1.14, h + 0.16, 1.58);
    f.box('#82a4b4', 0.93 * i, h * 0.5, 1.29, 0.08, h * 0.74, 0.13);
  }
  f.box(stone, 0, 0.15, 1.83, 7.63, 0.3, 4.46);
  f.box('#54443d', 0, 2.18, 1.8, 7.2, 0.51, 4.2);
  doors(f, 4.3, 0.3, 1.34, 6, 1.62);
  f.sign('건양회관', 0, 2.18, 3.94, 3.8, 0.53);
  f.box('#964d42', -14.2, h - 0.43, 0.1, 4.38, 1.38, 0.28);
  f.sign('건양회관', -14.2, h - 0.22, 0.28, 3.95, 0.68, ivory);
  f.sign('STUDENT UNION', -14.2, h - 0.75, 0.28, 3.61, 0.32, ivory);
  for (const s of [-1, 1]) f.post('#8d6658', 3.3 * s, 1.12, 3.51, 0.14, 2.14);
  const north = frame(parts, 35.2, 19.23, Math.PI - 0.083);
  glazing(north, 0, h * 0.49, 0.19, 4.65, h * 0.91, 7, 12);
  for (const i of [-1, 1]) {
    north.box('#72403b', 2.54 * i, h / 2, 0.3, 0.43, h, 0.73);
    hedge(north, i * 4.72, 2.45, 2.38, 0.65);
    planting(north, i * 5.2, 2.12, 1.81);
  }
  porch(north, 6.46, '건양회관', {
    depth: 2.63, recess: 0.36, stairWidth: 6.18, steps: 8, fascia: '#222027', ink: '#edc161',
    pier: '#b2aba1', wall: '#783a31', round: true,
  });
  for (const [x, z] of [[18.4, 20.55], [29.4, 19.7], [41.4, 18.63]])
    stairTower(parts, x, z, h, 5, 1.48, '#713e3b');
  parts.cylinder('#726b66', 18.4, h + 2.28, 20.55, 0.05, 3.2);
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
  f.box('#39888b', 0, h / 2, 0.45, 28.5, h, 0.94);
  const bay = 28.32 / 24;
  for (let i = 0; i < 24; i++) {
    const panel = ['#367879', '#559590', '#367e80', '#4f8486'][i % 4];
    f.box(panel, (i - 11.5) * bay, h / 2, 0.934, bay - 0.03, h - 0.38, 0.02);
  }
  for (let i = -12; i <= 12; i++)
    f.box('#92bfb9', i * bay, h * 0.51, 0.96, i % 3 ? 0.039 : 0.092, h, 0.1);
  for (let i = 1; i <= 9; i++) f.box('#35696a', 0, (i * h) / 9, 0.98, 28.32, 0.08, 0.1);
  f.box(dark, 1.7, 1.47, 1.08, 7, 2.84, 0.35);
  f.sign('GYMNASIUM', -10.64, h - 0.39, 1.17, 5.52, 0.82, ivory);
  const doorway = frame(parts, -73.25, -12.89, 0.244);
  doors(doorway, 6.68, 0.08, 1.32, 8, 2.34);
  for (const s of [-1, 1]) {
    doorway.box('#344858', s * 3.39, 1.37, 1.95, 0.12, 2.68, 1.41);
    doorway.box('#87a9ad', s * 3.39, 1.37, 2.66, 0.14, 2.68, 0.08);
  }
  f.box('#789895', 1.7, 2.97, 1.95, 8.4, 0.098, 2.81);
  for (const i of [-4,-2,0,2,4]) incline(f, '#687e80', 1.7 + i, 1.03, 3.3, 0.052, 3.98, 3.1, 0.07);
  for (let j = 0; j < 6; j++)
    f.box('#c4d3ca', 1.7, 3.04, 1.12 + j * 0.45, 8.53, 0.06, 0.048);
  f.sign('GYMNASIUM', -8.12, h - 1.05, 1.08, 8.86, 1.25, '#fffdf7');
  for (let i = -4; i <= 4; i++) f.box(ivory, 1.7 + i, 3.09, 2.18, 0.07, 0.09, 2.34);
  for (const s of [-1, 1]) f.post(stone, 1.7 + s * 3.9, 1.45, 2.69, 0.092, 2.9);
  for (let i = -2; i <= 2; i++) f.box('#bfd0d2', 1.7 + i * 1.33, 1.53, 1.28, 0.09, 2.72, 0.09);
  for (const s of [-1, 1]) {
    f.box(ivory, s * 14.55, h / 2, -14.33, 0.94, h + 0.7, 30.7);
    f.box('#394957', s * 15.04, 1, -14.33, 0.13, 2, 28.4);
    f.box('#59859b', s * 15.04, h * 0.78, -14.33, 0.13, 1.41, 28.4);
    for (let i = 0; i < 10; i++) {
      const z = -0.16 - i * 3.15;
      f.box(ivory, s * 15.15, 1.04, z, 0.46, 2.1, 0.48);
      f.box(stone, s * 15.1, h * 0.78, z, 0.27, 1.51, 0.17);
      if (i < 9) for (const dist of [1.13, 2.02])
        f.box('#49667a', s * 15.04, h * 0.4, z - dist, 0.1, 2.51, 0.73);
    }
  }
}

function stairTower(parts, x, z, h, n, r = 2.03, wall = brick) {
  const f = frame(parts, x, z, 0);
  f.post(wall, 0, h / 2 + 0.32, 0, r, h + 0.67);
  for (let i = 1; i < n; i++) {
    const y = (i * h) / n;
    f.post('#385161', 0, y, 0, r + 0.04, 1.08);
    f.post('#292b30', 0, y - 0.23, 0, r + 0.072, 0.043);
    for (const dy of [-0.54, 0.54]) f.post('#b3a69c', 0, y + dy, 0, r + 0.09, 0.07);
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8;
      f.box('#a4b5b8', (r + 0.045) * Math.sin(a), y, (r + 0.045) * Math.cos(a), 0.055, 1.08, 0.07, -a);
    }
  }
  f.post('#514e4b', 0, h + 0.69, 0, r + 0.1, 0.14);
  f.post('#9ba8a3', 0, h + 0.77, 0, r - 0.12, 0.06);
}

function roofAccess(f, x, z, h, w = 3.3) {
  f.box('#954e44', x, h + 0.52, z, w, 1.04, 2.42);
  f.box('#e6e5dc', x, h + 1.11, z, w + 0.25, 0.16, 2.74);
  f.box('#65686a', x, h + 0.51, z + 1.24, w * 0.55, 0.57, 0.12);
}

function glazing(f, x, y, z, w, h, cols, rows) {
  f.box(dark, x, y, z, w, h, 0.16);
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      const pane = ['#427189', '#6091a4', '#34556d', '#53819a'][(col + 3 * row) % 4];
      f.box(pane, x + w * ((col + 0.5) / cols - 0.5), y + h * ((row + 0.5) / rows - 0.5),
        z + 0.09, w / cols - 0.062, h / rows - 0.064, 0.05);
    }
  }
}

function planting(f, x, z, size) {
  f.post('#684f3c', x, size * 0.65, z, 0.08, size * 1.3);
  for (let i = 0; i < 3; i++) {
    const y = (0.64 + i * 0.4) * size, w = size * (0.44 - i * 0.079);
    for (let j = 0; j < 5; j++) {
      const a = i * 0.72 + j * 1.257;
      const u = x + w * 0.59 * Math.sin(a), v = z + w * 0.59 * Math.cos(a);
      f.shrub(j % 2 ? '#446134' : '#4c6e36', u, y, v, w * 0.74, w * 0.49);
      f.shrub(j % 2 ? '#627d3b' : '#58743b', u, y + w * 0.31, v, w * 0.59, w * 0.39);
    }
  }
}

function dormPanel(f, x, w, levels, color, diagonal = false) {
  const h = levels * 1.95;
  f.box(color, x, h / 2, 0.06, w, h, 0.34);
  for (let j = 0; j < levels; j++) {
    const y = (j + 0.5) * 1.95;
    if (diagonal) {
      for (let k = -1; k <= 1; k++) {
        const a = y + 0.39 * k;
        const left = x - w / 2, right = x + w / 2;
        f.face('#53373b', [left, a - 0.49, 0.24], [right, a + 0.45, 0.24], [right, a + 0.49, 0.24],
          [right, a + 0.49, 0.24], [left, a - 0.45, 0.24], [left, a - 0.49, 0.24]);
      }
    } else f.box('#ac642c', x - w / 2, y, 0.23, 0.022, 1.95, 0.03);
    f.box('#f1e8de', x, y, 0.26, 1.06, 1.05, 0.09);
    f.box(glass, x, y, 0.31, 0.93, 0.91, 0.05);
    f.box(ivory, x, y, 0.35, 0.05, 0.91, 0.04);
    if (diagonal) f.box(ivory, x, y - 0.12, 0.35, 0.94, 0.055, 0.04);
  }
}

// A low granite coping follows the stair slope continuously between landings.
function incline(f, color, x, near, far, w, y1, y2, thickness) {
  const a = [x - w / 2, y1, near], b = [x + w / 2, y1, near];
  const c = [x + w / 2, y2, far], d = [x - w / 2, y2, far];
  const lower = ([u, y, v]) => [u, Math.max(0, y - thickness), v];
  f.face(color, a, b, c, a, c, d);
  for (const [p, q] of [[a,b], [b,c], [c,d], [d,a]])
    f.face(color, p, q, lower(q), p, lower(q), lower(p));
}

function stairs(f, width, count, landing, side = '#805144', parapet = 0.26) {
  const run = 0.205, rise = count * 0.088, end = landing + count * run;
  f.box('#c7beb0', 0, rise / 2, landing / 2, width, rise, landing);
  for (let i = 0; i < count; i++) {
    const y = (count - i) * 0.088, z = landing + (i + 0.5) * run;
    f.box('#bdb4aa', 0, y / 2, z, width, y, run);
    f.box('#e4ddce', 0, y - 0.014, z + 0.01, width, 0.028, run + 0.014);
  }
  for (const s of [-1, 1]) {
    const x = s * (width / 2 + 0.115);
    incline(f, side, x, landing, end, 0.26, rise + parapet, parapet, 2);
    incline(f, stone, x, landing, end, 0.31, rise + parapet + 0.045, parapet + 0.045, 0.061);
    f.box(side, x, (rise + parapet) / 2, landing / 2, 0.26, rise + parapet, landing);
    f.box(stone, x, rise + parapet, landing / 2, 0.31, 0.09, landing);
  }
  return rise;
}

function doors(f, width, base, z, count = 6, height = 1.53) {
  f.box('#24272b', 0, base + height / 2, z, width + 0.08, height, 0.09);
  const pitch = width / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * pitch - width / 2;
    f.box(i % 3 ? '#243742' : '#304852', x, base + height / 2, z + 0.05, pitch - 0.025, height - 0.065, 0.04);
    f.box(i % 3 === 0 ? '#344140' : '#20282a', x, base + height * 0.32, z + 0.074,
      pitch - 0.05, height * 0.49, 0.019);
    f.box('#687070', x - pitch / 2, base + height / 2, z + 0.085, 0.028, height, 0.03);
    if (i > 0 && i < count - 1)
      f.box('#c5b8a3', x + pitch * (i % 2 ? 0.38 : -0.38), base + 0.55, z + 0.11, 0.023, 0.34, 0.038);
  }
  for (const y of [0.08, 0.55, height - 0.38])
    f.box('#93948e', 0, base + y, z + 0.09, width, 0.028, 0.034);
}

function porch(f, w, name, {
  steps = 3, depth = 2.1, stairWidth = w, fascia = ivory, pier = '#78463b',
  ink = '#88612c', english, wall = pier, parapet, recess = 0.3, round = false,
} = {}) {
  const rise = stairs(f, stairWidth, steps, depth, wall, parapet);
  const top = 1.83 + rise, doorWidth = Math.min(5.6, w * 0.7);
  // Recessed vestibule, dark transom, glass doors and a coffered soffit.
  f.box('#2c2626', 0, rise + 0.78, recess - 0.16, w * 0.86, 1.56, 0.31);
  const inner = depth - recess;
  f.box('#85776a', 0, rise + 0.008, recess + inner / 2, w * 0.79, 0.018, inner);
  f.box('#433d39', 0, rise + 0.02, recess + 0.29, doorWidth * 0.78, 0.018, 0.53);
  for (const side of [-1, 1]) {
    const jamb = side * (doorWidth / 2 + 0.09);
    f.box('#493d35', jamb, rise + 0.77, recess + inner * 0.22, 0.16, 1.54, inner * 0.48);
    f.box('#a89985', jamb, rise + 0.77, recess + inner * 0.46, 0.17, 1.54, 0.035);
    f.box('#fff2cc', side * w * 0.16, top - 0.39, depth * 0.57, 0.39, 0.035, 0.21);
  }
  doors(f, doorWidth, rise, recess + 0.025);
  for (const s of [-1, 1]) {
    const x = s * w * (w > 8 ? 0.24 : 0.38);
    if (round) f.post(pier, x, rise + 0.8, depth - 0.43, 0.22, 1.6);
    else f.box(pier, x, rise + 0.8, depth - 0.43, 0.37, 1.6, 0.43);
    f.box('#928b83', x, rise + 0.08, depth - 0.43, 0.43, 0.17, 0.48);
  }
  f.box('#655e56', 0, top - 0.29, depth / 2, w - 0.09, 0.08, depth);
  for (let i = -4; i <= 4; i++)
    f.box('#a49d91', i * w / 10, top - 0.35, depth / 2, 0.062, 0.06, depth);
  for (let i = 1; i < 4; i++)
    f.box('#a49d91', 0, top - 0.35, depth * i / 4, w - 0.08, 0.06, 0.055);
  f.box(fascia, 0, top + 0.04, depth / 2, w, 0.62, depth + 0.1);
  f.box('#a6a098', 0, top + 0.37, depth / 2, w + 0.06, 0.05, depth + 0.15);
  if (name) f.sign(name, 0, top + 0.04, depth + 0.074, Math.min(w * 0.68, name.length * 0.91), 0.55, ink);
  if (english) f.sign(english, w * 0.33, top - 0.074, depth + 0.077, w * 0.21, 0.155, '#403936');
}

function hedge(f, x, z, width, height) {
  f.box('#745140', x, 0.12, z, width, 0.24, 0.96);
  const n = Math.ceil(width / 0.7);
  for (let j = 0; j < n; j++)
    f.shrub(j % 2 ? '#537434' : '#436536', x - width / 2 + width * (j + 0.5) / n, 0.34, z, 0.57, height);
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
      const front = frame(parts, -16.5, 55.4, -0.066);
      porch(front, 10.4, '경상학관', { steps: 7, depth: 3.36, recess: 0.19, stairWidth: 9.4, english: 'Business Hall' });
      for (const i of [-1, 0, 1]) front.post('#bebcb7', 1.32 * i, 3.97, 2.28, 0.033, 2.41);
      for (const i of [-9.1, -6.6, 6.52]) planting(front, i, 1.35, 1.26);
      // Vertical school lettering sits beyond the east edge of the portico.
      f.box('#784942', 16.17, h * 0.5, 0.06, 1.61, h, 0.23);
      f.sign('건양대학교', 16.17, h * 0.63, 0.38, 0.96, h * 0.71, '#fff9ed');
      for (const s of [-1, 1]) {
        hedge(front, s * 7.11, 2.16, 3.6, 0.58);
        for (let i = 0; i < 10; i++)
          front.shrub(i % 2 ? '#3f632f' : '#567743', 6.68 + s * 0.73, 0.38 + 0.72 * i,
            0.16, 0.19 + (i % 3) * 0.045, 0.55);
      }
      roofAccess(f, 12, -3.5, h);
      roofAccess(f, -9, -3.6, h);
      return;
    }
    case 'c2': {
      stairTower(parts, -61.73, 59.21, h, 5, 2.03, '#794940');
      stairTower(parts, -43.4, 70.6, h, 5, 2.03, '#794940');
      const north = frame(parts, -51.5, 70.62, Math.PI - 0.025);
      porch(north, 8.5, '인문학관', {
        steps: 10, stairWidth: 9.4, depth: 2.95, recess: 0.21, pier: '#73453d', english: 'Humanities Hall',
      });
      for (const side of [-1, 1]) hedge(north, 6.78 * side, 2.93, 3.08, 0.52);
      const f = frame(parts, -43.45, 78.34, -0.024);
      planting(north, 5.6, 1.31, 1.16);
      roofAccess(f, -21, -8, h);
      roofAccess(f, 7, -4, h);
      return;
    }
    case 'c3': {
      const main = frame(parts, -35, 26.72, -0.031);
      porch(main, 10.3, '자연학관', { steps: 5, depth: 3.17, recess: 0.2, stairWidth: 9.52, english: 'Natural Science Hall' });
      for (const side of [-1, 1]) hedge(main, side * 6.58, 2.21, 2.83, 0.57);
      porch(frame(parts, -57.1, 27.33, -0.031), 5.47);
      const f = frame(parts, -45, 26.98, -0.031);
      for (const i of [-5.5, -2.55, 1.55, 17.2, 20.1]) planting(f, i, 1.09, 1.04);
      for (const i of [-19, -1, 19]) roofAccess(f, i, -4.6, h);
      return;
    }
    case 'c5': {
      const f = frame(parts, 87, -6.49, -0.073);
      const inner = frame(parts, 100.98, 6.04, Math.PI / 2 - 0.073);
      porch(inner, 5.61, '의료공학관', { steps: 2, depth: 2.04, recess: 0.24, stairWidth: 5.72 });
      // Low sheltered side door below the trees, without a second main canopy.
      const side = frame(parts, 82, -6.14, -0.073);
      const height = stairs(side, 3.48, 4, 1.28, '#754137');
      doors(side, 2.7, height, 0.19, 4, 1.39);
      side.box('#3e3734', 0, 1.84, 0.54, 3.62, 0.15, 1.3);
      porch(frame(parts, 108.3, 5.3, -Math.PI / 2 - 0.073), 4.8);
      // The far stair is on the head wall. A second, nearer cylinder
      // faces the southern drive on the short leg of the U.
      for (const [a, b, r] of [[100.92, 11.92, 1.74], [85.64, 13.81, 1.75]]) {
        stairTower(parts, a, b, h, 5, r, '#624345');
        parts.cylinder('#6e6964', a, h + 1.77, b, 0.035, 2.2);
      }
      for (const i of [4.58, 6.76]) planting(inner, i, 2.4, 1.29);
      for (const i of [-14.4, -9.3, 0.5, 5.8]) {
        hedge(f, i, 1.38, 3.75, 0.47);
        planting(f, i + 0.41, 1.7, 2.12);
      }
      for (const i of [-6.4, 10.5]) roofAccess(f, i, -5, h);
      roofAccess(f, 8.2, 23, h);
      f.box(dark, 17.6, h / 2, 27.9, 2.25, h, 0.62);
      for (let j = 1; j < 5; j++) f.box(trim, 17.6, (h * j) / 5, 28.22, 2.3, 0.1, 0.11);
      return;
    }
    case 'c6': {
      const f = frame(parts, 83, -33.29, -0.04);
      const entry = frame(parts, 85, -33.42, -0.04);
      porch(entry, 5.13, '산학협력관', { steps: 8, depth: 1.93, recess: 0.18, stairWidth: 5.96, parapet: 0.6, pier: '#916559' });
      incline(entry, '#bcb6a7', -4.11, 1.2, 6.04, 1.55, 0.71, 0.035, 1);
      for (const side of [-1, 1]) {
        const u = -4.11 + side * 0.72;
        incline(entry, '#757878', u, 1.2, 6.04, 0.047, 1.12, 0.45, 0.05);
        for (let i = 0; i <= 6; i++)
          entry.post('#838687', u, 0.92 - i * 0.112, 1.2 + i * 0.807, 0.024, 0.42);
      }
      for (const i of [-6.25, 4.3, 7.48]) planting(entry, i, 2.58, 1.66);
      hedge(entry, 5.94, 2.3, 4.75, 0.38);
      entry.shrub('#474441', 6.29, 0.92, 2.93, 0.63, 0.97);
      f.box('#976452', -7.32, h - 0.95, 0.06, 6.21, 1.71, 0.22);
      f.sign('산학협력관', -7.32, h - 0.94, 0.21, 5.43, 0.92, ivory);
      roofAccess(f, -6, -5, h);
      roofAccess(f, 16, -4, h);
      return;
    }
    case 'c8': {
      const f = frame(parts, 44.6, -37.71, -0.066);
      // The arch rises from the upper landing, with a recessed six-leaf entrance.
      f.box(ivory, 0, h / 2, 0.14, 7.14, h, 0.64);
      glazing(f, 0, h * 0.763, 0.51, 6.34, 3.05, 8, 9);
      for (let i = -4; i <= 4; i++)
        f.box(stone, 0.79 * i, h * 0.765, 0.68, 0.32, 3.23, 0.39);
      const base = stairs(f, 5.54, 9, 2.35, '#918b80');
      for (const s of [-1, 1]) {
        glazing(f, s * 2.79, 2.25, 0.53, 1.28, 3.48, 3, 5);
        f.box(stone, s * 1.82, 1.76, 0.62, 0.46, 2.19, 0.49);
        f.box('#c7b9ab', s * 1.82, 2.68, 0.65, 0.58, 0.13, 0.61);
        hedge(f, s * 5.4, 3.27, 4.22, 0.52);
        for (const i of [3.95, 6.85]) planting(f, s * i, 2.37, 1.29);
      }
      arch(f, '#b7a89b', 0, base, 0.51, 3.67, 3.53);
      arch(f, '#23343d', 0, base, 0.57, 3.22, 3.32);
      for (let i = -3; i <= 3; i++) {
        const height = 1.89 + Math.sqrt(1.43 ** 2 - (i * 0.45) ** 2);
        f.box('#151d24', i * 0.45, base + height / 2, 0.65, 0.049, height, 0.06);
      }
      for (const y of [2.49, 3.06, 3.54])
        f.box('#14191b', 0, y, 0.65, y > 3.5 ? 2.35 : 3.17, 0.052, 0.07);
      // An outer stone arch stands proud of the recessed glazed opening.
      archReveal(f, 0, base, 0.74, 1.32, 3.2, 3.33, 0.22, stone);
      doors(f, 3.07, base, 0.68, 6, 1.43);
      f.box('#4d393b', 0, 4.56, 0.93, 4.17, 0.51, 0.18);
      f.sign('매직센터', 0, 4.56, 1.041, 3.42, 0.44, '#ead499');
      f.box(stone, 0, h - 0.13, 0.51, 7.44, 0.24, 1.14);
      f.box(ivory, 0, h + 0.11, 0.45, 7.61, 0.22, 1.28);
      return;
    }
    case 'c9': {
      const court = frame(parts, 71.45, -89.2, Math.PI / 2 - 0.035);
      const south = frame(parts, 66.1, -85.48, Math.PI - 0.038);
      dormPanel(court, -5.01, 1.52, p.levels, '#683a40', true);
      dormPanel(south, 4.47, 1.76, p.levels, '#61383e', true);
      for (const front of [south, court]) {
        front.box('#454743', 0, h + 0.28, 0.03, 10.82, 0.5, 0.41);
        front.box(stone, 0, h + 0.02, 0.06, 10.87, 0.1, 0.49);
      }
      for (const x of [-3, 2, 2.55, 2.87, 3.25]) {
        south.post('#606366', x, h + 0.86, -1.12, 0.043, 1.37);
        south.box('#a6a69e', x, h + 1.33, -1.11, 0.12, 0.71, 0.16);
      }
      for (const x of [-3.2, -1.42, 0.66, 3.52]) planting(south, x, 0.91, 1.05);
      hedge(south, 0.35, 0.94, 8.97, 0.48);
      planting(court, -3.65, 1.22, 1.33);
      porch(court, 5.54, '현암학사', { steps: 5, depth: 2.23, recess: 0.22, pier: stone });
      porch(frame(parts, 71.3, -94.6, Math.PI / 2 - 0.035), 1.97, null, {
        depth: 1.28, steps: 4, pier: stone, recess: 0.42,
      });
      porch(frame(parts, 69, -77.76, -0.03), 4.86, null, { pier: stone });
      return;
    }
    case 'c28': {
      gable(frame(parts, 40.73, -89.06, Math.PI / 2 - 0.016), 0, h + 0.34, 0, 7.7, 15.1, 1.18, '#904a41');
      gable(frame(parts, 29.73, -91.98, Math.PI / 2 - 0.016), 0, h + 0.34, 0, 7.7, 11.05, 1.18, '#904a41');
      const f = frame(parts, 37, -85.26, -0.012);
      // Narrow stair lights on the two end walls. Their UVs are centred on one bay.
      const parking = frame(parts, 48.97, -96.12, -2.15);
      parking.post('#747673', 0, 0.54, 0, 0.025, 1.1);
      parking.box('#414475', 0, 1.06, 0, 0.57, 0.37, 0.042);
      parking.sign('P', 0, 1.06, 0.034, 0.3, 0.29, ivory);
      const east = frame(parts, 48.25, -89.28, -Math.PI / 2 - 0.016);
      east.box('#884d43', 0, h * 0.5, 0.07, 7.69, h, 0.19);
      for (let j = 0; j < p.levels; j++) {
        const y = (j + 0.5) * 1.95;
        glazing(east, 0.13, y, 0.18, 0.72, 0.94, 2, 1);
        east.box(trim, 0, y + 0.93, 0.19, 7.78, 0.083, 0.11);
      }
      for (const side of [-1, 1]) planting(east, 2.33 * side, 0.54, 0.99);
      f.box('#bed19d', 0, h * 0.6, 0.13, 3.51, h * 0.8, 0.28);
      for (let j = 1; j < p.levels; j++) {
        glazing(f, 0, (j + 0.5) * 1.95, 0.28, 1.32, 1.14, 2, 2);
        f.box(trim, 0, j * 1.95, 0.3, 3.67, 0.09, 0.09);
      }
      f.box('#e1aa4e', 10.19, 2.12, 0.46, 2.02, 0.65, 1.38);
      for (const i of [3.54, 6.1, 8.07]) planting(f, i, 1.08, 1.07);
      porch(f, 5.41, '봉소학사', { steps: 4, depth: 1.9, recess: 0.25, fascia: '#e6b052', ink: '#563d31', pier: '#e5d4af' });
      return;
    }
    case 'c10': {
      for (const [u, v, span] of [[50.45, -103.64, 13.5], [63.55, -100.64, 12.6]]) {
        const f = frame(parts, u, v, -0.021);
        const bay = span / 7;
        for (const i of u > 57 ? [-3, -2, 3] : [-3, 2, 3])
          dormPanel(f, bay * i, bay, p.levels, '#ef9a45');
        for (const i of [-1, 0, 1]) planting(f, i * 2.29, 1.34, 1.31);
        f.box('#454249', 0, h + 0.28, -2.51, span + 0.27, 0.33, 5.62);
        f.box('#746e70', 0, h + 0.5, -2.51, span + 0.14, 0.11, 5.48);
      }
      const f = frame(parts, 56.43, -100.68, -0.021);
      f.box('#414950', 0, h / 2, -1.57, 1.73, h, 3.66);
      f.box('#545054', 0, h + 0.18, -1.53, 1.83, 0.41, 3.8);
      glazing(f, 0, h / 2, 0.29, 1.73, h - 0.27, 3, 20);
      for (let i = -1; i <= 1; i++) f.box(ivory, 0.58 * i + 0.29, h / 2, 0.43, 0.034, h - 0.25, 0.04);
      for (let i = 1; i <= 19; i++)
        f.box(ivory, 0, 0.135 + (h - 0.27) * i / 20, 0.43, 1.74, i % 4 ? 0.038 : 0.108, 0.036);
      porch(f, 4.89, '구연학사', { steps: 8, stairWidth: 5.31, depth: 1.98, pier: stone, recess: 0.5 });
      hedge(f, 4.15, 1.47, 2.01, 0.33);
      return;
    }
    case 'c11': {
      const f = frame(parts, 7, -90.13, -0.025);
      // Banya: continuous glass ribbons behind deep white piers.
      const pitch = 1.67;
      f.box('#26323c', 0, h / 2, 0.12, 18.5, h, 0.28);
      for (let i = 0; i < 12; i++) {
        const x = (i - 5.5) * pitch;
        f.box('#f7f6ef', x, h / 2, 0.39, 0.81, h, 0.97);
        for (let j = 1; j < 16; j++)
          f.box('#d9dad6', x, j * h / 16, 0.884, 0.81, 0.013, 0.016);
      }
      for (let i = -5; i <= 5; i++) {
        const x = i * pitch;
        for (let j = 0; j < 4; j++) {
          const y = j * 1.95;
          f.box(['#34474b', '#283e40', '#355256', '#7299a3'][j], x, y + 1.09, 0.28, 0.88, 1.55, 0.062);
          f.box('#aec1c4', x, y + 0.29, 0.34, 0.88, 0.38, 0.13);
          for (const side of [-1, 1])
            f.box('#557483', x + 0.206 * side, y + 0.29, 0.42, 0.37, 0.26, 0.043);
          f.box('#e1e6df', x, y + 0.08, 0.48, 0.89, 0.055, 0.34);
        }
      }
      f.box(ivory, 0, h, 0.3, 19.36, 0.63, 1.19);
      f.box('#55827b', 0, h + 0.44, -3.64, 16.27, 0.38, 5.92);
      for (let i = -5; i <= 5; i++) {
        f.box('#182226', i * pitch, h - 0.66, 0.32, 0.88, 0.68, 0.13);
        f.box('#d5e0e4', i * pitch, h - 0.96, 0.39, 0.85, 0.13, 0.13);
      }
      f.sign('반야학사', 7.1, h, 0.92, 3.65, 0.54, '#a47d40');
      const vestibule = frame(parts, 7.02, -90.12, -0.025);
      const base = stairs(vestibule, 2.72, 4, 2.16, stone, 0.035);
      doors(vestibule, 2.46, base, 0.93, 4, 1.72);
      vestibule.box('#efece6', 0, 2.29, 1.38, 3.11, 0.43, 1.78);
      for (const side of [-1, 1]) {
        // Sloping cheeks that meet the low end of the steps.
        const u = 1.23 * side, v = 1.54 * side;
        const point = (x, y) => [x, y, 3.25 - y * 0.43];
        const a = point(u, 0), b = point(v, 0), c = point(v, 2.51), d = point(u, 2.51);
        vestibule.face(ivory, a, b, c, a, c, d);
        for (const [x, col] of [[u, '#aaa39a'], [v, '#ebe9e5']]) {
          const q = [x, 0, 0.78], r = [x, 2.51, 0.78];
          vestibule.face(col, q, r, point(x, 0), r, point(x, 0), point(x, 2.51));
        }
      }
      return;
    }
    case 'c12': {
      const f = frame(parts, x, z, -1.116);
      f.box(stone, 0, h + 0.41, -0.4, 4.56, 0.82, 3);
      const entry = frame(parts, -7.94, -87.78, -1.116);
      entry.box('#476659', 0, 1.97, 1.24, 4.39, 0.26, 3.1);
      entry.box('#86aaa2', 0, 2.13, 1.24, 4.45, 0.065, 3.11);
      for (const i of [-1, 1]) entry.post(stone, 1.96 * i, 0.92, 2.49, 0.075, 1.84);
      doors(entry, 3.54, 0.06, 0.18);
      entry.sign('선행화학사', 0, 1.97, 2.82, 2.56, 0.24, '#f9eedc');
      for (let i = -4; i <= 4; i++)
        f.box('#babdb8', i * 1.73, h * 0.5, 3.015, 0.023, h - 0.3, 0.028);
      return;
    }
    case 'c14': {
      // Use the same re-entrant corner as the floor editor and route graph.
      const [a, b] = p.outline.slice(3, 5);
      const lobby = frame(parts, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(a[1] - b[1], a[0] - b[0]));
      glazing(lobby, 0, h * 0.48, 0.13, 2.86, h * 0.91, 4, 6);
      for (const i of [-1, 0, 1])
        lobby.box('#302932', i * 0.72, h * 0.62, 0.36, 0.073, h * 0.59, 0.28);
      lobby.box(stone, 0, h - 0.47, 0.27, 3.04, 0.075, 0.59);
      porch(lobby, 3.76, '학군단', {
        depth: 1.68, steps: 10, stairWidth: 3.01, pier: '#75463d', recess: 0.39, ink: dark,
      });
      for (const s of [-1, 1]) {
        hedge(lobby, s * 3.44, 2.38, 2.84, 0.4);
        for (const i of [2.31, 3.77, 5.23]) planting(lobby, i * s, 2.71, 1.34);
      }
      for (const x of [2.56, 4.34]) {
        for (const j of [-1, 0, 1]) lobby.box('#b75636', x, 0.24, 3.84 + j * 0.084, 1.38, 0.052, 0.068);
        for (const j of [-1, 1]) lobby.box('#393431', x + j * 0.46, 0.12, 3.84, 0.058, 0.24, 0.23);
      }
      const west = frame(parts, -100.38, -59.65, -1.348);
      for (let floor = 0; floor < 3; floor++) {
        west.box(stone, -0.43, 0.12 + floor * 1.95, -2.36, 1.13, 0.19, 4.57);
        west.box(ivory, -0.97, 0.38 + floor * 1.95, -2.36, 0.087, 0.48, 4.57);
      }
      const east = frame(parts, -89.7, -66.28, 0.218);
      // Pair of narrow windows cut into the inner ends of both wings.
      for (const s of [-1, 1]) {
        const wing = s < 0 ? frame(parts, ...b, -1.348) : frame(parts, ...a, 0.218);
        for (let i = 0; i < 3; i++) {
          wing.box('#814e44', s * 0.81, 0.975 + i * 1.95, 0.04, 1.61, 1.95, 0.09);
          for (const dx of [0.38, 0.98])
            wing.box('#393335', s * dx, 0.975 + i * 1.95, 0.102, 0.21, 0.93, 0.052);
        }
      }
      // The basement light well runs along the outside wall under a green hood.
      for (let i = 0; i < 10; i++) {
        const z = -4.66 + i * 0.54;
        east.box('#314d50', 0.61, 0.97, z, 1.19, 0.062, 0.54);
        east.box('#314d50', 1.23, 0.66, z, 0.08, 0.61, 0.54);
        east.box('#869a9a', 0.63, 1.01, z - 0.26, 1.24, 0.038, 0.033);
        east.box('#869a9a', 1.27, 0.7, z - 0.26, 0.042, 0.64, 0.033);
      }
      east.box('#703e36', 1.24, 0.23, -2.29, 0.16, 0.46, 5.23);
      return;
    }
    case 'c24': {
      const f = frame(parts, x, z, -0.04);
      f.box(stone, 0, h / 2 + 0.6, -2.91, 6.18, h + 1.2, 3.07);
      f.box(glass, 0, h * 0.52, -4.54, 3.61, h, 0.19);
      f.box(dark, 0, 1.98, -5.26, 7.41, 0.55, 3.04);
      f.box(trim, -14.45, h / 2, 0, 1.87, h + 0.45, 8.45);
      const front = frame(parts, x, z, Math.PI - 0.04);
      glazing(front, 0, h * 0.52, 4.69, 3.59, h, 4, 8);
      front.box('#a4a094', 0, 0.115, 5.54, 5.18, 0.23, 2.26);
      for (let i = 0; i < 3; i++)
        front.box('#bbb8ae', 0, 0.033 * (3 - i), 6.73 + i * 0.175, 5.26, 0.066 * (3 - i), 0.18);
      doors(front, 4.33, 0.23, 4.95, 6, 1.44);
      for (const i of [-1, 1]) {
        front.box('#e4e0da', i * 3.53, 0.34, 6.21, 1.68, 0.68, 1.44);
        for (const u of [-0.52, 0, 0.52]) front.shrub('#426039', i * 3.53 + u, 0.79, 6.21, 0.42, 0.32);
      }
      for (const s of [-1, 1]) front.post(stone, s * 3.18, 0.86, 6.38, 0.12, 1.72);
      for (const i of [-1, 1]) {
        front.box('#9e5941', i * 14.87, h / 2, 4, 0.41, h, 0.42);
        for (let j = 1; j <= 4; j++)
          front.box('#c6b8a0', i * 9, j * 1.95 - 0.05, 4.03, 12.04, 0.11, 0.19);
      }
      front.box(ivory, -9.3, 2, 4.19, 6.59, 0.62, 0.058);
      front.sign('충남테크노파크', -9.3, 2, 4.24, 5.34, 0.42, dark);
      front.sign('바이오센터', 0, 1.98, 6.81, 4.9, 0.55, ivory);
    }
  }
}
