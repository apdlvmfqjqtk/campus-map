// Manual transcription of the supplied 봉소 2F sign, read left to right.
// The sign is schematic: columns and rows are modules, not measured metres.
// At the bend the lift and lounge occupy the right half of one column.
export const bongsoKey = 'c28/2F';
const cells = [];
function row(x, y, entries) {
  entries.forEach((entry, i) => {
    const numbered = typeof entry === 'number';
    cells.push({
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
// Layout and counts supplied by the user. Appliance positions are illustrative.
export const bongsoLounge = { open: true, fridges: 3, microwaves: 2 };
// The middle row is level in the diagram but deeper on both sides of the bend.
export const bongsoRooms = cells.map(({ x, y, w, h, kind, no }) => {
  const top = y === 2 && x >= 7 ? 6.5 : center[y];
  const bottom = y === 2 && x < 6 ? 16.5 : center[y + h];
  return { kind, x: col(x), y: top, w: col(x + w) - col(x), h: bottom - top, no };
});

// Register a repeat photo against this floor's transcription, independently of
// crop or resolution. Both corridors and nearly all of the 30 full cells must
// line up. Numbers come from the posted plan, never from a guessed sequence.
export function matchBongso(found) {
  const halls = found.filter((r) => r.kind === 'hall' && r.w > 4 * r.h);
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
  return count >= 28 ? mapped : null;
}
