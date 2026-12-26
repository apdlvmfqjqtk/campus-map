import { inside, distance, closest, between } from './paths.js';

// Approximate tree centres and crown sizes from the September 2025 views.
// Tall trees are anchored by their trunks, clipped hedges by their full width.
export function forecourts(campus, links, spaces) {
  const plants = [];
  function place(kind, x, z, r, height) {
    const p = [x, z], pad = kind === 'bush' || kind === 'spire' ? r * 0.7 : 0.15;
    if (campus.places.some((b) => b.levels && inside(p, b.outline))) return;
    if (links.some(([a, b]) => distance(p, closest(p, a, b)) < 0.71 + pad)) return;
    if (spaces.some(({ center, outline }) => distance(p, center) < 2.6 && (
      inside(p, outline) || outline.some((a, i) =>
        distance(p, closest(p, a, outline[(i + 1) % outline.length])) < pad)
    ))) return;
    plants.push([x, z, r, kind, height]);
  }
  function border(a, b, n, radius, height) {
    for (let i = 0; i < n; i++) {
      const [x, z] = between(a, b, i / (n - 1));
      place('bush', x, z, radius * (1 + 0.13 * Math.cos(i * 8)), height * (1 + 0.22 * Math.sin(i * 5)));
    }
  }

  // Library plaza and the stepped walk along Concert Hall.
  for (const p of [
    [12, -7, 2.55, 5.7], [12.4, -1, 2.64, 6.8], [12.1, 4, 2.22, 6.2],
    [25.3, -7.1, 2.27, 5.1], [27.71, 0.49, 2.86, 6.05], [18.6, 0.8, 2.67, 5.1],
    [32.8, 0.35, 1.39, 3.1], [34, -12.6, 2.2, 4.5],
  ]) place('pine', ...p);
  for (const x of [12, 26]) {
    for (const z of [-7, -1, 4]) {
      border([x - 1.7, z + 0.61], [x + 1.68, z + 0.61], 6, 0.44, 0.73);
      border([x - 1.8, z - 1], [x + 1.8, z - 1], 4, 0.69, 1.08);
    }
    for (const dx of [-2.12, -0.84, 0.48, 1.85])
      place('spire', x + dx, 5.28, 0.31, 2.08 + 0.18 * Math.cos(dx));
  }
  border([20.46, 4.58], [23.54, 4.58], 5, 0.49, 0.85);
  border([24.11, 1.96], [28.68, 1.96], 7, 0.51, 0.95);
  place('leaf', 21.15, 4.3, 1.58, 3.44);
  place('leaf', 21.57, -1.54, 1.55, 5.61);
  place('pine', 16.49, 2.14, 2.11, 6.61);
  place('pine', 24.7, 1.34, 1.13, 3.41);
  place('leaf', 28.51, 3.21, 0.6, 2.4);
  place('leaf', 29.5, 4.87, 0.87, 2.82);
  place('leaf', 32.3, -3.6, 1.43, 4.72);
  border([34, -11.7], [34.1, -10.2], 4, 0.56, 0.88);

  // Business, Humanities, Natural Science and Student Union landings.
  place('leaf', -25.68, 57.83, 2.6, 5.19);
  place('leaf', -7.15, 56.7, 2.21, 4.8);
  place('leaf', -58.72, 66.91, 2.64, 4.28);
  place('pine', -45.52, 68.63, 2.03, 3.88);
  place('leaf', -28.1, 28.18, 1.04, 2.91);
  place('pine', -42.08, 28.73, 1.67, 3.65);
  place('leaf', 29.48, 17.49, 1.44, 2.62);
  place('leaf', 42.1, 16.46, 1.62, 3.44);
  for (const [a, b] of [
    [[-28, 58.95], [-22.1, 58.43]], [[-11.15, 57.86], [-7.97, 57.62]],
    [[-59.22, 67.7], [-56.84, 67.51]], [[-27.33, 28.31], [-29.24, 28.28]],
    [[24.74, 17.32], [31.35, 16.97]], [[38.97, 16.22], [43.61, 15.84]],
  ]) border(a, b, 7, 0.63, 1.16);

  // Medical Engineering court, Industry Cooperation walk and Magic Center pines.
  for (const [x, z, r] of [[75.1,-2.6,2.5],[80,-3.3,2.93],[86.4,-3.61,2.31],
    [91.1,-3.77,2.42],[95.4,-4.1,1.75],[89.41,-28.82,2.21],[77.1,-27.7,2.86],
    [73.44,-27.8,2.26],[96.22,-28.2,2.48]]) place('leaf', x, z, r, 2.2 * r);
  border([87.4, -30.3], [97.9, -30.75], 12, 0.64, 0.81);
  place('pine', 49.44, -34.57, 1.79, 5.87);
  place('pine', 52.25, -34.12, 1.59, 3.18);
  place('pine', 39.24, -34.16, 1.58, 2.04);
  border([47.98, -33.9], [54.33, -34.34], 10, 0.57, 0.96);

  // Banya's entrance is left of the two specimen trees. Seonhaeng's canopy
  // is overhung by the taller deciduous tree on the shared drive.
  place('pine', 9.25, -88.69, 2.05, 3.84);
  place('spire', 13.15, -88.95, 0.95, 6.19);
  place('leaf', 1.56, -85.78, 3.42, 7.82);
  place('leaf', 19.34, -89.22, 2.65, 4.87);
  place('pine', 22.21, -87.03, 1.73, 4.72);
  border([8.1, -88.6], [17.7, -88.82], 13, 0.56, 0.91);
  border([-0.3, -88.39], [4.12, -88.53], 6, 0.64, 1.02);
  place('leaf', -1.96, -87.46, 2.53, 6.82);
  place('pine', -5.87, -83.91, 1.69, 2.68);
  border([-6.46, -84.1], [-8.71, -80.1], 7, 0.71, 1.19);

  // Dorm court, ROTC, gym and the curved Bio Center verge.
  place('leaf', 53.49, -87.65, 1.66, 5.38);
  place('pine', 47.04, -82.85, 2.72, 6.08);
  place('pine', 41.81, -96.04, 2.48, 5.91);
  place('leaf', 36.2, -98.11, 2.77, 5.11);
  border([60.83, -86.47], [68.12, -86.83], 9, 0.61, 0.89);
  border([48.65, -92.48], [48.73, -85.98], 11, 0.29, 0.81);
  border([59.3, -99.3], [64.6, -99.37], 9, 0.47, 0.65);
  place('pine', -93.02, -65.41, 1.02, 2.42);
  place('pine', -98.21, -62.94, 1.22, 2.18);
  place('pine', -67.87, 3.67, 2.33, 5.62);
  place('spire', -63.74, 4.86, 1.62, 3.04);
  place('leaf', -85.65, 96.02, 2.31, 4.99);
  place('leaf', -80.21, 98.34, 2.61, 4.33);
  border([-86.87, 97.6], [-81.23, 97.12], 9, 0.63, 1.12);
  return plants;
}
