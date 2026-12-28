import { readFileSync } from 'node:fs';
import { checkScans } from './check-scan.mjs';
import { nonsan, daejeon, findFacility, rect, METRES, roadSurfaces } from '../src/campus.js';
import { createRelief } from '../src/relief.js';
import { addVegetation } from '../src/model.js';
import { Group } from '../vendor/three.module.min.js';
import { forecourts } from '../src/plantings.js';
import { parkingSpaces } from '../src/terrain.js';
import { parkingArea, parkingFacilities } from '../src/parking.js';
import { surfaceLayout } from '../src/paving.js';
import { network, inside, between, distance, closest, clearSegment, approach } from '../src/paths.js';
import { snapEntry, validateEntries } from '../src/entrances.js';
import assert from 'node:assert/strict';
import { levels, frameOf, example, room, validatePlan, blank, searchIndoor, problem, getPlan } from '../src/indoor.js';
import { matchBongso, layouts, feature } from '../src/bongso.js';
import { fittings } from '../src/residence.js';
import { loungeItems } from '../src/lounge.js';
import { blueprint } from '../src/blueprint.js';
import { drawingStart, drawInside, tapInside, limitEdit } from '../src/indoor.js';
import { makeInterior, disposeInterior } from '../src/indoor-model.js';
import { frontViews, landmark } from '../src/landmarks.js';
const glb = readFileSync(new URL('../scene.glb', import.meta.url));
const sourceRoads = JSON.parse(readFileSync(new URL('../roads.json', import.meta.url)));
const ns = nonsan(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), sourceRoads);
assert.deepEqual(
  ns.originalRoads.flatMap((line) => line.slice(1).map((p, i) => [...line[i], ...p])),
  sourceRoads.map(([x, , z, u, , v]) => [x, z, u, v])
);
const walkIds = new Set();
for (const road of ns.roads) {
  if (road.walkId) {
    assert(road.walkable && !walkIds.has(road.walkId));
    walkIds.add(road.walkId);
  } else assert(ns.originalRoads.includes(road.points));
}
console.log(sourceRoads.length, 'original segments,', walkIds.size, 'numbered walks');
{
  const site = (id) => ns.places.find((p) => p.id === id);
  const { links, route } = network(ns);
  const field = site('c21');
  const obstacles = [
    field, site('c16'), site('c17'), site('c19'), site('c20'), site('c22'),
    { outline: rect(field.pos[0] + 25, field.pos[1] + 2, 5.8, 43) },
  ];
  const basin = site('c15').pos;
  for (const points of [...ns.roads.filter((r) => r.walkable).map((r) => r.points), ...links]) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      assert(clearSegment(a, b, obstacles), 'Path enters a pitch, track or grandstand');
      assert(distance(basin, closest(basin, a, b)) > 3.2, 'Path enters the fountain');
    }
  }
  const passes = (from, to, point) =>
    route(site(from), site(to)).points.some((p) => distance(p, point) < 0.5);
  assert(passes('c27', 'c14', [-77.71, 8.98]), 'West gate route must go around the track');
  assert(passes('c25', 'c15', [7.1, 59.7]), 'Use the garden crossing from the main gate');
  assert(passes('c0', 'c4', [35, 12.1]), 'Use the plaza crossing to the north entrance');
  assert(passes('c12', 'c18', [-0.66, -73.04]), 'Use the western residence drive');
  assert(!walkIds.has(20), 'Do not duplicate the main east road');
  const rotc = site('c14');
  const loadPins = (entries) => validateEntries(ns, rotc, { version: 1, building: rotc.id, entries });
  const manual = snapEntry(rotc, [-98, -76]);
  const moved = loadPins([
    { ...rotc.entries[0], point: [-81.4, -69.4] },
    { name: '북문', point: [manual[0] + 18, manual[1] - 8], enabled: true },
  ]);
  assert(!moved[0].manual && distance(moved[0].point, rotc.door) < 1e-6);
  assert(moved[1].manual && distance(moved[1].point, manual) < 1e-6);
  assert.deepEqual(loadPins(moved), moved);
  const former = { ...rotc, outline: rect(-98, -67, 14, 9, 0.25) };
  const formerDoor = snapEntry(former, [-95, -58]);
  const restored = loadPins([{ name: '예전 남문', enabled: true, point: formerDoor }]);
  assert(restored[0].manual && !inside(restored[0].point, rotc.outline));
  assert.deepEqual(loadPins(restored), restored);
  assert(inside([-103, -62], rotc.outline) && !inside([-95, -64], rotc.outline));
  for (const [id, previous] of [['c5', [99.9, 6]], ['c10', [57.5, -99]], ['c14', [-99.4, -61.4]]]) {
    const p = site(id);
    const saved = { version: 1, building: id, entries: [{ ...p.entries[0], point: previous }] };
    assert.deepEqual(validateEntries(ns, p, saved), [p.entries[0]]);
  }
  assert.equal(site('c5').entries[0].name, '안뜰 정면');
  assert.equal(site('c9').entries.length, 3);
  console.log('Glocal outdoor barriers, approach roads, plaza crossing and saved ROTC entrances OK');
}
{
  const bio = ns.places.find((p) => p.id === 'c24');
  const pins = [
    { ...bio.entries[0], point: [-100.7, 90.7] },
    { name: '남문', point: [-102 - 4.85 * Math.sin(0.24), 96 + 4.85 * Math.cos(0.24)], enabled: true },
  ];
  const restore = (entries) => validateEntries(ns, bio, { version: 1, building: bio.id, entries });
  const moved = restore(pins);
  assert.deepEqual(moved[0].point, bio.door);
  assert(moved[1].manual && moved[1].point[1] > bio.pos[1]);
  assert.deepEqual(restore(moved), moved);

  const { links } = network(ns);
  const spaces = parkingSpaces(ns, links);
  const hasBay = (name, point) =>
    spaces.some(({ lot, center }) => lot.name === name && distance(center, point) < 0.8);
  for (const center of [[77, 0.5], [88, -0.2], [88, 5.7], [88, 8.2]])
    assert(hasBay('의료공학관 안뜰', center), 'Missing engineering parking row');
  assert(hasBay('건양회관 북쪽', [28, 8.4]), 'Plaza parking must be south of the footpath');
  assert(!hasBay('생활관 중앙', [69.2, -89.2]), 'Keep Hyeonam steps clear');
  const facilities = parkingFacilities(ns, spaces);
  const station = facilities.find((item) => item.id === 'ev');
  assert(inside(station.point, ns.parking.find((lot) => lot.name === '정문 서쪽').outline));
  assert.equal(facilities.filter((item) => item.kind === 'charging').length, 1);
  assert.equal(spaces.filter((s) => s.designation === 'fast').length, 2);
  assert.equal(spaces.filter((s) => s.designation === 'charging').length, 14);
  assert.equal(new Set(spaces.map((s) => s.key)).size, spaces.length);
  const signedBays = spaces.filter((s) => s.designation === 'accessible');
  assert.equal(signedBays.length, 10);
  assert.deepEqual(Object.fromEntries(facilities.filter((f) => f.count).map((f) => [f.id, f.count])),
    { hall: 3, science: 2, business: 1, humanities: 1, medical: 1, bongso: 1, rotc: 1 });
  const [a, b, c] = spaces.filter((s) => !s.designation);
  const custom = { ...ns, parkingMarks: {
    [a.key]: 'accessible', [b.key]: 'charging', [c.key]: 'invalid', [signedBays[0].key]: 'charging',
  } };
  const changed = parkingSpaces(custom, links);
  assert.deepEqual(changed.filter((s) => s.manual).map((s) => s.key), [a.key, b.key]);
  assert.equal(parkingFacilities(custom, changed).filter((f) => f.manual).length, 2);
  assert.equal(changed.find((s) => s.key === signedBays[0].key).designation, 'accessible');
  assert(!parkingSpaces(custom, [...links, [a.center,b.center]]).some((s) => s.manual));
  for (const [id, point] of [['bongso', [50.23, -96.09]], ['medical', [79.37, 0.335]]]) {
    const signed = spaces.find((s) => s.designation === 'accessible' && distance(s.center, point) < 0.1);
    assert(signed && distance(signed.outline[0], signed.outline[1]) > 1.5);
    assert.deepEqual(facilities.find((item) => item.id === id).point, signed.center);
    assert(!parkingFacilities(ns, spaces.filter((s) => s !== signed)).some((item) => item.id === id));
  }
  assert.deepEqual(parkingFacilities(daejeon(), []), []);
  const aisles = roadSurfaces(ns).concat(links.map((points) => ({ points, width: 1.55 })));
  const blocks = ns.places.filter((p) => p.levels || p.type === 'sport');
  const { asphalt, areas, beds } = surfaceLayout(ns);
  const islands = beds.map((outline) => ({ outline }));
  for (const outline of areas) {
    for (const [i, a] of outline.entries())
      assert(clearSegment(a, outline[(i + 1) % outline.length], blocks), 'Paving enters a building or pitch');
  }
  for (const { points } of aisles)
    for (let i = 1; i < points.length; i++)
      assert(clearSegment(points[i - 1], points[i], islands), 'Planting blocks an approach');

  // Cross the former gaps between drives, bays and entrance aprons.
  const paved = (p) => !beds.some((bed) => inside(p, bed)) && (
    areas.some((area) => inside(p, area)) ||
    asphalt.some(({ points, width }) => points.some((b, i) =>
      i && distance(p, closest(p, points[i - 1], b)) <= width / 2))
  );
  const reached = new Set();
  for (const corridor of [
    // Dormitories
    [[-6, -85], [7, -84], [15.5, -83], [22, -80.4], [38, -79], [52, -77], [61, -73], [69, -73]],
    [[2.8, -76.4], [2.2, -82.5], [7, -85], [7, -88]],
    [[49.4, -91], [69, -91]],
    [[58, -98], [58, -83], [54, -77], [58.4, -73]],
    // West gate, gym, ROTC, track and Bio Center
    [[-131, 63.5], [-121, 66], [-104, 70], [-104, 76.7], [-109, 79.9]],
    [[-106, 81.5], [-100, 88.5], [-98.6, 96], [-98.5, 104.35]],
    [[-91, -4.5], [-75, -8], [-77.6, 9], [-79, 15], [-78.5, 31]],
    [[-104, -48], [-90.5, -46.1], [-87.2, -60.5], [-92, -59.5], [-99.4, -61.4]],
    // Natural Sciences, Business and the south approach
    [[-62, 8.9], [-59, 14.5], [-15, 13], [-15, 7]],
    [[-78, 46], [-60, 46.4], [-50, 46.2], [-49, 60], [-40, 60], [-39.5, 63.4]],
    [[-35, 28], [-35, 33.2], [-21, 32.7], [-15.5, 28.5], [0, 29]],
    [[-16.5, 57.8], [-16, 64], [-20.6, 69], [-20, 88], [8, 88], [12.5, 85.5]],
    [[48, 63.3], [50, 66], [60.5, 58], [83, 47.5], [97.2, 41.8], [98.3, 38.5]],
    // Plaza and Student Centre
    [[-6.8, -10.5], [6, -10.5], [6.5, 9], [9, 13], [9.5, 24]],
    [[-3, 13.25], [32, 12.1], [65.8, 11.25]],
    [[31, 33], [36.8, 41.5], [54, 41]],
    // East Gate, Engineering and the pitches
    [[66, 10], [77, 8], [96, 8]],
    [[110.2, 5], [117, 2], [126, 2], [128, 6]],
    [[117, 2], [116.7, -14], [118, -18.5], [127.8, -34.25]],
    [[63, -59], [63, -47.5], [82, -48], [89, -48], [92, -50.85], [93, -44.3], [104, -44.3]],
  ]) {
    for (let i = 1; i < corridor.length; i++) {
      const a = corridor[i - 1], b = corridor[i], steps = Math.ceil(distance(a, b) * 5);
      for (let j = 0; j <= steps; j++) {
        const p = between(a, b, j / steps);
        assert(paved(p), 'Break in asphalt at ' + p);
        for (const lot of ns.parking) if (inside(p, lot.outline)) reached.add(lot.name);
      }
    }
  }
  for (const lot of ns.parking) assert(reached.has(lot.name), 'Missing paved access test for ' + lot.name);
  console.log('Asphalt continuity at all', reached.size, 'Glocal lots and clear approaches OK');
  assert.equal(parkingArea(rect(0, 0, 10, 20, 0.3), 2), 800);
  for (const lot of ns.parking) {
    const others = islands.concat(ns.parking.filter((other) => other !== lot));
    assert(spaces.some((space) => space.lot === lot), lot.name + ' lacks parking spaces');
    assert(parkingArea(lot.outline, METRES) > 0);
    for (const [i, a] of lot.outline.entries())
      assert(clearSegment(a, lot.outline[(i + 1) % lot.outline.length], others), lot.name + ' overlaps a facility');
    assert(others.concat(blocks).every((p) => !inside(p.outline[0], lot.outline)), lot.name + ' contains a facility');
  }
  const vehicles = [];
  for (const { lot, center, outline, angle } of spaces) {
    assert(outline.every((point) => inside(point, lot.outline)));
    for (const { points, width } of aisles) {
      for (let i = 1; i < points.length; i++)
        assert(distance(center, closest(center, points[i - 1], points[i])) >= width / 2 + 1.16, lot.name);
    }
    const body = rect(...center, 1, 2.1, angle);
    const nearby = vehicles.filter((v) => distance(center, v.center) < 2.4);
    for (const [i, p] of body.entries())
      assert(clearSegment(p, body[(i + 1) % body.length], nearby), lot.name + ' vehicles overlap');
    vehicles.push({ center, outline: body });
  }
  assert(!parkingSpaces(ns, [...links, [spaces[0].center, spaces[1].center]])
    .some((s) => distance(s.center, spaces[0].center) < 0.1));
  console.log(ns.parking.length, 'parking outlines, aisle clearances and Bio Center entry migration OK');
}
for (const campus of [ns, daejeon()]) {
  const { places } = campus;
  const { route, links, access } = network(campus);
  const blocks = places.filter((p) => p.levels);
  for (const p of blocks) {
    for (const [i, a] of p.outline.entries()) {
      const mid = between(a, p.outline[(i + 1) % p.outline.length], 0.5);
      const test = approach(campus, p, snapEntry(p, mid, campus));
      assert(test, p.name + ' wall ' + i);
      for (let j = 1; j < test.points.length; j++)
        assert(clearSegment(test.points[j - 1], test.points[j], blocks));
    }
    assert.deepEqual(
      validateEntries(campus, p, { version: 1, building: p.id, entries: p.entries }),
      p.entries
    );
    for (const [i, e] of p.entries.entries()) {
      assert(access.has(e), p.name + ' / ' + e.name);
      const other = places.find((q) => q !== p);
      assert.equal(route(p, other, i).fromEntry, e);
      assert.equal(route(other, p, -1, i).toEntry, e);
    }
  }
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
      assert(a.levels ? a.entries.includes(path.fromEntry) : !path.fromEntry);
      assert(b.levels ? b.entries.includes(path.toEntry) : !path.toEntry);
      assert.deepEqual(path.points[0], path.fromEntry?.point ?? a.door);
      assert.deepEqual(path.points.at(-1), path.toEntry?.point ?? b.door);
      if (a.entries.length > 1 || b.entries.length > 1) {
        const distances = [];
        for (let i = 0; i < Math.max(1, a.entries.length); i++)
          for (let j = 0; j < Math.max(1, b.entries.length); j++) distances.push(route(a, b, i, j).metres);
        assert.equal(path.metres, Math.min(...distances));
      }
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
  for (const [a, b] of links) assert(clearSegment(a, b, blocks), 'Connector crosses a building');
  console.log(campus.name, count, 'routes', access.size, 'entrances', ...errors);
  assert.equal(errors.size, 0);
}

{
  const p = ns.places.find((p) => p.id === 'c3'),
    stadium = ns.places.find((p) => p.id === 'c21');
  const changed = structuredClone(p);
  const site = { ...ns, places: ns.places.map((q) => (q === p ? changed : q)) };
  const check = (entries) => validateEntries(site, changed, { version: 1, building: p.id, entries });
  assert.equal(network(ns).route(stadium, p).toEntry, p.entries[1]);
  changed.entries[1].enabled = false;
  const disabled = network(site);
  assert.equal(disabled.route(stadium, changed).toEntry, changed.entries[0]);
  assert.equal(disabled.route(stadium, changed, -1, 1), null);
  const manual = { name: '북문', point: snapEntry(p, [-33, 16]), enabled: true, manual: true };
  changed.entries = check([manual]);
  assert.deepEqual(network(site).route(changed, stadium).points[0], manual.point);
  assert.throws(() => check([{ ...manual, point: p.pos }]));
  assert.throws(() => check([{ ...manual, enabled: false }]));
  assert.throws(() => check([manual, manual]));
  assert.throws(() => check([{ ...manual, point: [Infinity, 0] }]));
  console.log('Door placement, automatic selection, manual routing and exclusions OK');
}

{
  const { divisions, heightAt } = createRelief(ns);
  assert((divisions + 1) ** 2 < 65536, 'Terrain should fit 16-bit indices');
  const { links } = network(ns), spaces = parkingSpaces(ns, links);
  const { asphalt } = surfaceLayout(ns);
  const buildings = ns.places.filter((p) => p.levels);
  assert.equal(buildings.length, 17);
  assert.equal(createRelief(ns, false).heightAt(7, -94), 0);
  assert.equal(createRelief(daejeon()).heightAt(7, -94), 0);
  assert(heightAt(7, -94) > heightAt(95, -9));
  for (const p of buildings) {
    const base = heightAt(...p.pos);
    for (const point of [...p.outline, ...p.entries.map((e) => e.point)])
      assert(Math.abs(heightAt(...point) - base) < 1e-4, p.id + ' uneven foundation');
  }
  for (const { center: [x, z] } of spaces) {
    const rise = Math.hypot(heightAt(x + 0.15, z) - heightAt(x, z), heightAt(x, z + 0.15) - heightAt(x, z));
    assert(rise / 0.15 < 0.07, 'excessive grade at stall ' + [x,z]);
  }
  const beds = forecourts(ns, links, spaces);
  const grove = new Group();
  const samples = [...beds, [-120, 76, 1.8, false], [120, 35, 1.4, true]];
  addVegetation(grove, samples, heightAt);
  let instances = 0;
  for (const mesh of grove.children) {
    assert(mesh.isInstancedMesh);
    const geo = mesh.geometry;
    assert((geo.index?.count ?? geo.attributes.position.count) / 3 <= 100, 'Keep tree meshes simple');
    assert(mesh.instanceMatrix.array.every(Number.isFinite));
    instances += mesh.count;
  }
  const shrubs = samples.filter(([, , , kind]) => kind === 'bush' || kind === 'spire');
  assert.equal(instances, samples.length * 2 - shrubs.length, 'One crown per plant and one trunk per tree');
  const near = (p, a, b) => distance(p, closest(p, a, b));
  assert(beds.some(([x, z]) => z > 0 && z < 6 && x > 23 && x < 29));
  assert(beds.some(([x, z]) => z < -88 && z > -90 && x > 8 && x < 16));
  for (const [x, z] of beds) {
    const p = [x, z];
    assert(Number.isFinite(heightAt(x, z)));
    assert(!buildings.some((b) => inside(p, b.outline)));
    assert(!links.some(([a, b]) => near(p, a, b) < 0.8));
    assert(!asphalt.some(({ width, points }) =>
      points.slice(1).some((b, i) => near(p, points[i], b) < width / 2 + 0.15)));
    assert(!spaces.some(({ outline }) => inside(p, outline)));
  }
  const [x,z] = beds[0];
  assert(!forecourts(ns, [...links, [[x-1,z], [x+1,z]]], spaces)
    .some(([u,v]) => u === x && v === z), 'clear replanted door approach');
  console.log('17 graded pads,', spaces.length, 'stalls and', beds.length, 'forecourt plantings OK');
}

const buildings = [...ns.places, ...daejeon().places].filter((p) => p.levels);
checkScans(buildings);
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
  let signs = 0;
  const sign = ({ text, point, width, height, yaw, ink }) => {
    assert(text && /^#[0-9a-f]{6}$/i.test(ink), 'Invalid lettering in ' + p.name);
    assert(width > 0 && height > 0 && point.length === 3 && point[1] > 0);
    assert([...point, width, height, yaw].every(Number.isFinite), 'Invalid sign position in ' + p.name);
    signs++;
  };
  landmark(p, { box: primitive, cylinder: primitive, face: primitive, shrub: primitive, sign }, p.levels * 1.95);
  assert(signs > 0, 'Missing signage for ' + p.name);
  const [x, z, angle, tilt, span] = frontViews[p.id];
  assert([x, z, angle, tilt, span].every(Number.isFinite));
  assert(tilt > 0 && tilt < Math.PI / 2 && span > 0);
  assert(Math.hypot(x - p.pos[0], z - p.pos[1]) < span / 2, 'Exterior target far from ' + p.name);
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
{
  const residence = buildings.find((b) => b.id === 'c28');
  const plan = getPlan(residence, '2F');
  assert.deepEqual(validatePlan(plan, residence, '2F'), plan);
  assert(!plan.example);
  const all = levels(residence).map((floor) => getPlan(residence, floor));
  const [basement, first, ...upperPlans] = all;
  const stairLocations = (data) => data.rooms.filter((r) => r.kind === 'stairs').map(({x,y})=>[x,y]);
  for (const data of all) {
    const floor = data.key.split('/')[1];
    assert.deepEqual(validatePlan(data,residence,floor),data);
    assert.deepEqual(stairLocations(data), [[19.5,0.5],[31,6.5]]);
    const fixtures = data.rooms.flatMap(r => fittings(data.key,r));
    assert.equal(fixtures.filter(i => i.label==='비데').length,data.rooms.filter(r => r.kind==='wc').length);
    const numbers = data.rooms.filter(r => r.kind==='dorm').map(r => r.no);
    for(const number of numbers) assert.equal(searchIndoor(residence,'봉소 '+number+'호').level,floor);
    assert(data.rooms.every(r => !r.layout));
    const model = makeInterior(residence,data);
    for(const mesh of model.children.filter(o=>o.isInstancedMesh)) {
      assert(mesh.instanceMatrix.array.every(Number.isFinite));
    }
    disposeInterior(model);
    for (const [index,r] of data.rooms.entries()) {
      if (r.kind==='dorm' && index>0) continue;
      const focus = makeInterior(residence,data,index,false,true);
      for (const mesh of focus.children.filter(o=>o.isInstancedMesh))
        assert(mesh.instanceMatrix.array.every(Number.isFinite));
      disposeInterior(focus);
    }
  }
  assert.equal(first.rooms.filter(r=>r.kind==='dorm').length,17);
  assert(!first.rooms.some(r=>r.no==='108' || r.kind==='lounge'));
  assert(first.rooms.some(r=>r.kind==='lobby'));
  assert(first.rooms.some(r=>feature(first.key,r)==='dim'));
  for (const data of upperPlans) {
    const n = data.key[4];
    assert.deepEqual(data.rooms.map(({kind,x,y,w,h,no})=>[kind,x,y,w,h,no.slice(1)]),
      plan.rooms.map(({kind,x,y,w,h,no})=>[kind,x,y,w,h,no.slice(1)]));
    assert(!data.rooms.some(r=>r.no===n+'12'));
    const lounge = data.rooms.find(r=>r.kind==='lounge');
    assert(lounge.open && lounge.fridges===3 && lounge.microwaves===2);
    const svg = blueprint(frameOf(residence),data,-1,88);
    assert.equal(svg.match(/data-appliance="microwave"/g).length,n==='4'?3:2);
    assert.equal(svg.match(/data-appliance="purifier"/g).length,2);
    const fixtures=data.rooms.flatMap(r=>fittings(data.key,r));
    assert.equal(fixtures.filter(i=>i.label==='청소칸').length,1);
    if(n==='4') {
      const oven=fixtures.find(r=>r.shape==='microwave');
      assert(fixtures.some(r=>r.shape==='purifier' && Math.abs(r.y-oven.y)<0.1 && r.x>oven.x && r.x-oven.x<1));
    }
  }
  for(const [term,kind] of [['봉소 지하 1층 세탁실','laundry'],['봉소 B1 헬스장','gym'],
      ['봉소 택배','parcel'],['봉소 B02','service'],['봉소 B1 식당 쪽 계단','stairs']]){
    const match=searchIndoor(residence,term);
    assert.equal(match.level,'B1');
    assert.equal(basement.rooms[match.index].kind,kind);
  }
  const extra = searchIndoor(residence,'봉소 4층 전자레인지');
  assert.equal(feature(extra.plan.key,extra.plan.rooms[extra.index]),'extra');
  const laundry = basement.rooms.find(r=>r.kind==='laundry');
  const gym = basement.rooms.find(r=>r.kind==='gym');
  assert.equal(laundry.x+laundry.w,gym.x);
  assert.equal(laundry.door,'right');
  const testRoom=(layout)=>validatePlan({...plan,rooms:[{...plan.rooms[0],layout}]},residence,'2F');
  for (const layout of Object.keys(layouts)) assert.equal(testRoom(layout).rooms[0].layout,layout);
  assert.throws(()=>testRoom('invalid'));
  assert.deepEqual(fittings(plan.key,testRoom('quad').rooms[0]),fittings(plan.key,testRoom('shared').rooms[0]));
  assert.equal(fittings(plan.key,testRoom('twin').rooms[0]).filter(r=>r.label==='침대').length,2);
  console.log('Bongso B1–5F: 109 room numbers, two stair lines, facilities and editable layouts OK');
  assert.equal(searchIndoor(residence, '봉소 2층').level, '2F');
  assert.equal(searchIndoor(residence, '봉소학사 212호'), undefined);
  const rooms = plan.rooms;
  const count = (kind) => rooms.filter((r) => r.kind === kind).length;
  assert.deepEqual(['dorm','wc','shower','wash','stairs','lift','lounge','hall'].map(count), [23,2,2,1,2,1,1,3]);
  for (let n = 201; n <= 224; n++) {
    if (n === 212) continue; // No 212 on the posted plan.
    const match = searchIndoor(residence, '봉소 ' + n + '호');
    assert.equal(rooms[match.index].no, String(n));
  }
  const [upper, bend, lower] = rooms.filter((r) => r.kind === 'hall');
  assert.equal(upper.y + upper.h, bend.y);
  assert.equal(bend.x + bend.w, upper.x + upper.w);
  assert.equal(bend.y + bend.h, lower.y);
  assert.equal(bend.x, lower.x);
  const lounge = rooms.find((r) => r.kind === 'lounge');
  assert(lounge.open && lounge.x === bend.x + bend.w && lounge.y + lounge.h === lower.y);
  const items = loungeItems(lounge);
  assert.deepEqual(items.map((item) => item.kind), ['fridge','fridge','fridge','microwave','microwave']);
  for (const [i, item] of items.entries()) {
    assert(item.x >= lounge.x + 1 && item.x + item.w <= lounge.x + lounge.w);
    assert(item.y >= lounge.y && item.y + item.h <= lounge.y + lounge.h);
    if (i) assert(item.y >= items[i-1].y + items[i-1].h - 1e-8);
  }
  for (const term of ['냉장고','봉소 전자렌지','봉소학사 2층 전자레인지'])
    assert.equal(rooms[searchIndoor(residence, term).index], lounge);
  const svg = blueprint(frameOf(residence), plan, -1, 88);
  assert.equal(svg.match(/data-appliance="fridge"/g).length,3);
  assert.equal(svg.match(/data-appliance="microwave"/g).length,2);
  const legacy = room('lounge',lounge.x,lounge.y,lounge.w,lounge.h);
  const clean = (r) => validatePlan({...plan,rooms:[r]},residence,'2F').rooms[0];
  assert.deepEqual(clean(legacy), lounge);
  assert.equal(clean({ ...lounge, open: false }).open, false);
  assert.throws(()=>clean({...lounge,fridges:-1}));
  assert.throws(()=>clean({...lounge,microwaves:1.5}));
  const isolated = makeInterior(residence,{rooms:[lounge]});
  const mesh = isolated.children.find(o=>o.isInstancedMesh);
  for(let i=0;i<mesh.count;i++) {
    const m = mesh.instanceMatrix.array.subarray(i*16, i*16+16);
    if(m[13]<0.1) continue; // The floor slab covers the entire open lounge.
    assert(m[12]-m[0]/2>lounge.x+1 && m[12]+m[0]/2<=lounge.x+lounge.w);
    assert(m[14]-m[10]/2>=lounge.y && m[14]+m[10]/2<lounge.y+lounge.h);
  }
  disposeInterior(isolated);
  assert(rooms.every((r) => r.door === 'none'));
  const byRow = (y) => rooms.filter((r) => r.kind === 'dorm' && r.y === y)
    .sort((a,b)=>a.x-b.x).map((r)=>r.no).join(' ');
  assert.equal(byRow(0.5), '221 222 223 224');
  assert.equal(byRow(9.5), '220 219 218 217 216 215');
  assert.equal(byRow(6.5), '214 213 211 210');
  assert.equal(byRow(16.5), '201 202 203 204 205 206 207 208 209');
  const model = makeInterior(residence, plan);
  assert(model.children.some((part)=>part.isInstancedMesh && part.count>100));
  disposeInterior(model);
  // Two staggered corridors alone are insufficient to reuse the room numbers.
  const cells = [{x:10,y:30,w:130,h:20,kind:'hall'},{x:130,y:70,w:180,h:20,kind:'hall'}];
  assert.equal(matchBongso(cells),null);
  for(const [row, start, end] of [[0,0,7],[2,0,15],[4,6,15]]) {
    for(let i=start;i<end;i++) cells.push({x:10+20*i, y:10+20*row, w:20,h:20,kind:'classroom'});
  }
  assert.deepEqual(matchBongso(cells).map(r=>r.kind),rooms.map(r=>r.kind));
  const reflected = cells.slice(2);
  reflected.push({x:10,y:30,w:140,h:20,kind:'hall'});
  assert.equal(matchBongso(reflected),null);
  assert.equal(matchBongso(reflected,true).length,35);
  // The 1F entrance replaces two rooms. Reject this as a residential scan.
  const entrance = reflected.filter(r=>!(r.y===90 && (r.x===150 || r.x===170)));
  entrance.push({x:150,y:90,w:40,h:20,kind:'classroom'});
  assert.equal(matchBongso(entrance,true),null);
  console.log('Bongso 2F posted layout, scan registration, 23 room searches and connected halls OK');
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
{
  // The notch is outside the building even when both ends of a drag are inside.
  assert.equal(drawingStart(6, 8, notch), undefined);
  assert.equal(drawingStart(-0.1, 4, notch), undefined);
  assert.deepEqual(drawingStart(0, 4, notch), [0, 4]);
  assert.deepEqual(drawInside('lab', [1, 8], 11, 16, notch), room('lab', 1, 8, 4, 4));
  assert.deepEqual(drawInside('hall', [11, 11], 0, 8, notch), room('hall', 7, 8, 4, 3));
  assert.deepEqual(drawInside('wall', [12, 9], 12, 16, notch), room('wall', 11.8, 9, 0.2, 3));
  assert.deepEqual(drawInside('wall', [6, 5], 6, 11, notch), room('wall', 6, 5, 0.2, 1));
  assert.deepEqual(tapInside('lab', [0, 0], notch), room('lab', 0, 0, 4, 3));
  const base = room('lab', 1, 7, 2, 2);
  assert.deepEqual(limitEdit(base, 8, 2, notch), room('lab', 3, 9, 2, 2));
  assert.deepEqual(limitEdit(base, -20, 20, notch), room('lab', 0, 10, 2, 2));
  const se = { right: true, bottom: true };
  assert.deepEqual(limitEdit(base, 25, 25, notch, se), room('lab', 1, 7, 4, 5));
  assert.deepEqual(limitEdit(base, -25, -25, notch, se), room('lab', 1, 7, 1, 1));
  assert.deepEqual(
    limitEdit(base, -25, -25, notch, { right: false, bottom: false }),
    room('lab', 0, 0, 3, 9)
  );
  assert.deepEqual(base, room('lab', 1, 7, 2, 2));
  const slant = [
    [0, 0],
    [12, 0],
    [6, 12],
    [0, 12],
  ];
  assert.deepEqual(limitEdit(base, 40, 0, slant), room('lab', 5.5, 7, 2, 2));
  for (const p of buildings) {
    const { poly, w, h } = frameOf(p);
    let checked = 0;
    for (const [x, y] of poly) {
      const start = drawingStart(x, y, poly);
      if (!start) continue;
      const r = tapInside('classroom', start, poly);
      if (!r) continue;
      for (const dx of [w, -w])
        for (const dy of [h, -h]) {
          const moved = limitEdit(r, dx, dy, poly);
          const resized = limitEdit(r, dx, dy, poly, { right: dx > 0, bottom: dy > 0 });
          for (const out of [r, moved, resized]) assert.equal(problem(out, poly, []), '', p.name);
          checked++;
        }
    }
    assert(checked, p.name);
  }
  console.log('Drawing, moving, wall thickness and resizing inside all building outlines OK');
}
assert.equal(searchIndoor(science, '자연학관305호').level, '3F');
const preview = makeInterior(science, demo);
assert(preview.children.some((part) => part.isInstancedMesh && part.count > 50));
disposeInterior(preview);
{
  const narrow = room('classroom', 0, 0, 1, 4, '', '강의실', 'left');
  const model = makeInterior(science, { rooms: [narrow] });
  const mesh = model.children.find((o) => o.isInstancedMesh);
  for (let i = 0; i < mesh.count; i++) {
    const m = mesh.instanceMatrix.array.subarray(i * 16, i * 16 + 16);
    for (const [axis, extent] of [
      [0, narrow.w],
      [2, narrow.h],
    ]) {
      const center = m[12 + axis],
        half = m[axis * 5] / 2;
      assert(center - half >= -1e-6 && center + half <= extent + 1e-6);
    }
  }
  disposeInterior(model);
}
console.log('Indoor example, validation, geometry and room search OK');
