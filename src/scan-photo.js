import { tilt } from './plan-scan.js';

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = Math.round(width);
  c.height = Math.round(height);
  return c;
}

export function pixels(c) {
  return c.getContext('2d').getImageData(0, 0, c.width, c.height);
}

export async function readPhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw Error('JPG, PNG, WebP 사진을 선택하세요.');
  if (file.size > 25 * 1024 * 1024) throw Error('25MB 이하의 사진을 선택하세요.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = canvas(img.width * scale, img.height * scale);
    if (Math.min(c.width, c.height) < 64) throw Error();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } catch {
    throw Error('사진이 너무 작거나 열 수 없습니다. 더 선명한 사진을 선택하세요.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function rotate(source, degrees) {
  if (!degrees) return source;
  const a = (degrees * Math.PI) / 180,
    s = Math.abs(Math.sin(a)),
    c = Math.abs(Math.cos(a));
  const w = source.width,
    h = source.height;
  const out = canvas(w * c + h * s, h * c + w * s);
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate(a);
  ctx.drawImage(source, -w / 2, -h / 2);
  return out;
}

export const corners = (c) => [
  [0, 0],
  [c.width, 0],
  [c.width, c.height],
  [0, c.height],
];

export function validCorners(points) {
  return points.every(([x, y], i) => {
    const [a, b] = points[(i + 1) % 4],
      [u, v] = points[(i + 2) % 4];
    return Math.hypot(a - x, b - y) > 36 && (a - x) * (v - y) - (b - y) * (u - x) > 1200;
  });
}

// Map a unit square to the selected quadrilateral using a projective transform.
export function straighten(source, points) {
  let out = source;
  if (points.some(([x, y], i) => x !== corners(source)[i][0] || y !== corners(source)[i][1])) {
    const [[x, y], [x1, y1], [x2, y2], [x3, y3]] = points;
    const a = x1 - x2,
      b = x3 - x2,
      c = y1 - y2,
      d = y3 - y2;
    const dx = x - x1 + x2 - x3,
      dy = y - y1 + y2 - y3;
    const g = (dx * d - b * dy) / (a * d - b * c),
      k = (a * dy - dx * c) / (a * d - b * c);
    const w = (Math.hypot(x - x1, y - y1) + Math.hypot(b, d)) / 2;
    const h = (Math.hypot(x - x3, y - y3) + Math.hypot(a, c)) / 2;
    const scale = Math.min(1.8, 1400 / Math.max(w, h));
    out = canvas(w * scale, h * scale);
    const ctx = out.getContext('2d'),
      s = pixels(source),
      t = ctx.createImageData(out.width, out.height);
    for (let i = 0; i < t.height; i++) {
      const v = (i + 0.5) / t.height;
      for (let j = 0; j < t.width; j++) {
        const u = (j + 0.5) / t.width,
          den = 1 + g * u + k * v;
        const sx = Math.min(
          s.width - 1,
          Math.floor((x + (x1 * (g + 1) - x) * u + (x3 * (k + 1) - x) * v) / den)
        );
        const sy = Math.min(
          s.height - 1,
          Math.floor((y + (y1 * (g + 1) - y) * u + (y3 * (k + 1) - y) * v) / den)
        );
        const src = (sy * s.width + sx) * 4,
          dst = (i * t.width + j) * 4;
        for (let ch = 0; ch < 4; ch++) t.data[dst + ch] = s.data[src + ch];
      }
    }
    ctx.putImageData(t, 0, 0);
  }
  return rotate(out, -tilt(pixels(out)));
}

// Only the calibrated portion lives on as a temporary background in the editor.
export function underlay(source, { box, sx, sy, left, top, regions, rooms }) {
  const pad = 5;
  const c = canvas(box.w / sx + 2 * pad, box.h / sy + 2 * pad);
  const ctx = c.getContext('2d');
  if (regions) {
    // The schematic stretches its two corridors differently from the modeled
    // footprint. Register each source cell to its own editable rectangle.
    for (const r of rooms) {
      const s = regions[r.id];
      ctx.drawImage(
        source,
        s.x,
        s.y,
        s.w,
        s.h,
        pad + (r.x - box.x) / sx,
        pad + (r.y - box.y) / sy,
        r.w / sx,
        r.h / sy
      );
    }
  } else ctx.drawImage(source, pad - left, pad - top);
  return new Promise((resolve, reject) =>
    c.toBlob((blob) => {
      if (!blob) return reject(Error('사진 배경을 만들지 못했습니다.'));
      resolve({ blob, box: { x: box.x - pad * sx, y: box.y - pad * sy, w: c.width * sx, h: c.height * sy } });
    }, 'image/png')
  );
}

// A fictional raster sample, processed through the same pipeline as a photo.
export function samplePhoto() {
  const c = canvas(1200, 610),
    ctx = c.getContext('2d');
  ctx.fillStyle = '#fffef9';
  ctx.fillRect(0, 0, c.width, c.height);
  const line = (x, y, u, v, width = 6, color = '#273548') => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  };
  const label = (s, x, y, size, color = '#273548') => {
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.fillText(s, x, y);
  };
  label('피난안내도', 600, 62, 33);
  label('예시 도면', 1096, 60, 18, '#7b8792');
  for (const y of [106, 270, 344, 508]) line(60, y, 1140, y);
  for (const x of [60, 1140]) line(x, 103, x, 511);
  for (const [i, x] of [60, 276, 492, 708, 924].entries()) {
    if (i) line(x, 106, x, 270);
    line(x + 140, 270, x + 172, 270, 10, '#fffef9');
    label(String(301 + i), x + 108, 193, 23);
  }
  for (const [i, x] of [60, 216, 472, 728, 984].entries()) {
    if (i) line(x, 344, x, 508);
    line(x + 48, 344, x + 80, 344, 10, '#fffef9');
    if (i === 0 || i === 4) {
      for (let j = 0; j < 10; j++) line(x + 24 + j * 12, 375, x + 24 + j * 12, 478, 3);
    } else label(String(309 - i), x + 128, 435, 23);
  }
  for (const dir of [-1, 1]) {
    const end = 600 + dir * 451;
    line(600 + dir * 36, 306, end, 306, 6, '#00a76a');
    for (const sign of [-1, 1]) line(end, 306, end - dir * 17, 306 + sign * 12, 6, '#00a76a');
  }
  label('●', 600, 315, 25, '#d53833');
  label('●  현 위치', 492, 568, 19, '#d53833');
  label('→  피난 방향', 692, 568, 19, '#008653');
  return c;
}
