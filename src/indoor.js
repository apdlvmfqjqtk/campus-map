import { METRES } from './campus.js';
import { inside } from './paths.js';

// Plan coordinates are metres along the main walls of the original footprint.
export const types = {
  classroom: ['강의실', 'presentation', '#3772d7', '#deebff'],
  lab: ['실습실', 'monitor', '#087f87', '#d0f1ed'],
  office: ['연구실', 'building-2', '#a66a25', '#ffedce'],
  hall: ['복도', 'arrow-left-right', '#627284', '#f1f4f6'],
  lounge: ['휴게실', 'sofa', '#549034', '#e2f3d6'],
  stairs: ['계단', 'stairs', '#485e70', '#e3ebf2'],
  lift: ['엘리베이터', 'lift', '#7454b1', '#eae3fc'],
  wc: ['화장실', 'toilet', '#9661ae', '#f1e5f8'],
  wall: ['벽', 'stretch-horizontal', '#334557', '#485965'],
};
export const sides = { none: '없음', top: '위쪽', bottom: '아래쪽', left: '왼쪽', right: '오른쪽' };
export const sampleKey = 'c3/3F';
export const grid = (n) => Math.round(n * 2) / 2;
export const keyOf = (p, level) => p.id + '/' + level;
export const labelOf = (r) => [r.no, r.name].filter(Boolean).join(' ') || types[r.kind][0];
export function levels(p) {
  if (!p.levels) return [];
  const special = p.floors.map(([name]) => name).filter((name) => name === 'L' || name.startsWith('B'));
  return [...special, ...Array.from({ length: p.levels }, (_, i) => i + 1 + 'F')];
}
export function frameOf(p) {
  const lines = p.outline.map(([x, z], i) => {
    const [u, v] = p.outline[(i + 1) % p.outline.length];
    return { length: Math.hypot(u - x, v - z), angle: Math.atan2(v - z, u - x) };
  });
  const long = lines.sort((a, b) => b.length - a.length)[0];
  const angle = long.angle - Math.round(long.angle / Math.PI) * Math.PI;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const local = p.outline.map(([x, z]) => [x * c + z * s, z * c - x * s]);
  const left = Math.min(...local.map((a) => a[0])),
    top = Math.min(...local.map((a) => a[1]));
  const poly = local.map(([x, y]) => [(x - left) * METRES, (y - top) * METRES]);
  return {
    poly,
    angle,
    origin: [left * c - top * s, left * s + top * c],
    w: Math.max(...poly.map((a) => a[0])),
    h: Math.max(...poly.map((a) => a[1])),
  };
}
export function room(kind, x, y, w, h, no = '', name = types[kind][0], door = 'none', at = 50) {
  return { kind, x, y, w, h, no, name, door, at };
}
export function example() {
  // Entirely fictional example, never mixed into the university facility records.
  const rooms = [
    room('classroom', 43, 0.5, 15, 7.5, '305', '강의실', 'bottom', 82),
    room('classroom', 0.5, 0.5, 14, 7.5, '301', '강의실', 'bottom', 80),
    room('lab', 14.5, 0.5, 15, 7.5, '302', '컴퓨터실', 'bottom', 80),
    room('classroom', 29.5, 0.5, 13.5, 7.5, '303', '강의실', 'bottom', 18),
    room('classroom', 58, 0.5, 14, 7.5, '306', '강의실', 'bottom', 18),
    room('office', 72, 0.5, 9, 7.5, '307', '연구실', 'bottom', 25),
    room('office', 81, 0.5, 9, 7.5, '308', '연구실', 'bottom', 75),
    room('wc', 90, 0.5, 10, 7.5, '', '화장실', 'bottom'),
    room('stairs', 100, 0.5, 10, 7.5, '', '동쪽 계단', 'bottom'),
    room('hall', 0.5, 8, 109.5, 3.5, '', '중앙 복도'),
    room('stairs', 0.5, 11.5, 7, 7, '', '서쪽 계단', 'top'),
    room('hall', 7.5, 11.5, 4, 27.5, '', '서편 복도'),
    room('lift', 11.5, 11.5, 4.5, 5, '', '승강기', 'top'),
    room('lift', 16, 11.5, 4.5, 5, '', '승강기', 'top'),
    room('wc', 11.5, 16.5, 9, 7, '', '화장실', 'left'),
    room('office', 11.5, 23.5, 9, 7, '304', '연구실', 'left'),
    room('lab', 20.5, 11.5, 19, 7.5, '309', '실습실 A', 'top', 15),
    room('lab', 39.5, 11.5, 18.5, 7.5, '310', '실습실 B', 'top', 85),
    room('lounge', 58, 11.5, 11, 7.5, '', '휴게실', 'top'),
    room('classroom', 69, 11.5, 14, 7.5, '311', '강의실', 'top', 20),
    room('classroom', 83, 11.5, 14, 7.5, '312', '강의실', 'top', 80),
    room('office', 97, 11.5, 13, 7.5, '313', '교수연구실', 'top', 20),
  ];
  return { version: 1, key: sampleKey, example: true, rooms };
}

export function doorInfo(r) {
  if (r.door === 'none') return null;
  const horizontal = ['top', 'bottom'].includes(r.door);
  const length = horizontal ? r.w : r.h;
  const span = Math.min(length * 0.6, 1.55);
  const start = Math.max(0.05, Math.min(length - span - 0.05, (length * r.at) / 100 - span * 0.5));
  return { horizontal, span, start };
}

// Reject a rectangle spanning a re-entrant corner, even if all four corners fit.
function fits({ x, y, w, h }, poly) {
  const a = x + 0.001,
    b = x + w - 0.001,
    c = y + 0.001,
    d = y + h - 0.001;
  if (
    ![
      [a, c],
      [b, c],
      [a, d],
      [b, d],
    ].every((pt) => inside(pt, poly))
  )
    return false;
  return !poly.some(([u, v], i) => {
    const [s, t] = poly[(i + 1) % poly.length];
    let from = 0,
      to = 1;
    for (const [l, r, base, delta] of [
      [a, b, u, s - u],
      [c, d, v, t - v],
    ]) {
      if (!delta) {
        if (base <= l || base >= r) return false;
      } else {
        const left = (l - base) / delta,
          right = (r - base) / delta;
        from = Math.max(from, Math.min(left, right));
        to = Math.min(to, Math.max(left, right));
      }
    }
    return from < to;
  });
}
export function problem(r, poly, rooms, index = -1) {
  if (![r.x, r.y, r.w, r.h].every(Number.isFinite) || Math.min(r.w, r.h) < (r.kind === 'wall' ? 0.15 : 1))
    return '공간의 가로와 세로는 1m 이상으로 지정하세요.';
  if (!fits(r, poly)) return '건물 윤곽 안에 배치하세요.';
  const conflict = rooms.find(
    (o, i) =>
      i !== index &&
      r.kind !== 'wall' &&
      o.kind !== 'wall' &&
      r.x < o.x + o.w - 0.001 &&
      r.x + r.w > o.x + 0.001 &&
      r.y < o.y + o.h - 0.001 &&
      r.y + r.h > o.y + 0.001
  );
  return conflict ? labelOf(conflict) + ' 공간과 겹칩니다.' : '';
}

export function validatePlan(data, p, level) {
  if (
    data?.version !== 1 ||
    data.key !== keyOf(p, level) ||
    !levels(p).includes(level) ||
    !Array.isArray(data.rooms) ||
    data.rooms.length > 300 ||
    typeof data.example !== 'boolean'
  )
    throw Error('이 건물과 층에 맞는 도면 JSON을 선택하세요.');
  const rooms = [],
    { poly } = frameOf(p);
  for (const r of data.rooms) {
    if (
      !r ||
      typeof r.kind !== 'string' ||
      typeof r.door !== 'string' ||
      !Object.hasOwn(types, r.kind) ||
      !Object.hasOwn(sides, r.door) ||
      !Number.isFinite(r.at) ||
      r.at < 5 ||
      r.at > 95 ||
      typeof r.name !== 'string' ||
      r.name.length > 36 ||
      typeof r.no !== 'string' ||
      r.no.length > 14
    )
      throw Error('공간 정보 형식이 맞지 않습니다.');
    const issue = problem(r, poly, rooms);
    if (issue) throw Error(issue);
    rooms.push(room(r.kind, r.x, r.y, r.w, r.h, r.no, r.name, r.door, r.at));
  }
  return { version: 1, key: data.key, example: data.example, rooms };
}

const prefix = 'kyu-plan-v1/';
// The original Banya outline included the entire Seonhaenghwa wing. Its
// old origin and local axes don't align with either separate building.
const storageKey = (p, level) => (p.id === 'c11' ? 'kyu-plan-v2/' : prefix) + keyOf(p, level);
export function oldBanyaPlan(p, level) {
  if (p.id !== 'c11') return null;
  try {
    return localStorage.getItem(prefix + keyOf(p, level));
  } catch {
    return null;
  }
}
const plans = new Map();
export function getPlan(p, level) {
  const key = keyOf(p, level);
  if (!plans.has(key)) {
    let data;
    try {
      const raw = typeof window === 'undefined' ? null : localStorage.getItem(storageKey(p, level));
      if (raw) data = validatePlan(JSON.parse(raw), p, level);
    } catch {
      /* The editor can still export JSON if storage is unavailable. */
    }
    plans.set(key, data ?? (key === sampleKey ? example() : null));
  }
  return plans.get(key);
}
export function storedPlan(p, level) {
  try {
    return !!localStorage.getItem(storageKey(p, level));
  } catch {
    return false;
  }
}
export function savePlan(data, p, level) {
  const checked = validatePlan(data, p, level);
  try {
    localStorage.setItem(storageKey(p, level), JSON.stringify(checked));
  } catch {
    throw Error('브라우저에 저장할 수 없습니다. 메뉴에서 JSON으로 내보내세요.');
  }
  plans.set(checked.key, checked);
}
export function blank(p, level) {
  return { version: 1, key: keyOf(p, level), example: false, rooms: [] };
}
export function searchIndoor(p, query) {
  const norm = (s) => s.toLowerCase().replace(/[\s.·-]/g, '');
  if (!query || query === norm(p.name)) return;
  for (const level of levels(p)) {
    const plan = getPlan(p, level);
    if (!plan) continue;
    const index = plan.rooms.findIndex((r) => {
      const number = r.no && !r.no.endsWith('호') ? r.no + '호' : r.no;
      return [r.no, number, r.name, labelOf(r), number + r.name].some(
        (txt) => norm(p.name + txt).includes(query) && !norm(p.name).includes(query)
      );
    });
    if (index >= 0) return { plan, level, index };
  }
}
