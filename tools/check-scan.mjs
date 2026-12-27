import { detect, tilt, mainWing, placeSpaces } from '../src/plan-scan.js';
import { frameOf, validatePlan, levels, blank } from '../src/indoor.js';
import assert from 'node:assert/strict';

// A raster with door gaps, variable lighting, a colored route and stairs.
function plan(gaps, angle = 0) {
  const width = 800,
    height = 440,
    data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const u = i % width,
      v = Math.floor(i / width);
    const x = Math.round(u + (v - 220) * Math.sin(angle)),
      y = Math.round(v - (u - 400) * Math.sin(angle));
    const outer = x >= 50 && x <= 750 && y >= 70 && y <= 370;
    const vertical =
      x <= 53 || x >= 747 || ((y <= 190 || y >= 250) && [225, 400, 575].some((k) => Math.abs(x - k) <= 2));
    const horizontal =
      y <= 73 || y >= 367 || ((Math.abs(y - 190) < 3 || Math.abs(y - 250) < 3) && (!gaps || x % 175 > 22));
    const treads = x >= 98 && x <= 178 && (x - 98) % 10 <= 2 && y >= 276 && y <= 344;
    const gray = outer && (horizontal || vertical || treads) ? 32 : 239 - Math.round(u / 9);
    const arrow = x >= 120 && x <= 680 && y > 217 && y < 225;
    data.set(arrow ? [3, 164, 78, 255] : [gray, gray, gray, 255], i * 4);
  }
  return { width, height, data };
}

export function checkScans(buildings) {
  const spaces = detect(plan(true));
  for (const results of [spaces, detect(plan(false))]) {
    assert.equal(results.length, 9);
    assert.equal(results.filter((r) => r.kind === 'stairs').length, 1);
    assert.equal(results.filter((r) => r.kind === 'hall').length, 1);
    assert.equal(results.filter((r) => r.kind === 'classroom').length, 7);
  }
  assert.deepEqual(detect({ width: 400, height: 200, data: new Uint8Array(400 * 200 * 4).fill(240) }), []);
  const open = plan(false);
  for (let y = 196; y < 244; y++)
    for (const x of [48, 745]) {
      open.data.fill(255, 4 * (800 * y + x), 4 * (800 * y + x + 12));
    }
  assert.equal(detect(open).filter((r) => r.kind === 'hall').length, 1);
  assert.equal(spaces[0].x + spaces[0].w, spaces[1].x);
  assert.equal(spaces[0].y + spaces[0].h, spaces[4].y);
  assert.equal(tilt(plan(false)), 0);
  assert(Math.abs(tilt(plan(true, 0.052)) - 3) < 0.3);
  for (const p of buildings) {
    const frame = frameOf(p),
      wing = mainWing(frame),
      level = levels(p)[0];
    const { rooms } = placeSpaces(spaces, frame, wing);
    assert.equal(rooms.length, spaces.length, p.name);
    const checked = validatePlan({ ...blank(p, level), rooms }, p, level);
    assert(checked.rooms.every((r) => !r.no && r.door === 'none' && !('id' in r)));
  }
  console.log('Floor photo scan, tilt, labels and placement in', buildings.length, 'buildings OK');
}
