import { readFileSync } from 'node:fs';
import { nonsan, daejeon, findFacility, METRES } from '../src/campus.js';
import { network, inside, between, distance } from '../src/paths.js';
import assert from 'node:assert/strict';
import { levels, frameOf, example, room, validatePlan, blank, searchIndoor, problem } from '../src/indoor.js';
import { makeInterior, disposeInterior } from '../src/indoor-model.js';
import { landmark } from '../src/landmarks.js';
const glb = readFileSync(new URL('../scene.glb', import.meta.url));
const ns = nonsan(
  glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length),
  JSON.parse(readFileSync(new URL('../roads.json', import.meta.url)))
);
for (const campus of [ns, daejeon()]) {
  const { places } = campus;
  const { route, links } = network(campus);
  const errors = new Set();
  let count = 0;
  for (const a of places) {
    readFileSync(new URL('../photos/' + a.id + '.webp', import.meta.url));
    for (const b of places) {
      if (a === b) continue;
      const path = route(a, b);
      if (!path) {
        errors.add('Unconnected: ' + a.name);
        continue;
      }
      assert(path.metres > 0 && path.metres < 2000);
      assert.deepEqual(path.points[0], a.door);
      assert.deepEqual(path.points.at(-1), b.door);
      count++;
    }
  }
  for (const line of [...campus.roads.map((r) => r.points), ...links]) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      for (let t = 0; t <= 1; t += 0.4 / distance(a, b)) {
        for (const p of places)
          if (p.levels && inside(between(a, b, t), p.outline))
            errors.add('Passes through ' + p.name + ' ' + JSON.stringify([a, b]));
      }
    }
  }
  console.log(campus.name, count, 'routes', ...errors);
  assert.equal(errors.size, 0);
}

const buildings = [...ns.places, ...daejeon().places].filter((p) => p.levels);
const glocal = ns.places.filter((p) => p.levels);
for (const p of glocal) {
  assert(inside(p.pos, p.outline), 'Label outside ' + p.name);
  assert(!inside(p.door, p.outline), 'Entrance inside ' + p.name);
  for (const other of glocal) {
    if (p !== other) assert(!p.outline.some((a) => inside(a, other.outline)), p.name + ' / ' + other.name);
  }
  let count = 0;
  const primitive = (color, ...args) => {
    assert(args.flat().every(Number.isFinite), 'Invalid geometry in ' + p.name);
    count++;
  };
  landmark(p, { box: primitive, cylinder: primitive, face: primitive }, p.levels * 1.95);
  assert(count > 0, 'Missing exterior for ' + p.name);
}
for (const [id, q, floor] of [
  ['c1', '경상학관 113호', '1F'],
  ['c2', '인문학관 102호', '1F'],
  ['c3', '자연학관 111호', '1F'],
  ['c4', '보건진료소', '3F'],
  ['c4', '건양회관 413호', '4F'],
  ['c5', '의140호', '1F'],
  ['c6', '429호', '4F'],
  ['c6', '창업보육센터', '2F'],
  ['c9', 'CUBE', 'B1'],
  ['c13', '스쿼시', '1F'],
]) {
  const p = glocal.find((p) => p.id === id);
  assert.equal(findFacility(p, q)?.level, floor, q);
  assert(levels(p).includes(floor));
}
assert.equal(glocal.filter((p) => findFacility(p, 'CU')).length, 5);
assert.equal(glocal.filter((p) => findFacility(p, 'CUBE')).length, 4);
console.log(glocal.length, 'Glocal exteriors, locations and facilities OK');
{
  const planKeys = new Set();
  for (const p of buildings) {
    const { poly, origin, angle } = frameOf(p);
    assert.ok(poly.length >= 3);
    for (const [i, [x, z]] of poly.entries()) {
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const world = [origin[0] + (c * x - s * z) / METRES, origin[1] + (s * x + c * z) / METRES];
      assert.ok(distance(world, p.outline[i]) < 1e-6, 'Indoor footprint must match ' + p.name);
    }
    for (const floor of levels(p)) {
      const draft = blank(p, floor);
      assert(!planKeys.has(draft.key));
      planKeys.add(draft.key);
      assert.deepEqual(validatePlan(draft, p, floor), draft);
    }
  }
  console.log(buildings.length, 'buildings,', planKeys.size, 'independent floor plans');
}
const demo = example(),
  science = buildings.find((p) => p.id === 'c3');
assert.deepEqual(validatePlan(demo, science, '3F'), demo);
assert.throws(() => validatePlan(demo, science, '2F'));
assert.throws(() => validatePlan({ ...demo, rooms: [...demo.rooms, demo.rooms[0]] }, science, '3F'));
assert.throws(() =>
  validatePlan({ ...demo, rooms: [{ ...demo.rooms[0], kind: '__proto__' }] }, science, '3F')
);
assert.throws(() => validatePlan({ ...demo, rooms: [{ ...demo.rooms[0], x: -5 }] }, science, '3F'));
const notch = [
  [0, 0],
  [12, 0],
  [12, 12],
  [7, 12],
  [7, 6],
  [5, 6],
  [5, 12],
  [0, 12],
];
assert(problem(room('lab', 1, 1, 9, 8), notch, []));
assert(!problem(room('lab', 1, 1, 3, 8), notch, []));
assert.equal(searchIndoor(science, '자연학관305호').level, '3F');
const preview = makeInterior(science, demo);
assert(preview.children.some((part) => part.isInstancedMesh && part.count > 50));
disposeInterior(preview);
console.log('Indoor example, validation, geometry and room search OK');
