import { METRES } from './campus.js';
import { bongsoKey, bongsoRooms, bongsoLounge, bongsoFloor, layouts, feature } from './bongso.js';
import { closest, distance, inside } from './paths.js';

// Plan coordinates are metres along the main walls of the original footprint.
export const types = {
  classroom: ['강의실', 'presentation', '#3772d7', '#deebff'],
  lab: ['실습실', 'monitor', '#087f87', '#d0f1ed'],
  office: ['연구실', 'building-2', '#a66a25', '#ffedce'],
  hall: ['복도', 'arrow-left-right', '#627284', '#f1f4f6'],
  dorm: ['사생실', 'bed-double', '#225faa', '#deedff'],
  shower: ['샤워실', 'shower', '#157d94', '#d5f3fa'],
  wash: ['세면실', 'wash', '#117c6c', '#d6f3e7'],
  lounge: ['휴게실', 'sofa', '#549034', '#e2f3d6'],
  stairs: ['계단', 'stairs', '#485e70', '#e3ebf2'],
  lift: ['엘리베이터', 'lift', '#7454b1', '#eae3fc'],
  wc: ['화장실', 'toilet', '#9661ae', '#f1e5f8'],
  lobby: ['출입구 로비', 'door-open', '#007c72', '#daf3ed'],
  recess: ['개방형 휴게 공간', 'sofa', '#4c7834', '#e2f3d6'],
  dining: ['식사 공간', 'dining', '#a44d24', '#ffe3d2'],
  canteen: ['식당', 'dining', '#a4631c', '#fff0ce'],
  parcel: ['택배보관실', 'box', '#865b37', '#fae6ce'],
  gym: ['체력단련실', 'gym', '#ad3747', '#ffe1e6'],
  laundry: ['세탁실', 'laundry', '#206aa8', '#def0ff'],
  service: ['관리 공간', 'building-2', '#53677d', '#e7eaee'],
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
  const span = Math.min(length * 0.6, horizontal ? r.h : r.w, 1.55);
  const start = Math.max(0.05, Math.min(length - span - 0.05, (length * r.at) / 100 - span * 0.5));
  return { horizontal, span, start };
}

// Reject a rectangle spanning a re-entrant corner, even if all four corners fit.
function fits({ x, y, w, h }, poly, epsilon = 1e-8) {
  const a = x + epsilon,
    b = x + w - epsilon,
    c = y + epsilon,
    d = y + h - epsilon;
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

// Allow starting on a wall, but never round a pointer outside the building into it.
export function drawingStart(x, y, poly) {
  const contains = (pt) =>
    inside(pt, poly) || poly.some((p, i) => distance(pt, closest(pt, p, poly[(i + 1) % poly.length])) < 1e-8);
  const point = [x, y];
  if (!contains(point)) return;
  const xs = [Math.floor(x * 2) / 2, Math.ceil(x * 2) / 2];
  const ys = [Math.floor(y * 2) / 2, Math.ceil(y * 2) / 2];
  return xs
    .flatMap((u) => ys.map((v) => [u, v]))
    .sort((a, b) => distance(a, point) - distance(b, point))
    .find(contains);
}

const minimum = (r) => (r.kind === 'wall' ? 0.15 : 1);

// Walk the drag in grid steps, including fast jumps between pointer events.
// If one axis is blocked, slide along the other. A resize fixes the opposite corner.
export function limitEdit(r, dx, dy, poly, corner = null) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return r;
  let current = r,
    x = 0,
    y = 0;
  function advance(a, b) {
    const u = x + a,
      v = y + b;
    const next = { ...r, x: r.x + u, y: r.y + v };
    if (corner) {
      if (corner.right) next.x = r.x;
      if (corner.bottom) next.y = r.y;
      next.w += corner.right ? u : -u;
      next.h += corner.bottom ? v : -v;
    }
    if (Math.min(next.w, next.h) < minimum(r) || !fits(next, poly)) return false;
    current = next;
    x = u;
    y = v;
    return true;
  }
  const step = (v) => Math.max(-0.5, Math.min(0.5, v));
  // A resized rectangle has a fixed corner. If the requested size fits,
  // take it directly, even when one axis shrinks while the other grows.
  if (corner && advance(dx, dy)) return current;
  while (x !== dx || y !== dy) {
    const a = step(dx - x),
      b = step(dy - y);
    if (advance(a, b)) continue;
    if (a && b && (advance(a, 0) || advance(0, b))) continue;
    break;
  }
  return current;
}

// Grow from a small valid rectangle, in any of the four drawing directions.
export function drawInside(kind, [x, y], u, v, poly) {
  let dx = grid(u) - x,
    dy = grid(v) - y;
  const wall = kind === 'wall';
  if (wall) {
    if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  const w = wall ? (dx ? 0.5 : 0.2) : 1;
  const h = wall ? (dy ? 0.5 : 0.2) : 1;
  if (wall ? !dx && !dy : Math.abs(dx) < w || Math.abs(dy) < h) return;
  const right = dx >= 0,
    bottom = dy >= 0;
  const seed = room(kind, right ? x : x - w, bottom ? y : y - h, w, h);
  if (wall && !fits(seed, poly)) {
    // On the south or east edge, put the wall thickness on the inside.
    if (dx) seed.y -= h;
    else seed.x -= w;
  }
  if (!fits(seed, poly)) return;
  return limitEdit(seed, dx - Math.sign(dx) * w, dy - Math.sign(dy) * h, poly, { right, bottom });
}

// Keep the default tap size, shifting only far enough to clear the exterior.
export function tapInside(kind, [x, y], poly) {
  const wall = kind === 'wall';
  const w = wall ? 5 : 4,
    h = wall ? 0.2 : 3;
  let best,
    score = Infinity;
  for (let i = 0; i <= w; i += 0.5) {
    for (let j = 0; j <= h; j += wall ? h : 0.5) {
      const d = (i - (wall ? 2 : w / 2)) ** 2 + (j - (wall ? 0 : h / 2)) ** 2;
      if (d >= score) continue;
      const next = room(kind, x - i, y - j, w, h);
      if (fits(next, poly)) {
        score = d;
        best = next;
      }
    }
  }
  return best;
}

export function problem(r, poly, rooms, index = -1, tolerance) {
  if (![r.x, r.y, r.w, r.h].every(Number.isFinite) || Math.min(r.w, r.h) < minimum(r))
    return '공간의 가로와 세로는 1m 이상으로 지정하세요.';
  if (!fits(r, poly, tolerance)) return '건물 윤곽 안에 배치하세요.';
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
    // Preserve the 1 mm tolerance of existing plans along rounded GLB walls.
    const issue = problem(r, poly, rooms, -1, 0.001);
    if (issue) throw Error(issue);
    const clean = room(r.kind, r.x, r.y, r.w, r.h, r.no, r.name, r.door, r.at);
    if (r.kind === 'dorm' && r.layout !== undefined) {
      if (typeof r.layout !== 'string' || !Object.hasOwn(layouts, r.layout))
        throw Error('사생실 유형을 확인하세요.');
      clean.layout = r.layout;
    }
    if (r.kind === 'lounge') {
      if (r.open !== undefined) {
        if (typeof r.open !== 'boolean' || ![r.fridges, r.microwaves].every(validCount))
          throw Error('휴게실 설비 수량을 확인하세요.');
        Object.assign(clean, { open: r.open, fridges: r.fridges, microwaves: r.microwaves });
        if (clean.open) clean.door = 'none';
      } else if (data.key === bongsoKey && r.door === 'none' && r.name === types.lounge[0] && !r.no) {
        // Upgrade just the original untouched room in pre-equipment local plans.
        const original = bongsoRooms.find((s) => s.kind === 'lounge');
        if (['x', 'y', 'w', 'h'].every((key) => original[key] === r[key])) Object.assign(clean, bongsoLounge);
      }
    }
    rooms.push(clean);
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
const validCount = (n) => Number.isInteger(n) && n >= 0 && n <= 6;
export function defaultPlan(p, level) {
  const key = keyOf(p, level);
  if (key === sampleKey) return example();
  if (p.id === 'c28' && levels(p).includes(level))
    return { ...blank(p, level), rooms: bongsoFloor(level, room) };
  return null;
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
    plans.set(key, data ?? defaultPlan(p, level));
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
  if (!query) return;
  const name = norm(p.name);
  query = norm(query);
  if (!query || name.includes(query)) return;
  const short = name.replace(/학사$/, '');
  if (p.type === 'dorm' && query.startsWith(short) && !query.startsWith(name))
    query = name + query.slice(short.length);
  // Keep existing unfloored dormitory searches on the residential levels.
  const floors = p.id === 'c28' ? ['2F', '3F', '4F', '5F', '1F', 'B1'] : levels(p);
  for (const level of floors) {
    const plan = getPlan(p, level);
    if (!plan?.rooms.length) continue;
    const floorNames = [
      level.toLowerCase(),
      level.replace(/^(\d+)F$/, '$1층').replace(/^B(\d+)$/, '지하$1층'),
    ];
    const prefix = floorNames.flatMap((f) => [name + f, f]).find((s) => query.startsWith(s));
    if (prefix === query) return { plan, level, index: -1, item: plan.example ? '예시 도면' : '실내 지도' };
    const term = prefix ? query.slice(prefix.length) : query;
    const extra = plan.rooms.findIndex((r) => feature(plan.key, r) === 'extra');
    if (prefix && extra >= 0 && /^(414호)?(추가)?전자(레인|렌)지$/.test(term))
      return { plan, level, index: extra };
    const index = plan.rooms.findIndex((r) => {
      const number = r.no && !r.no.endsWith('호') ? r.no + '호' : r.no;
      const terms = [r.no, number, r.name, labelOf(r), number + r.name];
      if (r.kind === 'lounge' && r.fridges) terms.push('냉장고', '음료 냉장고', '술병 냉장고');
      if (r.kind === 'lounge' && r.microwaves) terms.push('전자레인지', '전자렌지');
      if (r.kind === 'gym') terms.push('헬스장');
      if (r.kind === 'lobby') terms.push('출입문', '현관');
      if (r.kind === 'dorm') terms.push('생활실', layouts[r.layout] || '');
      if (r.kind === 'laundry') terms.push('세탁기', '건조기');
      if (r.kind === 'dining' || r.kind === 'canteen') terms.push('전자레인지', '전자렌지', '식당');
      if (p.id === 'c28' && r.kind === 'stairs')
        terms.push(r.x === 19.5 ? '엘리베이터 앞 계단' : '다른 라인 계단');
      const station = feature(plan.key, r);
      if (station === 'cleaning') terms.push('청소칸');
      if (['water', 'waterWest', 'bins', 'dim', 'extra'].includes(station)) terms.push('정수기');
      if (station === 'extra') terms.push('추가 전자레인지', '414호 정수기', '414호 전자레인지');
      if (['sorting', 'bins', 'dim'].includes(station)) terms.push('분리수거', '휴지통');
      return terms.some((txt) => (prefix ? norm(txt) : name + norm(txt)).includes(term));
    });
    if (index >= 0) return { plan, level, index };
  }
}
