import * as T from '../vendor/three.module.min.js';
import { randomSource } from './terrain.js';

// Wall, window reflection, mullion, bay pitch, opening width in a 128 px bay.
// A whole elevation repeats horizontally. Floors are drawn independently.
export const elevations = {
  c0:  ['#eeeae3', '#5492a4', '#354652', 1.34, 82],
  c1:  ['#905449', '#635770', '#312e32', 1.94, 85],
  c2:  ['#784940', '#4b5b69', '#363237', 1.92, 83],
  c3:  ['#8d574c', '#625374', '#312f39', 1.98, 90],
  c4:  ['#994c41', '#47667d', '#302e32', 1.95, 81],
  c5:  ['#785048', '#426678', '#393334', 1.98, 83],
  c6:  ['#9b695b', '#518492', '#3e3432', 1.93, 86],
  c8:  ['#f0e9df', '#3c6279', '#362e2b', 1.96, 94],
  c9:  ['#886058', '#4c7987', '#e7e5dd', 1.92, 62],
  c10: ['#906458', '#699093', '#f0f1ed', 1.95, 64],
  c11: ['#eae6dd', '#385e73', '#4c889e', 1.72, 76],
  c12: ['#efefeb', '#397591', '#363b3c', 1.88, 76],
  c14: ['#ac5946', '#398098', '#4a3831', 1.89, 76],
  c24: ['#ab654a', '#44667a', '#413c38', 2.02, 83],
  c28: ['#a2564b', '#435766', '#423331', 2.08, 64],
};

export function elevationMap({ id, style, levels }) {
  const [wall, glass, frame, , opening] = elevations[id];
  const academic = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].includes(id);
  const bays = academic ? 8 : 4;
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
    for (let x = 0; x < canvas.width; x += 64) paint('#63595538', x, 0, 1.1, canvas.height);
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
      const h = style === 'dorm' ? 65 : 62;
      if (id === 'c2' && floor === levels - 1) paint('#d3bdab', x - 4, y - 4, w + 8, h + 8);
      if (id === 'c8') paint('#b5a192', x - 7, y - 8, w + 14, h + 15);
      paint('#2b2328a0', x - 2, y - 1, w + 4, h + 5);
      paint(frame, x, y, w, h);
      const g = ctx.createLinearGradient(x, y, x + w * 0.15, y + h);
      g.addColorStop(0, '#253441');
      g.addColorStop(0.27, glass);
      g.addColorStop(1, rand() > 0.55 ? '#97b8c9' : '#798ca5');
      paint(g, x + 3, y + 3, w - 6, h - 6);
      if (rand() > 0.48) paint('#eadbc039', x + 4, y + 4, w / 2 - 4, h - 8);
      if (rand() > 0.69) paint('#d6d2c593', x + 3, y + 3, w - 6, 8 + rand() * 30);
      const sash = ['c0', 'c4', 'c8', 'c9', 'c12', 'c24'].includes(id);
      const bar = y + h * (id === 'c0' ? 0.28 : 0.68);
      if (sash) paint(frame, x, bar, w, 3.5);
      paint(frame, x + w / 2 - 1.5, sash ? bar : y, 3, sash ? y + h - bar : h);
      if (id === 'c3') for (const f of [0.22, 0.78]) paint(frame, x + w * f, y, 2, h);
      paint('#150e1344', x, y, w, 6);
      paint('#271f214d', x - 3, y + h + 2, w + 6, 4);
      if (academic || ['c9', 'c10', 'c14'].includes(id)) {
        paint('#29213363', x - 2, y - 2, w + 7, 7);
        paint('#f3ede3', x - 3, y - 5, w + 6, 5);
      }
      // Wall units fit in the masonry between bays, clear of window glass.
      if (academic && floor > 0 && floor < levels - 1 && rand() < 0.2 && i < bays - 1) {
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
