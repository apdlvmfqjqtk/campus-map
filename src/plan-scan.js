// Input is a downsampled RGBA image. All geometry up to placement is in photo pixels.
import { grid, problem, room } from './indoor.js';

// Local contrast tolerates shadows. Penalize saturated evacuation arrows and symbols.
export function ink({ width: w, height: h, data }, contrast = 34) {
  const stride = w + 1,
    sum = new Uint32Array(stride * (h + 1));
  const pixels = new Uint8Array(w * h);
  const radius = Math.max(8, Math.round(Math.max(w, h) / 50));
  for (let y = 0; y < h; y++) {
    let total = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = i * 4,
        k = y * stride + x;
      const r = data[j],
        g = data[j + 1],
        b = data[j + 2];
      const high = Math.max(r, g, b),
        low = Math.min(r, g, b);
      pixels[i] = high - low > 70 && high > 110 ? 245 : high;
      total += pixels[i];
      sum[k + stride + 1] = sum[k + 1] + total;
    }
  }
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - radius),
      b = Math.min(h, y + radius + 1);
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - radius),
        r = Math.min(w, x + radius + 1);
      const s = sum[b * stride + r] - sum[b * stride + l] - sum[a * stride + r] + sum[a * stride + l];
      const i = y * w + x;
      pixels[i] = pixels[i] + contrast < s / ((b - a) * (r - l)) ? 1 : 0;
    }
  }
  return pixels;
}

// A rotated wall concentrates many dark pixels into a few rows or columns.
// Estimate a common tilt, with a bounded sample so phone photos stay cheap.
export function tilt(image) {
  const mask = ink(image),
    { width: w, height: h } = image;
  let n = 0;
  for (const v of mask) n += v;
  if (n < 100) return 0;
  const xs = [],
    ys = [],
    step = Math.ceil(n / 30000);
  for (let i = 0; i < mask.length; i++)
    if (mask[i] && n-- % step === 0) {
      xs.push((i % w) - w / 2);
      ys.push(Math.floor(i / w) - h / 2);
    }
  const d = Math.max(w, h),
    rows = new Uint32Array(2 * d),
    cols = new Uint32Array(2 * d);
  function score(angle) {
    rows.fill(0);
    cols.fill(0);
    const slope = Math.tan((angle * Math.PI) / 180);
    let s = 0;
    for (let i = 0; i < xs.length; i++) {
      s += rows[(d + ys[i] - slope * xs[i]) | 0]++ + cols[(d + xs[i] + slope * ys[i]) | 0]++;
    }
    return s;
  }
  const base = score(0);
  let best = base,
    angle = 0;
  for (const [range, delta] of [
    [8, 0.5],
    [0.4, 0.1],
  ]) {
    const mid = angle;
    for (let a = mid - range; a <= mid + range + 0.01; a += delta) {
      const s = score(a);
      if (s > best) {
        best = s;
        angle = a;
      }
    }
  }
  return best > base * 1.04 ? Math.round(angle * 10) / 10 : 0;
}

// Keep long strokes before closing gaps, so a row of text doesn't become a wall.
function strokes(mask, length, count, across, down, min, gap) {
  const lines = new Uint8Array(mask.length);
  for (let y = 0; y < count; y++) {
    let previous = -Infinity;
    const start = y * down;
    for (let x = 0; x < length; x++) {
      if (!mask[start + x * across]) continue;
      let left = x,
        end = x;
      while (x + 1 < length && x - end < 2) {
        x++;
        if (mask[start + x * across]) end = x;
      }
      if (end - left + 1 < min) continue;
      if (left - previous <= gap) left = previous + 1;
      for (let j = left; j <= end; j++) lines[start + j * across] = 1;
      previous = end;
    }
  }
  return lines;
}

// Find a regular comb of parallel treads in perpendicular cross sections.
// Erase the internal dividers before flooding so a staircase is one space.
function treads(lines, marks, length, count, across, down, unit) {
  for (let y = 0; y < count; y++) {
    const offset = y * down,
      centers = [];
    for (let x = 0; x < length; x++) {
      if (!lines[offset + x * across]) continue;
      const a = x;
      while (x + 1 < length && lines[offset + (x + 1) * across]) x++;
      if (x - a < unit * 0.009) centers.push((a + x) / 2);
    }
    for (let i = 0; i + 4 < centers.length; i++) {
      const pitch = centers[i + 1] - centers[i];
      if (pitch < 2.5 || pitch > unit * 0.022) continue;
      let j = i + 1;
      while (
        j + 1 < centers.length &&
        Math.abs(centers[j + 1] - centers[j] - pitch) <= Math.max(1.5, pitch * 0.27)
      )
        j++;
      if (j - i < 4) continue;
      for (let k = Math.ceil(centers[i]) + 1; k < Math.floor(centers[j]); k++) {
        marks[offset + k * across] = 1;
        lines[offset + k * across] = 0;
      }
      i = j;
    }
  }
}

function components(w, h, walls, marks, min, pad) {
  const regions = [],
    queue = new Int32Array(w * h);
  for (let i = 0; i < walls.length; i++) {
    if (walls[i]) continue;
    let size = 0,
      left = w,
      right = 0,
      top = h,
      bottom = 0,
      steps = 0;
    function visit(j) {
      if (!walls[j]) {
        walls[j] = 1;
        queue[size++] = j;
      }
    }
    visit(i);
    for (let k = 0; k < size; k++) {
      const p = queue[k],
        x = p % w,
        y = Math.floor(p / w);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      steps += marks[p];
      if (x) visit(p - 1);
      if (x + 1 < w) visit(p + 1);
      if (y) visit(p - w);
      if (y + 1 < h) visit(p + w);
    }
    if (!left || !top || right === w - 1 || bottom === h - 1) continue;
    const dx = right - left + 1,
      dy = bottom - top + 1;
    if (Math.min(dx, dy) < min || size < dx * dy * 0.64 || size < min * min * 2) continue;
    const kind = steps > size * 0.032 ? 'stairs' : Math.max(dx / dy, dy / dx) >= 3.6 ? 'hall' : 'classroom';
    regions.push({ x: left - pad, y: top - pad, w: dx + 2 * pad, h: dy + 2 * pad, kind });
  }
  return regions;
}

const area = (r) => r.w * r.h;
function intersection(a, b) {
  return (
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
  );
}

// Snap the two faces of a wall to one shared axis. A monotone mapping keeps
// disjoint rooms disjoint, including where many rooms meet one corridor.
function align(spaces, axis, size, unit) {
  const edges = spaces.flatMap((s) => [s[axis], s[axis] + s[size]]).sort((a, b) => a - b);
  const map = new Map();
  for (let i = 0; i < edges.length;) {
    let end = i;
    while (edges[end + 1] - edges[i] <= Math.max(3, unit * 0.011)) end++;
    const middle = Math.round((edges[i] + edges[end]) / 2);
    for (; i <= end; i++) map.set(edges[i], middle);
  }
  for (const r of spaces) {
    const a = map.get(r[axis]),
      b = map.get(r[axis] + r[size]);
    r[axis] = a;
    r[size] = b - a;
  }
}

// An open-ended hall is connected to the background. Require two facing
// banks of adjacent rooms and a long, completely clear span between them.
function openHalls(spaces, axis, size, cross, depth, unit) {
  const edges = new Map();
  for (const r of spaces) {
    if (r.kind === 'hall') continue;
    for (const side of [0, 1]) {
      const edge = r[cross] + side * r[depth];
      if (!edges.has(edge)) edges.set(edge, [[], []]);
      edges.get(edge)[side].push([r[axis], r[axis] + r[size]]);
    }
  }
  const span = (ranges) => {
    ranges.sort((a, b) => a[0] - b[0]);
    if (ranges.length >= 2 && ranges.every(([a], i) => !i || ranges[i - 1][1] === a))
      return [ranges[0][0], ranges.at(-1)[1]];
  };
  const keys = [...edges.keys()].sort((a, b) => a - b);
  for (let i = 1; i < keys.length && spaces.length < 300; i++) {
    const start = keys[i - 1],
      end = keys[i],
      gap = end - start;
    if (gap < unit * 0.018 || gap > unit * 0.16) continue;
    const a = span(edges.get(start)[1]),
      b = span(edges.get(end)[0]);
    if (!a || !b) continue;
    const left = Math.max(a[0], b[0]),
      right = Math.min(a[1], b[1]);
    const hall = { kind: 'hall', [axis]: left, [size]: right - left, [cross]: start, [depth]: gap };
    if (right - left >= gap * 4 && !spaces.some((s) => intersection(s, hall))) spaces.push(hall);
  }
}

export function detect(image, sensitivity = 1) {
  const { width: w, height: h } = image,
    unit = Math.max(w, h);
  const mask = ink(image, [52, 34, 19][sensitivity]);
  const min = Math.max(8, Math.round(unit * [0.033, 0.021, 0.014][sensitivity]));
  const gap = Math.round(unit * [0.025, 0.038, 0.05][sensitivity]);
  const rows = strokes(mask, w, h, 1, w, min, gap),
    cols = strokes(mask, h, w, w, 1, min, gap);
  const marks = new Uint8Array(w * h);
  treads(rows, marks, h, w, w, 1, unit);
  treads(cols, marks, w, h, 1, w, unit);
  const walls = new Uint8Array(w * h);
  const pad = Math.max(1, Math.round(unit * 0.0018));
  for (let p = 0; p < walls.length; p++) {
    if (!rows[p] && !cols[p]) continue;
    const x = p % w,
      y = Math.floor(p / w);
    const l = Math.max(0, x - pad),
      r = Math.min(w, x + pad + 1);
    for (let yy = Math.max(0, y - pad); yy <= Math.min(h - 1, y + pad); yy++)
      walls.fill(1, yy * w + l, yy * w + r);
  }
  const found = components(w, h, walls, marks, Math.max(5, unit * 0.012), pad).sort(
    (a, b) => area(b) - area(a)
  );
  const spaces = [];
  for (const r of found) {
    if (spaces.length && area(r) < area(spaces[0]) * 0.009) break;
    // A printed border can enclose the entire plan as well as whitespace.
    if (
      found.some(
        (s) =>
          s !== r &&
          area(s) > area(r) * 0.025 &&
          area(s) < area(r) &&
          s.kind !== 'stairs' &&
          intersection(s, r) === area(s)
      )
    )
      continue;
    // Ignore inset symbols. Preserve a stair symbol's meaning in its enclosing room.
    const parent = spaces.find((s) => intersection(r, s) > 0);
    if (parent) {
      if (r.kind === 'stairs' && intersection(r, parent) > 0.9 * area(r) && area(r) > 0.06 * area(parent))
        parent.kind = 'stairs';
    } else spaces.push(r);
    if (spaces.length === 300) break;
  }
  align(spaces, 'x', 'w', unit);
  align(spaces, 'y', 'h', unit);
  openHalls(spaces, 'x', 'w', 'y', 'h', unit);
  openHalls(spaces, 'y', 'h', 'x', 'w', unit);
  return spaces.sort((a, b) => a.y - b.y || a.x - b.x);
}

// Largest grid-aligned rectangle inside a concave footprint, for scans of one wing.
// A histogram of successive interior cells gives all candidate bases in one pass.
export function mainWing(frame) {
  const w = Math.floor(frame.w),
    h = Math.floor(frame.h);
  const heights = new Uint16Array(w + 1);
  let best = { x: 0, y: 0, w: 0, h: 0 };
  for (let y = 0; y < h; y++) {
    const stack = [];
    for (let x = 0; x <= w; x++) {
      if (x < w) heights[x] = problem({ x, y, w: 1, h: 1 }, frame.poly, []) ? 0 : heights[x] + 1;
      let left = x;
      while (stack.length && stack.at(-1).h > heights[x]) {
        const col = stack.pop();
        left = col.left;
        if ((x - left) * col.h > area(best)) best = { x: left, y: y + 1 - col.h, w: x - left, h: col.h };
      }
      if (heights[x] && heights[x] !== stack.at(-1)?.h) stack.push({ left, h: heights[x] });
    }
  }
  return best;
}

export function placeSpaces(spaces, frame, wing, mode = 'auto') {
  if (!spaces.length) return { rooms: [] };
  const left = Math.min(...spaces.map((r) => r.x)),
    top = Math.min(...spaces.map((r) => r.y));
  const width = Math.max(...spaces.map((r) => r.x + r.w)) - left;
  const height = Math.max(...spaces.map((r) => r.y + r.h)) - top;
  function fit(box) {
    const sx = box.w / width,
      sy = box.h / height;
    const rooms = [];
    for (const [id, s] of spaces.entries()) {
      const x = grid(box.x + (s.x - left) * sx),
        y = grid(box.y + (s.y - top) * sy);
      const w = grid(box.x + (s.x + s.w - left) * sx) - x,
        h = grid(box.y + (s.y + s.h - top) * sy) - y;
      const r = room(s.kind, x, y, w, h);
      if (!problem(r, frame.poly, rooms)) rooms.push({ ...r, id });
    }
    return { rooms, sx, sy, box, left, top };
  }
  if (mode === 'wing') return fit(wing);
  const full = fit({ x: 0, y: 0, w: Math.floor(frame.w * 2) / 2, h: Math.floor(frame.h * 2) / 2 });
  if (mode === 'full' || full.rooms.length === spaces.length) return full;
  const part = fit(wing);
  return part.rooms.length > full.rooms.length ? part : full;
}
