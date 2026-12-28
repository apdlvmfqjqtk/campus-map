import { feature, stations } from './bongso.js';
import { basementFurniture } from './commons.js';

const ivory = '#fffaf0',
  steel = '#8c9ba1',
  black = '#29353c',
  birch = '#e5be8e';
const oak = '#bc8151',
  mint = '#a6d5d3',
  white = '#f6f8f8';
const pair = [-1, 1];

// Work from the doorway looking in, with the far wall at v = 0. Each part
// uses its centre in plan and the height of its bottom above the floor.
// Marks are the coarser footprints used by the SVG editor and flat map.
export function fitOut(key, r, draw, detail = false, mark = () => {}) {
  const { w, h: d, kind } = r;
  const mode = feature(key, r);
  const flip = r.door === 'top' || (kind === 'dorm' && r.door === 'none' && r.y >= 9.5);
  const X = (u) => r.x + (flip ? w - u : u);
  const Z = (v) => r.y + (flip ? d - v : v);
  const part = (color, u, v, b, width, depth, height, axis) =>
    draw(color, X(u), 0.118 + b + height / 2, Z(v), width, height, depth, axis);
  function footprint(label, u, v, a, b, color, shape) {
    const x = X(u) - a / 2,
      y = Z(v) - b / 2;
    if (x >= r.x && x + a <= r.x + w && y >= r.y && y + b <= r.y + d)
      mark({ label, x, y, w: a, h: b, color, shape });
  }
  function floor(color, grout, pitch = 0.52) {
    part(color, w / 2, d / 2, -0.012, w, d, 0.023);
    if (!detail) return;
    for (let x = pitch; x < w; x += pitch) part(grout, x, d / 2, 0.011, 0.009, d, 0.003);
    for (let z = pitch; z < d; z += pitch) part(grout, w / 2, z, 0.011, w, 0.009, 0.003);
  }
  function windowBay(x, width, blind = false) {
    part('#303d44', x, 0.14, 0.83, width, 0.09, 1.23);
    for (const s of pair) part('#556975', x + (s * width) / 4, 0.195, 0.9, width / 2 - 0.085, 0.036, 1.08);
    if (blind) part('#b7bdba', x, 0.235, 1.68, width + 0.04, 0.075, 0.42);
    part(ivory, x, 0.18, 0.78, width + 0.07, 0.22, 0.06);
  }
  function table(x, z, a, b, top = birch, pedestal = false) {
    footprint('테이블', x, z, a, b, top);
    part(top, x, z, 0.72, a, b, 0.065);
    if (pedestal) {
      part(black, x, z, 0.01, 0.48, 0.48, 0.045, 'y');
      part(black, x, z, 0.05, 0.082, 0.082, 0.68, 'y');
    } else
      for (const s of pair) {
        for (const t of pair)
          part(black, x + s * (a / 2 - 0.055), z + t * (b / 2 - 0.05), 0.02, 0.045, 0.045, 0.7);
        part(black, x + s * (a / 2 - 0.055), z, 0.018, 0.045, b - 0.065, 0.04);
      }
  }
  function oven(x, z, b = 0.785, body = '#25292e') {
    footprint('전자레인지', x, z, 0.58, 0.43, '#be6e2d', 'microwave');
    part(body, x, z, b, 0.58, 0.43, 0.35);
    part('#101b24', x - 0.05, z + 0.219, b + 0.035, 0.41, 0.02, 0.27);
    part('#354853', x - 0.05, z + 0.232, b + 0.07, 0.35, 0.01, 0.19);
    for (const offset of [0.08, 0.215])
      part(steel, x + 0.215, z + 0.23, b + offset, 0.059, 0.046, 0.059, 'z');
  }
  function bins(x, z, side = false) {
    for (let i = 0; i < 5; i++) {
      const v = z + (side ? i * 0.53 : 0),
        u = x + (side ? 0 : i * 0.53);
      const body = [steel, steel, steel, '#157da4', '#1e5c5c'][i],
        axis = i < 3 ? 'y' : undefined;
      footprint('분리수거함', u, v, 0.43, 0.43, body, axis);
      part(body, u, v, 0.02, 0.43, 0.43, 0.64, axis);
      part('#dce4e2', u, v, 0.64, 0.46, 0.46, 0.065, axis);
      part(black, u, v, 0.7, 0.37, 0.37, 0.02, axis);
    }
  }
  function notice(x, z) {
    part('#278158', x, z, 0.96, 1.95, 0.07, 0.88);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 2; j++)
        part(i === 1 ? '#f2d592' : ivory, x - 0.75 + i * 0.37, z + 0.04, 1 + j * 0.42, 0.325, 0.012, 0.37);
  }
  function glass(x, z, length, side = false) {
    const panel = (c, b, a, h, t, offset = 0) =>
      part(c, x + (side ? 0 : offset), z + (side ? offset : 0), b, side ? t : a, side ? a : t, h);
    panel('#afcacb', 0.07, length, 0.79, 0.045);
    panel('#f8ffff', 0.87, length, 0.11, 0.05);
    panel(steel, 0.025, length, 0.075, 0.09);
    panel(steel, 1.86, length, 0.05, 0.06);
    const n = Math.ceil(length / 1.65);
    for (let i = 0; i <= n; i++) panel(steel, 0.04, 0.045, 1.84, 0.065, length * (i / n - 0.5));
  }
  const kit = { w, d, part, footprint, floor, table, oven, bins, glass, windowBay };
  if (kind === 'hall') {
    if (detail && stations(key, r).length) {
      const muted = mode === 'dim';
      part(muted ? '#909487' : '#ebebdc', w / 2, 0.045, 0, w, 0.09, 2.4);
      part('#36383b', w / 2, 0.11, 0, w, 0.06, 0.12);
      const entry = stations(key, r).at(-1).x - r.x + 1.27;
      part(oak, entry, 0.105, 0.02, 1.27, 0.09, 2.26);
      part('#50565a', entry, 0.16, 0.02, 1.09, 0.035, 2.18);
      part('#343b42', entry, 0.185, 0.02, 1.01, 0.03, 2.12);
      part(steel, entry - 0.41, 0.21, 0.79, 0.031, 0.055, 0.53);
    }
    if (mode === 'dim') floor('#707779', '#5e6469', 0.68);
    if (mode === 'bins' || mode === 'dim') {
      const pos = mode === 'dim' ? 3.12 : 11.95;
      bins(pos, 0.36);
      notice(pos + 1, 0.15);
    }
    if (mode === 'admin') {
      for (let i = 0; i < 16; i++) part(oak, 0.1, 0.2 + i * 0.19, 0, 0.1, 0.095, 1.86);
      glass(w / 2, 0.11, w - 0.2);
      part('#0e9363', w - 0.39, d - 0.85, 0.01, 0.49, 0.4, 1.14);
      part(white, w - 0.39, d - 0.64, 0.5, 0.395, 0.02, 0.58);
      part('#cf4339', w - 0.39, d - 0.62, 0.73, 0.19, 0.022, 0.18);
    }
    if (mode === 'sorting') {
      bins(0.35, 0.96, true);
      part('#307e57', 0.12, d / 2, 1, 0.065, 2.6, 0.83);
      for (let i = 0; i < 6; i++) part(ivory, 0.165, 0.97 + i * 0.41, 1.15, 0.02, 0.35, 0.52);
    }
    if (mode === 'passage') {
      glass(0.81, d - 0.1, 1.6);
      glass(w - 0.81, d - 0.1, 1.6);
    }
    for (const item of stations(key, r)) {
      const x = item.x - r.x + item.w / 2,
        z = item.y - r.y + item.h / 2;
      if (item.kind === 'microwave') {
        table(x, z, item.w, item.h, oak, true);
        oven(x, z);
      } else {
        footprint('정수기', x, z, 0.5, 0.54, '#368abb', 'purifier');
        part(black, x, z, 0, 0.54, 0.57, 0.085);
        part(white, x, z, 0.085, 0.5, 0.54, 1.33);
        part(steel, x, z + 0.28, 0.69, 0.41, 0.06, 0.04);
        part(ivory, x - 0.26, 0.136, 1.61, 0.59, 0.035, 0.41);
        part('#6e7b83', x - 0.4, 0.16, 1.7, 0.17, 0.018, 0.26);
        for (let j = 0; j < 4; j++)
          part(j === 0 ? '#a36250' : black, x - 0.16, 0.16, 1.69 + j * 0.068, 0.24, 0.018, 0.025);
        for (const s of pair) {
          part(steel, x + s * 0.12, z + 0.276, 0.88, 0.1, 0.015, 0.15);
          part(white, x + s * 0.12, z + 0.318, 0.99, 0.085, 0.09, 0.22, 'y');
          part(s < 0 ? '#d05b4c' : '#3398c8', x + s * 0.12, z + 0.32, 1.21, 0.07, 0.07, 0.012, 'y');
        }
      }
    }
    return;
  }
  if (kind === 'lobby') {
    floor('#c6c6bb', '#a3afa9', 0.67);
    part('#e6e7d7', 1.45, 0.075, 0, 2.9, 0.15, 2.16);
    part('#292f34', 1.45, 0.16, 0, 2.9, 0.025, 0.11);
    glass(w / 2, d - 0.1, w - 0.1);
    for (const s of pair) {
      part('#edb525', w / 2 + s * 1.5, d - 0.7, 0.015, 1.12, 0.35, 0.03);
      footprint('점자 블록', w / 2 + s * 1.5, d - 0.7, 1.12, 0.35, '#eab225');
      for (const j of pair) part(steel, w / 2 + s * 1.5 + j * 0.82, d - 0.12, 0.03, 0.055, 0.1, 1.88);
      for (const t of pair) part(steel, w / 2 + s * 1.5 + t * 0.12, d - 0.17, 0.64, 0.04, 0.045, 0.77);
    }
    notice(1.34, 0.18);
    table(1.45, 1.57, 2.2, 0.8);
    part(oak, 1.46, 1.26, 0.78, 1.6, 0.07, 0.41);
    part(birch, 1.5, 0.52, 0.05, 2.7, 0.45, 0.42);
    footprint('벤치', 1.5, 0.52, 2.7, 0.45, birch);
    footprint('택배 카트', w - 0.75, d - 1.8, 0.84, 1.24, oak);
    part(black, w - 0.75, d - 1.8, 0.16, 0.84, 1.24, 0.1);
    part(oak, w - 0.75, d - 1.8, 0.26, 0.72, 0.76, 0.58);
    for (const s of pair) part(black, w - 0.75 + s * 0.4, d - 1.25, 0.19, 0.045, 0.04, 0.86);
    part(black, w - 0.75, d - 1.25, 1.04, 0.84, 0.04, 0.045);
    return;
  }
  if (kind === 'dorm') {
    if ((!r.layout && !detail) || w < 2.55 || d < 5.5) return;
    floor('#d6a16d', '#bb8e68', 0.51);
    part('#edc469', w / 2, 0.085, 0, w - 0.1, 0.11, 2.24);
    windowBay(w / 2, w * 0.71, true);
    for (const s of pair) {
      const x = w / 2 + s * w * 0.412;
      part(steel, x, 0.21, 1.55, 0.09, 0.12, 0.45);
      part('#c5c5ae', x, 0.314, 1.65, 0.36, 0.104, 0.36, 'z');
      part('#848e8f', x, 0.37, 1.691, 0.28, 0.016, 0.28, 'z');
      part(ivory, x, 0.39, 1.776, 0.11, 0.025, 0.11, 'z');
    }
    part('#aaa399', w / 2, d - 0.47, 0.015, w - 0.25, 0.78, 0.035);
    for (const s of pair) {
      const x = s < 0 ? 0.41 : w - 0.41;
      footprint('옷장', x, d - 0.76, 0.6, 1.15, birch);
      part(birch, x, d - 0.76, 0.04, 0.6, 1.15, 1.97);
      for (let i = 0; i < 2; i++) {
        part(ivory, x - s * 0.31, d - 1.03 + i * 0.55, 0.48, 0.04, 0.53, 1.49);
        part(steel, x - s * 0.35, d - 0.8 + i * 0.1, 1.08, 0.032, 0.024, 0.27);
        part('#eecfab', x - s * 0.31, d - 0.75, 0.07 + i * 0.2, 0.04, 1.08, 0.19);
      }
      if (s < 0) part('#96b3be', x + 0.336, d - 1.03, 0.63, 0.01, 0.41, 1.24);
    }
    const bunk = r.layout === 'quad' || r.layout === 'shared';
    function bed(x, z, len) {
      footprint(bunk ? '이층 침대' : '침대', x, z, 0.92, len, '#8eafc3');
      for (const s of pair)
        for (const t of pair)
          part(steel, x + s * 0.43, z + t * (len / 2 - 0.04), 0.02, 0.055, 0.055, bunk ? 1.82 : 0.44, 'y');
      for (const height of bunk ? [0.33, 1.46] : [0.34]) {
        part(oak, x, z, height, 0.93, len, 0.095);
        part(white, x, z, height + 0.095, 0.88, len - 0.07, 0.14);
        part('#e2ebed', x, z - len * 0.32, height + 0.235, 0.61, 0.32, 0.07);
      }
      if (bunk) {
        for (const s of pair) {
          part(birch, x, z + s * (len / 2 - 0.025), 1.54, 0.91, 0.05, 0.36);
          for (const b of [1.74, 1.86]) part(birch, x + s * 0.44, z - 0.22, b, 0.046, len - 0.46, 0.07);
        }
      }
    }
    function desk(s, z) {
      const edge = s < 0 ? 0.13 : w - 0.13;
      const u = (t) => edge - s * t;
      footprint('책상', u(0.34), z, 0.66, 1.01, birch);
      part(birch, u(0.34), z, 0.71, 0.68, 1.01, 0.065);
      for (const i of pair) {
        part(birch, u(0.28), z + i * 0.48, 0.02, 0.54, 0.044, 0.69);
        part(birch, u(0.14), z + i * 0.48, 0.76, 0.28, 0.044, 0.92);
      }
      for (const y of [1.19, 1.62]) part(birch, u(0.14), z, y, 0.3, 1, 0.055);
      part(black, u(0.86), z, 0.41, 0.39, 0.42, 0.084);
      part(black, u(1.04), z, 0.48, 0.075, 0.43, 0.46);
      part(steel, u(0.86), z, 0.07, 0.055, 0.055, 0.34, 'y');
      part(black, u(0.86), z, 0.035, 0.37, 0.37, 0.055, 'y');
    }
    function drawers(s, z) {
      for (let i = 0; i < 4; i++) {
        const a = 0.26 + i * 0.22,
          x = s < 0 ? a : w - a;
        part(birch, x, z, 0.02, 0.22, 0.51, 1.27 - 0.31 * i);
        part(oak, x, z + 0.26, 1.1 - 0.31 * i, 0.12, 0.018, 0.025);
      }
    }
    if (bunk) {
      for (const s of pair) {
        bed(s < 0 ? 0.6 : w - 0.6, d - 3.02, 2.04);
        drawers(s, d - 1.71);
        for (const z of [0.86, 1.89]) desk(s, z);
      }
    } else {
      const length = (d - 1.82) / 2;
      for (let i = 0; i < 2; i++) {
        bed(w - 0.62, 0.36 + length * (i + 0.5), length - 0.05);
        desk(-1, 1 + i * 1.15);
      }
      drawers(-1, d - 1.72);
      part(white, 0.44, d - 2.38, 0.04, 0.57, 0.54, 1.19);
      part(steel, 0.735, d - 2.38, 0.81, 0.024, 0.53, 0.035);
    }
    return;
  }
  if (['wash', 'wc', 'shower'].includes(kind)) {
    floor('#acb6b9', '#849399', 0.39);
    const basin = (x, z) => {
      footprint('세면대', x, z, 0.53, 0.58, white);
      part(white, x, z, 0.018, 0.21, 0.27, 0.67, 'y');
      part(white, x, z, 0.65, 0.51, 0.59, 0.17, 'y');
      part('#adc4cc', x, z, 0.815, 0.36, 0.42, 0.03, 'y');
      part(steel, x + (x < w / 2 ? -0.16 : 0.16), z, 0.83, 0.04, 0.045, 0.17);
    };
    function lockers(n, rows) {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < rows; j++) {
          const h = 1.82 / rows,
            z = d - 0.37 - i * 0.44;
          part(white, 0.38, z, 0.085 + j * h, 0.5, 0.429, h - 0.026);
          part(steel, 0.643, z + 0.14, 0.17 + j * h + h * 0.5, 0.03, 0.065, 0.055);
        }
    }
    if (kind === 'wc') {
      windowBay(w / 2, w * 0.58);
      basin(0.45, d - 0.78);
      part('#aec8d0', 0.14, d - 0.77, 1.02, 0.04, 0.74, 0.83);
      const size = (d - 2.55) / 4;
      for (let i = 0; i < 4; i++) {
        const v = 0.22 + (i + 0.5) * size;
        const mop = mode === 'cleaning' && i === 3;
        footprint(
          mop ? '청소칸' : i ? '변기' : '비데',
          w - 0.83,
          v,
          1.36,
          size - 0.02,
          mop ? '#5b94b4' : '#c99e76'
        );
        part(birch, w - 0.85, v + size / 2, 0.12, 1.46, 0.045, detail ? 0.74 : 1.43);
        part(oak, w - 1.57, v, 0.15, 0.04, size - 0.075, detail ? 0.48 : 1.24);
        if (mop) {
          part(white, w - 0.61, v, 0.02, 0.7, 0.63, 0.26);
          part(steel, w - 0.61, v, 0.28, 0.58, 0.51, 0.02);
          part('#218ace', w - 0.84, v, 0.31, 0.36, 0.35, 0.37, 'y');
          part(steel, w - 0.84, v, 0.55, 0.043, 0.045, 1.12);
        } else {
          part(white, w - 0.31, v, 0.15, 0.25, 0.43, 0.58);
          part(white, w - 0.69, v, 0.035, 0.6, 0.39, 0.4, 'y');
          part(i ? '#cedadf' : '#508cbe', w - 0.69, v, 0.435, 0.58, 0.42, 0.056, 'y');
          part(white, w - 0.7, v, 0.49, 0.49, 0.35, 0.025, 'y');
          if (!i) part('#4782b5', w - 0.63, v + 0.27, 0.44, 0.26, 0.12, 0.055);
        }
      }
      if (r.name.includes('여자')) {
        for (const v of [1.36, 2.16]) basin(0.45, d - v);
      } else {
        part('#2c485b', w - 0.14, d - 1.22, 0.05, 0.068, 2.14, 1.45);
        for (let i = 0; i < 3; i++) {
          const v = d - 0.5 - i * 0.7;
          part(white, w - 0.36, v, 0.27, 0.31, 0.36, 0.68, 'y');
          part('#b4d1dc', w - 0.45, v, 0.51, 0.22, 0.25, 0.37, 'y');
          if (i < 2) part(mint, w - 0.47, v - 0.35, 0.35, 0.62, 0.046, 1.04);
        }
      }
    } else if (kind === 'wash') {
      part(steel, 0.54, 2.21, 0.05, 0.73, 3.64, 0.78);
      part('#536772', 0.54, 2.21, 0.83, 0.52, 3.42, 0.022);
      footprint('세면대', 0.54, 2.21, 0.73, 3.64, steel);
      part('#97b6c1', 0.165, 2.21, 1.12, 0.075, 3.65, 0.85);
      for (let i = 0; i < 4; i++) {
        const z = 0.94 + i * 0.84;
        part(white, 0.25, z, 0.85, 0.06, 0.06, 0.28);
        part(steel, 0.39, z, 1.08, 0.29, 0.05, 0.05);
      }
      for (const z of [1.36, 2.35]) {
        basin(w - 0.43, z);
        part('#a3c3cd', w - 0.17, z, 1, 0.085, 0.81, 0.95);
      }
      lockers(3, 3);
      part(birch, 0.51, d - 2.06, 0.18, 0.51, 1.14, 0.25);
      glass(w - 0.17, d - 1.03, 1.7, true);
    } else {
      windowBay(w / 2, w * 0.62);
      if (mode !== 'connected') lockers(4, 2);
      else glass(0.15, d - 0.98, 1.6, true);
      const pitch = (d - 2.31) / 4;
      for (const s of pair)
        for (let i = 0; i < 4; i++) {
          const u = (t) => (s < 0 ? t : w - t),
            z = 0.3 + pitch * (i + 0.5);
          footprint('샤워 칸', u(0.65), z, 1.04, pitch - 0.03, mint);
          part('#a7c7d5', u(0.17), z, 1.09, 0.05, 0.58, 0.66);
          part(steel, u(0.24), z, 0.57, 0.04, 0.04, 1.26);
          part(steel, u(0.39), z, 1.8, 0.33, 0.04, 0.04);
          part(black, u(0.55), z, 1.75, 0.16, 0.16, 0.065, 'y');
          part(ivory, u(0.32), z - 0.21, 0.84, 0.34, 0.25, 0.045);
          const v = z + pitch / 2;
          part(mint, u(0.67), v, 0.17, 1.07, 0.04, 0.97);
          part('#d1eeea', u(0.67), v, 1.21, 1.07, 0.04, 0.42);
          part(steel, u(1.19), v, 0.05, 0.04, 0.055, 1.64);
        }
      part('#b3ac9e', w - 0.73, d - 0.72, 0.03, 1.21, 0.14, 1.47);
      for (let i = 0; i < 14; i++) part('#d8d7cb', w - 0.73, d - 0.64, 0.1 + i * 0.1, 1.21, 0.026, 0.043);
    }
    return;
  }
  basementFurniture(kind, kit);
}

// The same marks inform both the flat campus fallback and the SVG editor.
export function fittings(key, r, detail = false) {
  const items = [];
  if (key?.startsWith('c28/') || r.layout)
    fitOut(
      key,
      r,
      () => {},
      detail,
      (item) => items.push(item)
    );
  return items;
}
