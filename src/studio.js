import { icon } from './icons.js';
import {
  levels,
  types,
  sides,
  frameOf,
  defaultPlan,
  blank,
  getPlan,
  storedPlan,
  oldBanyaPlan,
  savePlan,
  validatePlan,
  labelOf,
  grid,
  problem,
  drawingStart,
  drawInside,
  tapInside,
  limitEdit,
} from './indoor.js';
import { blueprint, escapeText as esc } from './blueprint.js';
import { preview3D } from './indoor-model.js';
import { openScanner } from './scan-ui.js';
import { layouts, feature, stations } from './bongso.js';

function roomNote(plan, r) {
  if (r.kind === 'dorm') {
    if (!r.layout) return '이 호실의 유형은 미확인입니다. 확대하면 2인실 예시가 보입니다.';
    return r.layout === 'twin'
      ? '한쪽 벽에 침대 두 개, 맞은편에 책상 두 개가 있습니다.'
      : r.layout === 'shared'
        ? '4인실의 이층 침대와 책상을 그대로 두고 2명이 사용하는 유형입니다.'
        : '양쪽 벽에 이층 침대와 책상이 있습니다.';
  }
  if (!plan.key.startsWith('c28/')) return '';
  const mode = feature(plan.key, r);
  if (r.kind === 'wc')
    return (
      (mode === 'cleaning' ? '입구 쪽 첫 칸은 청소칸입니다. ' : '') + '창가 쪽 한 칸에는 비데가 있습니다.'
    );
  return (
    {
      extra: '4층에만 414호 라인 정수기 왼쪽에 전자레인지가 1대 더 있습니다.',
      sorting: '휴게실 맞은편에 분리수거함과 게시판이 있습니다.',
      bins: '안쪽에 휴지통과 정수기가 있습니다.',
      dim: '출입구에서 안쪽으로 이어지는 어두운 복도에 별도 휴지통이 있습니다.',
      water: '화장실 입구 쪽에 정수기가 있습니다.',
      waterWest: '샤워실과 화장실 쪽에 정수기가 있습니다.',
      connected: '세면실 옆 탈의 공간과 샤워실이 이어집니다.',
      laundry: '가운데에 빨래 정리대가 있고 유리문이 헬스장으로 이어집니다.',
      gym: '유리 칸막이 너머에 세탁실이 있습니다.',
      dining: '창가 테이블에 전자레인지 2대가 있습니다.',
      canteen: '입구에서 왼쪽은 매장과 전자레인지, 오른쪽은 택배 보관 공간입니다.',
      lounge: '기기 크기와 위치는 사진을 바탕으로 추정했습니다.',
      lobby: '유리 출입문 근처에 벤치와 게시판, 택배 카트가 있습니다.',
      wash: '긴 세면대와 개별 세면대, 탈의 공간이 있습니다.',
    }[mode || r.kind] || ''
  );
}

// Resolve each shortcut against this floor's current rooms, including edits.
function highlights(plan) {
  if (!plan.key.startsWith('c28/')) return [];
  const targets =
    plan.key === 'c28/B1'
      ? [
          ['laundry', '세탁실'],
          ['gym', '헬스장'],
          ['dining', '식사 공간'],
          ['canteen', '한솔분식'],
          ['parcel', '택배 보관'],
          ['recess', '휴게실'],
        ]
      : [
          ...(plan.key === 'c28/1F'
            ? [
                ['lobby', '출입구 로비'],
                ['dim', '안쪽 복도'],
              ]
            : [
                ['lounge', '중앙 휴게실'],
                ['extra', '추가 전자레인지'],
              ]),
          ['dorm', '생활실 유형'],
          ['wash', '세면실'],
          ['shower', '샤워실'],
          [plan.key === 'c28/1F' ? 'wc' : 'cleaning', '화장실'],
        ];
  return targets.flatMap(([id, label]) => {
    const i = plan.rooms.findIndex((r) => r.kind === id || feature(plan.key, r) === id);
    return i < 0 ? [] : [{ i, label, kind: plan.rooms[i].kind }];
  });
}

const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
const opts = (entries, chosen) =>
  entries
    .map(
      ([value, title]) =>
        `<option value="${value}" ${chosen === value ? 'selected' : ''}>${esc(title)}</option>`
    )
    .join('');
const button = (id, glyph, title, show = false) =>
  `<button type="button" id="ed-${id}" title="${title}" aria-label="${title}">${icon(glyph, 18)}${show ? '<span>' + title + '</span>' : ''}</button>`;
const tools = {
  pick: ['선택', 'mouse-pointer-2'],
  pan: ['이동', 'hand'],
  classroom: types.classroom,
  hall: types.hall,
  wall: types.wall,
};
const other = Object.keys(types).filter((k) => !(k in tools));
const toolButtons = Object.entries(tools)
  .map(
    ([key, [title, glyph]]) =>
      `<button data-tool="${key}" title="${title}" aria-label="${title}">${icon(glyph, 18)}${key === 'pick' || key === 'pan' ? '' : '<span>' + title + '</span>'}</button>`
  )
  .join('');
const ui = `
  <div class="ed-head">
    <div class="ed-brand">${button('exit', 'arrow-left', '캠퍼스로 돌아가기')}<strong>${icon('plan', 22)}실내 지도</strong></div>
    <div class="ed-where">
      <label>${icon('building-2', 18)}<select id="ed-place" aria-label="건물 선택"></select>${icon('chevron-down', 15)}</label>
      <label><select id="ed-level" aria-label="층 선택"></select>${icon('chevron-down', 15)}</label>
    </div>
    <div class="ed-files">
      <span id="ed-state"></span>
      ${button('scan', 'scan', '사진 인식', true)}
      ${button('options', 'ellipsis', '도면 메뉴')}
      ${button('save', 'save', '저장', true)}
      <div id="ed-menu" hidden>
        <label id="ed-copy-entry">${icon('copy', 18)}<select id="ed-copy-from" aria-label="같은 건물의 다른 층에서 복사"></select></label>
        ${button('recognize', 'scan', '피난안내도 자동 인식', true)}
        ${button('reference', 'image-up', '배경 도면 불러오기', true)}
        ${button('export', 'download', '이 층 JSON 내보내기', true)}
        ${button('legacy', 'download', '분리 전 도면 내보내기', true)}
        ${button('import', 'upload', '이 층 JSON 불러오기', true)}
        ${button('empty', 'file-plus-2', '빈 도면으로 시작', true)}
        ${button('reset', 'rotate-ccw', '예시 도면 복원', true)}
      </div>
      <input id="ed-image" type="file" accept="image/jpeg,image/png,image/webp" hidden>
      <input id="ed-json" type="file" accept=".json,application/json" hidden>
    </div>
  </div>
  <div class="ed-body">
    <section class="ed-stage">
      <div class="ed-bar">
        <div class="ed-group" id="ed-history">${button('undo', 'undo-2', '실행 취소')}${button('redo', 'redo-2', '다시 실행')}</div>
        <div class="ed-group ed-tools">${toolButtons}
          <button id="ed-extra" aria-label="다른 공간 추가"></button>
          <div id="ed-kinds" hidden>${other.map((t) => `<button data-tool="${t}">${icon(types[t][1], 18)}${types[t][0]}</button>`).join('')}</div>
        </div>
        ${button('trace', 'image', '도면 대고 그리기')}
      </div>
      <div id="ed-surface">
        <svg id="ed-board" xmlns="http://www.w3.org/2000/svg" tabindex="0" aria-label="실내 도면 편집 영역">
          <defs><pattern id="ruler" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#dfe8ee" stroke-width=".08"/></pattern></defs>
          <g id="ed-paper"></g>
        </svg>
        <canvas id="ed-model" aria-label="실내 3D 미리보기" hidden></canvas>
        <div id="ed-warning" hidden>${icon('info', 15)}<span></span></div>
        <div id="ed-notice" role="status" hidden></div>
      </div>
      <div class="ed-tail">
        <div class="ed-group ed-zoom">${button('out', 'minus', '축소')}<button id="ed-zoom" title="화면 맞춤"></button>${button('in', 'plus', '확대')}${button('fit', 'scan', '화면 맞춤')}</div>
        <div class="ed-group ed-mode"><button id="ed-2d">${icon('plan', 17)}2D 편집</button><button id="ed-3d">${icon('box', 17)}3D 미리보기</button></div>
        <span id="ed-grid">추정 치수 · 0.5 m 단위</span>
      </div>
      <div id="ed-image-settings" hidden>
        <div class="ed-section-title">도면 대고 그리기${button('hide-image', 'x', '접기')}</div>
          <div id="ed-rotate-image">
            ${button('ref-left', 'rotate-ccw', '왼쪽으로 90도 회전')}
            <output id="ed-angle-label">0°</output>
            ${button('ref-right', 'rotate-cw', '오른쪽으로 90도 회전')}
          </div>
          <label>기울기<input type="range" id="ed-angle" min="-45" max="45" step="0.5" value="0"></label>
        <label>불투명도<input type="range" id="ed-opacity" min="5" max="100" value="65"></label>
        <label>크기<input type="range" id="ed-scale" min="20" max="300" value="100"></label>
        <label>좌우<input type="range" id="ed-left" min="-200" max="100" value="0"></label>
        <label>상하<input type="range" id="ed-top" min="-200" max="100" value="0"></label>
          <small>피난안내도 사진은 계단과 복도 방향을 먼저 맞추세요. 사진은 이 화면에만 표시되며 저장되지 않습니다.</small>
        ${button('remove-image', 'image-off', '이미지 제거', true)}
      </div>
    </section>
    <section class="ed-panel">
      <div id="ed-context"></div>
      <div id="ed-inspector"></div>
      <div class="ed-spaces">
        <div class="ed-section-title">공간 목록 <b id="ed-count"></b></div>
        <div id="ed-list"></div>
      </div>
    </section>
  </div>`;

export function createStudio(campuses, onClose) {
  const buildings = Object.values(campuses).flatMap((c) => c.places.filter((p) => p.levels));
  const dialog = document.createElement('dialog');
  dialog.id = 'studio';
  dialog.setAttribute('aria-label', '실내 지도 편집기');
  dialog.innerHTML = ui;
  document.body.append(dialog);
  const el = (id) => dialog.querySelector('#ed-' + id);
  const board = el('board'),
    area = el('surface');
  let p,
    level,
    frame,
    plan,
    saved,
    index,
    tool,
    drag,
    ref,
    zoom,
    scale,
    offsetX,
    offsetY,
    model,
    three = false,
    timer;
  const undo = [],
    redo = [];
  const selected = () => plan.rooms[index];
  const serialize = () => JSON.stringify(plan);
  const dirty = () => saved !== serialize();
  const allowLeave = () =>
    !dirty() || confirm('저장하지 않은 변경 사항이 있습니다. 변경 사항을 버리고 이동할까요?');
  addEventListener('beforeunload', (e) => {
    if (dialog.open && plan && dirty()) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  const initial = (p) => (p.id === 'c3' ? '3F' : '1F');
  const menus = ['kinds', 'menu', 'image-settings'];
  function closeMenus() {
    for (const name of menus) el(name).hidden = true;
  }
  function toggle(name) {
    const show = el(name).hidden;
    closeMenus();
    el(name).hidden = !show;
  }
  function flash(message, err = false) {
    clearTimeout(timer);
    const n = el('notice');
    n.textContent = message;
    n.hidden = false;
    n.classList.toggle('error', err);
    timer = setTimeout(() => (n.hidden = true), 3000);
  }
  function removeImage() {
    if (ref) URL.revokeObjectURL(ref.url);
    ref = null;
    el('image-settings').hidden = true;
    el('trace').classList.remove('on');
  }
  function load(building, floor, roomIndex) {
    p = building;
    level = floor;
    frame = frameOf(p);
    plan = structuredClone(getPlan(p, level) ?? blank(p, level));
    saved = serialize();
    index = roomIndex ?? (plan.rooms.length && p.id !== 'c28' ? 0 : -1);
    if (!selected()) index = -1;
    undo.length = redo.length = 0;
    drag = null;
    multi = null;
    touches.clear();
    closeMenus();
    removeImage();
    el('notice').hidden = true;
    el('place').value = p.id;
    el('level').innerHTML = opts(
      levels(p).map((f) => [f, f]),
      level
    );
    const base = defaultPlan(p, level);
    el('reset').hidden = !base;
    const title = base?.example
      ? '예시 도면 복원'
      : plan.key === 'c28/B1'
        ? '사진 기반 배치 복원'
        : '안내도 배치 복원';
    el('reset').title = title;
    el('reset').setAttribute('aria-label', title);
    el('reset').querySelector('span').textContent = title;
    el('legacy').hidden = !oldBanyaPlan(p, level);
    const available = levels(p).filter((f) => f !== level && getPlan(p, f)?.rooms.length);
    el('copy-entry').hidden = !available.length;
    el('copy-from').innerHTML =
      '<option value="">다른 층에서 복사</option>' +
      opts(available.map((f) => [f, f + (getPlan(p, f).example ? ' 예시' : '') + ' 배치 가져오기']));
    el('context').innerHTML =
      `<strong>${p.name} <span>${level}</span></strong><small>${Object.values(campuses).find((c) => c.places.includes(p)).name}</small>`;
    setTool('pick');
    switchMode(false);
    el('inspector').parentElement.scrollTop = 0;
    if (!el('legacy').hidden && !storedPlan(p, level))
      flash('건물 외곽이 바뀌었습니다. 도면 메뉴에서 분리 전 도면을 내려받을 수 있어요.');
  }
  el('place').innerHTML = Object.values(campuses)
    .map(
      (c) =>
        `<optgroup label="${c.name}">${opts(c.places.filter((p) => p.levels).map((p) => [p.id, p.name]))}</optgroup>`
    )
    .join('');
  el('place').onchange = (e) => {
    if (!allowLeave()) {
      e.target.value = p.id;
      return;
    }
    const next = buildings.find((b) => b.id === e.target.value);
    load(next, initial(next));
  };
  el('level').onchange = (e) => {
    if (allowLeave()) load(p, e.target.value);
    else e.target.value = level;
  };
  function close() {
    if (!allowLeave()) return;
    removeImage();
    model?.clear();
    dialog.close();
    onClose(p, level);
  }
  el('exit').onclick = close;
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (menus.some((name) => !el(name).hidden)) closeMenus();
    else if (tool !== 'pick') setTool('pick');
    else close();
  };
  function status() {
    el('state').textContent = dirty() ? '저장되지 않음' : storedPlan(p, level) ? '저장됨' : '';
    const posted = !dirty() && !storedPlan(p, level) && !plan.example && plan.rooms.length;
    el('warning').hidden = !plan.example && !posted;
    const current = selected();
    el('warning').querySelector('span').textContent = plan.example
      ? '예시 도면 · 실제 배치와 다릅니다'
      : plan.key === 'c28/B1'
        ? '지하 1층 · 사진 순서로 추정한 배치와 치수'
        : current?.kind === 'dorm' && !current.layout
          ? '호실 유형 미확인 · 2인실 예시'
          : current && feature(plan.key, current) === 'extra'
            ? '4층 전용 · 정수기 옆 전자레인지 1대'
            : current?.kind === 'lounge' && current.open
              ? `개방형 휴게실 · 냉장고 ${current.fridges}대 · 전자레인지 ${current.microwaves}대`
              : level === '4F' && p.id === 'c28'
                ? '414호 라인 정수기 옆에 전자레인지 1대 추가'
                : '안내도·사진 기준 · 치수와 세부 위치 추정';
    el('undo').disabled = !undo.length;
    el('redo').disabled = !redo.length;
  }
  function save() {
    if (drag) return;
    try {
      savePlan(plan, p, level);
      saved = serialize();
      status();
      flash(p.name + ' ' + level + ' 도면을 이 브라우저에 저장했습니다.');
    } catch (err) {
      flash(err.message, true);
    }
  }
  el('save').onclick = save;
  function snapshot() {
    return { json: serialize(), index, scanUrl: ref?.box && !ref.hidden ? ref.url : null };
  }
  function commit(before, paint = true) {
    if (before.json !== serialize()) {
      undo.push(before);
      if (undo.length > 70) undo.shift();
      redo.length = 0;
    }
    if (paint) render();
    else {
      status();
      draw();
      list();
    }
  }
  function restore(from, to) {
    if (!from.length) return;
    const state = from.pop();
    to.push(snapshot());
    plan = JSON.parse(state.json);
    index = state.index;
    if (ref?.box) {
      ref.hidden = state.scanUrl !== ref.url;
      el('trace').classList.toggle('on', !ref.hidden);
    }
    setTool('pick');
    render();
  }
  el('undo').onclick = () => restore(undo, redo);
  el('redo').onclick = () => restore(redo, undo);
  function change(next) {
    const before = snapshot();
    plan = next;
    index = plan.rooms.length ? 0 : -1;
    setTool('pick');
    commit(before);
    fit();
  }
  el('copy-from').onchange = (e) => {
    const source = getPlan(p, e.target.value);
    if (!source) return;
    closeMenus();
    change({ ...structuredClone(source), key: plan.key });
    e.target.value = '';
    flash('배치와 호수를 복사했습니다. 이 층에 맞게 호수를 수정하세요.');
  };
  el('empty').onclick = () => change(blank(p, level));
  el('reset').onclick = () => change(defaultPlan(p, level));
  function download(json, suffix = '') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    link.download = p.name + '-' + level + suffix + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  el('export').onclick = () => download(JSON.stringify(plan, null, 2));
  el('legacy').onclick = () => download(oldBanyaPlan(p, level), '-분리전');
  el('import').onclick = () => el('json').click();
  el('json').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 1000000) throw Error('1MB 이하의 실내 도면 JSON을 선택하세요.');
      const data = JSON.parse(await file.text());
      change(validatePlan(data, p, level));
      flash('불러온 도면을 확인한 후 저장하세요.');
    } catch (err) {
      flash(err instanceof SyntaxError ? 'JSON 파일 형식이 올바르지 않습니다.' : err.message, true);
    }
  };
  el('reference').onclick = () => el('image').click();
  el('trace').onclick = () => {
    if (ref?.hidden) {
      ref.hidden = false;
      el('trace').classList.add('on');
      draw();
    }
    if (ref) toggle('image-settings');
    else el('image').click();
  };
  el('image').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      flash('PNG, JPG, WebP 이미지를 선택하세요.', true);
      return;
    }
    const img = new Image(),
      url = URL.createObjectURL(file);
    img.src = url;
    const scope = plan;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      flash('이미지를 열 수 없습니다.', true);
      return;
    }
    if (!dialog.open || plan !== scope) {
      URL.revokeObjectURL(url);
      return;
    }
    installImage(url);
  };
  function installImage(url, box) {
    removeImage();
    ref = { url, box, opacity: 0.65, scale: 1, x: 0, y: 0, turns: 0, angle: 0 };
    el('angle-label').value = '0°';
    for (const [id, v] of Object.entries({ opacity: 65, scale: 100, left: 0, top: 0, angle: 0 }))
      el(id).value = v;
    if (three) switchMode(false);
    el('image-settings').hidden = !!box;
    el('trace').classList.add('on');
    draw();
  }
  function scan() {
    if (drag) return;
    closeMenus();
    openScanner(buildings, p, level, plan, (building, floor, rooms, example, reference) => {
      const draft = rooms && validatePlan({ ...blank(building, floor), example, rooms }, building, floor);
      if (building !== p || level !== floor) {
        if (!allowLeave()) return false;
        load(building, floor);
      }
      if (draft) change(draft);
      installImage(URL.createObjectURL(reference.blob), reference.box);
      if (!draft) return true;
      flash(rooms.length + '개 공간을 배치했습니다. 공간을 눌러 유형과 호수를 확인하세요.');
      return true;
    });
  }
  el('scan').onclick = el('recognize').onclick = scan;
  function updateReference() {
    Object.assign(ref, {
      angle: Number(el('angle').value),
      opacity: el('opacity').value / 100,
      scale: el('scale').value / 100,
      x: (el('left').value * frame.w) / 100,
      y: (el('top').value * frame.h) / 100,
    });
    el('angle-label').value = ((ref.turns * 90 + ref.angle + 540) % 360) - 180 + '°';
    draw();
  }
  el('image-settings').oninput = updateReference;
  for (const [id, step] of [
    ['ref-left', -1],
    ['ref-right', 1],
  ]) {
    el(id).onclick = () => {
      ref.turns = (ref.turns + step + 4) % 4;
      updateReference();
    };
  }
  el('remove-image').onclick = () => {
    removeImage();
    draw();
  };
  el('hide-image').onclick = () => (el('image-settings').hidden = true);
  el('options').onclick = () => toggle('menu');
  el('extra').onclick = () => toggle('kinds');
  dialog.addEventListener('click', (e) => {
    if (e.target.closest('#ed-menu button')) el('menu').hidden = true;
    const t = e.target.closest('button[data-tool]');
    if (t) setTool(t.dataset.tool);
  });
  dialog.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#ed-extra,#ed-kinds,#ed-options,#ed-menu,#ed-image-settings,#ed-trace'))
      closeMenus();
  });
  function setTool(next) {
    tool = next;
    closeMenus();
    board.dataset.tool = next;
    board.style.cursor = next === 'pick' || next === 'pan' ? 'grab' : 'crosshair';
    dialog.querySelectorAll('[data-tool]').forEach((b) => {
      if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.dataset.tool === tool);
    });
    const more = other.includes(tool);
    el('extra').innerHTML =
      icon(more ? types[tool][1] : 'plus', 17) +
      '<span>' +
      (more ? types[tool][0] : '기타') +
      '</span>' +
      icon('chevron-down', 13);
    el('extra').setAttribute('aria-pressed', more);
    if (next === 'pick' || next === 'pan') el('notice').hidden = true;
    if (next !== 'pick' && next !== 'pan')
      flash(types[next][0] + ' 도구 · 빈 곳을 드래그해 크기를 정하세요.');
  }
  function fit() {
    if (three) {
      model.reset();
      return;
    }
    zoom = 1;
    offsetX = offsetY = 0;
    draw();
  }
  function coords() {
    const w = area.clientWidth,
      h = area.clientHeight;
    const pad = w < 580 ? 38 : 64;
    scale = zoom * Math.max(0.25, Math.min((w - pad * 1.65) / frame.w, (h - pad * 2.2) / frame.h));
    return [(w - frame.w * scale) / 2 + offsetX + 10, (h - frame.h * scale) / 2 + offsetY + 12];
  }
  function draw(invalid = false, reset = false) {
    if (three) {
      model.update(p, plan, index, reset);
      return;
    }
    const [x, y] = coords();
    el('zoom').textContent = Math.round(zoom * 100) + '%';
    el('paper').setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
    // A pointer gesture is only a preview until release, including during a pinch or cancel.
    const draft = drag?.preview ? { ...plan, rooms: plan.rooms.slice() } : plan;
    if (drag?.preview) draft.rooms[index] = drag.preview;
    el('paper').innerHTML = blueprint(frame, draft, index, scale, invalid, ref?.hidden ? null : ref);
  }
  function magnify(factor, x = area.clientWidth / 2, y = area.clientHeight / 2) {
    if (three) {
      model.magnify(factor);
      return;
    }
    const next = clamp(zoom * factor, 0.5, 14);
    offsetX += (x - area.clientWidth / 2 - 10 - offsetX) * (1 - next / zoom);
    offsetY += (y - area.clientHeight / 2 - 12 - offsetY) * (1 - next / zoom);
    zoom = next;
    draw();
  }
  el('out').onclick = () => magnify(1 / 1.25);
  el('in').onclick = () => magnify(1.25);
  el('fit').onclick = el('zoom').onclick = fit;
  board.onwheel = (e) => {
    e.preventDefault();
    const box = board.getBoundingClientRect();
    magnify(Math.exp(-e.deltaY * 0.0016), e.clientX - box.left, e.clientY - box.top);
  };
  function switchMode(show) {
    if (show && !model) model = preview3D(el('model'), choose);
    if (show && !model) {
      flash('3D 미리보기에는 WebGL 2가 필요합니다.', true);
      return;
    }
    three = show;
    setTool('pick');
    dialog.classList.toggle('show-model', three);
    board.hidden = three;
    board.style.display = three ? 'none' : 'block';
    el('model').hidden = !three;
    for (const id of ['2d', '3d']) el(id).setAttribute('aria-pressed', (id === '3d') === three);
    el('grid').textContent = three ? '드래그 회전 · 우클릭 이동' : '추정 치수 · 0.5 m 단위';
    if (!three) {
      zoom = 1;
      offsetX = offsetY = 0;
      model?.clear();
    }
    render(true);
  }
  el('2d').onclick = () => switchMode(false);
  el('3d').onclick = () => switchMode(true);
  function focusRoom(use3D) {
    const r = selected();
    if (!r) return;
    if (use3D !== three) switchMode(use3D);
    if (three) return model.focusRoom(index);
    fit();
    const station = stations(plan.key, r)[0];
    zoom = clamp(
      Math.min(area.clientWidth / (station ? 6 : r.w + 3), area.clientHeight / (r.h + 3)) / scale,
      1,
      14
    );
    coords();
    const shift = { dim: 1.42, bins: -2 }[feature(plan.key, r)] ?? 0;
    offsetX = (frame.w / 2 - (station ? station.x + station.w + shift : r.x + r.w / 2)) * scale;
    offsetY = (frame.h / 2 - r.y - r.h / 2) * scale;
    draw();
  }
  new ResizeObserver(() => {
    if (dialog.open && plan) {
      if (three) model.resize();
      else draw();
    }
  }).observe(area);

  function list() {
    el('count').textContent = plan.rooms.length;
    el('list').innerHTML = plan.rooms
      .map((r, i) => {
        const [, symbol, tone, bg] = types[r.kind];
        return `<button data-index="${i}" aria-pressed="${i === index}"><i style="background:${bg};color:${tone}">${icon(symbol, 16)}</i><span>${esc(labelOf(r))}</span>${icon('chevron-right', 14)}</button>`;
      })
      .join('');
  }
  el('list').onclick = (e) => {
    const btn = e.target.closest('[data-index]');
    if (!btn) return;
    choose(Number(btn.dataset.index));
    if (!three && selected()) {
      const r = selected(),
        [x, y] = coords();
      const a = x + (r.x + r.w / 2) * scale,
        b = y + (r.y + r.h / 2) * scale;
      if (a < 30 || b < 30 || a > area.clientWidth - 30 || b > area.clientHeight - 30) {
        offsetX += area.clientWidth / 2 - a;
        offsetY += area.clientHeight / 2 - b;
        draw();
      }
    }
    el('inspector').parentElement.scrollTop = 0;
  };
  function inspector() {
    const r = selected(),
      panel = el('inspector');
    if (!r) {
      const links = highlights(plan);
      if (links.length) {
        panel.innerHTML = `<div class="ed-section-title">주요 공간 둘러보기</div>
          <div class="ed-form ed-highlights">${links
            .map(
              ({ i, label, kind }) =>
                `<button data-detail="${i}">${icon(types[kind][1], 16)}${label}</button>`
            )
            .join('')}</div>
          <p>${
            level === 'B1'
              ? '두 계단의 위치와 사진 순서로 배치를 추정했습니다. 실제 거리와 기기 수는 다를 수 있습니다.'
              : '생활실을 선택하면 가구 배치를 비교하고 호실별 유형을 지정할 수 있습니다.'
          }</p>`;
        for (const button of panel.querySelectorAll('[data-detail]'))
          button.onclick = () => {
            choose(Number(button.dataset.detail));
            focusRoom(true);
            panel.parentElement.scrollTop = 0;
          };
        return;
      }
      panel.innerHTML = `<div class="ed-section-title">공간 편집</div>
        <p>${three ? '공간을 누르면 해당 공간의 속성을 확인할 수 있습니다.' : '도구에서 공간을 고르고 도면 위를 드래그하세요. 선택 도구로 위치를 옮기거나 모서리를 끌어 크기를 바꿀 수 있습니다.'}</p>
        ${plan.rooms.length ? '' : '<button id="ed-demo">' + icon('plan', 17) + '자연학관 3층 예시 열기</button>'}`;
      if (el('demo'))
        el('demo').onclick = () => {
          if (allowLeave())
            load(
              buildings.find((b) => b.id === 'c3'),
              '3F'
            );
        };
      return;
    }
    const lounge = r.kind === 'lounge';
    const note = roomNote(plan, r);
    const doorAllowed = !['hall', 'wall'].includes(r.kind) && !(lounge && r.open);
    const units = (key, title) =>
      `<label>${title}<select id="ed-${key}" data-prop="${key}">${opts(
        Array.from({ length: 7 }, (_, n) => [n, n + '대']),
        r[key] ?? 0
      )}</select></label>`;
    const num = (id, name, value, min = 0) =>
      `<label>${name}<span class="ed-number"><input id="ed-${id}" data-prop="${id}" aria-label="${name}" type="number" min="${min}" step="${r.kind === 'wall' ? 0.1 : 0.5}" value="${value}"><small>m</small></span></label>`;
    panel.innerHTML = `<div class="ed-section-title">${p.id === 'c28' ? `<button id="ed-overview">${icon('chevron-left', 16)}${level} 전체 보기</button>` : '공간 속성'}<div>${button('duplicate', 'copy', '공간 복제')}${button('delete', 'trash-2', '공간 삭제')}</div></div>
      <div class="ed-form">
        <button id="ed-lounge-plan">${icon('plan', 16)}2D 확대</button>
        <button id="ed-lounge-model">${icon('box', 16)}3D 확대</button>
        ${
          r.kind === 'dorm'
            ? `<label class="ed-wide">생활실 유형<select id="ed-layout" data-prop="layout">
          ${opts([['', '미지정 · 2인실 예시'], ...Object.entries(layouts)], r.layout || '')}
        </select></label>`
            : ''
        }
        ${note ? `<small class="ed-wide">${esc(note)}</small>` : ''}
        <label>공간 유형<select id="ed-kind" data-prop="kind">${opts(
          Object.entries(types).map(([id, [title]]) => [id, title]),
          r.kind
        )}</select></label>
        <label>호수<input id="ed-no" maxlength="14" placeholder="예: 305" value="${esc(r.no)}"></label>
        <label class="ed-wide">공간 이름<input id="ed-name" maxlength="36" placeholder="공간 이름" value="${esc(r.name)}"></label>
        ${
          lounge
            ? `
          <label class="ed-wide">휴게실 구조<select id="ed-open" data-prop="open">
            ${opts(
              [
                ['open', '개방형 · 복도와 연결'],
                ['closed', '독립형 · 벽 있음'],
              ],
              r.open ? 'open' : 'closed'
            )}
          </select></label>
          ${units('fridges', '음료 냉장고')}${units('microwaves', '전자레인지')}`
            : ''
        }
        ${num('w', '가로', r.w, r.kind === 'wall' ? 0.2 : 1)}${num('h', '세로', r.h, r.kind === 'wall' ? 0.2 : 1)}
        ${num('x', '왼쪽 위치', r.x)}${num('y', '위쪽 위치', r.y)}
        ${
          doorAllowed
            ? `<label>출입문<select id="ed-door" data-prop="door">${opts(Object.entries(sides), r.door)}</select></label>
        <label>문 위치<input aria-label="문 위치" type="range" id="ed-at" min="5" max="95" step="5" value="${r.at}" ${r.door === 'none' ? 'disabled' : ''}></label>`
            : ''
        }
      </div>`;
    el('delete').onclick = remove;
    el('duplicate').onclick = copy;
    if (el('overview'))
      el('overview').onclick = () => {
        choose(-1);
        fit();
      };
    el('lounge-plan').onclick = () => focusRoom(false);
    el('lounge-model').onclick = () => focusRoom(true);
    panel.querySelectorAll('[data-prop]').forEach(
      (input) =>
        (input.onchange = () => {
          const r = selected(),
            before = snapshot(),
            prop = input.dataset.prop;
          const numeric = input.type === 'number';
          const value = numeric ? input.valueAsNumber : input.value;
          let next = { ...r, [prop]: value };
          if (prop === 'layout' && !value) delete next.layout;
          const resize = prop === 'w' || prop === 'h';
          if (numeric && Number.isFinite(value) && (!resize || value >= Number(input.min))) {
            const delta = value - r[prop];
            const horizontal = prop === 'x' || prop === 'w';
            const limited = limitEdit(
              r,
              horizontal ? delta : 0,
              horizontal ? 0 : delta,
              frame.poly,
              resize ? { right: true, bottom: true } : null
            );
            if (Math.abs(limited[prop] - value) > 1e-8) next = limited;
          }
          if (prop === 'kind') {
            if (r.name === types[r.kind][0]) next.name = types[next.kind][0];
            if (['wall', 'hall'].includes(next.kind)) next.door = 'none';
            delete next.open;
            delete next.fridges;
            delete next.microwaves;
            delete next.layout;
          }
          if (['open', 'fridges', 'microwaves'].includes(prop)) {
            next.open = prop === 'open' ? value === 'open' : !!r.open;
            next.fridges = Number(next.fridges ?? 0);
            next.microwaves = Number(next.microwaves ?? 0);
            if (next.open) next.door = 'none';
          }
          const issue = problem(next, frame.poly, plan.rooms, index);
          if (issue) {
            flash(issue, true);
            input.value = r[prop];
            return;
          }
          if (numeric && Math.abs(next[prop] - value) > 1e-8) flash('건물 윤곽에 맞춰 조정했습니다.');
          plan.rooms[index] = next;
          commit(before);
        })
    );
    for (const key of ['no', 'name', 'at']) {
      const input = el(key);
      if (!input) continue;
      let before;
      input.oninput = () => {
        const first = !before;
        before ??= snapshot();
        r[key] = key === 'at' ? Number(input.value) : input.value;
        if (first && before.json !== serialize()) {
          undo.push(before);
          if (undo.length > 70) undo.shift();
        }
        redo.length = 0;
        status();
        list();
        draw();
      };
      input.onblur = () => {
        before = null;
      };
    }
  }
  function render(first = false) {
    status();
    list();
    inspector();
    draw(false, first);
  }
  function choose(next) {
    index = next;
    setTool('pick');
    render();
  }
  function remove() {
    if (!selected()) return;
    const before = snapshot();
    plan.rooms.splice(index, 1);
    index = -1;
    commit(before);
  }
  function copy() {
    if (!selected()) return;
    if (plan.rooms.length >= 300) {
      flash('층마다 공간을 300개까지 추가할 수 있습니다.', true);
      return;
    }
    const r = selected(),
      before = snapshot();
    const next = { ...r, no: '', name: (r.name + ' 복사본').slice(0, 36) };
    let best = Infinity,
      candidate;
    for (let y = 0; y <= frame.h - r.h; y += 0.5)
      for (let x = 0; x <= frame.w - r.w; x += 0.5) {
        const dist = (x - r.x) ** 2 + (y - r.y) ** 2;
        if (dist < 0.25 || dist >= best) continue;
        next.x = x;
        next.y = y;
        if (!problem(next, frame.poly, plan.rooms)) {
          best = dist;
          candidate = { ...next };
        }
      }
    if (!candidate) {
      flash('같은 크기의 빈 공간이 부족합니다.', true);
      return;
    }
    index = plan.rooms.push(candidate) - 1;
    commit(before);
  }
  function local(e) {
    const rect = area.getBoundingClientRect(),
      [x, y] = coords();
    return [(e.clientX - rect.left - x) / scale, (e.clientY - rect.top - y) / scale];
  }
  function corner(x, y) {
    const r = selected();
    if (!r) return;
    const radius = matchMedia('(pointer:coarse)').matches ? 16 : 9;
    const right = x > r.x + r.w / 2,
      bottom = y > r.y + r.h / 2;
    if (Math.hypot(x - r.x - (right ? r.w : 0), y - r.y - (bottom ? r.h : 0)) * scale <= radius)
      return { right, bottom };
  }
  function at(x, y) {
    return plan.rooms.findLastIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }
  const touches = new Map();
  let multi;
  function gesture() {
    const [[x, y], [u, v]] = touches.values(),
      rect = area.getBoundingClientRect();
    return { x: (x + u) / 2 - rect.left, y: (y + v) / 2 - rect.top, d: Math.hypot(x - u, y - v) };
  }
  function cancelDrag() {
    if (!drag) return;
    if (drag.before) {
      plan = JSON.parse(drag.before.json);
      index = drag.before.index;
    }
    drag = null;
    render();
  }
  board.onpointerdown = (e) => {
    if (e.button > 1) return;
    board.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size > 1) {
      cancelDrag();
      multi = gesture();
      return;
    }
    const [a, b] = local(e);
    const before = snapshot(),
      base = { id: e.pointerId, px: e.clientX, py: e.clientY, a, b, before };
    const handle = tool === 'pick' && corner(a, b);
    if (tool === 'pan' || e.button === 1 || e.shiftKey) {
      drag = { ...base, mode: 'pan', ox: offsetX, oy: offsetY };
      return;
    }
    if (tool !== 'pick') {
      if (plan.rooms.length >= 300) {
        flash('층마다 공간을 300개까지 추가할 수 있습니다.', true);
        return;
      }
      const anchor = drawingStart(a, b, frame.poly);
      if (!anchor) {
        flash('건물 윤곽 안에서 그리기를 시작하세요.', true);
        return;
      }
      index = plan.rooms.length;
      drag = { ...base, mode: 'add', anchor, kind: tool };
    } else {
      if (!handle) index = at(a, b);
      if (index < 0) {
        drag = { ...base, mode: 'pan', ox: offsetX, oy: offsetY };
        render();
        return;
      }
      drag = { ...base, mode: handle ? 'resize' : 'move', handle, r: { ...selected() } };
      render();
    }
  };
  function movePointer(e) {
    if (!touches.has(e.pointerId)) {
      if (tool === 'pick') {
        const [x, y] = local(e),
          grip = corner(x, y);
        board.style.cursor = grip
          ? grip.right === grip.bottom
            ? 'nwse-resize'
            : 'nesw-resize'
          : at(x, y) >= 0
            ? 'move'
            : 'grab';
      } else board.style.cursor = tool === 'pan' ? 'grab' : 'crosshair';
      return;
    }
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2 && multi) {
      const g = gesture();
      offsetX += g.x - multi.x;
      offsetY += g.y - multi.y;
      magnify(g.d / (multi.d || 1), g.x, g.y);
      multi = g;
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const { mode, r, a, b, handle, px, py } = drag;
    if (mode === 'pan') {
      offsetX = drag.ox + e.clientX - px;
      offsetY = drag.oy + e.clientY - py;
      draw();
      return;
    }
    if (!drag.moved && Math.hypot(e.clientX - px, e.clientY - py) < 3) return;
    drag.moved = true;
    const [u, v] = local(e);
    let next;
    if (mode === 'add') {
      next = drawInside(drag.kind, drag.anchor, u, v, frame.poly);
    } else if (mode === 'move') {
      const prev = drag.preview ?? r;
      next = limitEdit(prev, grid(r.x + u - a - prev.x), grid(r.y + v - b - prev.y), frame.poly);
    } else {
      next = limitEdit(r, grid(u - a), grid(v - b), frame.poly, handle);
    }
    drag.preview = next;
    drag.issue = next ? problem(next, frame.poly, plan.rooms, index) : '윤곽 안쪽으로 더 크게 그려 주세요.';
    draw(!!drag.issue);
  }
  board.onpointermove = movePointer;
  board.onpointerup = (e) => {
    if (drag?.id === e.pointerId) movePointer(e);
    touches.delete(e.pointerId);
    multi = null;
    if (!drag || drag.id !== e.pointerId) return;
    const { mode, before, moved } = drag;
    if (mode === 'add' && !moved) {
      drag.preview = tapInside(drag.kind, drag.anchor, frame.poly);
      drag.issue = drag.preview
        ? problem(drag.preview, frame.poly, plan.rooms, index)
        : '이 위치에는 기본 크기가 맞지 않아요. 드래그해서 그려 주세요.';
    }
    if (drag.issue) {
      flash(drag.issue, true);
      cancelDrag();
      return;
    }
    if (drag.preview) plan.rooms[index] = drag.preview;
    drag = null;
    if (mode === 'add') setTool('pick');
    if (mode !== 'pan') commit(before);
  };
  board.onpointercancel = (e) => {
    touches.delete(e.pointerId);
    multi = null;
    cancelDrag();
  };
  dialog.onkeydown = (e) => {
    if (e.isComposing) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
      return;
    }
    if (e.target.matches('input,select') || drag) return;
    if (ctrl && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      if (e.shiftKey || e.key.toLowerCase() === 'y') restore(redo, undo);
      else restore(undo, redo);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      remove();
    } else if (ctrl && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      copy();
    } else if (selected() && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const before = snapshot(),
        next = { ...selected() };
      next.x += e.key === 'ArrowRight' ? 0.5 : e.key === 'ArrowLeft' ? -0.5 : 0;
      next.y += e.key === 'ArrowDown' ? 0.5 : e.key === 'ArrowUp' ? -0.5 : 0;
      const issue = problem(next, frame.poly, plan.rooms, index);
      if (issue) flash(issue, true);
      else {
        plan.rooms[index] = next;
        commit(before);
      }
    }
  };
  return {
    scan,
    openDetail(building, floor, id) {
      const data = getPlan(building, floor);
      const i =
        data?.rooms.findIndex((r) => r.kind === id || r.no === id || feature(data.key, r) === id) ?? -1;
      dialog.showModal();
      load(building, floor, i);
      if (i >= 0) focusRoom(true);
    },
    open(building, floor, roomIndex) {
      if (!building?.levels) building = buildings.find((b) => b.id === 'c3');
      if (!levels(building).includes(floor)) floor = initial(building);
      dialog.showModal();
      load(building, floor, roomIndex);
    },
  };
}
