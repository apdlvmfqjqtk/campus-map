import * as T from '../vendor/three.module.min.js';
import { METRES } from './campus.js';
import { types, doorInfo, frameOf } from './indoor.js';
import { inside } from './paths.js';
import { furnishLounge } from './lounge.js';
import { fitOut } from './residence.js';
import { feature, stations } from './bongso.js';

export function disposeInterior(group) {
  group.removeFromParent();
  group.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}

// Both the campus cutaway and the isolated preview use the same room geometry.
export function makeInterior(p, plan, selected = -1, inCampus = false, detail = false) {
  const group = new T.Group(),
    frame = frameOf(p);
  const boxes = [],
    rounds = [];
  const single = detail && plan.rooms[selected]?.kind !== 'lounge';
  const residence = plan.key?.startsWith('c28/');
  if (!single) {
    const shape = new T.Shape(frame.poly.map(([x, y]) => new T.Vector2(x, -y)));
    const base = new T.Mesh(
      new T.ExtrudeGeometry(shape, { depth: 0.38, bevelEnabled: false }),
      new T.MeshLambertMaterial({ color: 0xd2dbde })
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.37;
    base.receiveShadow = !inCampus;
    group.add(base);
  }
  plan.rooms.forEach((r, index) => {
    if (single && index !== selected) return;
    // Wall caps and fittings have thickness. Keep their outer faces inside the room.
    function box(color, x, y, z, w, h, d, axis) {
      const left = Math.max(r.x, x - w / 2),
        right = Math.min(r.x + r.w, x + w / 2);
      const top = Math.max(r.y, z - d / 2),
        bottom = Math.min(r.y + r.h, z + d / 2);
      if (right > left && bottom > top) {
        (axis ? rounds : boxes).push({
          color,
          axis,
          x: (left + right) / 2,
          y,
          z: (top + bottom) / 2,
          w: right - left,
          h,
          d: bottom - top,
        });
      }
    }
    const { x, y: z, w, h: d, kind } = r,
      cx = x + w / 2,
      cz = z + d / 2;
    const chosen = index === selected;
    const wall = single ? '#f5efe1' : chosen ? '#08936b' : '#ecf0ef';
    const mode = feature(plan.key, r);
    if (kind === 'wall') {
      box(chosen ? '#0bab76' : '#71848c', cx, 0.87, cz, w, 1.72, d);
      return;
    }
    box(single ? '#c2c5c3' : chosen ? '#9fe6cd' : types[kind][3], cx, 0.064, cz, w, 0.108, d);
    if (single) box('#72858d', cx, -0.09, cz, w, 0.2, d);
    const furnish =
      residence ||
      r.layout ||
      ['laundry', 'gym', 'dining', 'canteen', 'parcel', 'service', 'lobby', 'recess'].includes(kind);
    if (furnish) fitOut(plan.key, r, box, single || (chosen && kind === 'dorm'));
    if (residence && kind === 'lift') {
      box('#e5e4d8', cx + 0.22, 1.07, cz, w - 0.44, 1.94, d - 0.12);
      for (const s of [-1, 1]) box('#ad805b', x + 0.21, 1, cz + s * 0.38, 0.09, 1.84, 0.747);
      box('#dfb13a', x + 0.13, 0.14, cz, 0.23, 0.04, 1.51);
      return;
    }
    if (kind === 'hall') return;
    if (kind === 'lounge') {
      furnishLounge(r, box);
      if (residence && r.open && plan.rooms.some((o) => feature(plan.key, o) === 'sorting')) {
        // Edge panel of the sliding screen, leaving the main passage clear.
        box('#c3e1de', cx, 0.53, z + d - 0.04, w, 0.81, 0.045);
        box('#269670', cx, 0.98, z + d - 0.04, w, 0.11, 0.048);
        for (const s of [-1, 1])
          box('#7c969c', cx + s * (w / 2 - 0.04), 0.59, z + d - 0.04, 0.065, 1.09, 0.07);
      }
      // The adjacent lift and dorm provide the back walls. Keep both hall edges open.
      if (r.open) return;
    }
    const gap = doorInfo(r);
    for (const side of ['top', 'bottom', 'left', 'right']) {
      if (
        (kind === 'lobby' && ['top', 'bottom'].includes(side)) ||
        (kind === 'recess' && ['top', 'right'].includes(side)) ||
        (kind === 'laundry' && ['bottom', 'right'].includes(side)) ||
        (kind === 'gym' && side === 'left') ||
        (kind === 'canteen' && ['left', 'bottom'].includes(side)) ||
        (kind === 'parcel' && side === 'top') ||
        (residence && kind === 'stairs' && r.door === 'none' && side === 'bottom') ||
        (residence && kind === 'wash' && side === 'right') ||
        (mode === 'connected' && side === 'left')
      )
        continue;
      const along = side === 'top' || side === 'bottom';
      const length = along ? w : d;
      const edge = along ? (side === 'top' ? z : z + d) : side === 'left' ? x : x + w;
      function segment(start, end) {
        const middle = (start + end) / 2,
          span = end - start;
        const u = along ? x + middle : edge,
          v = along ? edge : z + middle;
        const front =
          r.door === 'top' || (kind === 'dorm' && r.door === 'none' && z >= 9.5) ? 'top' : 'bottom';
        const height = single ? (side === front ? 0.12 : along ? 2.15 : 0.59) : 1.38;
        box(wall, u, 0.1 + height / 2, v, along ? span : 0.21, height, along ? 0.21 : span);
        box(
          single ? '#97a8a8' : chosen ? '#037754' : '#566c79',
          u,
          height + 0.13,
          v,
          along ? span : 0.24,
          0.06,
          along ? 0.24 : span
        );
      }
      if (side === r.door) {
        segment(0, gap.start);
        segment(gap.start + gap.span, length);
        const delta = ((side === 'bottom' || side === 'right' ? -1 : 1) * gap.span) / 2;
        if (!single)
          box(
            plan.key === 'c28/B1' ? '#499cb5' : '#c69262',
            along ? x + gap.start : edge + delta,
            0.68,
            along ? edge + delta : z + gap.start,
            along ? 0.12 : gap.span,
            1.13,
            along ? gap.span : 0.12
          );
      } else segment(0, length);
    }
    if (kind === 'classroom' || kind === 'lab') {
      const rows = Math.min(4, Math.floor((d - 2.3) / 1.55)),
        cols = Math.min(7, Math.floor((w - 1.5) / 2.1));
      const reverse = r.door === 'top';
      const front = reverse ? z + d - 0.2 : z + 0.2;
      box('#206761', cx, 1, front, Math.min(w * 0.65, 6), 0.78, 0.11);
      if (d > 3) box('#d09b69', cx, 0.53, front + (reverse ? -1 : 1), Math.min(w * 0.5, 2.8), 0.84, 0.8);
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const u = x + 1 + ((i + 0.5) * (w - 2)) / cols;
          const v =
            z + (reverse ? d - 2.15 - ((j + 0.5) * (d - 2.7)) / rows : 2.15 + ((j + 0.5) * (d - 2.7)) / rows);
          box('#9baaba', u, 0.44, v, 1.24, 0.64, 0.47);
          box('#f2c68c', u, 0.8, v, 1.62, 0.13, 0.72);
          if (kind === 'lab') box('#475b70', u, 1.16, v, 0.76, 0.52, 0.11);
          box('#5884ad', u, 0.44, v + (reverse ? -0.57 : 0.57), 0.66, 0.55, 0.43);
        }
    } else if (kind === 'stairs') {
      for (let i = 0; i < 10; i++)
        box(
          '#9aafbd',
          cx,
          0.13 + i * 0.078,
          z + 0.14 + (((residence ? 9 - i : i) + 0.5) * (d - 0.28)) / 10,
          w * 0.8,
          0.22 + i * 0.15,
          (d - 0.28) / 10 - 0.03
        );
    } else if (kind === 'lift') {
      box('#aca1d1', cx, 0.87, cz, w * 0.74, 1.54, d * 0.7);
      box('#e5e0f7', cx, 1.68, cz, w * 0.68, 0.1, d * 0.64);
    } else if (kind === 'wc' && !furnish) {
      for (let i = 0; i < 3; i++)
        box(
          '#b8a1c9',
          x + (w * (i + 1)) / 4,
          0.8,
          z + d * (r.door === 'top' ? 0.77 : 0.23),
          0.09,
          1.36,
          d * 0.39
        );
    } else if (
      (kind === 'office' || (kind === 'lounge' && !r.fridges && !r.microwaves)) &&
      Math.min(w, d) > 3
    ) {
      box(kind === 'office' ? '#d3a774' : '#91ba67', cx, 0.55, cz, w * 0.55, 0.9, d * 0.28);
      box('#91a5b4', cx, 0.45, cz + d * 0.25, w * 0.32, 0.65, d * 0.14);
    }
  });
  function batch(partsList, round) {
    if (!partsList.length) return;
    const parts = new T.InstancedMesh(
      round ? new T.CylinderGeometry(0.5, 0.5, 1, 20) : new T.BoxGeometry(),
      new T.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      partsList.length
    );
    const obj = new T.Object3D(),
      color = new T.Color();
    partsList.forEach(({ color: t, x, y, z, w, h, d, axis }, i) => {
      obj.position.set(x, y, z);
      obj.rotation.set(axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);
      obj.scale.set(axis === 'x' ? h : w, axis === 'x' ? w : axis === 'z' ? d : h, axis === 'z' ? h : d);
      obj.updateMatrix();
      parts.setMatrixAt(i, obj.matrix);
      parts.setColorAt(i, color.set(t));
    });
    parts.castShadow = parts.receiveShadow = !inCampus;
    group.add(parts);
  }
  batch(boxes, false);
  batch(rounds, true);
  if (inCampus) {
    group.position.set(frame.origin[0], 0, frame.origin[1]);
    group.scale.setScalar(1 / METRES);
    group.rotation.y = -frame.angle;
  }
  return group;
}

export function preview3D(canvas, select) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-50, 50, 50, -50, 0.1, 950);
  const sun = new T.DirectionalLight(0xfff6e1, 2.25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(new T.HemisphereLight(0xf7fcff, 0xdfedff, 1.93), sun, sun.target);
  let group,
    building,
    plan,
    frame,
    angle,
    tilt,
    zoom,
    start,
    fit = 1,
    panX = 0,
    panY = 0,
    target,
    tags,
    selected;
  function draw() {
    if (!group || !canvas.clientWidth) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (
      canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio())
    )
      renderer.setSize(w, h, false);
    const c = Math.cos(angle),
      s = Math.sin(angle),
      x = target?.x ?? frame.w / 2,
      y = target?.y ?? 0,
      z = target?.z ?? frame.h / 2;
    const scale = fit * zoom;
    camera.left = (-w / 2 - panX) / scale;
    camera.right = (w / 2 - panX) / scale;
    camera.top = (h / 2 + panY) / scale;
    camera.bottom = (-h / 2 + panY) / scale;
    camera.updateProjectionMatrix();
    camera.position.set(x + 400 * s * Math.cos(tilt), y + 400 * Math.sin(tilt), z + 400 * c * Math.cos(tilt));
    camera.lookAt(x, y, z);
    renderer.render(scene, camera);
    tags.update(
      (x, y) => {
        const v = new T.Vector3(x, 0.5, y).project(camera);
        return [((1 + v.x) * w) / 2, ((1 - v.y) * h) / 2];
      },
      selected,
      !!target
    );
  }
  function reset() {
    const focused = !!target;
    target = null;
    if (focused) rebuild();
    angle = -0.29;
    tilt = 0.92;
    zoom = 1;
    panX = panY = 0;
    fit = Math.min(
      (canvas.clientWidth - 42) / (frame.w + 0.28 * frame.h),
      (canvas.clientHeight - 40) / (0.83 * frame.h + 0.25 * frame.w)
    );
    draw();
  }
  function focusRoom(index) {
    const r = plan.rooms[index];
    if (!r) return;
    const appliance = stations(plan.key, r)[0];
    const lounge = r.kind === 'lounge';
    const reverse = r.door === 'top' || (r.kind === 'dorm' && r.door === 'none' && r.y >= 9.5);
    target = { x: r.x + r.w / 2, y: 0.86, z: r.y + r.h / 2, index };
    angle =
      (reverse ? Math.PI : 0) +
      ({ wash: 0.51, laundry: 0.92, wc: -0.55, dorm: 0.36, parcel: Math.PI + 0.24 }[r.kind] ?? -0.36);
    tilt = { dorm: 0.78, laundry: 0.63, wc: 1.03, wash: 0.86 }[r.kind] ?? 0.77;
    let width = r.w,
      depth = r.h,
      height = 2.65;
    if (lounge) {
      target.x = r.x + r.w - 0.62;
      target.y = 1.05;
      angle = -1.26;
      tilt = 0.57;
      width = 1.65;
      height = 2.25;
    } else if (appliance) {
      const mode = feature(plan.key, r);
      target.x = appliance.x + appliance.w;
      target.z = appliance.y + 0.44;
      angle = -0.34;
      tilt = 0.45;
      width = 3.08;
      depth = 1.55;
      height = 2.16;
      if (mode === 'dim' || mode === 'bins') {
        target.x += mode === 'dim' ? 1.42 : -2;
        width = 6.12;
        tilt = 0.56;
      }
    }
    const c = Math.abs(Math.cos(angle)),
      s = Math.abs(Math.sin(angle));
    panX = panY = 0;
    zoom =
      Math.min(
        (canvas.clientWidth - 42) / (width * c + depth * s + 0.48),
        (canvas.clientHeight - 65) /
          ((width * s + depth * c) * Math.sin(tilt) + height * Math.cos(tilt) + 0.52)
      ) / fit;
    rebuild();
    draw();
  }
  function rebuild() {
    if (group) disposeInterior(group);
    group = makeInterior(building, plan, selected, false, !!target);
    scene.add(group);
    const extent = target
      ? Math.max(5, plan.rooms[selected].w, plan.rooms[selected].h)
      : Math.max(frame.w, frame.h) * 0.79;
    const x = target?.x ?? frame.w / 2,
      z = target?.z ?? frame.h / 2;
    sun.position.set(x - 56, 110, z + 60);
    sun.target.position.set(x, 0, z);
    Object.assign(sun.shadow.camera, {
      left: -extent,
      right: extent,
      top: extent,
      bottom: -extent,
      near: 1,
      far: 350,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = target ? 0.009 : 0.04;
    renderer.shadowMap.needsUpdate = true;
  }
  function update(p, data, index, first) {
    building = p;
    plan = data;
    frame = frameOf(p);
    selected = index;
    tags?.remove();
    tags = roomTags(canvas.parentElement, data, select);
    if (first || (target && target.index !== selected)) {
      target = null;
      rebuild();
      reset();
    } else {
      rebuild();
      draw();
    }
  }
  function magnify(factor, x = 0, y = 0) {
    const next = Math.min(target ? 65 : 18, Math.max(0.5, zoom * factor));
    panX += (x - panX) * (1 - next / zoom);
    panY += (y - panY) * (1 - next / zoom);
    zoom = next;
    draw();
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(
      Math.exp(-0.001 * e.deltaY),
      e.offsetX - canvas.clientWidth / 2,
      e.offsetY - canvas.clientHeight / 2
    );
  };
  const contacts = new Map();
  let pinch;
  function gesture() {
    const [[x, y], [a, b]] = contacts.values();
    return {
      x: (x + a - canvas.clientWidth) / 2,
      y: (y + b - canvas.clientHeight) / 2,
      d: Math.hypot(x - a, y - b),
    };
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    contacts.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (contacts.size > 1) {
      start = null;
      pinch = gesture();
      return;
    }
    start = { x: e.clientX, y: e.clientY, angle, tilt, pan: e.button === 2 || e.shiftKey, panX, panY };
  };
  canvas.onpointermove = (e) => {
    if (!contacts.has(e.pointerId)) return;
    contacts.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (contacts.size === 2 && pinch) {
      const g = gesture();
      panX += g.x - pinch.x;
      panY += g.y - pinch.y;
      magnify(g.d / (pinch.d || 1), g.x, g.y);
      pinch = g;
      return;
    }
    if (!start) return;
    if (start.pan) {
      panX = start.panX + e.clientX - start.x;
      panY = start.panY + e.clientY - start.y;
      draw();
      return;
    }
    angle = start.angle + (e.clientX - start.x) * 0.009;
    tilt = Math.min(1.55, Math.max(0.27, start.tilt + (e.clientY - start.y) * 0.008));
    draw();
  };
  canvas.onpointercancel = (e) => {
    contacts.delete(e.pointerId);
    start = pinch = null;
  };
  canvas.onpointerup = (e) => {
    contacts.delete(e.pointerId);
    pinch = null;
    if (!start || start.pan) {
      start = null;
      return;
    }
    const dist = Math.hypot(start.x - e.clientX, start.y - e.clientY);
    start = null;
    if (dist > 5 || target) return;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height
      ),
      camera
    );
    const pos = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -0.14), new T.Vector3());
    if (pos)
      select(
        plan.rooms.findIndex((r) =>
          inside(
            [pos.x, pos.z],
            [
              [r.x, r.y],
              [r.x + r.w, r.y],
              [r.x + r.w, r.y + r.h],
              [r.x, r.y + r.h],
            ]
          )
        )
      );
  };
  return {
    update,
    reset,
    focusRoom,
    resize() {
      if (target) focusRoom(target.index);
      else reset();
    },
    magnify,
    clear() {
      if (group) disposeInterior(group);
      group = null;
      target = null;
      tags?.remove();
      contacts.clear();
      start = pinch = null;
    },
  };
}

// Screen-space room numbers stay legible while the model rotates.
export function roomTags(host, plan, onSelect) {
  const overlay = document.createElement('div');
  overlay.className = 'room-tags';
  host.append(overlay);
  const items = [];
  const dorm = plan.key === 'c28/B1' || plan.rooms.some((r) => r.kind === 'dorm');
  for (const [i, r] of plan.rooms.entries()) {
    const label = r.no.trim() || (dorm && r.kind !== 'hall' ? r.name : '');
    if (!label || r.kind === 'wall') continue;
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.textContent = label;
    tag.title = r.name;
    tag.onclick = () => onSelect(i);
    overlay.append(tag);
    items.push({
      tag,
      i,
      x: r.x + r.w / 2,
      y: r.y + r.h / 2,
      w: Math.min(110, 14 + label.length * (r.no ? 8 : 12)),
    });
  }
  return {
    remove: () => overlay.remove(),
    update(project, selected = -1, hide = false) {
      overlay.hidden = hide;
      if (hide) return;
      const used = [];
      for (const { tag, i, x, y, w } of items) {
        const [left, top] = project(x, y);
        const overlap = used.some(
          ([a, b, size]) => Math.abs(a - left) < (size + w) / 2 + 6 && Math.abs(top - b) < 24
        );
        tag.hidden = overlap && i !== selected;
        if (!tag.hidden) {
          tag.classList.toggle('active', i === selected);
          tag.style.left = left + 'px';
          tag.style.top = top + 'px';
          used.push([left, top, w]);
        }
      }
    },
  };
}
