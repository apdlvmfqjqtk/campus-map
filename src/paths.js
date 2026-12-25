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

function walkways(campus) {
  return campus.roads
    .filter((line) => line.walkable)
    .flatMap((line) =>
      line.points.slice(1).map((b, i) => ({ a: line.points[i], b, stops: [line.points[i], b] }))
    );
}

// Reject shortcuts through a building, including re-entrant courtyards.
export function clearSegment(a, b, buildings) {
  const line = { a, b, stops: [] };
  for (const p of buildings) {
    if (inside(a, p.outline) || inside(b, p.outline)) return false;
    for (let i = 0; i < p.outline.length; i++) {
      intersect(line, { a: p.outline[i], b: p.outline[(i + 1) % p.outline.length], stops: [] });
      if (line.stops.length) return false;
    }
  }
  return true;
}

// Use the same connector for editor previews and actual routes. If the nearest
// road is behind the facade, try visible road segments and the building corners.
export function approach(campus, p, point, segments = walkways(campus)) {
  const buildings = campus.places.filter((b) => b.levels);
  const seen = new Set(),
    open = new Map([[point, { points: [point], cost: 0 }]]);
  let best = null,
    corners;
  while (open.size) {
    let a;
    for (const [q, v] of open) if (!a || v.cost < open.get(a).cost) a = q;
    const { points, cost } = open.get(a);
    open.delete(a);
    seen.add(a);
    if (best && cost >= best.cost) break;
    const candidates = segments
      .map((s) => {
        const q = closest(a, s.a, s.b);
        return { s, q, d: cost + distance(a, q) };
      })
      .sort((u, v) => u.d - v.d);
    for (const { s, q, d } of candidates) {
      if (best && d >= best.cost) break;
      if (!clearSegment(a, q, buildings)) continue;
      best = { points: [...points, q], segment: s, cost: d };
      if (a === point && d === candidates[0].d) return best;
      break;
    }
    corners ??= p.outline.flatMap(([x, z]) =>
      [
        [-0.55, -0.55],
        [0.55, -0.55],
        [-0.55, 0.55],
        [0.55, 0.55],
      ].map(([dx, dz]) => [x + dx, z + dz])
    );
    for (const q of corners) {
      const d = cost + distance(a, q);
      if (seen.has(q) || d >= (best?.cost ?? Infinity) || d >= (open.get(q)?.cost ?? Infinity)) continue;
      if (clearSegment(a, q, buildings)) open.set(q, { points: [...points, q], cost: d });
    }
  }
  return best;
}

// Use the same paths for rendering and routing. Insert entrances and split
// intersecting roads into edges so a route follows each turn in the model.
export function network(campus) {
  const segments = walkways(campus);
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
  const access = new Map();
  for (const p of campus.places) {
    if (!p.levels) {
      snap(p.door, Infinity);
      continue;
    }
    for (const e of p.entries) {
      if (!e.enabled) continue;
      const link = approach(campus, p, e.point, segments);
      if (!link) continue;
      const { points, segment } = link;
      access.set(e, points);
      segment.stops.push(points.at(-1));
      for (let i = 1; i < points.length; i++) links.push([points[i - 1], points[i]]);
    }
  }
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
  function options(p, choice) {
    if (!p.levels) return new Map([[node(p.door), null]]);
    return new Map(
      p.entries
        .filter((e, i) => access.has(e) && (choice === -1 || i === choice))
        .map((e) => [node(e.point), e])
    );
  }
  function route(from, to, fromIndex = -1, toIndex = -1) {
    const starts = options(from, fromIndex),
      goals = options(to, toIndex);
    if (!starts.size || !goals.size) return null;
    const cost = new Map([...starts.keys()].map((n) => [n, 0])),
      prev = new Map(),
      open = new Set(starts.keys());
    while (open.size) {
      let cur;
      for (const n of open) if (!cur || cost.get(n) < cost.get(cur)) cur = n;
      if (goals.has(cur)) {
        const points = [];
        let start = cur;
        for (let p = cur; p; p = prev.get(p)) {
          points.unshift(p.pos);
          start = p;
        }
        return {
          points,
          metres: Math.round(cost.get(cur) * METRES),
          from,
          to,
          fromEntry: starts.get(start),
          toEntry: goals.get(cur),
        };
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
  return { links, route, access };
}
