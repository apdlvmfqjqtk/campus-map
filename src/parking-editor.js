import { icon } from './icons.js';

const colors = { accessible: '#235dc1', charging: '#007f57', fast: '#007f57' };
const names = { accessible: '장애인전용', charging: '전기차 충전', fast: '급속 충전' };

// Use the exact same surviving polygons as the map. A click in an aisle,
// entrance or planting bed cannot create a new parking space.
export function editParking(campus, spaces, onSave, initial) {
  const dialog = document.createElement('dialog');
  dialog.id = 'bay-editor';
  dialog.setAttribute('aria-labelledby', 'bay-title');
  const draft = { ...campus.parkingMarks };
  const lots = campus.parking.filter((lot) => spaces.some((s) => s.lot === lot));
  dialog.innerHTML = `
    <div class="dialog-head"><h2 id="bay-title">주차면 직접 표시</h2>
      <button id="bay-close" aria-label="저장하지 않고 닫기">${icon('x')}</button></div>
    <p>주차장을 고른 뒤 실제로 확인한 칸을 누르세요. 같은 칸을 다시 누르면 내 표시가 지워집니다.</p>
    <select id="bay-lot" aria-label="주차장">${lots.map((lot,i) => `<option value="${i}">${lot.name}${lot.name === '경상학관 서쪽' ? ' · 인문학관 안뜰' : ''}</option>`).join('')}</select>
    <div class="bay-tools">
      <button data-kind="accessible" aria-pressed="true">${icon('accessible',18)}장애인전용</button>
      <button data-kind="charging" aria-pressed="false">${icon('charging',18)}전기차 충전</button>
    </div>
    <div class="bay-key"><span>↑ 북쪽 · 흰색 테두리는 기존 표시</span><button id="bay-zoom" aria-pressed="false">확대</button></div>
    <div id="bay-plan"></div>
    <p id="bay-status" role="status"></p>
    <p>직접 표시한 내용은 이 브라우저에만 저장됩니다.</p>
    <div class="bay-tools"><button class="secondary" id="bay-cancel">취소</button>
      <button class="primary" id="bay-save">저장</button></div>`;
  document.body.append(dialog);
  const $ = (id) => dialog.querySelector('#bay-' + id);
  const picker = $('lot'), plan = $('plan'), status = $('status');
  let kind = 'accessible', zoom = false;
  const initialBay = spaces.find((s) => s.key === initial);
  picker.value = Math.max(0, lots.indexOf(initialBay?.lot));
  const report = () => {
    status.textContent = '내 표시 ' + spaces.filter((s) => draft[s.key] && (!s.designation || s.manual)).length + '면';
  };
  function draw() {
    const lot = lots[Number(picker.value)];
    const bounds = [0,1].map((i) => lot.outline.map((p) => p[i]));
    const [x,z] = bounds.map((a) => Math.min(...a) - 0.7);
    const [w,h] = bounds.map((a) => Math.max(...a) - Math.min(...a) + 1.4);
    const bays = spaces.filter((s) => s.lot === lot);
    plan.innerHTML = `<svg viewBox="${x} ${z} ${w} ${h}" aria-label="${lot.name} 주차면" xmlns="http://www.w3.org/2000/svg">
      <polygon points="${lot.outline.join(' ')}" fill="#64727c"/>
      ${bays.map((s) => `<g><polygon points="${s.outline.join(' ')}" stroke-width=".09"/>
        <text x="${s.center[0]}" y="${s.center[1]}" text-anchor="middle" dominant-baseline="central" font-size=".65" font-weight="700" pointer-events="none"></text></g>`).join('')}
    </svg>`;
    if (zoom) Object.assign(plan.firstChild.style, { width: w * 27 + 'px', height: h * 27 + 'px', maxHeight: 'none' });
    plan.querySelectorAll('g').forEach((g, i) => {
      const s = bays[i], fixed = s.designation && !s.manual;
      const label = (i + 1) + '번 칸';
      function paint() {
        const type = fixed ? s.designation : draft[s.key];
        g.firstChild.setAttribute('fill', colors[type] || '#e3e9ec');
        g.firstChild.setAttribute('stroke', fixed ? 'white' : '#64727c');
        g.lastChild.setAttribute('fill', type ? 'white' : '#243238');
        g.lastChild.textContent = fixed ? (type === 'accessible' ? '♿' : 'EV') : i + 1;
        g.setAttribute('aria-label', label + ' ' + (names[type] || '일반') + (fixed ? ' 기존 표시' : ''));
        g.setAttribute('aria-pressed', !!type);
      }
      paint();
      g.setAttribute('role','button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-disabled', !!fixed);
      const toggle = () => {
        if (fixed) {
          status.textContent = label + '은 거리뷰에서 확인한 ' + names[s.designation] + ' 구역입니다.';
          return;
        }
        if (draft[s.key] === kind) delete draft[s.key];
        else draft[s.key] = kind;
        paint();
        report();
        status.textContent += ' · ' + label + ' ' + (names[draft[s.key]] || '표시 해제');
      };
      g.onclick = toggle;
      g.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      };
    });
    report();
  }
  picker.onchange = draw;
  for (const btn of dialog.querySelectorAll('[data-kind]')) btn.onclick = () => {
    kind = btn.dataset.kind;
    for (const other of dialog.querySelectorAll('[data-kind]')) other.setAttribute('aria-pressed', other === btn);
  };
  $('zoom').onclick = () => {
    zoom = !zoom;
    $('zoom').setAttribute('aria-pressed', zoom);
    $('zoom').textContent = zoom ? '전체 보기' : '확대';
    draw();
  };
  $('cancel').onclick = $('close').onclick = () => dialog.close();
  $('save').onclick = () => {
    dialog.close();
    onSave(draft);
  };
  dialog.onclose = () => dialog.remove();
  draw();
  dialog.showModal();
}
