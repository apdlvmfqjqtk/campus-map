import { METRES } from './campus.js';
import { closest, distance, inside, network } from './paths.js';
import { parkingSpaces, terrain } from './terrain.js';
import { parkingArea } from './parking.js';

// Label offsets in scene units. Leaders point to the actual geometry, never move the paths.
const badges = {
  1: [-127, -33],
  2: [-85, 6],
  5: [-106, -1],
  6: [-104, -54],
  7: [-85, -65],
  9: [-71, 42],
  10: [1, -88],
  11: [-4.5, -78],
  12: [3, -10],
  13: [12, 1],
  14: [28, -2],
  15: [22, 3],
  16: [-3, -35],
  17: [56, -36],
  19: [68, -25],
  21: [94, -26],
  22: [94, -57],
  23: [32, 64],
  24: [23, 36],
  25: [18, 64],
  27: [52, -87],
  28: [29, 15],
  29: [51, 48],
  30: [12, 43],
  32: [-21, 0],
  33: [117, -5],
  34: [-56, 37],
  35: [-86, 93],
};
const labels = {
  c5: [87, -10.8],
  c12: [-20, -93],
  c24: [-98, 110],
  c25: [17, 99],
  c26: [131, -32],
  c27: [-150, 63],
  c23: [-119, 62],
  c15: [31, 56.5],
  c29: [50, 55],
  c22: [-109, -20],
  c16: [83, -58],
  c18: [5, -49],
};
const ink = '#163341',
  blue = '#176C92',
  grey = '#85999e',
  orange = '#e8580d',
  violet = '#763abc';
const scale = 10;
function lotSize(lot) {
  return '약 ' + parkingArea(lot.outline, METRES).toLocaleString('ko-KR') + '㎡ · 통로 포함';
}
function drawMap(canvas, base, campus, links, original, numbers, selected, parking, selectedLot) {
  const c = canvas.getContext('2d');
  c.setTransform(scale, 0, 0, scale, 1640, 1220);
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#fafcf9';
  c.fillRect(-164, -122, 328, 252);
  c.globalAlpha = 0.56;
  c.drawImage(base, -256, -256, 512, 512);
  c.globalAlpha = 1;
  function line(points, color, width, dash = []) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const p of points.slice(1)) c.lineTo(...p);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  }
  function dot(x, z, r, color) {
    c.beginPath();
    c.arc(x, z, r, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
  }
  function label(text, x, z, size, fill = ink, weight = 750, halo = 0, align = 'center') {
    c.save();
    c.translate(x, z);
    c.scale(1 / scale, 1 / scale);
    c.font = weight + ' ' + size * scale + 'px Pretendard, "Malgun Gothic", sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    if (halo) {
      c.strokeStyle = '#ffffffed';
      c.lineWidth = halo * scale;
      c.strokeText(text, 0, 0);
    }
    c.fillStyle = fill;
    c.fillText(text, 0, 0);
    c.restore();
  }
  function panel(x, z, w, h) {
    c.beginPath();
    c.roundRect(x, z, w, h, 3.6);
    c.fillStyle = '#ffffffee';
    c.fill();
  }
  const parkingColor = '#087b63';
  if (parking) {
    for (const lot of campus.parking) {
      const active = lot === selectedLot;
      line([...lot.outline, lot.outline[0]], active ? '#004639' : parkingColor, active ? 0.9 : 0.37);
      c.fillStyle = active ? '#02ad79a6' : '#34cfab59';
      c.fill();
    }
  }
  const added = campus.roads.filter((r) => r.walkId);
  const active = new Set(campus.roads.filter((r) => r.walkable && !r.walkId).map((r) => r.points));
  const source = original ? campus.originalRoads : campus.roads.filter((r) => !r.walkId).map((r) => r.points);
  for (const points of source) line(points, '#fff', active.has(points) ? 2.35 : 1.8);
  for (const points of source) if (!active.has(points)) line(points, grey, 1.1);
  for (const points of active) line(points, blue, 1.24);

  for (const p of campus.places) {
    if (!p.levels) continue;
    const poly = [...p.outline, p.outline[0]];
    line(poly, '#516979', 0.56);
    c.fillStyle = '#fffdf5';
    c.fill();
    c.save();
    c.clip();
    line(poly, '#b7c6c9', 2.1);
    c.restore();
  }
  function entry(x, z) {
    dot(x, z, 1.55, '#fff');
    dot(x, z, 1.24, violet);
    dot(x, z, 0.52, '#fff');
  }
  if (!original) {
    for (const { points } of added) line(points, 'white', 1.86);
    for (const { points } of added) line(points, selected ? '#e3a682' : orange, 1.12);
    if (selected) {
      const { points } = added.find((r) => r.walkId === selected);
      line(points, 'white', 2.6);
      line(points, '#d02c00', 1.85);
    }
    for (const pair of links) {
      if (distance(...pair) < 0.02) continue;
      line(pair, 'white', 1.32);
      line(pair, violet, 0.82, [1.05, 1.1]);
    }
    for (const p of campus.places) for (const e of p.entries) if (e.enabled) entry(...e.point);
  }
  for (const p of campus.places) {
    const [x, z] = labels[p.id] || p.pos;
    const gate = ['gate', 'entry'].includes(p.style);
    if (gate) {
      dot(...p.pos, 2, 'white');
      dot(...p.pos, 1.48, '#006543');
    }
    label(
      p.name,
      x,
      z,
      gate ? 4.2 : p.levels ? 3.62 : 3.25,
      gate ? '#006543' : p.levels ? ink : '#245c48',
      780,
      1.15
    );
  }
  if (!original && numbers) {
    for (const { walkId, points } of added) {
      const pos = badges[walkId];
      if (!pos) continue;
      const anchor = points
        .slice(1)
        .map((q, i) => closest(pos, points[i], q))
        .sort((a, b) => distance(pos, a) - distance(pos, b))[0];
      line([pos, anchor], '#fff', 0.84);
      line([pos, anchor], '#bc4006', 0.4);
      dot(...pos, 3.26, '#fff');
      dot(...pos, 2.91, selected === walkId ? ink : '#c14506');
      label(String(walkId).padStart(2, '0'), ...pos, 3.17, '#fff', 800);
    }
  }

  panel(-158, -116, 66, 29);
  label('건양대학교  ·  논산 글로컬캠퍼스', -153, -109, 3.49, '#007657', 760, 0, 'left');
  const title = selectedLot ? selectedLot.name : original ? '원본 도로망' : '2D 보행로 지도';
  label(title, -153, -100, selectedLot ? 5.3 : 6.7, ink, 830, 0, 'left');
  label(
    selectedLot ? lotSize(selectedLot) : original
      ? '최초 roads.json 기준'
      : selected
        ? '추가 보행로 ' + selected + '번 선택'
        : '현재 길찾기 기준  /  비공식',
    -153,
    -92,
    3.22,
    '#546875',
    590,
    0,
    'left'
  );
  const z = (original ? 99 : 72) - (parking ? 9 : 0);
  panel(96, z, 62, 124 - z);
  function key(y, color, name, dash) {
    line(
      [
        [101, y],
        [112, y],
      ],
      color,
      1.18,
      dash
    );
    label(name, 116, y, 3.52, ink, 660, 0, 'left');
  }
  key(z + 7, blue, '원본 길 · 보행 경로');
  key(z + 16, grey, '원본 길 · 길찾기 제외');
  if (parking) {
    const y = z + (original ? 25 : 52);
    c.fillStyle = '#7bd3b9';
    c.fillRect(101, y - 1.8, 11, 3.6);
    c.strokeStyle = parkingColor;
    c.lineWidth = 0.36;
    c.strokeRect(101, y - 1.8, 11, 3.6);
    label('주차장 추정 범위', 116, y, 3.52, ink, 660, 0, 'left');
  }
  if (!original) {
    key(z + 25, orange, '추가 보행로');
    key(z + 34, violet, '자동 연결선', [1, 1.4]);
    entry(106.5, z + 43);
    label('출입문 · 기본값은 추정', 116, z + 43, 3.52, ink, 660, 0, 'left');
  }
  dot(147, -104, 10, '#ffffffed');
  label('N', 147, -109, 3.6);
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(147, -106);
  c.lineTo(143, -97);
  c.lineTo(147, -99);
  c.lineTo(151, -97);
  c.fill();
  const len = 100 / METRES;
  line(
    [
      [-154, 121],
      [-154, 123],
      [len - 154, 123],
      [len - 154, 121],
    ],
    ink,
    0.67
  );
  line(
    [
      [len / 2 - 154, 121],
      [len / 2 - 154, 123],
    ],
    ink,
    0.67
  );
  label('0', -154, 117.7, 3.1, ink, 700, 1);
  label('50', len / 2 - 154, 117.7, 3.1, ink, 700, 1);
  label('약 100 m', len - 154, 117.7, 3.1, ink, 700, 1);
  c.resetTransform();
}

export function setupWalkReview(campus) {
  const dialog = document.getElementById('walk');
  const control = (name) => document.getElementById('walk-' + name);
  const canvas = dialog.querySelector('canvas'),
    frame = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const strokes = [];
  let base,
    links,
    original = false,
    pen = false,
    drag,
    zoom = 1,
    selectedLot = null,
    selected = 0;

  function inkStroke(points) {
    ctx.beginPath();
    if (points.length === 1) {
      ctx.arc(...points[0], 8, 0, Math.PI * 2);
      ctx.fillStyle = '#e00048';
      ctx.fill();
      return;
    }
    ctx.moveTo(...points[0]);
    for (const point of points) ctx.lineTo(...point);
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#e00048';
    ctx.stroke();
  }
  function render() {
    if (!base) return;
    updateTip();
    drawMap(canvas, base, campus, links, original, control('ids').checked, selected, control('parking').checked, selectedLot);
    for (const points of strokes) inkStroke(points);
    control('undo').disabled = !strokes.length;
  }
  function mode(isOriginal) {
    original = isOriginal;
    selectedLot = null;
    selected = 0;
    control('current').setAttribute('aria-pressed', !original);
    control('original').setAttribute('aria-pressed', original);
    control('ids').disabled = original;
    render();
  }
  function setZoom(amount, x = frame.clientWidth / 2, y = frame.clientHeight / 2) {
    const left = (x + frame.scrollLeft - canvas.offsetLeft) / canvas.offsetWidth;
    const top = (y + frame.scrollTop - canvas.offsetTop) / canvas.offsetHeight;
    zoom = Math.max(1, Math.min(amount, 8));
    canvas.style.width =
      zoom * Math.min(frame.clientWidth, (frame.clientHeight * canvas.width) / canvas.height) + 'px';
    frame.scrollLeft = canvas.offsetLeft + left * canvas.offsetWidth - x;
    frame.scrollTop = canvas.offsetTop + top * canvas.offsetHeight - y;
    control('out').disabled = zoom <= 1;
    control('in').disabled = zoom >= 8;
  }
  function setPen(enabled) {
    pen = enabled;
    control('pen').setAttribute('aria-pressed', pen);
    canvas.style.cursor = pen ? 'crosshair' : 'grab';
    updateTip();
  }
  function updateTip() {
    if (!pen && selectedLot) {
      control('tip').textContent = selectedLot.name + ' 주차장 · ' + lotSize(selectedLot) + ' (추정)';
      return;
    }
    if (!pen && !selected && control('parking').checked) {
      control('tip').textContent = '초록색 주차장을 누르면 통로를 포함한 추정 면적이 표시됩니다.';
      return;
    }
    control('tip').textContent = pen
      ? '표시는 PNG에만 저장됩니다. 길찾기는 그대로예요.'
      : original
        ? '원본 길 위에 현재 건물과 시설을 표시했습니다.'
        : selected
          ? '추가 보행로 ' + selected + '번을 선택했습니다. 빈 곳을 누르면 해제됩니다.'
          : control('ids').checked
            ? '번호를 누르면 구간이 강조됩니다. 확대 후 끌어서 이동하세요.'
            : '확대 후 끌어서 이동하거나 펜으로 표시하세요.';
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * canvas.width) / r.width,
      ((e.clientY - r.top) * canvas.height) / r.height,
    ];
  }
  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX + frame.scrollLeft,
      y: e.clientY + frame.scrollTop,
      pen,
      start: [e.clientX, e.clientY],
    };
    if (pen) {
      const start = point(e);
      strokes.push([start]);
      inkStroke([start]);
      control('undo').disabled = false;
    }
  };
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId || drag.pen) return;
    const p = point(e);
    if (distance([e.clientX, e.clientY], drag.start) > 5) return;
    const pos = [p[0] / scale - 164, p[1] / scale - 122];
    const id = !original && control('ids').checked
      ? campus.roads.find((r) => badges[r.walkId] && distance(pos, badges[r.walkId]) < 3.5)?.walkId || 0
      : 0;
    const lot = !id && control('parking').checked && campus.parking.find((q) => inside(pos, q.outline));
    if (!id && !selected && !lot && !selectedLot) return;
    selectedLot = selectedLot === lot ? null : lot || null;
    selected = selected === id ? 0 : id;
    render();
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.pen) {
      const stroke = strokes.at(-1),
        next = point(e);
      inkStroke([stroke.at(-1), next]);
      stroke.push(next);
    } else {
      frame.scrollLeft = drag.x - e.clientX;
      frame.scrollTop = drag.y - e.clientY;
    }
  };
  canvas.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) drag = null;
  };
  frame.onwheel = (e) => {
    e.preventDefault();
    const box = frame.getBoundingClientRect();
    setZoom(zoom * (e.deltaY > 0 ? 1 / 1.2 : 1.2), e.clientX - box.left, e.clientY - box.top);
  };
  control('in').onclick = () => setZoom(zoom * 1.5);
  control('out').onclick = () => setZoom(zoom / 1.5);
  control('fit').onclick = () => setZoom(1);
  control('current').onclick = () => mode(false);
  control('original').onclick = () => mode(true);
  control('ids').onchange = () => mode(false);
  control('parking').onchange = () => {
    selectedLot = null;
    render();
  };
  control('pen').onclick = () => setPen(!pen);
  control('undo').onclick = () => {
    strokes.pop();
    render();
  };
  control('save').onclick = () => {
    const a = document.createElement('a');
    a.download = original ? 'Glocal-original.png' : 'Glocal-walk.png';
    canvas.toBlob((blob) => {
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    });
  };
  const resize = new ResizeObserver(() => {
    if (dialog.open) setZoom(zoom);
  });
  control('close').onclick = () => dialog.close();
  dialog.onclose = () => {
    resize.disconnect();
    if (['#walk', '#walk-original'].includes(location.hash))
      history.replaceState(null, '', location.href.split('#')[0]);
    base = null;
    canvas.width = canvas.width;
    drag = null;
  };
  function open(showOriginal) {
    if (dialog.open) return mode(showOriginal);
    document.getElementById('layers').setAttribute('aria-expanded', 'false');
    document.getElementById('settings').hidden = true;
    dialog.showModal();
    setPen(false);
    setZoom(1);
    resize.observe(frame);
    // Keep the same backdrop for both layers, without baking in any supplemental paths.
    links = network(campus).links;
    const background = { ...campus, roads: campus.roads.filter((r) => !r.walkId) };
    base = terrain(background, [], true, parkingSpaces(campus, links)).canvas;
    mode(showOriginal);
    document.fonts.ready.then(render);
  }
  control('review').onclick = () => open(false);
  function openFromHash() {
    if (['#walk', '#walk-original'].includes(location.hash)) open(location.hash === '#walk-original');
  }
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
}
