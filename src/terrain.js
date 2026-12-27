import { rect, roadSurfaces } from './campus.js';
import { distance, between, closest, inside } from './paths.js';
import { forecourts } from './plantings.js';
import { surfaceLayout } from './paving.js';

export function randomSource(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// The apron and the individual bays are separate. Leave openings along
// every road and door approach, even after a user moves a door.
export function parkingSpaces(campus, links) {
  const aisles = [...roadSurfaces(campus), ...links.map((points) => ({ points, width: 1.55 }))];
  const spaces = [];
  for (const lot of campus.parking) {
    for (const [x, z, u, v, marking, bays, group] of lot.rows) {
      const angle = Math.atan2(v - z, u - x);
      const length = Math.hypot(u - x, v - z);
      const count = bays ?? Math.max(1, Math.round(length / 1.23));
      const width = length / count;
      const vehicleRadius = Math.hypot(0.5, 1.05);
      for (let i = 0; i < count; i++) {
        const center = between([x, z], [u, v], (i + 0.5) / count);
        const outline = rect(...center, width, 2.3, angle);
        if (!outline.every((corner) => inside(corner, lot.outline))) continue;
        if (aisles.some((road) => road.points.some((b, j) =>
          j && distance(center, closest(center, road.points[j - 1], b)) < road.width / 2 + vehicleRadius
        ))) continue;
        // A moved entrance can remove a bay. Never shift its saved mark to a neighbour.
        const key = center.map((n) => n.toFixed(2)).join('_');
        const custom = campus.parkingMarks?.[key];
        const manual = !marking && (custom === 'accessible' || custom === 'charging');
        const designation = manual ? custom : marking;
        spaces.push({ lot, center, outline, angle, designation, group, key, manual });
      }
    }
  }
  return spaces;
}

// Anchor the grain to the world, including where two asphalt shapes overlap.
function asphaltPattern(ctx, scale, glocal) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const surface = tile.getContext('2d');
  const pixels = surface.createImageData(tile.width, tile.height);
  const rng = randomSource(521);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = Math.round((rng() + rng() - 1) * 8);
    pixels.data[i] = (glocal ? 116 : 145) + n;
    pixels.data[i + 1] = (glocal ? 129 : 158) + n;
    pixels.data[i + 2] = (glocal ? 132 : 161) + n;
    pixels.data[i + 3] = 255;
  }
  surface.putImageData(pixels, 0, 0);
  const pattern = ctx.createPattern(tile, 'repeat');
  pattern.setTransform(new DOMMatrix().scale(1 / scale));
  return pattern;
}

export function terrain(campus, links, flat = false, spaces = parkingSpaces(campus, links)) {
  const rng = randomSource(34698);
  const size = 512,
    scale = 6;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * scale;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(scale, scale);
  ctx.lineJoin = ctx.lineCap = 'round';
  function path(points, close = false) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const p of points.slice(1)) ctx.lineTo(...p);
    if (close) ctx.closePath();
  }
  function fill(points, color) {
    path(points, true);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function line(points, color, width, close = false) {
    path(points, close);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function disk(x, z, r, c) {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  }
  function ring(x, z, r, c, w) {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function block(x, z, w, d, c) {
    ctx.fillStyle = c;
    ctx.fillRect(x - w / 2, z - d / 2, w, d);
  }
  // Painted clearance zones at the ends of bays, following the local kerb.
  function hatch(x, z, w, d, angle) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(angle);
    const ink = '#f3f2e3';
    const boundary = rect(0, 0, w, d);
    line(boundary, ink, 0.12, true);
    ctx.clip();
    for (let i = -(w + d) / 2; i < w / 2; i += 0.9)
      line([[i, d / 2], [i + d, -d / 2]], ink, 0.12);
    ctx.restore();
  }
  function stadium() {
    const loop = (r, color, w) => {
      ctx.beginPath();
      ctx.roundRect(-r, -11 - r, r * 2, 22 + r * 2, r - 6);
      if (w) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
      }
    };
    loop(19, '#eff2de');
    loop(18.2, '#db8369');
    for (let i = 0; i <= 6; i++) loop(13.2 + 0.78 * i, '#ffe3ce', 0.113);
    loop(12.9, '#72b680');
    for (let i = 0; i < 10; i++) block(0, -20 + i * 4.4, 22, 2.2, '#85c389');
    block(25, 2, 5.8, 43, '#f7f6ee');
    for (let z = -19; z < 23; z += 2) block(25, z, 5.8, 0.22, '#d3dbd9');
    const c = '#fafbea',
      w = 0.19;
    line(rect(0, 0, 22, 44), c, w, true);
    line(
      [
        [-11, 0],
        [11, 0],
      ],
      c,
      w
    );
    ring(0, 0, 3.9, c, w);
    for (const end of [-1, 1]) {
      line(rect(0, 18.5 * end, 14, 7), c, w, true);
      line(rect(0, 20.6 * end, 7, 2.8), c, w, true);
      block(0, 22.6 * end, 4, 1, '#fff');
      disk(0, 17 * end, 0.21, c);
    }
    line(
      [
        [-18, -14],
        [-13, -14],
      ],
      '#fff',
      0.23
    );
  }
  function court(w, d, color, basket) {
    block(0, 0, w, d, color);
    line(rect(0, 0, w - 1.5, d - 1.5), '#fff', 0.15, true);
    line(
      [
        [0, -d / 2 + 0.8],
        [0, d / 2 - 0.8],
      ],
      '#fff',
      0.14
    );
    ring(0, 0, d * 0.18, '#fff', 0.15);
    for (const k of [-1, 1]) {
      const x = (w / 2 - 2) * k;
      line(rect(x, 0, 2.5, d * 0.45), '#fff', 0.14, true);
      if (basket) ring(x - k, 0, 1.1, '#fff', 0.15);
    }
  }

  const lawn = '#bcdda8',
    outer = '#dce9cf';
  block(0, 0, 512, 512, outer);
  line(campus.bounds, '#d2e5bc', 13, true);
  fill(campus.bounds, lawn);
  for (let i = 0; i < 1800; i++) {
    const x = (rng() - 0.5) * 475,
      z = (rng() - 0.5) * 455;
    disk(x, z, 1 + 10 * rng(), i % 2 ? '#f4f8d812' : '#93b7800a');
  }
  // Painted shadows and pale stone aprons are visible even without WebGL.
  const grass = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (const p of campus.places) {
    if (p.levels) {
      const pad = p.id === 'c0' ? 8 : 3.6;
      line(p.outline, '#f3efe2', pad, true);
      fill(p.outline, '#ebebdf');
    }
  }
  if (campus.key === 'ns') {
    fill(
      [
        [-2, -19],
        [36, -20],
        [36, 7.4],
        [3, 9.4],
      ],
      '#e9e7d9'
    );
    for (let i = 4; i <= 34; i += 3) block(i, -2, 0.08, 18, '#d5d3c8');
    for (let i = -11; i <= 7; i += 3) block(19, i, 32, 0.08, '#d5d3c8');
    for (const x of [12, 26]) for (const z of [-7, -1, 4]) {
      block(x, z, 5, 3.9, '#d7d8c9');
      block(x, z, 4.74, 3.48, '#789752');
    }
    block(22.15, 4.31, 2.72, 1.67, '#7d9853');
    const fountain = campus.places.find((p) => p.style === 'fountain');
    disk(...fountain.pos, 5.3, '#e7dfc8');
    ring(...fountain.pos, 4.5, '#f7f2e7', 1.4);
  }
  const { roads, asphalt, paths, areas, beds } = surfaceLayout(campus);
  for (const { points, width } of paths) line(points, '#f8f5ea', width);
  for (const pair of links) line(pair, '#f8f5ea', 1.55);

  // Lay every curb down first. The common wearing course hides all internal
  // edges, even where a driveway crosses several lots or apron polygons.
  const curb = '#d8dace';
  for (const { points, width } of asphalt) line(points, curb, width + 0.55);
  for (const area of areas) line(area, curb, 0.55, true);
  const mix = asphaltPattern(ctx, scale, campus.key === 'ns' && !flat);
  for (const { points, width } of asphalt) line(points, mix, width);
  for (const area of areas) fill(area, mix);

  for (const { points, width, walkable } of asphalt) {
    if (width < 3.8) continue;
    ctx.setLineDash(walkable ? [1.8, 2.2] : []);
    line(points, walkable ? '#f7f6eb' : '#f4dfaa', walkable ? 0.15 : 0.26);
    ctx.setLineDash([]);
  }
  for (const bed of beds) {
    line(bed, '#daddcc', 0.35, true);
    fill(bed, '#86ae72');
  }
  if (campus.key === 'ns') {
    // Pavers on the landings join the existing driving surface without
    // curbing off the aisles. Long axes follow each entrance, not north.
    for (const [x, z, w, d, a] of [
      [44.98, -32.34, 9.84, 7.42, -0.066], [85.46, -27.46, 14.3, 8.31, -0.04],
      [-95.27, -63.19, 9.4, 7.9, -0.585], [35.38, 15.51, 6.53, 2.88, -0.084],
    ]) {
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(a);
      block(0, 0, w, d, '#bcb3a1');
      const n = Math.ceil(d / 0.34);
      for (let j = 0; j < n; j++) {
        const y = -d / 2 + (j + 0.5) * d / n;
        block(0, y, w, d / n - 0.024, j % 9 === 0 ? '#ae8e80' : '#c9c1af');
        for (let k = -w / 2 + 0.3 * (1 + j % 2); k < w / 2; k += 0.62)
          block(k, y, 0.025, d / n, '#a99f91');
      }
      ctx.restore();
    }
  }
  const cars = [];
  if (campus.key === 'ns') {
    // The blue walkway wraps the three bays on the south side of the student centre.
    const walkway = [[24.63, 40.64], [30.23, 40.43], [30.08, 35.02]];
    line(walkway, '#fff', 0.65);
    line(walkway, '#6396bc', 0.5);
  }
  for (const { lot, center, outline, angle, designation, group } of spaces) {
    // A stall is paint on the pavement. No secondary slab or border.
    if (designation === 'fast') fill(outline, '#5fb794');
    line(outline, '#faf9ed', 0.13, true);
    if (designation === 'accessible') {
      ctx.save();
      ctx.translate(...center);
      ctx.rotate(angle + Math.PI);
      if (group === 'hall') {
        for (let j = 0; j < 5; j++) line([[-0.79,1-j*0.45],[-0.53,0.90-j*0.45]], '#407eb8', 0.17);
      }
      disk(-0.14, -0.46, 0.099, '#fff');
      ring(-0.15, 0.09, 0.29, '#fff', 0.083);
      line([[-0.14, -0.31], [-0.09, 0.05], [0.23, 0.05], [0.42, 0.36], [0.54, 0.29]], '#fff', 0.092);
      ctx.restore();
      continue;
    }
    if (designation === 'fast' || designation === 'charging') {
      ctx.save();
      ctx.translate(...center);
      ctx.rotate(angle + Math.PI);
      line([[0.16,-0.45],[-0.22,0.02],[0.2,0.02],[-0.16,0.45]], '#fff', 0.12);
      block(0, -0.99, 0.39, 0.21, '#344950');
      ctx.restore();
      continue;
    }
    // Illustrative occupancy, kept separate from the number of marked stalls.
    const density = lot.density ?? (campus.key === 'ns' && center[1] < -75 ? 0.2 : 0.41);
    if (rng() > density) continue;
    cars.push([...center, angle]);
    fill(rect(...center, 1, 2.1, angle), '#6f818c');
  }
  if (campus.key === 'ns') {
    // Humanities road shoulder, Student Centre north and inner Engineering court.
    hatch(-70.9, 92.28, 10.6, 1.65, -0.04);
    hatch(20.26, 8.91, 1.32, 2.29, -0.036);
    hatch(79.52, 7.36, 1.52, 4.8, -0.046);
    hatch(96.91, 6.43, 1.5, 4.8, -0.046);
    // Stop bar and short edge marking in front of Hyeonam.
    line([[76.7, -73.23], [76.8, -68.92]], '#fbf9ed', 0.68);
    line([[64.8, -72.7], [64.9, -72.05], [82.2, -72.56]], '#f5f4e5', 0.16);
  }
  const crossings =
    campus.key === 'ns'
      ? [
          [-119.2, 71.15, -0.89], [-109.8, 79.12, -0.84],
          [-77.55, 12.3, -0.04], [-76.5, 37.3, -0.04], [-74, 9, 1.55],
          [-54, 8.65, 1.53], [-25, 7.37, 1.53], [-16, 6.9, 1.51],
          [-34.6, 63.55, 1.56], [-60, 89.3, 1.54], [-30, 88.3, 1.54],
          [-8, -29.38, -0.02], [22.8, -30.56, 1.53], [-3.6, 10.4, -0.19],
          [-1.75, 19.1, -0.21], [1.1, 32, -0.21], [4.1, 45.7, -0.21],
          [7.1, 59.7, -0.2], [10.6, 76, -0.2], [12.1, 83.5, -0.2],
          [1, 13.15, 1.54], [18.6, 12.64, 1.54], [35, 12.15, 1.54],
          [39, 12.03, 1.54], [53, 11.62, 1.54], [62.6, 11.3, 1.54],
          [61, -69.3, -0.06], [62.2, -47.5, -0.06], [63.4, -25, -0.03],
          [64, 3.7, -0.09], [74.9, 25.3, -0.64], [86.6, 40.9, -0.64],
          [39.4, 64.4, -0.28], [20, 81.5, 1.08], [106.8, -21.5, 0.62],
        ]
      : [
          [-56, 25, 0],
          [-56, -25, 0],
          [-38, 31, 1.57],
          [15, 10, 0],
          [15, 35, 0],
          [29, 31, 1.57],
          [-56, -2, 0],
        ];
  for (const [x, z, a] of crossings) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(a);
    for (let i = -1.65; i < 1.8; i += 0.55) block(i, 0, 0.29, 1.85, '#fffdf6');
    ctx.restore();
  }
  for (const p of campus.places) {
    const [x, z] = p.pos;
    ctx.save();
    ctx.translate(x, z);
    switch (p.style) {
      case 'stadium':
        stadium();
        break;
      case 'basket':
        for (const offset of [-8.5, 8.5]) {
          ctx.save();
          ctx.translate(offset, 0);
          court(17, 8, '#c9c5b6', true);
          ctx.restore();
        }
        break;
      case 'pitch':
        ctx.save();
        ctx.translate(-12, -1.6);
        ctx.rotate(Math.PI / 2 - 0.05);
        court(15, 8, '#65b787', true);
        ctx.restore();
        ctx.rotate(Math.PI / 2 - 0.05);
        court(19, 11, '#52a882');
        break;
      case 'golf':
        ctx.rotate(-0.06);
        block(0, 0, 35, 13, '#78b885');
        for (let i = -14; i <= 14; i += 4) block(i, 0, 2, 13, '#86bd8e');
        break;
      case 'tennis':
        ctx.rotate(0.21);
        block(0, 0, 14, 17, '#6ba487');
        for (const t of [-3.4, 3.4]) {
          block(t, 0, 6.4, 16, '#659c8b');
          line(rect(t, 0, 5.5, 14.5), '#fff', 0.15, true);
          line(rect(t, 0, 4.2, 8), '#fff', 0.15, true);
          block(t, 0, 6.4, 0.22, 'white');
          block(t, 0, 0.13, 8, '#fff');
        }
        break;
      case 'yard':
        ctx.rotate(0.2);
        block(0, 0, 15, 16, '#ddc6a2');
        break;
      case 'forum':
        disk(0, 0, 5, '#d5c5a8');
        ring(0, 0, 4, '#fff0de', 0.55);
        break;
      case 'fountain':
        disk(0, 0, 3.2, '#5cc5dc');
        break;
      case 'bus':
        block(0, 0, 11, 3, '#e5e6df');
        break;
    }
    ctx.restore();
    if (p.levels) {
      for (const [w, col] of [
        [5, '#54605c14'],
        [3, '#46504c28'],
        [1.4, '#303a3830'],
      ])
        line(p.outline, col, w, true);
      fill(p.outline, '#bec8cc');
    }
  }
  const margin = 29;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    const fade = ctx.createLinearGradient(256 - margin, 0, 255, 0);
    fade.addColorStop(0, outer + '00');
    fade.addColorStop(1, outer);
    block(256 - margin / 2, 0, margin, 512, fade);
    ctx.restore();
  }
  const painted = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const clear = (x, z, r) => {
    for (const [a, b] of [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ]) {
      const i = (Math.round((x + a + 256) * scale) + Math.round((z + b + 256) * scale) * canvas.width) * 4;
      if (grass.data[i] !== painted.data[i] || grass.data[i + 1] !== painted.data[i + 1]) return false;
    }
    return true;
  };
  const beds3D = campus.key === 'ns' ? forecourts(campus, links, spaces) : [];
  const specimens = beds3D.filter(([, , , kind]) => kind !== 'bush');
  const trees = [...beds3D],
    taken = new Set();
  function tree(x, z, r, avenue = false, planted = false) {
    const key = Math.floor(x / 2.1) + ',' + Math.floor(z / 2.1);
    if (taken.has(key) || (!planted && !clear(x, z, r * 0.64))) return;
    // Leave the open lawns beside the Bio Center and Humanities approach
    // to the hand-placed trees instead of scattering a second canopy there.
    if (specimens.length && (
      (x > -88 && x < -76 && z > 90 && z < 99) ||
      (x > -60 && x < -54 && z > 57 && z < 67) ||
      specimens.some(([u, v, radius]) =>
        Math.abs(x - u) < r + radius && Math.hypot(u - x, v - z) < (r + radius) * 0.88)
    )) return;
    taken.add(key);
    trees.push([x, z, r, avenue]);
    disk(x, z, r * 1.15, '#54713e14');
    if (flat) {
      disk(x, z, r, avenue ? '#7dae65' : '#7eac76');
      disk(x - 0.14 * r, z + 0.13 * r, r * 0.81, avenue ? '#a1c77b' : '#94be86');
    }
  }
  if (campus.key === 'ns') {
    // Keep trees clear of approaches, including user-placed doors.
    const plantings = [
      [20.9, -83, 1.25], [23.15, -82.9, 1.08], [25.8, -82.66, 0.72],
      [28.1, -82.52, 0.7], [30.25, -82.27, 0.65], [32.5, -82.14, 0.6],
      [34.5, -82, 0.55], [42.7, -83.5, 0.74], [45.2, -83.7, 0.8], [47, -83.65, 1.1],
      [76.2, -2.64, 1.74], [79.2, -3.12, 1.91], [85.6, -3.13, 1.66],
      [89.34, -3.45, 1.76], [94.42, -3.66, 1.53],
      [72.6, -75.48, 0.78], [74.7, -75.5, 0.9], [76.8, -75.56, 0.75],
      [78.9, -75.59, 0.9], [81, -75.63, 0.83],
    ];
    for (const [x, z, r, kind] of beds3D) {
      disk(x, z, kind === 'bush' ? r : Math.min(0.49, r * 0.6), '#625747');
      // A crown can overhang the street in 3D. Keep its painted footprint
      // inside the planting strip so the drive is readable from above.
      const radius = clear(x, z, r) ? r : Math.min(0.55, r);
      disk(x, z, radius * 0.84, '#21462231');
      if (flat) disk(x, z, radius, kind === 'pine' ? '#467357' : kind === 'spire' ? '#93ab4b' : '#71974e');
    }
    for (const [x, z, r] of plantings) {
      if (links.every(([a, b]) => distance([x, z], closest([x, z], a, b)) > r + 0.65))
        tree(x, z, r, true, true);
    }
    for (let z = -95; z < -85; z += 2.6) tree(20.25, z, 1.62, true);
    // Shade along the edges only. The grass test leaves all driveways open.
    const borders = [
      [-66.2, 82.35, -28.5, 81.25, 11, 1.32],
      [-16.1, 78.65, 5.8, 77.7, 7, 1.52],
      [-71.9, 17.2, -71.15, 40.4, 7, 1.03],
      [-43.4, 46.75, -20.9, 45.05, 7, 1.16],
      [-57.3, 56.15, -56.75, 65.65, 4, 1.25],
      [-47.7, 11.25, -22.95, 10.27, 10, 0.72],
      [-59.3, 4.86, -13.2, 2.95, 13, 1.12],
      [-98.35, 64.8, -80.4, 59.15, 6, 1.18],
      [-108.7, -44.2, -92.3, -41.45, 6, 1.12],
      [-93.35, -17.3, -87.7, -39.6, 7, 1.42],
      [18.05, 34.7, 26.7, 34.1, 4, 1.17],
      [43.5, 48.5, 55.1, 48.4, 4, 1.21],
      [44.6, 3.05, 59.25, 2.4, 5, 1.02],
      [68.55, -25.85, 104.4, -28.1, 11, 1.36],
      [71.9, 0.4, 97.5, -1.05, 8, 1.25],
      [124.3, -14.1, 118.75, -0.85, 5, 1.33],
      [81.5, 26.4, 102.8, 24.9, 7, 1.16],
    ];
    for (const [x, z, u, v, n, r] of borders) {
      for (let i = 0; i < n; i++) tree(...between([x, z], [u, v], i / (n - 1)), r, true);
    }
  }
  for (const { width, points } of roads) {
    if (width < 3) continue;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        len = distance(a, b);
      const k = (width / 2 + 2.2) / len;
      for (let d = 2.2; d < len; d += 4.2) {
        const [x, z] = between(a, b, d / len);
        for (const side of [-1, 1]) {
          tree(x + (a[1] - b[1]) * k * side, z + (b[0] - a[0]) * k * side, 0.97 + 0.4 * rng(), true);
        }
      }
    }
  }
  const forest =
    campus.key === 'ns'
      ? [
          [-69, -95, 44, 37],
          [-52, -56, 23, 30],
          [-36, -39, 23, 24],
          [-22, -7, 13, 10],
          [22, -71, 25, 6],
          [1, -62, 10, 14],
          [47, -69, 11, 5],
          [1, -127, 93, 29],
          [110, -97, 49, 40],
          [143, -63, 46, 26],
          [157, 33, 34, 60],
          [-152, 12, 21, 51],
          [-146, 102, 42, 21],
          [-69, 110, 33, 15],
          [34, 121, 24, 19],
          [93, 94, 33, 21],
          [-6, -77, 9, 5],
          [22, -67, 30, 7],
          [21, -90, 3, 9],
          [-101, -27, 6, 18],
          [-99, 10, 23, 8],
          [-126, -32, 9, 28],
          [67, 39, 8, 7],
        ]
      : [
          [50, -115, 90, 29],
          [-53, -111, 48, 28],
          [91, -36, 19, 90],
          [98, 68, 26, 52],
          [-68, 72, 9, 22],
          [-112, 15, 20, 110],
          [-43, 125, 92, 14],
        ];
  for (const [x, z, w, d] of forest) {
    for (let i = 0; i < w * d * 0.18; i++) {
      const a = rng() * 6.283,
        t = Math.sqrt(rng());
      tree(x + Math.cos(a) * w * t, z + Math.sin(a) * d * t, 1.2 + rng() * 2.25);
    }
  }
  for (let i = 0; i < 1800; i++) tree((rng() - 0.5) * 390, (rng() - 0.5) * 295, 0.65 + rng() * 1.35);
  return { canvas, cars, trees, size, spaces };
}
