import { icon } from './icons.js';
import { types, levels, frameOf, getPlan, keyOf, defaultPlan } from './indoor.js';
import { residenceFloor, matchBongso, signCorners } from './bongso.js';
import { detect, mainWing, placeSpaces } from './plan-scan.js';
import {
  readPhoto,
  samplePhoto,
  pixels,
  straighten,
  rotate,
  underlay,
  corners,
  validCorners,
} from './scan-photo.js';

const colors = { classroom: '#2763cf', hall: '#007d60', stairs: '#b75908' };
const ui = `
  <div class="scan-header">
    <h2>${icon('scan', 22)} 피난안내도 인식</h2>
    <button id="scan-close" aria-label="닫기">${icon('x')}</button>
  </div>
  <div class="scan-target">
    ${icon('building-2', 17)}
    <select id="scan-place" aria-label="도면을 만들 건물"></select>
    <select id="scan-level" aria-label="도면을 만들 층"></select>
    <span id="scan-demo-tag" hidden>가상 예시</span>
  </div>
  <input type="file" id="scan-file" hidden accept="image/jpeg,image/png,image/webp">
  <div id="scan-start">
    <button id="scan-choose">
      ${icon('image-up', 34)}<strong>피난안내도 사진 선택</strong>
      <span>여기로 끌어 놓거나 눌러서 사진을 여세요</span>
      <small>JPG · PNG · WebP  /  최대 25 MB</small>
    </button>
    <p>한 층의 도면이 화면에 꽉 차도록 정면에서 찍어 주세요. 벽과 계단 선이 선명할수록 인식이 잘 됩니다.</p>
    <button id="scan-demo">${icon('plan', 17)} 예시 사진으로 체험하기</button>
  </div>
  <div id="scan-work" hidden>
    <div class="scan-photo">
      <div class="scan-tools">
        <button id="scan-result">인식 결과</button>
        <button id="scan-original">사진만</button>
        <button id="scan-crop">${icon('scan', 16)} 영역 보정</button>
        <button id="scan-turn" title="오른쪽으로 90도 회전" aria-label="오른쪽으로 90도 회전">${icon('rotate-cw', 16)}</button>
        <button id="scan-other">사진 변경</button>
      </div>
      <div id="scan-stage">
        <canvas id="scan-preview" aria-label="인식한 공간과 도면 사진"></canvas>
        <svg id="scan-overlay" xmlns="http://www.w3.org/2000/svg" aria-label="인식한 공간 선택"></svg>
      </div>
      <div id="scan-crop-help" hidden>
        <p>점을 도면의 네 모서리 바깥쪽에 맞추세요. 제목과 범례는 빼고 벽선은 포함하세요.</p>
        <button id="scan-reset">초기화</button><button id="scan-rescan" class="scan-action">다시 인식</button>
      </div>
    </div>
    <aside>
      <strong id="scan-count"></strong>
      <div id="scan-legend"></div>
      <div id="scan-fix">
        <label>공간 선택<select id="scan-room"></select></label>
        <label>유형 수정<select id="scan-kind"></select></label>
      </div>
      <p id="scan-tip"></p>
      <div class="scan-settings">
        <label>벽선 감도<select id="scan-sensitivity">
          <option value="0">낮음</option><option value="1" selected>보통</option><option value="2">높음</option>
        </select></label>
        <label>건물에 맞춤<select id="scan-fit">
          <option value="auto">자동</option><option value="full">전체 윤곽</option><option value="wing">넓은 직사각형</option>
        </select></label>
      </div>
      <p id="scan-fit-info"></p>
    </aside>
  </div>
  <div id="scan-status" role="status" hidden></div>
  <div class="scan-footer">
    <p id="scan-note">사진은 이 기기에서만 분석하며 서버에 보내지 않습니다.</p>
    <button id="scan-cancel">취소</button>
    <button id="scan-trace" hidden>배경으로 열기</button>
    <button class="scan-action" id="scan-apply" hidden>${icon('check', 17)} 초안 적용</button>
  </div>`;

export function openScanner(buildings, current, floor, plan, apply) {
  const dialog = document.createElement('dialog');
  dialog.id = 'plan-scanner';
  dialog.setAttribute('aria-label', '피난안내도 인식');
  dialog.innerHTML = ui;
  document.body.append(dialog);
  const el = (id) => dialog.querySelector('#scan-' + id);
  const overlay = el('overlay'),
    preview = el('preview');
  let p = current,
    frame,
    wing,
    source,
    photo,
    points,
    layout,
    detected = [],
    registered,
    spaces = [],
    selected = 0;
  let demo = false,
    mode = 'result',
    job = 0,
    dragging = null,
    busy = false,
    revised = false;
  const included = () => layout.rooms.filter((r) => !spaces[r.id].excluded);
  const active = () => spaces[selected];
  const canApply = () => !busy && mode !== 'crop' && !!layout && included().length > 0;
  function status(message = '', pending = false) {
    busy = pending;
    el('status').textContent = message;
    el('status').hidden = !message;
    el('status').classList.toggle('busy', pending);
    el('apply').disabled = !canApply();
    for (const input of dialog.querySelectorAll('button,select')) {
      if (!['scan-close', 'scan-cancel', 'scan-apply'].includes(input.id)) input.disabled = pending;
    }
  }

  function target(level) {
    frame = frameOf(p);
    wing = mainWing(frame);
    el('level').replaceChildren(...levels(p).map((l) => new Option(l, l)));
    el('level').value = levels(p).includes(level) ? level : '1F';
    if (photo) update();
  }
  for (const b of buildings) el('place').add(new Option(b.name, b.id));
  el('place').value = p.id;
  el('place').onchange = () => {
    p = buildings.find((b) => b.id === el('place').value);
    target(el('level').value);
  };
  el('level').onchange = () => {
    if (photo) update();
  };
  target(floor);
  for (const [k, [name]] of Object.entries(types)) el('kind').add(new Option(name, k));
  el('kind').add(new Option('적용에서 제외', 'skip'));
  el('kind').onchange = () => {
    const s = active(),
      kind = el('kind').value;
    revised = true;
    s.excluded = kind === 'skip';
    if (!s.excluded) {
      s.kind = kind;
      s.edited = true;
    }
    update();
  };
  el('room').onchange = () => choose(Number(el('room').value));
  el('fit').onchange = update;

  function choose(i) {
    selected = i;
    el('room').value = String(i);
    el('kind').value = active().excluded ? 'skip' : active().kind;
    show('result');
  }
  function update() {
    const level = el('level').value;
    const fit = el('fit').value;
    const matched = registered && residenceFloor(keyOf(p, level)) && fit === 'auto';
    const visible = matched ? registered : detected;
    if (spaces !== visible) selected = 0;
    spaces = visible;
    if (matched) {
      // Keep the printed labels separate from any unsaved or locally saved edits.
      const base = defaultPlan(p, level);
      const rooms = base.rooms.map((r, id) => {
        const { kind } = spaces[id];
        spaces[id].no = r.no;
        return { ...r, id, kind, name: kind === r.kind ? r.name : types[kind][0] };
      });
      layout = { rooms, regions: spaces, box: { x: 0, y: 0, w: frame.w, h: frame.h }, sx: 0.05, sy: 0.05 };
    } else {
      for (const r of spaces) {
        if (!r.edited && ['classroom', 'dorm'].includes(r.kind))
          r.kind = p.type === 'dorm' && !demo ? 'dorm' : 'classroom';
      }
      layout = placeSpaces(spaces, frame, wing, fit);
    }
    const rooms = included(),
      skipped = spaces.length - layout.rooms.length;
    el('count').textContent = rooms.length + '개 공간 적용 가능';
    const kinds = [...new Set(rooms.map((r) => r.kind))];
    el('legend').innerHTML = kinds
      .map(
        (k) =>
          `<span><i style="background:${colors[k] || types[k][2]}"></i>${types[k][0]} <b>${rooms.filter((r) => r.kind === k).length}</b></span>`
      )
      .join('');
    el('fix').hidden = !spaces.length;
    el('room').replaceChildren(
      ...spaces.map(
        (s, i) =>
          new Option((s.no ? s.no + '호' : i + 1) + ' · ' + (s.excluded ? '제외' : types[s.kind][0]), i)
      )
    );
    if (spaces.length) {
      el('room').value = String(selected);
      el('kind').value = active().excluded ? 'skip' : active().kind;
    }
    el('tip').textContent = spaces.length
      ? matched
        ? '두 복도와 방 배열이 등록된 안내도와 맞아 호수와 시설명을 불러왔습니다. 사진과 대조해 수정하세요.'
        : '일반 방은 ' +
          (p.type === 'dorm' && !demo ? '사생실' : '강의실') +
          '로 가정합니다. 공간을 눌러 유형을 고치거나 제외하세요. 호수와 크기는 적용 후 수정할 수 있습니다.'
      : '닫힌 공간을 찾지 못했습니다. 영역 보정으로 도면만 남기거나 벽선 감도를 바꿔 보세요.';
    el('fit-info').textContent = matched
      ? '봉소학사 2·3층 안내도와 공통 구조를 기준으로 ' + level + ' 호수를 표시합니다.'
      : spaces.length
        ? (layout.box === wing ? '건물 안쪽의 넓은 직사각형' : '건물 전체 크기') +
          '에 맞췄습니다.' +
          (skipped ? ' 윤곽 또는 크기 조건에 맞지 않는 ' + skipped + '개는 적용되지 않습니다.' : '')
        : '';
    const existing = (p === current && level === floor ? plan : getPlan(p, level))?.rooms.length;
    el('trace').hidden = rooms.length > 0 || mode === 'crop';
    el('note').textContent = rooms.length
      ? (existing ? '적용하면 이 층의 ' + existing + '개 공간을 교체합니다. ' : '') +
        '편집기에서 되돌릴 수 있으며 저장은 별도입니다.'
      : '사진을 배경으로 열어 직접 그릴 수도 있습니다. 기존 공간은 유지됩니다.';
    el('apply').disabled = !canApply();
    drawOverlay();
  }
  function drawOverlay() {
    const w = preview.width,
      h = preview.height;
    overlay.setAttribute('viewBox', `0 0 ${w} ${h}`);
    if (mode === 'original') {
      overlay.replaceChildren();
      return;
    }
    if (mode === 'crop') {
      const radius = 11 * Math.max(w / overlay.clientWidth, h / overlay.clientHeight);
      overlay.innerHTML =
        `<path d="M0 0H${w}V${h}H0Z M${points.join('L')}Z" fill-rule="evenodd" fill="#10273788"/>
        <polygon points="${points.join(' ')}" fill="none" stroke="#00b383" stroke-width="${radius / 4}"/>` +
        points
          .map(
            ([x, y], i) =>
              `<circle data-edge="${i}" cx="${x}" cy="${y}" r="${radius}" stroke="#007e59" stroke-width="${radius / 3}" fill="white"/>`
          )
          .join('');
      return;
    }
    const valid = new Set(layout.rooms.map((r) => r.id));
    const unit = Math.max(w, h) / 1000;
    overlay.innerHTML = spaces
      .map(({ x, y, w, h, kind, excluded }, i) => {
        const off = excluded || !valid.has(i),
          color = off ? '#697178' : colors[kind] || types[kind][2];
        const on = selected === i,
          size = Math.min(17 * unit, h * 0.37, w * 0.27);
        const label = off ? '제외' : spaces[i].no || types[kind][0];
        const len = (label.length + 1) * size;
        return `<g data-room="${i}" transform="translate(${x} ${y})">
        <rect width="${w}" height="${h}" fill="${color}" fill-opacity="${off ? 0.05 : on ? 0.29 : 0.16}" stroke="${color}" stroke-width="${(on ? 5 : 2) * unit}" ${off ? 'stroke-dasharray="7 5"' : ''}/>
        <g transform="translate(${w / 2} ${h / 2})">
          <rect x="${-len / 2}" y="${-size * 0.84}" width="${len}" height="${size * 1.68}" rx="${size * 0.4}" fill="${color}"/>
          <text font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="white">${label}</text>
        </g></g>`;
      })
      .join('');
  }
  function show(next) {
    mode = next;
    const crop = mode === 'crop';
    el('crop-help').hidden = !crop;
    el('trace').hidden = crop || included().length > 0;
    dialog.querySelector('aside').inert = crop;
    dialog.classList.toggle('cropping', crop);
    for (const tab of ['result', 'original', 'crop']) el(tab).setAttribute('aria-pressed', tab === mode);
    const c = crop ? source : photo;
    preview.width = c.width;
    preview.height = c.height;
    preview.getContext('2d').drawImage(c, 0, 0);
    el('apply').disabled = !canApply();
    drawOverlay();
  }
  for (const name of ['result', 'original', 'crop']) el(name).onclick = () => show(name);
  el('reset').onclick = () => {
    points = corners(source);
    drawOverlay();
  };
  overlay.onclick = (e) => {
    const g = e.target.closest('[data-room]');
    if (!busy && g) choose(Number(g.dataset.room));
  };
  overlay.onpointerdown = (e) => {
    if (busy || mode !== 'crop' || !e.target.hasAttribute('data-edge')) return;
    dragging = { id: e.pointerId, corner: Number(e.target.dataset.edge) };
    overlay.setPointerCapture(e.pointerId);
  };
  overlay.onpointermove = (e) => {
    if (dragging?.id !== e.pointerId) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(overlay.getScreenCTM().inverse());
    const next = points.slice();
    next[dragging.corner] = [
      Math.min(source.width, Math.max(0, p.x)),
      Math.min(source.height, Math.max(0, p.y)),
    ];
    if (validCorners(next)) {
      points = next;
      drawOverlay();
    }
  };
  overlay.onlostpointercapture = () => {
    dragging = null;
  };
  const observer = new ResizeObserver(() => {
    if (mode === 'crop') drawOverlay();
  });
  observer.observe(overlay);

  // Let the busy message paint before starting CPU work. A closed dialog or a
  // newer file cancels any outstanding decode without touching the editor.
  async function scan(load, example = demo, keepCorners = false) {
    if (
      revised &&
      !confirm('다시 인식하면 미리보기에서 수정한 유형과 제외 표시가 초기화됩니다. 계속할까요?')
    ) {
      el('sensitivity').value = el('sensitivity').dataset.applied;
      return;
    }
    const id = ++job;
    status('도면에서 벽과 공간을 찾고 있습니다…', true);
    try {
      const input = await load();
      await new Promise((resolve) => setTimeout(resolve, 30));
      if (job !== id) return;
      let handles = keepCorners ? points : corners(input);
      let image = straighten(input, handles);
      const sensitivity = Number(el('sensitivity').value);
      let next = detect(pixels(image), sensitivity);
      let match = !example && matchBongso(next, keepCorners);
      if (!match && !keepCorners && !example && residenceFloor(keyOf(p, el('level').value))) {
        const crop = signCorners(pixels(input));
        if (validCorners(crop)) {
          const corrected = straighten(input, crop);
          const candidates = detect(pixels(corrected), sensitivity);
          match = matchBongso(candidates, true);
          if (match) {
            handles = crop;
            image = corrected;
            next = candidates;
          }
        }
      }
      source = input;
      points = handles;
      photo = image;
      detected = next;
      registered = match;
      selected = 0;
      demo = example;
      revised = false;
      el('sensitivity').dataset.applied = el('sensitivity').value;
      el('demo-tag').hidden = !demo;
      el('start').hidden = true;
      el('work').hidden = el('apply').hidden = false;
      dialog.classList.add('has-photo');
      update();
      show('result');
      status();
    } catch (e) {
      if (job === id) status(e.message || '인식에 실패했습니다. 사진을 바꿔 보세요.');
    }
  }
  const upload = (file) => {
    if (file) scan(() => readPhoto(file), false);
  };
  el('file').onchange = (e) => {
    upload(e.target.files[0]);
    e.target.value = '';
  };
  el('choose').onclick = el('other').onclick = () => el('file').click();
  dialog.ondragover = (e) => e.preventDefault();
  dialog.ondrop = (e) => {
    e.preventDefault();
    if (!busy) upload(e.dataTransfer.files[0]);
  };
  dialog.onpaste = (e) => {
    if (!busy) upload(e.clipboardData.files[0]);
  };
  el('demo').onclick = () => scan(samplePhoto, true);
  el('turn').onclick = () => scan(() => rotate(source, 90));
  el('rescan').onclick = () => scan(() => source, demo, true);
  el('sensitivity').onchange = () => scan(() => source, demo, true);
  el('close').onclick = el('cancel').onclick = () => dialog.close();
  dialog.onclose = () => {
    job++;
    observer.disconnect();
    dialog.remove();
  };
  el('trace').onclick = () => {
    status('사진을 준비하고 있습니다…', true);
    photo.toBlob((blob) => {
      if (!dialog.open) return;
      if (!blob) return status('사진을 열 수 없습니다.');
      if (apply(p, el('level').value, null, demo, { blob })) dialog.close();
      else status();
    });
  };
  el('apply').onclick = async () => {
    if (!canApply()) return;
    status('편집기에 도면을 준비하고 있습니다…', true);
    try {
      const reference = await underlay(photo, layout);
      if (!dialog.open) return;
      if (apply(p, el('level').value, included(), demo, reference)) dialog.close();
      else status();
    } catch (err) {
      status(err.message);
    }
  };
  dialog.showModal();
}
