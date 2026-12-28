// Manual transcription of the supplied 봉소 signs, read left to right.
// The sign is schematic: columns and rows are modules, not measured metres.
// At the bend the lift and lounge occupy the right half of one column.
export const bongsoKey = 'c28/2F';
export const residenceFloor = (key) => /^c28\/[2-5]F$/.test(key);
export const layouts = {
  twin: '2인실',
  quad: '4인실',
  shared: '2인실 유형 1',
};
const cells = [];
function row(x, y, entries, target = cells) {
  entries.forEach((entry, i) => {
    const numbered = typeof entry === 'number';
    if (!entry) return;
    target.push({
      x: x + i,
      y,
      w: 1,
      h: 1,
      kind: numbered ? 'dorm' : entry,
      no: numbered ? String(entry) : '',
    });
  });
}
row(0, 0, [221, 222, 223, 224, 'shower', 'wc', 'stairs']);
row(0, 2, [220, 219, 218, 217, 216, 215]);
row(7, 2, [214, 213, 'stairs', 'wc', 'wash', 'shower', 211, 210]);
row(6, 4, [201, 202, 203, 204, 205, 206, 207, 208, 209]);
cells.push(
  { x: 6.5, y: 1, w: 0.5, h: 1, kind: 'lift' },
  { x: 6.5, y: 2, w: 0.5, h: 1, kind: 'lounge' },
  { x: 0, y: 1, w: 6.5, h: 1, kind: 'hall' },
  { x: 6, y: 2, w: 0.5, h: 1, kind: 'hall' },
  { x: 6, y: 3, w: 9, h: 1, kind: 'hall' }
);

// Anchor the two staggered wings to the setbacks in the campus mesh.
// Keep the three corridor sections connected and the room edges on the editor grid.
const columns = [0.5, 3.5, 7, 10, 13, 16.5, 19.5, 24, 27.5, 31, 34.5, 38, 41.5, 45, 48.5, 52];
const col = (i) => (i === 6.5 ? 22 : columns[i]);
const center = [0.5, 6.5, 9.5, 13.5, 16.5, 23];
// The 1F sign has an entrance two modules wide, no 108 and no central lounge.
const first = [];
row(0, 0, [115, 116, 117, 118, 'shower', 'wc', 'stairs'], first);
row(0, 2, [114, 113, 112, 111, 110, 109], first);
row(7, 2, ['office', 'hall', 'stairs', 'wc', 'wash', 'shower', 107, 106], first);
row(6, 4, ['office', null, null, 'office', 101, 102, 103, 104, 105], first);
first.push(
  { x: 7, y: 4, w: 2, h: 1, kind: 'lobby' },
  { x: 6.5, y: 1, w: 0.5, h: 1, kind: 'lift' },
  { x: 0, y: 1, w: 6.5, h: 1, kind: 'hall' },
  { x: 6, y: 2, w: 1, h: 1, kind: 'hall' },
  { x: 6, y: 3, w: 4, h: 1, kind: 'hall' },
  { x: 10, y: 3, w: 5, h: 1, kind: 'hall' }
);

// B1 has no posted plan in the references. Anchor the two separate stairs to
// the levels above. Other rectangles express relative positions from the walk.
function basement(room) {
  return [
    room('stairs', 19.5, 0.5, 4.5, 6, '', '승강기 앞 계단', 'bottom'),
    room('hall', 7, 6.5, 17, 3, '', '계단 앞 복도'),
    room('wc', 13, 0.5, 6.5, 6, '', '남자 화장실', 'bottom'),
    room('service', 7, 0.5, 6, 6, 'B02', '창고'),
    room('service', 0.5, 0.5, 6.5, 9, '', '보일러실'),
    room('recess', 12.5, 9.5, 7, 7, '', '휴게실'),
    room('dining', 0.5, 9.5, 12, 7, '', '식사 공간', 'top', 78),
    room('hall', 19.5, 9.5, 4.5, 7, '', '연결 복도'),
    room('laundry', 19.5, 16.5, 7, 6.5, '', '세탁실', 'right', 21),
    room('gym', 26.5, 16.5, 8, 6.5, '', '체력단련실', 'top', 20),
    room('hall', 24, 13.5, 10.5, 3, '', '공용 홀'),
    room('wc', 24, 6.5, 3.5, 7, '', '남자 화장실', 'bottom'),
    room('wc', 27.5, 6.5, 3.5, 7, '', '여자 화장실', 'bottom'),
    room('stairs', 31, 6.5, 3.5, 7, '', '식당 쪽 계단', 'bottom'),
    room('canteen', 34.5, 6.5, 17.5, 13, '', '한솔분식 · 식사 공간', 'left', 65),
    room('parcel', 34.5, 19.5, 17.5, 3.5, '', '택배보관실'),
  ];
}

export const bongsoLounge = { open: true, fridges: 3, microwaves: 2 };
// The middle row is level in the diagram but deeper on both sides of the bend.
function mapCell({ x, y, w, h, kind, no }) {
  const top = y === 2 && x >= 7 ? 6.5 : center[y];
  const bottom = y === 2 && x < 6 ? 16.5 : center[y + h];
  return { kind, x: col(x), y: top, w: col(x + w) - col(x), h: bottom - top, no };
}
export const bongsoRooms = cells.map(mapCell);

export function bongsoFloor(level, room) {
  if (level === 'B1') return basement(room);
  const ground = level === '1F';
  const source = ground ? first.map(mapCell) : bongsoRooms;
  return source.map(({ kind, x, y, w, h, no }) => {
    const number = no && !ground ? level[0] + no.slice(1) : no;
    const r = room(kind, x, y, w, h, number);
    if (level === '4F' && kind === 'hall' && y === 13.5) r.name = '414호 라인 복도';
    if (kind === 'lounge') Object.assign(r, bongsoLounge);
    if (ground) {
      if (kind === 'office') r.name = x === 24 ? '인성관 행정실' : x === 31 ? '생활상담실' : '전산기계관리실';
      if (kind === 'wc' && x < 19.5) r.name = '남자 화장실';
      if (kind === 'hall' && x === 27.5) r.name = 'PoDo I 앞';
      if (kind === 'hall' && x === 34.5) r.name = '출입구 쪽 복도';
    }
    return r;
  });
}

// Keep site-specific fixtures out of copied plans, including copies from 4F.
// Original saved 2F drawings also receive the details without changing their JSON.
export function feature(key, r) {
  if (!key?.startsWith('c28/')) return '';
  const { kind, x, y } = r;
  if (kind === 'wc' && residenceFloor(key) && x === 34.5) return 'cleaning';
  if (kind === 'shower' && x === 41.5) return 'connected';
  if (kind !== 'hall' || key === 'c28/B1') return '';
  if (key === 'c28/1F') {
    if (x === 34.5) return 'dim';
    if (x === 27.5) return 'admin';
    if (x === 19.5) return y === 9.5 ? 'passage' : 'entrance';
    if (x === 0.5) return 'bins';
  } else if (residenceFloor(key)) {
    if (x === 19.5 && y === 9.5) return 'sorting';
    if (x === 19.5 && y === 13.5) return key === 'c28/4F' ? 'extra' : 'water';
    if (x === 0.5) return 'waterWest';
  }
  return '';
}

// Reference positions along the corridor wall. The additional unit is a
// separate table, never included in the central lounge's editable count.
export function stations(key, r) {
  const mode = feature(key, r);
  if (!['water', 'waterWest', 'bins', 'dim', 'extra'].includes(mode)) return [];
  const east = mode !== 'waterWest' && mode !== 'bins';
  const x = Math.min(r.x + r.w - 0.55, Math.max(r.x, east ? 35.4 : 15.65));
  const items = [{ kind: 'purifier', x, y: r.y + 0.11, w: 0.5, h: 0.54 }];
  if (mode === 'extra' && x - r.x >= 0.86)
    items.unshift({ kind: 'microwave', x: x - 0.86, y: r.y + 0.11, w: 0.8, h: 0.59 });
  return items;
}

// On a tilted sign the navy frame provides four calibration points. This is
// only a candidate crop. The scan must independently pass the grid check.
export function signCorners({ width, height, data }) {
  const directions = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const points = directions.map(() => [0, 0, -Infinity]);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] > 56 || data[i + 1] > 42 || data[i + 2] > 102 || data[i + 2] - data[i + 1] < 10) continue;
      directions.forEach(([u, v], j) => {
        const score = u * x + v * y;
        if (score > points[j][2]) points[j] = [x, y, score];
      });
    }
  const inset = Math.round((points[1][0] - points[0][0]) * 0.015);
  return points.map(([x, y], j) => [x - inset * directions[j][0], y - inset * directions[j][1]]);
}

// Glare on the 3F sign breaks the lower corridor outline. Only after
// rectification, require all nine adjacent bottom rooms with distinct widths
// of one module. The double-width 1F entrance must never match this pattern.
function reflectedSign(found, a) {
  const pitch = a.w / 7;
  const bottom = found
    .filter(
      (r) =>
        Math.abs(r.y - a.y - 3 * a.h) < 0.3 * a.h &&
        Math.abs(r.w / pitch - 1) < 0.12 &&
        Math.abs(r.h / a.h - 1) < 0.2
    )
    .sort((r, s) => r.x - s.x);
  if (bottom.length !== 9 || !bottom.every((r, i) => Math.abs(r.x - a.x - (6 + i) * pitch) < 0.19 * pitch))
    return null;
  const b = bottom[0],
    dy = b.y - a.y - 2 * a.h;
  if (Math.abs(dy / a.h - 1) > 0.22) return null;
  const step = (bottom[8].x + bottom[8].w - b.x) / 9;
  const column = (i) => (i < 6 ? a.x + (i * (b.x - a.x)) / 6 : b.x + (i - 6) * step);
  return register(found, column, [a.y - dy, a.y, a.y + a.h, b.y - a.h, b.y, b.y + dy], step, dy, 25);
}

// Register a repeat photo against this floor's transcription, independently of
// crop or resolution. Both corridors and nearly all of the 30 full cells must
// line up. Numbers come from the posted plan, never from a guessed sequence.
export function matchBongso(found, rectified = false) {
  const halls = found.filter((r) => r.kind === 'hall' && r.w > 4 * r.h);
  if (rectified && halls.length === 1) return reflectedSign(found, halls[0]);
  if (halls.length !== 2) return null;
  const [a, b] = halls.sort((a, b) => a.y - b.y);
  const dx = b.w / 9,
    dy = b.y - a.y - a.h;
  if (
    dy <= 0 ||
    Math.abs(a.w / dx - 6.5) > 0.35 ||
    Math.abs((b.x - a.x) / dx - 6) > 0.35 ||
    Math.abs(a.h / dy - 1) > 0.3 ||
    Math.abs(b.h / dy - 1) > 0.3
  )
    return null;
  const column = (i) => (i < 6 ? a.x + ((b.x - a.x) * i) / 6 : b.x + (i - 6) * dx);
  const ys = [a.y - dy, a.y, a.y + a.h, b.y, b.y + b.h, b.y + b.h + dy];
  return register(found, column, ys, dx, dy, 28);
}

function register(found, column, ys, dx, dy, minimum) {
  const mapped = cells.map(({ x, y, w, h, kind, no }) => ({
    x: column(x),
    y: ys[y],
    w: column(x + w) - column(x),
    h: ys[y + h] - ys[y],
    kind,
    no,
  }));
  const count = mapped.filter(
    (cell) =>
      cell.w > 0.8 * dx &&
      cell.w < 1.2 * dx &&
      found.some(
        (r) =>
          Math.abs(r.x - cell.x) < 0.22 * dx &&
          Math.abs(r.y - cell.y) < 0.22 * dy &&
          Math.abs(r.w - cell.w) < 0.25 * dx &&
          Math.abs(r.h - cell.h) < 0.25 * dy
      )
  ).length;
  return count >= minimum ? mapped : null;
}
