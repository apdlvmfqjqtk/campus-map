import { defaultEntries, METRES, rect } from './campus.js';
import { surfaceLayout } from './paving.js';
import { approach, between, closest, distance, inside, network } from './paths.js';
import { icon } from './icons.js';
import { escapeText as esc } from './blueprint.js';

const key = (p) => 'kyu-entrances-v1/' + p.id;
const fileData = (p, entries) => JSON.stringify({ version: 1, building: p.id, entries }, null, 2);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function wall(p, point) {
  return p.outline
    .map((a, i) => {
      const b = p.outline[(i + 1) % p.outline.length];
      const q = closest(point, a, b);
      return { a, b, q, d: distance(point, q) };
    })
    .sort((a, b) => a.d - b.d)[0];
}

export function entryBearing(p, point) {
  const { q } = wall(p, point);
  return Math.atan2(point[0] - q[0], point[1] - q[1]);
}

// Give each pin a small setback so a walking route ends outside the wall.
export function snapEntry(p, point, campus) {
  const { a, b, q } = wall(p, point);
  const len = distance(a, b),
    pad = Math.min(0.43, len / 3);
  const base = between(a, b, Math.min(len - pad, Math.max(pad, distance(a, q))) / len);
  const nx = (a[1] - b[1]) / len,
    nz = (b[0] - a[0]) / len;
  const step = (t) => [base[0] + t * nx, base[1] + t * nz];
  const sign = inside(step(0.001), p.outline) ? -1 : 1;
  for (const d of [0.85, 0.45, 0.18]) {
    const candidate = step(sign * d);
    if (
      !inside(candidate, p.outline) &&
      !campus?.places.some((q) => q.levels && q !== p && inside(candidate, q.outline))
    )
      return candidate;
  }
  return step(sign * 0.05);
}

export function validateEntries(campus, p, data) {
  if (
    data?.version !== 1 ||
    data.building !== p.id ||
    !Array.isArray(data.entries) ||
    !data.entries.length ||
    data.entries.length > 20
  )
    throw Error('이 건물의 출입문 JSON 파일을 선택하세요.');
  const defaults = defaultEntries(p),
    result = [];
  for (const e of data.entries) {
    if (
      typeof e?.name !== 'string' ||
      !e.name.trim() ||
      e.name.length > 24 ||
      typeof e.enabled !== 'boolean' ||
      !Array.isArray(e.point) ||
      e.point.length !== 2 ||
      !e.point.every(Number.isFinite)
    )
      throw Error('출입문 이름과 위치를 확인하세요.');
    const { name, enabled } = e;
    // ROTC moved with its forecourt. Preserve old wall pins, including exported JSON.
    let point = p.id === 'c14' && distance(e.point, [-80, -75]) < distance(e.point, p.pos)
      ? [p.pos[0] + (e.point[0] + 80), p.pos[1] + (e.point[1] + 75)]
      : e.point;
    // Recognise the former default pins while retaining user-defined doors.
    if (p.id === 'c14' && distance(point, [-99.4, -61.4]) < 0.001) point = p.door;
    if (p.id === 'c5' && distance(point, [99.9, 6]) < 0.001) point = p.door;
    if (p.id === 'c10' && distance(point, [57.5, -99]) < 0.001) point = p.door;
    if (p.id === 'c14' && distance(point, p.door) > 0.001 &&
        (inside(point, p.outline) || wall(p, point).d > 1)) {
      // Only rebase valid exterior points of the former rectangle.
      const old = { outline: rect(-98, -67, 14, 9, 0.25) };
      if (!inside(point, old.outline) && wall(old, point).d <= 1)
        point = snapEntry(p, point, campus);
    }
    // The old Bio Center occupied the car park. Rebase its saved wall pins
    // once, preserving each pin's position relative to the same facade.
    if (p.id === 'c24' && point[1] < 104.5) {
      const dx = point[0] + 102, dz = point[1] - 96;
      const c = Math.cos(-0.28), s = Math.sin(-0.28);
      point = distance(point, [-100.7, 90.7]) < 0.001
        ? p.door
        : [p.pos[0] + dx * c - dz * s, p.pos[1] + dx * s + dz * c];
    }
    const manual = !defaults.some((d) => distance(d.point, point) < 0.001);
    if ((manual && wall(p, point).d > 1) || campus.places.some((b) => b.levels && inside(point, b.outline)))
      throw Error('건물 외벽을 눌러 출입문을 다시 배치하세요.');
    if (result.some((d) => distance(d.point, point) < 0.75))
      throw Error('두 출입문이 너무 가깝습니다. 위치를 조금 옮겨 주세요.');
    if (result.some((d) => d.name === name.trim())) throw Error('출입문마다 다른 이름을 입력하세요.');
    if (enabled && !approach(campus, p, point)) throw Error(name + '에서 보행로로 연결할 수 없습니다.');
    result.push({ name: name.trim(), point: [...point], enabled, manual });
  }
  if (!result.some((e) => e.enabled)) throw Error('길찾기에 사용할 문을 하나 이상 선택하세요.');
  return result;
}

export function loadEntries(campus) {
  for (const p of campus.places.filter((p) => p.levels)) {
    try {
      const raw = localStorage.getItem(key(p));
      if (raw) p.entries = validateEntries(campus, p, JSON.parse(raw));
    } catch {
      /* Keep the built-in approaches if a saved placement no longer fits. */
    }
  }
}

export function entryText(e) {
  return e.name + ' · ' + (e.manual ? '직접 지정' : '추정');
}

export function createEntryEditor(onSaved) {
  const dialog = document.createElement('dialog');
  dialog.id = 'entrances';
  dialog.setAttribute('aria-labelledby', 'entry-title');
  dialog.innerHTML = `
    <div class="entry-head"><div><strong id="entry-title">출입문 설정</strong><span id="entry-place"></span></div>
      <button id="entry-close" aria-label="출입문 설정 닫기">${icon('x', 21)}</button></div>
    <div class="entry-layout">
      <section class="entry-map">
        <svg id="entry-board" tabindex="0" aria-label="건물 외벽을 눌러 출입문 배치"></svg>
        <div class="entry-north">N<svg width="18" height="22" viewBox="0 0 18 22"><path fill="#dd6554" d="M9 1L2 19L9 15Z"/><path fill="#445461" d="M9 1L16 19L9 15Z"/></svg></div>
        <div id="entry-prompt"></div>
      </section>
      <section class="entry-settings">
        <div class="entry-heading"><strong>출입문 <span id="entry-count"></span></strong><button id="entry-add">${icon('plus', 16)}추가</button></div>
        <div id="entry-list"></div>
        <div id="entry-form">
          <label for="entry-name">출입문 이름</label>
          <input id="entry-name" maxlength="24" autocomplete="off">
          <div class="entry-options"><label><input type="checkbox" id="entry-use">길찾기에 사용</label>
            <button id="entry-delete">${icon('trash-2', 15)}삭제</button></div>
        </div>
        <p class="entry-hint">점선은 보행로 연결 구간입니다. 추정 위치와 실제 개방 여부는 다를 수 있습니다.</p>
        <div class="entry-files"><button id="entry-export">${icon('download', 15)}내보내기</button><button id="entry-import">${icon('upload', 15)}불러오기</button></div>
        <input id="entry-file" type="file" accept=".json,application/json" hidden>
      </section>
    </div>
    <div id="entry-message" role="status"></div>
    <div class="entry-bottom">
      <button id="entry-default">${icon('rotate-ccw', 16)}기본값 복원</button>
      <button class="secondary" id="entry-cancel">취소</button>
      <button class="primary" id="entry-save">${icon('check', 17)}저장</button>
    </div>`;
  document.body.append(dialog);
  const el = (id) => dialog.querySelector('#entry-' + id);
  const board = el('board');
  let campus, p, draft, index, adding, project, unproject, drag;
  function message(text = '이 브라우저에만 저장됩니다.', error = false) {
    el('message').textContent = text;
    el('message').classList.toggle('invalid', error);
  }
  function background() {
    const width = board.clientWidth,
      height = board.clientHeight;
    if (!width || !height) return;
    const [xs, zs] = [0, 1].map((i) => p.outline.map((a) => a[i]));
    const l = Math.min(...xs),
      r = Math.max(...xs),
      t = Math.min(...zs),
      b = Math.max(...zs);
    const k = Math.min((width - 68) / (r - l + 10), (height - 96) / (b - t + 9));
    const x0 = width / 2 - (k * (l + r)) / 2,
      z0 = (height - 24) / 2 - (k * (t + b)) / 2;
    project = ([x, z]) => [x0 + x * k, z0 + z * k];
    unproject = (x, y) => [(x - x0) / k, (y - z0) / k];
    const pts = (arr) => arr.map((a) => project(a).join(',')).join(' ');
    let s = '<rect width="100%" height="100%" fill="#e4efdf"/>';
    const { paths, asphalt, areas, beds } = surfaceLayout(campus);
    const stroke = ({ points, width }, color) =>
      '<polyline points="' + pts(points) + '" fill="none" stroke="' + color +
      '" stroke-linejoin="round" stroke-linecap="round" stroke-width="' + width * k + '"/>';
    for (const road of paths) s += stroke(road, '#fdfcf6');
    for (const road of asphalt) s += stroke(road, '#bdcbd1');
    for (const area of areas) s += '<polygon points="' + pts(area) + '" fill="#bdcbd1"/>';
    for (const bed of beds) s += '<polygon points="' + pts(bed) + '" fill="#aaca9f"/>';
    for (const q of campus.places.filter((q) => q.levels && q !== p)) {
      const [u, v] = project(q.pos);
      s += '<polygon points="' + pts(q.outline) + '" fill="#cfdbd9" stroke="#bdccc9"/>';
      if (u > 18 && v > 20 && u < width - 18 && v < height - 40)
        s +=
          '<text x="' +
          u +
          '" y="' +
          v +
          '" text-anchor="middle" fill="#536b6d" font-size="11">' +
          esc(q.name) +
          '</text>';
    }
    const [u, v] = project(p.pos),
      ruler = (k * 10) / METRES;
    board.innerHTML =
      s +
      '<polygon points="' +
      pts(p.outline) +
      '" fill="#ffffff" stroke="#287761" stroke-linejoin="round" stroke-width="2.8"/>' +
      '<text x="' +
      u +
      '" y="' +
      (v + 4) +
      '" font-size="13" text-anchor="middle" font-weight="700" fill="#205b50">' +
      esc(p.name) +
      '</text>' +
      '<path stroke="#55756e" stroke-width="1.4" fill="none" d="M15 28v5h' +
      ruler +
      'v-5"/><text x="15" y="23" font-size="11" fill="#344e49">10 m</text><g id="entry-pins"></g>';
    draw();
  }
  function draw() {
    if (!project) return;
    let lines = '',
      pins = '';
    const entries = draft
      .map((e, i) => [e, i])
      .sort((a, b) => Number(a[1] === index) - Number(b[1] === index));
    for (const [e, i] of entries) {
      const [u, v] = project(e.point),
        on = i === index && !adding;
      const color = !e.enabled ? '#7b8690' : on ? '#007b58' : '#3368ae';
      const link = e.enabled && approach(campus, p, e.point);
      if (link)
        lines +=
          '<polyline points="' +
          link.points.map((q) => project(q).join(',')).join(' ') +
          '" fill="none" stroke="' +
          color +
          '" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 6"/>';
      pins +=
        '<g data-pin="' +
        i +
        '" transform="translate(' +
        u +
        ' ' +
        v +
        ')" style="cursor:grab"><title>' +
        esc(e.name) +
        '</title><circle r="21" fill="' +
        color +
        '" fill-opacity="' +
        (on ? 0.18 : 0) +
        '"/><circle r="' +
        (on ? 14 : 12) +
        '" fill="' +
        color +
        '" stroke="white" stroke-width="2.5"/><text text-anchor="middle" y="4.5" fill="white" font-weight="700" font-size="13">' +
        (i + 1) +
        '</text></g>';
    }
    el('pins').innerHTML = lines + pins;
  }

  function render() {
    const e = draft[index];
    el('count').textContent = draft.length;
    el('list').innerHTML = draft
      .map(
        (d, i) =>
          '<button data-entry="' +
          i +
          '" aria-pressed="' +
          (i === index && !adding) +
          '"><b>' +
          (i + 1) +
          '</b><span>' +
          esc(d.name) +
          '</span><small>' +
          (!d.enabled ? '사용 안 함' : d.manual ? '직접 지정' : '추정') +
          '</small></button>'
      )
      .join('');
    el('name').value = e.name;
    el('use').checked = e.enabled;
    el('delete').disabled = draft.length === 1 || adding;
    el('name').disabled = el('use').disabled = adding;
    el('add').innerHTML = adding ? '추가 취소' : icon('plus', 16) + '추가';
    el('prompt').textContent = adding
      ? '새 출입문을 놓을 외벽을 누르세요'
      : '외벽을 누르거나 번호를 끌어 이동하세요';
    el('save').disabled = adding;
    board.classList.toggle('adding', adding);
    draw();
  }
  function choose(i) {
    index = i;
    adding = false;
    message();
    render();
    const row = el('list').children[i];
    el('list').scrollTop = row.offsetTop - (el('list').clientHeight - row.clientHeight) / 2;
  }
  function check() {
    return validateEntries(campus, p, { version: 1, building: p.id, entries: draft });
  }
  function cancel() {
    if (same(p.entries, draft) || confirm('출입문 변경 사항을 저장하지 않고 닫을까요?')) dialog.close();
  }
  el('close').onclick = el('cancel').onclick = cancel;
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (adding) choose(index);
    else cancel();
  };
  el('list').onclick = (e) => {
    const row = e.target.closest('[data-entry]');
    if (row) choose(Number(row.dataset.entry));
  };
  el('name').oninput = () => {
    draft[index].name = el('name').value;
    el('list').children[index].querySelector('span').textContent = draft[index].name;
    message();
  };
  el('use').onchange = () => {
    draft[index].enabled = el('use').checked;
    render();
    message();
  };
  el('add').onclick = () => {
    if (draft.length >= 20) return message('건물당 최대 20개까지 설정할 수 있습니다.', true);
    adding = !adding;
    message();
    render();
  };
  el('delete').onclick = () => {
    if (draft.length <= 1) return;
    draft.splice(index, 1);
    choose(Math.min(index, draft.length - 1));
  };
  el('default').onclick = () => {
    draft = defaultEntries(p);
    choose(0);
    message('저장하면 이 건물만 기본 위치로 돌아갑니다.');
  };
  function move(e) {
    const box = board.getBoundingClientRect();
    const xy = unproject(e.clientX - box.left, e.clientY - box.top);
    const dest = snapEntry(p, xy, campus);
    if (adding) {
      let n = draft.length + 1;
      while (draft.some((d) => d.name === '출입문 ' + n)) n++;
      draft.push({ name: '출입문 ' + n, point: dest, enabled: true, manual: true });
      choose(draft.length - 1);
    } else {
      draft[index].point = dest;
      draft[index].manual = true;
      render();
    }
    message();
  }
  board.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    const pin = e.target.closest('[data-pin]');
    board.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, selected: !!pin && !adding };
    if (drag.selected) choose(Number(pin.dataset.pin));
  };
  board.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || Math.hypot(drag.x - e.clientX, drag.y - e.clientY) < 4) return;
    drag.moved = true;
    move(e);
  };
  board.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.selected || drag.moved) move(e);
    drag = null;
  };
  board.onpointercancel = board.onlostpointercapture = () => (drag = null);
  el('save').onclick = () => {
    try {
      const entries = check();
      const copy = { ...p, entries };
      const trial = { ...campus, places: campus.places.map((b) => (b === p ? copy : b)) };
      const graph = network(trial);
      const other = trial.places.find((b) => b !== copy);
      entries.forEach((e, i) => {
        if (e.enabled && !graph.route(copy, other, i))
          throw Error(e.name + '의 위치를 보행로 가까이 옮겨 주세요.');
      });
      try {
        if (same(entries, defaultEntries(p))) localStorage.removeItem(key(p));
        else localStorage.setItem(key(p), fileData(p, entries));
      } catch {
        throw Error('저장 공간을 사용할 수 없습니다. 내보내기로 백업해 주세요.');
      }
      p.entries = entries;
      dialog.close();
      onSaved(p, graph);
    } catch (err) {
      message(err.message, true);
    }
  };
  el('export').onclick = () => {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([fileData(p, check())], { type: 'application/json' }));
      link.download = p.name + '-출입문.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    } catch (err) {
      message(err.message, true);
    }
  };
  el('import').onclick = () => el('file').click();
  el('file').onchange = async () => {
    const file = el('file').files[0],
      current = draft;
    el('file').value = '';
    if (!file) return;
    try {
      if (file.size > 64000) throw Error('출입문 JSON 파일을 확인하세요.');
      const text = await file.text();
      if (!dialog.open || draft !== current) return;
      draft = validateEntries(campus, p, JSON.parse(text));
      choose(0);
      message('불러온 출입문을 확인한 뒤 저장하세요.');
    } catch (err) {
      message(err instanceof SyntaxError ? 'JSON 형식이 올바르지 않습니다.' : err.message, true);
    }
  };
  new ResizeObserver(() => {
    if (dialog.open) background();
  }).observe(board);
  return (site, building, i = 0) => {
    campus = site;
    p = building;
    draft = structuredClone(p.entries);
    el('place').textContent = p.name;
    project = null;
    drag = null;
    dialog.showModal();
    choose(i);
    background();
  };
}
