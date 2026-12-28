import * as T from '../vendor/three.module.min.js';
import { METRES } from './campus.js';
import { types, doorInfo, frameOf } from './indoor.js';
import { inside } from './paths.js';
import { furnishLounge } from './lounge.js';

export function disposeInterior(group) {
  group.removeFromParent();
  group.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}

// Both the campus cutaway and the isolated preview use the same room geometry.
export function makeInterior(p, plan, selected = -1, inCampus = false) {
  const group = new T.Group(),
    frame = frameOf(p);
  const boxes = [];
  const shape = new T.Shape(frame.poly.map(([x, y]) => new T.Vector2(x, -y)));
  const base = new T.Mesh(
    new T.ExtrudeGeometry(shape, { depth: 0.38, bevelEnabled: false }),
    new T.MeshLambertMaterial({ color: 0xd2dbde })
  );
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.37;
  base.receiveShadow = !inCampus;
  group.add(base);
  plan.rooms.forEach((r, index) => {
    // Wall caps and fittings have thickness. Keep their outer faces inside the room.
    function box(color, x, y, z, w, h, d) {
      const left = Math.max(r.x, x - w / 2),
        right = Math.min(r.x + r.w, x + w / 2);
      const top = Math.max(r.y, z - d / 2),
        bottom = Math.min(r.y + r.h, z + d / 2);
      if (right > left && bottom > top) {
        boxes.push({
          color,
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
    const wall = chosen ? '#08936b' : '#ecf0ef';
    if (kind === 'wall') {
      box(chosen ? '#0bab76' : '#71848c', cx, 0.87, cz, w, 1.72, d);
      return;
    }
    box(chosen ? '#9fe6cd' : types[kind][3], cx, 0.064, cz, w, 0.108, d);
    if (kind === 'hall') return;
    if (kind === 'lounge') {
      furnishLounge(r, box);
      // The adjacent lift and dorm provide the back walls. Keep both hall edges open.
      if (r.open) return;
    }
    const gap = doorInfo(r);
    for (const side of ['top', 'bottom', 'left', 'right']) {
      const along = side === 'top' || side === 'bottom';
      const length = along ? w : d;
      const edge = along ? (side === 'top' ? z : z + d) : side === 'left' ? x : x + w;
      function segment(start, end) {
        const middle = (start + end) / 2,
          span = end - start;
        const u = along ? x + middle : edge,
          v = along ? edge : z + middle;
        box(wall, u, 0.78, v, along ? span : 0.21, 1.38, along ? 0.21 : span);
        box(chosen ? '#037754' : '#566c79', u, 1.5, v, along ? span : 0.24, 0.075, along ? 0.24 : span);
      }
      if (side === r.door) {
        segment(0, gap.start);
        segment(gap.start + gap.span, length);
        const delta = ((side === 'bottom' || side === 'right' ? -1 : 1) * gap.span) / 2;
        box(
          '#c69262',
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
          z + 0.14 + ((i + 0.5) * (d - 0.28)) / 10,
          w * 0.8,
          0.22 + i * 0.15,
          (d - 0.28) / 10 - 0.03
        );
    } else if (kind === 'lift') {
      box('#aca1d1', cx, 0.87, cz, w * 0.74, 1.54, d * 0.7);
      box('#e5e0f7', cx, 1.68, cz, w * 0.68, 0.1, d * 0.64);
    } else if (kind === 'wc') {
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
    } else if ((kind === 'office' || (kind === 'lounge' && !r.fridges && !r.microwaves)) && Math.min(w, d) > 3) {
      box(kind === 'office' ? '#d3a774' : '#91ba67', cx, 0.55, cz, w * 0.55, 0.9, d * 0.28);
      box('#91a5b4', cx, 0.45, cz + d * 0.25, w * 0.32, 0.65, d * 0.14);
    }
  });
  if (boxes.length) {
    const parts = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      boxes.length
    );
    const obj = new T.Object3D(),
      color = new T.Color();
    boxes.forEach(({ color: t, x, y, z, w, h, d }, i) => {
      obj.position.set(x, y, z);
      obj.scale.set(w, h, d);
      obj.updateMatrix();
      parts.setMatrixAt(i, obj.matrix);
      parts.setColorAt(i, color.set(t));
    });
    parts.castShadow = parts.receiveShadow = !inCampus;
    group.add(parts);
  }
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
    tags.update((x, y) => {
      const v = new T.Vector3(x, 0.5, y).project(camera);
      return [((1 + v.x) * w) / 2, ((1 - v.y) * h) / 2];
    }, selected, !!target && scale > 45);
  }
  function reset() {
    target = null;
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
  function focusLounge(index) {
    const r = plan.rooms[index];
    if (r?.kind !== 'lounge') return;
    target = { x: r.x + r.w - 0.62, y: 1, z: r.y + r.h / 2, index };
    angle = -1.26;
    tilt = 0.57;
    panX = panY = 0;
    zoom = Math.min(18, canvas.clientWidth / (r.h + 1.9) / fit, canvas.clientHeight / 3.9 / fit);
    draw();
  }
  function update(p, data, index, first) {
    if (group) disposeInterior(group);
    plan = data;
    frame = frameOf(p);
    group = makeInterior(p, data, index);
    scene.add(group);
    selected = index;
    tags?.remove();
    tags = roomTags(canvas.parentElement, data, select);
    const extent = Math.max(frame.w, frame.h) * 0.79;
    sun.position.set(frame.w / 2 - 56, 110, frame.h / 2 + 60);
    sun.target.position.set(frame.w / 2, 0, frame.h / 2);
    Object.assign(sun.shadow.camera, {
      left: -extent,
      right: extent,
      top: extent,
      bottom: -extent,
      near: 1,
      far: 350,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.04;
    renderer.shadowMap.needsUpdate = true;
    if (first || (target && (target.index !== selected || data.rooms[selected]?.kind !== 'lounge'))) reset();
    else draw();
  }
  function magnify(factor, x = 0, y = 0) {
    const next = Math.min(18, Math.max(0.5, zoom * factor));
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
    if (dist > 5) return;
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
    focusLounge,
    resize() {
      if (target) focusLounge(target.index);
      else reset();
    },
    magnify,
    clear() {
      if (group) disposeInterior(group);
      group = null;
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
  const dorm = plan.rooms.some((r) => r.kind === 'dorm');
  for (const [i, r] of plan.rooms.entries()) {
    const label = r.no.trim() || (dorm && r.kind !== 'hall' ? r.name : '');
    if (!label || r.kind === 'wall') continue;
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.textContent = label;
    tag.title = r.name;
    tag.onclick = () => onSelect(i);
    overlay.append(tag);
    items.push({ tag, i, x: r.x + r.w / 2, y: r.y + r.h / 2, w: Math.min(110, 14 + label.length * (r.no ? 8 : 12)) });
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
