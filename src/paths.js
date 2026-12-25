import { METRES } from './campus.js';

export const distance = ([x, z], [u, v]) => Math.hypot(u - x, v - z);
export const between = ([x, z], [u, v], t) => [x + (u - x) * t, z + (v - z) * t];
export function closest(point, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / (dx * dx + dz * dz || 1);
  return between(a, b, Math.max(0, Math.min(1, t)));
}
export function inside([x, z], poly) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i],
      [c, d] = poly[j];
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) odd = !odd;
  }
  return odd;
}

function cross([a, b], [c, d]) {
  return a * d - b * c;
}
function delta([x, y], [u, v]) {
  return [x - u, y - v];
}
function intersect(s, t) {
  const m = delta(s.b, s.a),
    n = delta(t.b, t.a),
    d = cross(m, n);
  if (Math.abs(d) < 1e-7) return;
  const v = delta(t.a, s.a),
    x = cross(v, n) / d,
    y = cross(v, m) / d;
  if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
    const p = between(s.a, s.b, x);
    s.stops.push(p);
    t.stops.push(p);
  }
}

// Use the same paths for rendering and routing. Insert entrances and split
// intersecting roads into edges so a route follows each turn in the model.
export function network(campus) {
  const segments = campus.roads
    .filter((line) => line.walkable)
    .flatMap((line) =>
      line.points.slice(1).map((b, i) => ({ a: line.points[i], b, stops: [line.points[i], b] }))
    );
  const links = [];
  function snap(p, limit, skip) {
    let best;
    for (const s of segments) {
      if (s === skip) continue;
      const q = closest(p, s.a, s.b),
        d = distance(p, q);
      if (d < limit && (!skip || d > 0.001)) {
        limit = d;
        best = { s, q };
      }
    }
    if (best) {
      best.s.stops.push(best.q);
      links.push([p, best.q]);
    }
  }
  campus.places.forEach((p) => snap(p.door, Infinity));
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    for (let j = 0; j < i; j++) intersect(s, segments[j]);
    for (const p of [s.a, s.b]) snap(p, 1.2, s);
  }
  const nodes = new Map();
  function node([x, z]) {
    const key = x.toFixed(4) + ',' + z.toFixed(4);
    if (!nodes.has(key)) nodes.set(key, { pos: [x, z], edges: new Map() });
    return nodes.get(key);
  }
  function edge(p, q) {
    const a = node(p),
      b = node(q);
    if (a === b) return;
    a.edges.set(b, distance(p, q));
    b.edges.set(a, distance(p, q));
  }
  for (const { a, stops } of segments) {
    stops.sort((u, v) => distance(a, u) - distance(a, v));
    for (let i = 1; i < stops.length; i++) edge(stops[i - 1], stops[i]);
  }
  links.forEach((pair) => edge(...pair));
  function route(from, to) {
    const start = node(from.door),
      goal = node(to.door);
    const cost = new Map([[start, 0]]),
      prev = new Map(),
      open = new Set([start]);
    while (open.size) {
      let cur;
      for (const n of open) if (!cur || cost.get(n) < cost.get(cur)) cur = n;
      if (cur === goal) {
        const points = [];
        for (let p = goal; p; p = prev.get(p)) points.unshift(p.pos);
        return { points, metres: Math.round(cost.get(goal) * METRES), from, to };
      }
      open.delete(cur);
      for (const [n, w] of cur.edges) {
        const total = cost.get(cur) + w;
        if (total < (cost.get(n) ?? Infinity)) {
          cost.set(n, total);
          prev.set(n, cur);
          open.add(n);
        }
      }
    }
    return null;
  }
  return { links, route };
}
