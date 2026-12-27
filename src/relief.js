import { defaultEntries, METRES } from './campus.js';
import { inside, distance, closest } from './paths.js';

// Rounded metres, NW to SE, sampled every 20 scene units from Mapzen Terrain
// Tiles (Terrarium 13/6988/3211, USGS SRTM). Coarse relief, not floor heights.
const dem = [
  [46, 40, 34, 39, 44, 51, 57, 61, 57, 45, 41, 44, 52, 51, 43, 38, 31],
  [52, 42, 35, 35, 39, 46, 53, 58, 56, 46, 39, 42, 47, 49, 46, 37, 30],
  [51, 48, 37, 34, 36, 41, 47, 55, 53, 47, 40, 38, 43, 47, 51, 43, 34],
  [52, 49, 40, 35, 36, 39, 48, 55, 51, 47, 41, 39, 40, 43, 46, 40, 34],
  [51, 45, 38, 36, 37, 45, 57, 62, 54, 48, 45, 39, 35, 37, 37, 34, 29],
  [47, 42, 35, 34, 36, 49, 57, 57, 51, 48, 45, 41, 35, 33, 32, 30, 27],
  [41, 39, 35, 34, 39, 45, 51, 50, 47, 43, 43, 39, 34, 32, 30, 30, 28],
  [36, 33, 32, 31, 36, 43, 45, 45, 43, 38, 38, 35, 34, 34, 30, 28, 28],
  [34, 31, 31, 32, 38, 42, 43, 43, 41, 38, 38, 35, 33, 33, 29, 28, 28],
  [33, 31, 29, 34, 38, 43, 44, 42, 40, 39, 39, 35, 32, 31, 30, 28, 26],
  [28, 29, 34, 37, 39, 44, 45, 41, 39, 37, 38, 36, 33, 32, 30, 29, 29],
  [24, 27, 30, 32, 38, 45, 44, 41, 39, 37, 36, 37, 37, 36, 29, 26, 25],
  [25, 26, 30, 34, 37, 42, 44, 41, 38, 39, 39, 38, 37, 34, 28, 25, 24],
  [26, 27, 30, 34, 35, 41, 42, 42, 41, 40, 36, 37, 37, 34, 28, 26, 25],
  [30, 30, 32, 36, 38, 43, 43, 42, 40, 35, 31, 33, 36, 34, 29, 26, 24],
];

// Estimated level pads for each footprint and apron. The upper dorms, quad,
// track and east court sit on different terraces. Avoid building/forest peaks.
const pads = {
  c0: 40.2, c1: 40.2, c2: 40.4, c3: 39.5, c4: 38.5, c5: 35.5, c6: 36.4,
  c7: 37.9, c8: 39.1, c9: 38.65, c10: 39.1, c11: 41.8, c12: 41.8,
  c13: 37.6, c14: 35.4, c15: 37.4, c16: 36.5, c17: 39.1, c18: 41.35,
  c19: 39.8, c20: 35.3, c21: 34.8, c22: 35.3, c23: 34.8, c24: 35.6,
  c25: 38, c26: 33.2, c27: 32.2, c28: 40.22, c29: 37.5,
};

const clamp = (v, max) => Math.min(max, Math.max(0, v));
const mix = (a, b, t) => a + (b - a) * t;
function sample(x, z) {
  const u = clamp(x / 20 + 8, 16), v = clamp(z / 20 + 7, 14);
  const i = Math.min(15, Math.floor(u)), j = Math.min(13, Math.floor(v));
  const row = (r) => mix(dem[r][i], dem[r][i + 1], u - i);
  return mix(row(j), row(j + 1), v - j);
}

export function createRelief(campus, enabled = true, size = 512) {
  if (!enabled || campus.key !== 'ns') return { divisions: 1, heightAt: () => 0, bottom: -0.15 };
  // Keep the mesh below the 16-bit index limit. A one-cell diagonal margin
  // includes every vertex supporting a point along a foundation or stall.
  const divisions = 240, stride = divisions + 1, step = size / divisions, half = size / 2;
  const margin = step * Math.SQRT2;
  const heights = new Float32Array(stride ** 2);
  const locked = new Uint8Array(heights.length);
  const bottom = -8;
  const coord = (i) => i * step - half;
  for (let j = 0; j <= divisions; j++) {
    const z = coord(j);
    for (let i = 0; i <= divisions; i++) {
      const x = coord(i);
      const fade = clamp((half - Math.max(Math.abs(x), Math.abs(z))) / 68, 1);
      heights[j * stride + i] = mix(bottom, (sample(x, z) - 38) / METRES, fade);
    }
  }

  // Local grade controls for the library plaza, dorm drives and car parks.
  // The raw raster includes the tree canopy over these streets.
  for (const [x, z, level, radius] of [
    [20, 0, 39.2, 5], [17, 9, 39.2, 4], [0, -82, 41.6, 4], [11, -82, 41.6, 4],
    [-67, 10, 38.7, 3], [-76, -3, 37.4, 4], [-86, 93, 35.2, 5],
    [-19, 65, 40.3, 4], [-54, 60, 40.25, 4], [87, 4, 35.5, 5],
  ]) {
    for (let j = 0; j <= divisions; j++) {
      if (Math.abs(coord(j) - z) > radius) continue;
      for (let i = 0; i <= divisions; i++)
        if (Math.hypot(coord(i) - x, coord(j) - z) < radius) {
          heights[j * stride + i] = (level - 38) / METRES;
          locked[j * stride + i] = 1;
        }
    }
  }
  // Apply the buildings last where a sport field shares a retaining wall.
  for (const p of [...campus.places].sort((a, b) => a.levels - b.levels)) {
    const outline = p.outline, entries = defaultEntries(p);
    const range = (axis) => {
      const values = outline.map((a) => a[axis]);
      return [Math.floor((Math.min(...values) + half - 10) / step),
        Math.ceil((Math.max(...values) + half + 10) / step)];
    };
    const [left, right] = range(0), [top, end] = range(1);
    const edges = outline.map((a, i) => [a, outline[(i + 1) % outline.length]]);
    for (let j = top; j <= end; j++) {
      for (let i = left; i <= right; i++) {
        const q = [coord(i), coord(j)];
        if (!inside(q, outline) && distance(q, p.pos) > 2 &&
            !edges.some(([a, b]) => distance(q, closest(q, a, b)) < margin) &&
            !entries.some(({ point }) => distance(point, q) < 4.3)) continue;
        const k = j * stride + i;
        heights[k] = (pads[p.id] - 38) / METRES;
        locked[k] = 1;
      }
    }
  }

  // Propagate a grade envelope from the terraces before smoothing. Raw
  // canopy and rooftop returns otherwise form steep banks beside the pads.
  const low = new Float32Array(heights.length).fill(-Infinity);
  const high = new Float32Array(heights.length).fill(Infinity);
  for (let k = 0; k < heights.length; k++)
    if (locked[k]) low[k] = high[k] = heights[k];
  const run = step * 0.073;
  for (const direction of [1, -1]) {
    for (let j = 1; j < divisions; j++) {
      for (let i = 1; i < divisions; i++) {
        const index = j * stride + i;
        const k = direction > 0 ? index : heights.length - index - 1;
        if (locked[k]) continue;
        const a = k - direction, b = k - direction * stride;
        const c = b - direction, d = b + direction;
        const diagonal = run * Math.SQRT2;
        high[k] = Math.min(high[k], Math.min(high[a], high[b]) + run, Math.min(high[c], high[d]) + diagonal);
        low[k] = Math.max(low[k], Math.max(low[a], low[b]) - run, Math.max(low[c], low[d]) - diagonal);
      }
    }
  }
  for (let k = 0; k < heights.length; k++) {
    const mid = (low[k] + high[k]) / 2;
    const band = Math.max(0, (high[k] - low[k]) * 0.5);
    const limited = mid + Math.max(-band, Math.min(heights[k] - mid, band)) *
      (0.34 + 0.66 * clamp(band / 2.8, 1));
    if (!Number.isFinite(limited)) continue;
    const edge = Math.max(Math.abs(coord(k % stride)), Math.abs(coord(Math.floor(k / stride))));
    heights[k] = mix(heights[k], limited, clamp((half - edge) / 60, 1));
  }

  // Diffuse grade breaks into the unlocked shoulders, leaving landings level.
  // Couple neighbouring stall vertices more strongly than grass so that
  // the change in grade falls mainly on the shoulders outside the parking row.
  const stalls = new Uint8Array(heights.length);
  for (const lot of campus.parking) {
    for (const [x, z, u, v] of lot.rows) {
      const a = [x, z], b = [u, v];
      for (let j = Math.floor((Math.min(z, v) + half - margin) / step); coord(j) <= Math.max(z, v) + margin; j++) {
        for (let i = Math.floor((Math.min(x, u) + half - margin) / step); coord(i) <= Math.max(x, u) + margin; i++) {
          const q = [coord(i), coord(j)];
          if (distance(q, closest(q, a, b)) < margin) stalls[j * stride + i] = 1;
        }
      }
    }
  }
  const next = heights.slice();
  // Each pair of relaxation passes writes the result back into heights.
  const passes = 9 * 2;
  for (let pass = 0; pass < passes; pass++) {
    const src = pass % 2 ? next : heights, dst = pass % 2 ? heights : next;
    for (let j = 1; j < divisions; j++)
      for (let k = j * stride + 1; k < (j + 1) * stride - 1; k++) {
        if (locked[k]) continue;
        let sum = src[k] * 2 + src[k - 1] + src[k + 1] + src[k - stride] + src[k + stride];
        let weight = 6;
        if (stalls[k]) {
          for (const other of [k - 1, k + 1, k - stride, k + stride]) {
            if (!stalls[other]) continue;
            sum += src[other] * 5;
            weight += 5;
          }
        }
        dst[k] = sum / weight;
      }
  }

  // Match the precise diagonal used by THREE.PlaneGeometry, including paint,
  // vehicles, route endpoints and vegetation between mesh vertices.
  function heightAt(x, z) {
    const u = clamp((x + half) / step, divisions), v = clamp((z + half) / step, divisions);
    const i = Math.min(divisions - 1, Math.floor(u)), j = Math.min(divisions - 1, Math.floor(v));
    const k = i + j * stride, a = u - i, b = v - j;
    const edge = heights[k + 1] * a + heights[k + stride] * b;
    return a + b <= 1 ? edge + heights[k] * (1 - a - b) :
      heights[k + 1] * (1 - b) + heights[k + stride] * (1 - a) + heights[k + stride + 1] * (a + b - 1);
  }
  return { divisions, heightAt, bottom };
}
