import * as T from '../vendor/three.module.min.js';
import { randomSource } from './terrain.js';

// Wall, window reflection, mullion, bay pitch, opening width in a 128 px bay.
// A whole elevation repeats horizontally. Floors are drawn independently.
export const elevations = {
  c0:  ['#eeeae3', '#5492a4', '#354652', 1.34, 82],
  c1:  ['#83544b', '#775879', '#312e32', 1.94, 89],
  c2:  ['#693f3c', '#52495a', '#363237', 1.92, 89],
  c3:  ['#845a50', '#735876', '#312f39', 1.98, 94],
  c4:  ['#833e39', '#405875', '#302e32', 1.95, 84],
  c5:  ['#664946', '#414757', '#393334', 1.98, 88],
  c6:  ['#8e6558', '#685066', '#3e3432', 1.93, 82],
  c8:  ['#f0e9df', '#3c6279', '#362e2b', 1.96, 96],
  c9:  ['#8a7368', '#537782', '#e7e5dd', 1.81, 50],
  c10: ['#896356', '#86aaa3', '#f0f1ed', 1.95, 66],
  c11: ['#eae6dd', '#385e73', '#4c889e', 1.72, 76],
  c12: ['#f0eee5', '#528398', '#474c4d', 1.88, 75],
  c14: ['#824d40', '#604f66', '#32262b', 2.02, 79],
  c24: ['#ae6a48', '#477382', '#463936', 2.04, 79],
  c28: ['#904a41', '#435766', '#423331', 1.98, 43],
};

// Street-facing runs between corners, indexed by model outline edge.
// The short return on each wing often has a different rhythm from the front.
export const windowRuns = {
  c0: { 0: 30, 2: 28 }, c1: { 0: 15, 1: 9 }, c2: { 2: 15, 3: 7 },
  c3: { 4: 19, 6: 24 }, c4: { 0: 8, 4: 19 }, c5: { 0: 14, 1: 9, 2: 10 },
  c6: { 0: 16, 2: 12 }, c8: { 0: 12, 2: 11 }, c9: { 11: 5, 12: 6 },
  c10: { 1: 7, 7: 7 }, c11: { 0: 11, 5: 8 }, c12: { 0: 11, 2: 11 },
  c14: { 0: 6, 2: 4, 4: 4, 6: 6 }, c24: { 0: 16, 2: 16 },
  c28: { 2: 8, 4: 7, 6: 6 },
};

export function elevationMap({ id, style, levels }) {
  const [wall, glass, frame, , opening] = elevations[id];
  const academic = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].includes(id);
  const bays = id === 'c3' ? 20 : academic ? 10 : 4;
  const canvas = document.createElement('canvas');
  canvas.width = 128 * bays;
  canvas.height = levels * 128;
  const ctx = canvas.getContext('2d');
  const paint = (col, ...rect) => {
    ctx.fillStyle = col;
    ctx.fillRect(...rect);
  };
  const rand = randomSource(271 + Number(id.slice(1)));
  const masonry = ['brick', 'hall', 'dorm'].includes(style);
  paint(wall, 0, 0, canvas.width, canvas.height);
  if (masonry) {
    for (let y = 0; y < canvas.height; y += 4) {
      paint('#f4d8c329', 0, y, canvas.width, 0.8);
      for (let x = (y % 8 ? -6 : 0); x < canvas.width; x += 12) {
        paint(rand() < 0.5 ? '#48252820' : '#eccca215', x, y + 1, 11, 3);
        paint('#f6e1d31e', x, y, 0.9, 4);
      }
    }
  } else {
    for (let x = 0; x < canvas.width; x += 64) paint(id === 'c12' ? '#655f565f' : '#63595538', x, 0, 1.1, canvas.height);
    for (let y = 0; y < canvas.height; y += 32) paint('#6359552e', 0, y, canvas.width, 1);
  }
  for (let floor = 0; floor < levels; floor++) {
    const top = (levels - 1 - floor) * 128;
    if (!floor) paint('#312b291c', 0, top, canvas.width, 128);
    if (id === 'c28' || id === 'c24')
      paint(id === 'c28' ? '#f0e0cc' : '#4c5964', 0, top, canvas.width, 5);
    for (let i = 0; i < bays; i++) {
      const split = (id === 'c6' && i === 2) || (id === 'c4' && floor === levels - 1);
      const w = split ? opening * 0.75 : opening;
      const x = i * 128 + (128 - w) / 2, y = top + (id === 'c2' && floor === levels - 1 ? 29 : 33);
      const h = id === 'c12' ? 49 : id === 'c28' ? 53 : style === 'dorm' ? 65 : id === 'c8' ? 68 : 60;
      if (id === 'c2' && floor === levels - 1) paint('#d3bdab', x - 4, y - 4, w + 8, h + 8);
      if (id === 'c8') paint('#b5a192', x - 7, y - 8, w + 14, h + 15);
      paint('#2b2328a0', x - 2, y - 1, w + 4, h + 5);
      paint(frame, x, y, w, h);
      const g = ctx.createLinearGradient(x, y, x + w * 0.15, y + h);
      g.addColorStop(0, '#253441');
      g.addColorStop(0.27, glass);
      const bright = rand() > 0.55;
      g.addColorStop(1, academic || id === 'c14' ? (bright ? '#a09aa5' : '#68677b') : (bright ? '#bbd3d5' : '#798ca5'));
      paint(g, x + 3, y + 3, w - 6, h - 6);
      if (rand() > 0.48) paint('#eadbc039', x + 4, y + 4, w / 2 - 4, h - 8);
      if (rand() > 0.69) paint('#d6d2c593', x + 3, y + 3, w - 6, 8 + rand() * 30);
      const sash = ['c0', 'c4', 'c8', 'c9', 'c12', 'c24', 'c5'].includes(id);
      const bar = y + h * (id === 'c0' ? 0.28 : 0.68);
      if (sash) paint(frame, x, bar, w, 3.5);
      paint(frame, x + w / 2 - 1.5, sash ? bar : y, 3, sash ? y + h - bar : h);
      if (id === 'c3') for (const f of [0.22, 0.78]) paint(frame, x + w * f, y, 2, h);
      if (id === 'c12') {
        paint('#e8e9df', x - 1, bar + 3, w + 2, 2);
        paint('#e4e1d8', x - 2, y + h, w + 4, 3);
      }
      if (!floor && academic) {
        paint('#12181e52', x, y + 4, w, h - 5);
        for (let j = 6; j < w; j += 5) paint('#30292dcc', x + j, y + 3, 1.55, h - 4);
      }
      // Shade the reveal and vary blinds independently of the spandrels.
      paint('#110f1677', x, y, w, 6);
      paint('#1f1a223d', x, y + 5, 5, h - 5);
      paint('#ffffec70', x + w - 2, y + 2, 2, h - 2);
      paint('#e0ddcc', x - 2, y + h, w + 4, 1.6);
      paint('#271f214d', x - 3, y + h + 2, w + 6, 4);
      if (academic || ['c9', 'c10', 'c14'].includes(id)) {
        paint('#29213363', x - 2, y - 2, w + 7, 7);
        paint('#f3ede3', x - 3, y - 5, w + 6, 5);
      }
      // Wall units fit in the masonry between bays, clear of window glass.
      const unit = id === 'c3'
        ? [[1, 6, 8, 12, 14], [2, 7, 9, 14, 15], [3, 7, 10, 13, 16]][floor - 1]?.includes(i)
        : floor > 0 && floor < levels - 1 && rand() < (id === 'c1' ? 0.1 : 0.36);
      if (academic && unit && i < bays - 1) {
        const u = i * 128 + 115, v = y + h - 6;
        paint('#36272978', u + 3, v + 4, 27, 25);
        paint('#c9c5bf', u, v, 26, 23);
        paint('#f3f0e8', u, v, 26, 3);
        ctx.fillStyle = '#52545a';
        ctx.beginPath();
        ctx.arc(u + 10.5, v + 12, 8, 0, Math.PI * 2);
        ctx.fill();
        for (let j = 4; j <= 18; j += 3) paint('#9f9da5', u + 3, v + j, 15, 1);
      }
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.repeat.x = 1 / bays;
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// Put all the lettering on one atlas and one mesh per building. Each label
// follows the wall in world space and is clipped with its building in floor view.
export function lettering(signs) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128 * signs.length;
  const ctx = canvas.getContext('2d');
  const points = [], uv = [];
  for (const [i, { text, point, width, height, yaw, ink }] of signs.entries()) {
    const vertical = height > width;
    const chars = [...text], offset = i * 128;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 100px "Malgun Gothic", sans-serif';
    ctx.shadowColor = '#261914';
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = ink;
    for (const [j, ch] of chars.entries()) {
      ctx.save();
      ctx.translate(12 + (j + 0.5) * 744 / chars.length, offset + 62);
      if (vertical) ctx.rotate(-Math.PI / 2);
      ctx.fillText(ch, 0, 0, Math.min(104, 710 / chars.length));
      ctx.restore();
    }
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const x = width * (u - 0.5);
      points.push(point[0] + x * Math.cos(yaw), point[1] + height * (v - 0.5), point[2] + x * Math.sin(yaw));
      const across = chars.length === 1 ? 0.5 + (u - 0.5) / 6 : u;
      uv.push(vertical ? 1 - v : across, 1 - (i + (vertical ? 1 - u : 1 - v)) / signs.length);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.Mesh(g, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
}
