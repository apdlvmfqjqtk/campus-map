import * as T from '../vendor/three.module.min.js';
import { categories, METRES } from './campus.js';
import { between, distance, inside, clearSegment } from './paths.js';
import { build } from './model.js';
import { frontViews } from './landmarks.js';
import { getPlan, frameOf, types, storedPlan } from './indoor.js';
import { makeInterior, disposeInterior, roomTags } from './indoor-model.js';
import { loungeItems } from './lounge.js';
import { fittings } from './residence.js';
import { icon } from './icons.js';
import { entryBearing } from './entrances.js';

const $ = (s) => document.querySelector(s);
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const mobile = matchMedia('(max-width:760px)');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const topDown = Math.PI / 2;
const elevation = 0.79;

export function createView(select, notify, openPlan, openEntry) {
  const canvas = $('#scene'),
    map = $('#map'),
    labels = $('#labels'),
    svg = $('#route-line');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  const renderer = gl ? new T.WebGLRenderer({ canvas, context: gl, antialias: true }) : null;
  const ctx = renderer ? null : canvas.getContext('2d');
  const camera = new T.OrthographicCamera(-200, 200, 200, -200, 1, 1300);
  const scene = new T.Scene();
  scene.background = new T.Color('#e0ebd8');
  const sun = new T.DirectionalLight(0xfffaf0, 2.12);
  sun.position.set(-155, 290, 149);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -210, right: 210, top: 210, bottom: -210, near: 5, far: 700 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.14;
  sun.shadow.bias = -0.00032;
  sun.shadow.radius = 2;
  scene.add(new T.HemisphereLight(0xf4f9ff, 0xd7e4fa, 1.9), sun);
  if (renderer) {
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
  } else {
    $('#three').disabled = true;
    $('#trees').disabled = true;
    $('#hints').hidden = true;
    notify('이 환경에서는 평면 지도로 표시됩니다.');
  }
  let campus,
    model,
    chosen,
    hovered,
    filter = null,
    route = null,
    flat = !renderer;
  let width, height, cx, cy, areaW, areaH, homeScale;
  let state = { x: 0, z: 0, angle: 0, tilt: elevation, scale: 1 },
    frame = 0,
    tween = null;
  let currentHome = true,
    exterior = false,
    floor = null;
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  const markers = new Map(),
    pins = [],
    parkingPins = [],
    endpoints = [];
  let parkingTarget = null, parkingOverview = false;
  const cache = new Map();
  function layout() {
    width = map.clientWidth;
    height = map.clientHeight;
    const left =
      mobile.matches || document.body.classList.contains('folded')
        ? 0
        : $('#sidebar').offsetWidth + $('#sidebar').offsetLeft + 14;
    areaW = width - left;
    const expanded = mobile.matches && document.body.classList.contains('expanded');
    const bottom = mobile.matches ? (expanded ? Math.min(innerHeight * 0.56, height - 75) : 142) : 0;
    areaH = height - bottom;
    cx = left + areaW * 0.5 - (mobile.matches ? 0 : 10);
    cy = areaH * 0.496 + (mobile.matches ? 10 : 0);
    if (!campus) return;
    const ratio = mobile.matches ? 1.22 : 1;
    homeScale = Math.min((areaW / campus.span) * ratio, (height - (mobile.matches ? 142 : 0)) / campus.depth);
    if (flat) homeScale = Math.min(homeScale, (height - (mobile.matches ? 142 : 0)) / (campus.depth * 1.24));
    if (renderer) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(width, height, false);
    } else {
      canvas.width = width * devicePixelRatio;
      canvas.height = height * devicePixelRatio;
    }
    if (currentHome) {
      if (parkingOverview) home(0);
      else state.scale = homeScale;
    }
    schedule();
  }
  const project = ([x, z], h = model.heightAt(x, z)) => {
    const c = Math.cos(state.angle),
      s = Math.sin(state.angle),
      k = state.scale;
    return [
      cx + k * ((x - state.x) * c - (z - state.z) * s),
      cy + k * (((x - state.x) * s + (z - state.z) * c) * Math.sin(state.tilt) - h * Math.cos(state.tilt)),
    ];
  };
  const offset = (x, y) => {
    const a = x / state.scale,
      b = y / state.scale / Math.sin(state.tilt);
    const c = Math.cos(state.angle),
      s = Math.sin(state.angle);
    return [a * c + b * s, -a * s + b * c];
  };
  function move(dx, dz) {
    state.x = clamp(state.x + dx, -155, 155);
    state.z = clamp(state.z + dz, -129, 129);
    if (exterior) {
      const [x, y] = project(chosen.pos, chosen.baseHeight + chosen.wallHeight / 2);
      if (Math.abs(x - cx) > areaW / 2 || Math.abs(y - cy) > areaH / 2) setExterior(false);
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function animate(next, ms = 470) {
    const start = { ...state },
      end = { ...state, ...next };
    const diff = end.angle - start.angle;
    end.angle = start.angle + Math.atan2(Math.sin(diff), Math.cos(diff));
    if (ms && !reduce.matches) tween = { start, end, ms, time: performance.now() };
    else {
      tween = null;
      state = end;
    }
    schedule();
  }
  function draw(now) {
    frame = 0;
    if (!model) return;
    if (tween) {
      const f = clamp((now - tween.time) / tween.ms, 0, 1),
        t = f * f * (3 - 2 * f);
      for (const key of Object.keys(state))
        state[key] = tween.start[key] + (tween.end[key] - tween.start[key]) * t;
      if (f >= 1) tween = null;
      else schedule();
    }
    const { x, z, angle: a, tilt, scale: k } = state;
    if (renderer) {
      camera.left = -cx / k;
      camera.right = (width - cx) / k;
      camera.top = cy / k;
      camera.bottom = (cy - height) / k;
      camera.updateProjectionMatrix();
      camera.position.set(
        x + 600 * Math.sin(a) * Math.cos(tilt),
        600 * Math.sin(tilt),
        z + 600 * Math.cos(a) * Math.cos(tilt)
      );
      camera.up.set(-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), -Math.cos(a) * Math.sin(tilt));
      camera.lookAt(x, 0, z);
      renderer.render(scene, camera);
    } else {
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      ctx.fillStyle = '#dce9cf';
      ctx.fillRect(0, 0, width, height);
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.scale(k, k);
      ctx.translate(-x, -z);
      ctx.drawImage(model.group.children[0].material.map.image, -256, -256, 512, 512);
      for (const p of campus.places.filter((p) => p.levels)) {
        ctx.beginPath();
        p.outline.forEach((q) => ctx.lineTo(...q));
        ctx.closePath();
        ctx.fillStyle = p === chosen ? '#00a97a' : '#ebc6ab';
        ctx.fill();
        ctx.lineWidth = 0.42;
        ctx.strokeStyle = '#948373';
        ctx.stroke();
      }
    }
    if (!renderer && floor?.plan) {
      const frame = frameOf(floor.place);
      ctx.save();
      ctx.translate(...frame.origin);
      ctx.rotate(frame.angle);
      ctx.scale(1 / METRES, 1 / METRES);
      const open = floor.plan.rooms.some((r) => r.kind === 'lounge' && r.open);
      for (const r of floor.plan.rooms) {
        ctx.fillStyle = types[r.kind][3];
        ctx.strokeStyle = '#435c6c';
        ctx.lineWidth = 0.2;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        if (!r.open && !(open && r.kind === 'hall')) ctx.strokeRect(r.x, r.y, r.w, r.h);
        for (const item of floor.fittings.get(r)) {
          ctx.fillStyle = item.color;
          ctx.fillRect(item.x, item.y, item.w, item.h);
        }
        for (const item of loungeItems(r)) {
          ctx.fillStyle = item.kind === 'fridge' ? '#19617c' : '#97511b';
          ctx.fillRect(item.x, item.y, item.w, item.h - 0.025);
        }
      }
      ctx.restore();
    }
    floor?.tags?.update((x, z) => {
      const { origin, angle } = floor.frame,
        c = Math.cos(angle),
        s = Math.sin(angle);
      return project(
        [origin[0] + (x * c - z * s) / METRES, origin[1] + (x * s + z * c) / METRES],
        floor.height + 0.3
      );
    });
    updateLabels();
    $('#compass').style.transform = 'rotate(' + a + 'rad)';
    const units = [5, 10, 20, 30, 50, 100, 150, 200, 300].find((n) => (n * k) / METRES >= 48) || 300;
    $('#scale').style.width = (units * k) / METRES + 'px';
    $('#scale').innerHTML = '<span>' + units + ' m</span>';
  }
  function updateLabels() {
    const occupied = [],
      small = mobile.matches;
    const priority = [chosen, hovered, ...campus.places];
    const seen = new Set();
    const all = $('#names').checked;
    if (route) {
      const d = route.points.map((p) => project(p).map(Math.round).join(',')).join(' L');
      for (const line of svg.children) line.setAttribute('d', 'M' + d);
      const origin = project(route.points[0]);
      for (const [i, point] of [route.points[0], route.points.at(-1)].entries()) {
        const [x, y] = project(point),
          el = endpoints[i];
        const overlap = i && Math.abs(x - origin[0]) < 180 && Math.abs(y - origin[1]) < 62;
        el.classList.toggle('below', !!overlap);
        el.style.left = x + 'px';
        el.style.top = y + (overlap ? 8 : -7) + 'px';
        occupied.push([x - 90, y - 60, x + 90, y + 7]);
      }
    }
    const priorityPins = parkingTarget
      ? parkingPins.slice().sort((a,b) => Number(b.item === parkingTarget) - Number(a.item === parkingTarget))
      : parkingPins;
    for (const { item, el } of priorityPins) {
      if (!parkingOverview && (!all || state.scale < Math.max(7, homeScale * 2))) {
        el.hidden = true;
        continue;
      }
      const [x, y] = project(item.point);
      const compact = item !== parkingTarget && (small || state.scale < 6 || item.manual);
      const half = compact ? 19 : item.kind === 'charging' ? 92 : 55;
      el.classList.toggle('compact', compact);
      // Leave the ground marking visible below the pin, even at close range.
      const many = item === parkingTarget && item.count > 1;
      let gap = Math.min(many ? 95 : 60, 8 + state.scale * (many ? 2.1 : 1.32));
      el.hidden = x < width - areaW + half || x > width - half || y < 40 + gap || y > areaH;
      if (el.hidden) continue;
      // Fan out neighbouring markers without changing their ground positions.
      let shift;
      for (let row = 0; row < 3 && y - gap > 40; row++) {
        shift = [0, -20, 20, -40, 40, -60, 60].find((dx) =>
          x + dx >= width - areaW + half && x + dx <= width - half &&
          !occupied.some(([l,t,r,b]) => x + dx + half > l && x + dx - half < r &&
            y - gap > t && y - gap - 36 < b));
        if (shift !== undefined) break;
        gap += 39;
      }
      if (shift === undefined) { el.hidden = true; continue; }
      el.style.left = x + shift + 'px';
      el.style.top = y - gap + 'px';
      el.style.setProperty('--stem', Math.hypot(shift, gap) + 'px');
      el.style.setProperty('--bend', Math.atan2(shift, gap) + 'rad');
      el.style.setProperty('--offset', -shift + 'px');
      el.style.setProperty('--gap-to-ground', gap + 'px');
      el.style.setProperty('--ring', Math.min(26, Math.max(5, state.scale * 0.74)) + 'px');
      occupied.push([x + shift - half, y - gap - 37, x + shift + half, y - gap + 1]);
    }
    for (const { entry, el } of pins) {
      const [x, y] = project(entry.point);
      const reach = chosen?.wallHeight / Math.tan(state.tilt);
      // A ground-level pin on the far side should not appear on the roof.
      el.hidden =
        exterior ||
        !!floor ||
        !!route ||
        !chosen ||
        (!flat &&
          !clearSegment(
            entry.point,
            [entry.point[0] + Math.sin(state.angle) * reach, entry.point[1] + Math.cos(state.angle) * reach],
            [chosen]
          ));
      if (el.hidden) continue;
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      occupied.push([x - 20, y - 20, x + 20, y + 20]);
    }
    for (const p of priority) {
      if (!p || seen.has(p)) continue;
      seen.add(p);
      const m = markers.get(p.id),
        focus = chosen === p || hovered === p;
      const [u, v] = project(p.pos, floor?.place === p ? floor.height : p.height + p.baseHeight);
      let x = Math.round(u),
        y = Math.round(v) - (flat ? 0 : 6);
      if (floor?.place === p && floor.plan?.rooms.length)
        y = Math.max(48, Math.min(...p.outline.map((v) => project(v, floor.height + 1)[1])) - 7);
      const w = m.w / 2 + 4,
        h = m.h + 8;
      const rect = [x - w, y - h, x + w, y + 7];
      let visible = !exterior && (focus || (all && (!filter || filter.has(p.id)) && !route));
      if (visible && (x < w || x > width - w || y < h || y > height - 5)) visible = false;
      if (visible && !focus) {
        if (
          (y < 76 && x > width - 215) ||
          (x > width - 115 && y < 164) ||
          (x > width - 112 && y > height - 185 && !small)
        )
          visible = false;
        if (!small && cx > width / 2 && x - w < width - areaW + 4) visible = false;
        if (small && y > areaH) visible = false;
        if (
          !filter &&
          state.scale / homeScale < 1.2 &&
          ![
            'c0',
            'c1',
            'c2',
            'c3',
            'c4',
            'c5',
            'c6',
            'c7',
            'c8',
            'c9',
            'c28',
            'c11',
            'c12',
            'c13',
            'c21',
            'c25',
            'c15',
            'c23',
            'c14',
            'm4',
            'm0',
            'm10',
            'm1',
            'm3',
            'm2',
            'm13',
            'm16',
            'm8',
            'm11',
            'm9',
            'm7',
            'm14',
          ].includes(p.id)
        )
          visible = false;
        if (occupied.some((r) => rect[2] > r[0] && rect[0] < r[2] && rect[1] < r[3] && rect[3] > r[1]))
          visible = false;
      }
      m.el.hidden = !visible;
      if (visible) {
        m.el.style.left = x + 'px';
        m.el.style.top = y + 'px';
        m.el.classList.toggle('selected', focus);
        occupied.push(rect);
      }
    }
  }
  function measure() {
    for (const { el } of markers.values()) el.hidden = false;
    for (const m of markers.values()) {
      m.w = m.el.offsetWidth;
      m.h = m.el.offsetHeight;
    }
    schedule();
  }
  function tint() {
    for (const p of campus.places)
      for (const o of p.objects) {
        o.material.emissive?.setHex(exterior ? 0 : p === chosen ? 0x063c2c : p === hovered ? 0x102c20 : 0x000000);
      }
    schedule();
  }
  function hover(p) {
    if (hovered === p) return;
    hovered = p;
    canvas.style.cursor = p ? 'pointer' : '';
    tint();
  }
  function load(plan, paths) {
    showFloor(null);
    if (model) scene.remove(model.group);
    campus = plan;
    chosen = hovered = route = filter = null;
    markers.clear();
    pins.length = 0;
    parkingPins.length = 0;
    parkingTarget = null;
    parkingOverview = false;
    endpoints.length = 0;
    labels.replaceChildren();
    svg.replaceChildren();
    if (!cache.has(plan.key)) cache.set(plan.key, build(plan, paths.links, !!renderer));
    model = cache.get(plan.key);
    scene.add(model.group);
    setTrees();
    for (const p of campus.places) {
      const [, symbol, tone] = categories[p.type];
      const el = document.createElement('button');
      el.innerHTML = '<b style="--tone:' + tone + '">' + icon(symbol, 12) + '</b>' + p.name;
      el.setAttribute('aria-label', p.name + ' 지도에서 선택');
      el.onclick = () => (floor?.place === p && floor.plan?.rooms.length ? openPlan() : select(p));
      labels.append(el);
      markers.set(p.id, { el });
    }
    measure();
    tint();
    layout();
    home(0);
    document.fonts.ready.then(measure);
  }
  function home(duration = 460) {
    setExterior(false);
    currentHome = true;
    parkingTarget = null;
    for (const { el } of parkingPins) el.classList.remove('selected');
    const angle = flat ? 0 : campus.angle, tilt = flat ? topDown : elevation;
    let [x, z] = campus.focus, scale = homeScale;
    if (parkingOverview) {
      document.querySelectorAll('[data-parking]').forEach((btn) => btn.setAttribute('aria-pressed', 'false'));
      // Fit the north and south parking pins between the map controls and
      // bottom sheet, even when the mobile list is expanded.
      const half = flat ? 96 : 68;
      const top = 106, bottom = mobile.matches ? 12 : 66;
      scale = Math.min(scale, Math.max(0.42, (areaH - top - bottom) / (2 * half)), (areaW - 76) / 232);
      const shift = Math.max(0, top + half * scale - cy) / (scale * Math.sin(tilt));
      x -= Math.sin(angle) * shift;
      z -= Math.cos(angle) * shift;
    }
    animate({ x, z, angle, tilt, scale }, duration);
  }
  function zoom(factor, x = cx, y = cy) {
    currentHome = false;
    tween = null;
    const [u, v] = offset(x - cx, y - cy);
    state.scale = clamp(state.scale * factor, homeScale * 0.66, Math.max(46, homeScale * 6));
    if (exterior && state.scale < homeScale * 3) setExterior(false);
    const [a, b] = offset(x - cx, y - cy);
    move(u - a, v - b);
    schedule();
  }
  function showFloor(label) {
    if (label && exterior) focus(chosen);
    if (floor) {
      const { place, plate, badge } = floor;
      for (const object of place.objects) object.material.clippingPlanes = null;
      if (floor.interior) disposeInterior(floor.interior);
      floor.tags?.remove();
      scene.remove(plate);
      model.targets.splice(model.targets.indexOf(plate), 1);
      plate.geometry.dispose();
      plate.material.dispose();
      badge.remove();
      floor = null;
    }
    if (label && chosen) {
      const numbers = label.match(/\d+/g);
      const end = label.startsWith('B')
        ? 0
        : label === 'L'
          ? 0.55
          : label.endsWith('↑')
            ? chosen.levels
            : Number(numbers.at(-1));
      const height = chosen.baseHeight + Math.max(
        0.32,
        (Math.min(chosen.levels, end) / chosen.levels) * chosen.wallHeight - 0.06
      );
      const clip = new T.Plane(new T.Vector3(0, -1, 0), height);
      for (const object of chosen.objects) object.material.clippingPlanes = [clip];
      const plan = getPlan(chosen, label);
      const interior = plan?.rooms.length && renderer ? makeInterior(chosen, plan, -1, true) : null;
      if (interior) {
        interior.position.y = height + 0.025;
        scene.add(interior);
      }
      const shape = new T.Shape(chosen.outline.map(([x, z]) => new T.Vector2(x, -z)));
      const plate = new T.Mesh(
        new T.ShapeGeometry(shape),
        new T.MeshBasicMaterial({ color: interior ? 0xf2f6fa : 0x42bc99, side: T.DoubleSide })
      );
      plate.rotation.x = -Math.PI / 2;
      plate.position.y = height + 0.01;
      scene.add(plate);
      plate.userData.place = chosen;
      model.targets.push(plate);
      const badge = document.createElement('span');
      const source = plan?.example ? '예시' : storedPlan(chosen, label) ? '내 도면' :
        plan?.key === 'c28/B1' ? '사진 기반 추정' : '실내 지도';
      badge.textContent = label + (plan?.rooms.length ? ' · '+source : '');
      markers.get(chosen.id).el.append(badge);
      floor = { place: chosen, height, plate, badge, plan, interior };
      if (plan?.rooms.length) {
        if(!renderer) floor.fittings = new Map(plan.rooms.map(r=>[r,fittings(plan.key,r)]));
        currentHome = false;
        floor.frame = frameOf(chosen);
        floor.tags = roomTags(map, plan, openPlan);
        const { w, h, angle, origin } = floor.frame;
        const tilt = flat ? topDown : 1.08;
        const midX = origin[0] + (w * Math.cos(angle) - h * Math.sin(angle)) / (2 * METRES);
        const midZ = origin[1] + (w * Math.sin(angle) + h * Math.cos(angle)) / (2 * METRES);
        const shift = height / Math.tan(tilt);
        animate({
          x: midX + Math.sin(angle) * shift,
          z: midZ - Math.cos(angle) * shift,
          tilt,
          angle: -angle,
          scale: Math.min(38, (areaW * METRES) / (w + 10), (Math.max(100, areaH - 110) * METRES) / (h + 6)),
        });
      }
    }
    if (markers.size && (label || chosen)) measure();
    schedule();
  }
  function setExterior(active) {
    if (exterior === active) return;
    exterior = active;
    $('#exterior')?.setAttribute('aria-pressed', String(exterior));
    tint();
  }
  function toggleExterior() {
    if (!renderer || !chosen || !frontViews[chosen.id]) return;
    if (exterior) return focus(chosen);
    if (flat) mode(false);
    currentHome = false;
    layout();
    setExterior(true);
    const [x, z, angle, tilt, span] = frontViews[chosen.id];
    const shift = (chosen.height * 0.49 + chosen.baseHeight) / Math.tan(tilt);
    animate({
      x: x - Math.sin(angle) * shift,
      z: z - Math.cos(angle) * shift,
      angle,
      tilt,
      scale: Math.min(46, areaW / (mobile.matches ? Math.min(20, span) : span), areaH / (chosen.height + 9)),
    });
  }
  function focus(p, entryIndex) {
    setExterior(false);
    showFloor(null);
    chosen = p;
    for (const pin of pins) pin.el.remove();
    pins.length = 0;
    if (p?.levels)
      p.entries.forEach((entry, i) => {
        const el = document.createElement('button');
        el.className = 'door-pin';
        el.classList.toggle('inspecting', entryIndex === i);
        el.classList.toggle('inactive', !entry.enabled);
        el.textContent = String(i + 1);
        el.title = entry.name + ' · ' + (!entry.enabled ? '사용 안 함' : entry.manual ? '직접 지정' : '추정');
        el.setAttribute('aria-label', el.title + ' 위치 수정');
        el.onclick = () => openEntry(p, i);
        labels.append(el);
        pins.push({ entry, el });
      });
    hovered = null;
    tint();
    if (!p) return;
    layout();
    currentHome = false;
    const entry = p.entries[entryIndex] || p.entries.find((e) => e.enabled);
    const close = entryIndex !== undefined;
    const angle = flat ? 0 : entry ? entryBearing(p, entry.point) + 0.24 : state.angle;
    const tilt = flat ? topDown : close ? 0.95 : elevation;
    const k = close
      ? Math.min(23, areaW / 33, areaH / 25)
      : Math.min(13, Math.max(homeScale * 1.6, Math.min(areaW / 79, areaH / 54)));
    const shift = flat ? 0 : (close ? 3.4 : (p.height * 0.4 + 1) / Math.tan(tilt)) +
      p.baseHeight / Math.tan(tilt);
    const target = close ? entry.point : p.pos;
    animate({
      x: target[0] - Math.sin(angle) * shift,
      z: target[1] - Math.cos(angle) * shift,
      scale: k,
      tilt,
      angle,
    });
  }
  function showParking(items, onPick, nearbyOnly = false) {
    for (const { el } of parkingPins) el.remove();
    parkingPins.length = 0;
    parkingTarget = null;
    parkingOverview = items.length > 0 && !nearbyOnly;
    for (const item of items) {
      const el = document.createElement('button');
      el.className = 'parking-pin ' + item.kind + (item.count > 1 ? ' multiple' : '');
      el.hidden = true;
      el.title = item.location + ' · ' + item.name + (item.count ? ' ' + item.count + '면' : '');
      el.setAttribute('aria-label', el.title + ' 확대');
      const label = item.kind === 'charging' ? '전기차 충전소' : '장애인 주차';
      el.innerHTML = icon(item.kind, 18) + '<strong>' + label +
        (item.manual ? ' · 직접 표시' : item.count > 1 ? ' ' + item.count + '면' : '') + '</strong>';
      if (item.manual) el.classList.add('manual');
      el.onclick = () => onPick(item);
      labels.append(el);
      parkingPins.push({ item, el });
    }
    schedule();
  }
  function focusParking(item) {
    currentHome = false;
    parkingTarget = item;
    for (const pin of parkingPins) pin.el.classList.toggle('selected', pin.item === item);
    const [x, z] = item.point;
    const tilt = flat ? topDown : 1.13;
    animate({
      x, z: z - model.heightAt(x, z) / Math.tan(tilt),
      tilt, angle: 0,
      scale: item.id === 'ev'
        ? Math.min(22, areaW / 38, areaH / 25)
        : Math.min(30, areaW / 23, areaH / 18),
    });
  }
  function fitRoute() {
    layout();
    currentHome = false;
    const angle = flat ? 0 : campus.angle * 0.42,
      tilt = flat ? topDown : 1.22;
    const bounds = route.points.map(([x, z]) => [
      x * Math.cos(angle) - z * Math.sin(angle),
      x * Math.sin(angle) + z * Math.cos(angle) - model.heightAt(x, z) / Math.tan(tilt),
    ]);
    const [u, v] = [0, 1].map((i) => bounds.map((p) => p[i]));
    const mx = (Math.min(...u) + Math.max(...u)) / 2,
      mz = (Math.min(...v) + Math.max(...v)) / 2;
    const k = Math.min(
      11,
      Math.max(1, areaW - 166) / (Math.max(...u) - Math.min(...u) + 10),
      Math.max(1, areaH - 141) / ((Math.max(...v) - Math.min(...v)) * Math.sin(tilt) + 12)
    );
    animate({
      angle,
      tilt,
      x: mx * Math.cos(angle) + mz * Math.sin(angle),
      z: -mx * Math.sin(angle) + mz * Math.cos(angle),
      scale: Math.max(0.55, k),
    });
  }
  function showRoute(path) {
    route = path;
    if (path && campus.key === 'ns') {
      const points = [path.points[0]];
      for (const b of path.points.slice(1)) {
        const a = points.at(-1), n = Math.max(1, Math.ceil(distance(a, b) / 2));
        for (let i = 1; i <= n; i++) points.push(between(a, b, i / n));
      }
      route = { ...path, points };
    }
    svg.replaceChildren();
    endpoints.forEach((e) => e.remove());
    endpoints.length = 0;
    if (route) {
      chosen = hovered = null;
      tint();
      for (const [i, p] of [route.from, route.to].entries()) {
        svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
        const el = document.createElement('span');
        el.className = 'endpoint' + (i ? ' end' : '');
        const entry = i ? route.toEntry : route.fromEntry;
        el.textContent = (i ? '도착 · ' : '출발 · ') + p.name;
        if (entry && p.entries.length > 1) {
          const sub = document.createElement('small');
          sub.textContent = entry.name;
          el.append(sub);
        }
        if (entry) el.title = entry.name + ' · ' + (entry.manual ? '직접 지정' : '추정');
        labels.append(el);
        endpoints.push(el);
      }
      fitRoute();
    }
    schedule();
  }
  function setTrees() {
    model.grove.visible = $('#trees').checked;
    if (renderer) renderer.shadowMap.needsUpdate = true;
    schedule();
  }
  function mode(isFlat) {
    if (!renderer && !isFlat) return;
    const wasExterior = exterior;
    flat = isFlat;
    $('#three').setAttribute('aria-pressed', !flat);
    $('#two').setAttribute('aria-pressed', flat);
    layout();
    if (wasExterior) focus(chosen);
    else if (currentHome) home();
    else if (parkingTarget) focusParking(parkingTarget);
    else animate({ tilt: flat ? topDown : elevation, angle: flat ? 0 : campus.angle });
  }
  function hit(x, y) {
    if (!model) return;
    if (!renderer) {
      const [dx, dz] = offset(x - cx, y - cy);
      return campus.places.find((p) => inside([state.x + dx, state.z + dz], p.outline));
    }
    pointer.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    ray.setFromCamera(pointer, camera);
    return ray
      .intersectObjects(model.targets, false)
      .find(
        (hit) => !floor || hit.object.userData.place !== floor.place || hit.point.y <= floor.height + 0.03
      )?.object.userData.place;
  }
  const fingers = new Map();
  let down = null,
    dragged = false;
  const local = (e) => {
    const box = canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  function gesture() {
    const [a, b] = fingers.values();
    return {
      len: distance(a, b),
      angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
      x: (a[0] + b[0]) / 2,
      y: (a[1] + b[1]) / 2,
    };
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  map.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY, -180, 180) * 0.00165), ...local(e));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    down = local(e);
    dragged = fingers.size > 0;
    fingers.set(e.pointerId, down);
    tween = null;
    hover(null);
  };
  canvas.onpointermove = (e) => {
    const [x, y] = local(e),
      last = fingers.get(e.pointerId);
    if (!last) {
      if (e.pointerType === 'mouse') hover(hit(x, y));
      return;
    }
    if (distance(down, [x, y]) > 4) dragged = true;
    if (!dragged) return;
    const g = fingers.size === 2 ? gesture() : null;
    fingers.set(e.pointerId, [x, y]);
    currentHome = false;
    const dx = x - last[0],
      dy = y - last[1];
    if (g) {
      const h = gesture();
      state.angle += h.angle - g.angle;
      zoom(h.len / (g.len || 1), h.x, h.y);
      move(...offset(g.x - h.x, g.y - h.y));
    } else if (e.buttons & 2 || e.shiftKey) {
      state.angle += dx * 0.007;
      if (!flat) state.tilt = clamp(state.tilt + dy * 0.006, 0.32, 1.48);
    } else move(...offset(-dx, -dy));
    schedule();
  };
  canvas.onpointerup = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (e.button === 0 && !dragged && !fingers.size) {
      const p = hit(...local(e));
      if (p && floor?.place === p && floor.plan?.rooms.length) openPlan();
      else if (p || !route) select(p || null);
    }
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => fingers.delete(e.pointerId);
  canvas.onpointerleave = () => hover(null);
  canvas.onkeydown = (e) => {
    const pan = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowDown: [0, 40], ArrowUp: [0, -40] };
    if (e.key in pan) move(...offset(...pan[e.key]));
    else if (['+', '=', '-'].includes(e.key)) zoom(e.key === '-' ? 0.8 : 1.25);
    else if (['q', 'e'].includes(e.key)) state.angle += e.key === 'q' ? -0.12 : 0.12;
    else return;
    e.preventDefault();
    currentHome = false;
    tween = null;
    schedule();
  };
  $('#home').onclick = () => home();
  $('#plus').onclick = () => zoom(1.28);
  $('#minus').onclick = () => zoom(1 / 1.28);
  $('#compass').onclick = () => {
    currentHome = false;
    animate({ angle: 0 });
  };
  $('#names').onchange = schedule;
  $('#trees').onchange = setTrees;
  $('#two').onclick = () => mode(true);
  $('#three').onclick = () => mode(false);
  $('#two').setAttribute('aria-pressed', flat);
  $('#three').setAttribute('aria-pressed', !flat);
  addEventListener('resize', () => {
    if (model) {
      layout();
      measure();
    }
  });
  return {
    load,
    refreshAccess(graph) {
      model.refreshAccess(graph.links);
      if (renderer) renderer.shadowMap.needsUpdate = true;
      schedule();
    },
    layout,
    home,
    get parking() { return model.parking; },
    get bays() { return model.bays; },
    showParking,
    focusParking,
    focus,
    toggleExterior,
    get exterior() {
      return exterior;
    },
    showRoute,
    showFloor,
    filter(ids) {
      filter = ids;
      schedule();
    },
  };
}
