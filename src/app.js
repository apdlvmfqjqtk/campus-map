import { nonsan, daejeon, categories, findFacility } from './campus.js';
import { network } from './paths.js';
import { createView } from './view.js';
import { frontViews } from './landmarks.js';
import { icon } from './icons.js';
import { getPlan, searchIndoor, levels, storedPlan } from './indoor.js';
import { createStudio } from './studio.js';
import { escapeText } from './blueprint.js';
import { loadEntries, entryText, createEntryEditor } from './entrances.js';
import { setupWalkReview } from './walk-review.js';
import { editParking } from './parking-editor.js';

const $ = (s) => document.querySelector(s);
const assets = JSON.parse($('#assets')?.textContent || '{}');
const file = (path) => assets[path] || './' + path;
const photo = (p) => file('photos/' + p.id + '.webp');
const mobile = matchMedia('(max-width:760px)');
const query = $('#query'),
  content = $('#content'),
  subhead = $('#subhead'),
  category = $('#category');
const storage = {
  read(key, defaultValue) {
    try {
      return JSON.parse(localStorage.getItem('kyu-' + key)) ?? defaultValue;
    } catch {
      return defaultValue;
    }
  },
  write(key, val) {
    try {
      localStorage.setItem('kyu-' + key, JSON.stringify(val));
    } catch {
      notify('이 브라우저에서는 다음 방문까지 저장되지 않아요.');
    }
  },
};
const saved = new Set(storage.read('saved', []));
let campuses,
  campus,
  graph,
  view,
  selected,
  tab = 'list',
  from = '',
  to = '',
  fromEntry = -1,
  toEntry = -1,
  editEntries,
  path,
  toastTimer;
let listTop = 0,
  studio,
  currentFloor,
  matches = new Map();
const places = () => campus.places;
const byId = (id) => places().find((p) => p.id === id);
const normalize = (str) => str.toLowerCase().replace(/[\s.·-]/g, '');
function notify(msg) {
  clearTimeout(toastTimer);
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  toastTimer = setTimeout(() => (t.hidden = true), 2400);
}
function setNight(on) {
  document.body.classList.toggle('night', on);
  $('#theme').innerHTML = icon(on ? 'sun' : 'moon', 19);
  $('#theme').title = on ? '라이트 모드' : '다크 모드';
  $('#theme').setAttribute('aria-label', $('#theme').title);
}
function expand(open = true) {
  const changed = document.body.classList.toggle('expanded', open);
  if (!open) query.blur();
  $('#grip').setAttribute('aria-label', changed ? '목록 접기' : '목록 펼치기');
  if (open) {
    document.body.classList.remove('folded');
    $('#fold').title = '목록 접기';
    $('#fold').setAttribute('aria-label', '목록 접기');
  }
  view.layout();
}
function saveButton(p) {
  const active = saved.has(p.id);
  return (
    '<button class="save" data-save="' +
    p.id +
    '" aria-pressed="' +
    active +
    '" title="' +
    (active ? '저장 취소' : '장소 저장') +
    '" aria-label="' +
    p.name +
    ' 저장">' +
    icon('bookmark', 20) +
    '</button>'
  );
}
function pickParking(item) {
  query.blur();
  if (tab !== 'parking') switchTab('parking');
  if (mobile.matches) expand(false);
  view.focusParking(item);
  for (const btn of content.querySelectorAll('[data-parking]'))
    btn.setAttribute('aria-pressed', btn.dataset.parking === item.id);
}
function parkingRow(item) {
  return `<div class="row parking-row ${item.kind}">
    <button class="row-main" data-parking="${item.id}" aria-pressed="false">
      <b>${icon(item.kind, 21)}</b>
      <span><strong>${item.location}</strong><small>${item.name}${item.count ? ' · ' + item.count + '면' : item.manual ? ' · 직접 표시' : ''}</small></span>
      ${icon('chevron-right', 16)}
    </button>
  </div>`;
}
function parkingPanel() {
  const confirmed = view.parking.filter((item) => item.count);
  content.innerHTML = `<section class="parking-panel">
    <div class="parking-heading"><h2>주차 편의시설</h2>
      <button id="parking-all">${icon('map', 15)}전체 보기</button>
    </div>
    <button class="secondary" id="edit-parking">${icon('pencil-ruler', 16)}주차면 직접 표시</button>
    <p class="note">거리뷰로 확인한 장애인전용주차구역 ${confirmed.length}곳 · ${confirmed.reduce((sum, item) => sum + item.count, 0)}면</p>
    ${view.parking.map((item) => `<div class="parking-card ${item.kind}">
      ${parkingRow(item)}
      <div class="parking-meta">${item.note}
        ${item.street ? `<a href="${item.street}" target="_blank" rel="noopener noreferrer">거리뷰 ↗</a>` : ''}
        ${item.manual ? `<button data-edit-bay="${item.id}">수정</button>` :
          `<a href="${item.url}" target="_blank" rel="noopener noreferrer"
          aria-label="${item.location} ${item.source} 새 창에서 열기">${item.source} ↗</a>`}
      </div>
    </div>`).join('')}
    <p class="note">충전소 핀은 등록된 대표 위치입니다. 주차면 배치는 2025년 9월 거리뷰를 토대로 추정했습니다. 실제 위치와 수량은 다를 수 있습니다.</p>
    <p class="note">실시간 충전 상태와 빈자리는 제공하지 않습니다.</p>
  </section>`;
  function edit(key) {
    editParking(campus, view.bays, (marks) => {
      campus.parkingMarks = marks;
      storage.write('parking-marks-ns', marks);
      view.refreshAccess(graph);
      parkingPanel();
      view.home();
    }, key);
  }
  $('#edit-parking').onclick = () => edit();
  for (const btn of content.querySelectorAll('[data-edit-bay]')) btn.onclick = () => edit(btn.dataset.editBay);
  $('#parking-all').onclick = () => {
    if (mobile.matches) expand(false);
    view.home();
  };
  view.showParking(view.parking, pickParking);
}
function list() {
  const q = normalize(query.value);
  matches.clear();
  const parking = tab === 'list' && q && !category.value
    ? view.parking.filter((item) => {
        const terms = [item.name, item.location, item.note, '주차장', ...item.keywords].map(normalize);
        const words = query.value.trim().replace('충천', '충전').replace('장애진', '장애인').split(/\s+/);
        return words.every((word) => terms.some((t) => t.includes(normalize(word))));
      })
    : [];
  const nearbyOnly = tab === 'list' && !q && !category.value;
  view.showParking(nearbyOnly ? view.parking : parking, pickParking, nearbyOnly);
  const filtered = places().filter((p) => {
    if (tab === 'saved' && !saved.has(p.id)) return false;
    if (category.value && category.value !== p.type) return false;
    const room = searchIndoor(p, q);
    const found = room && !room.plan.example ? room : findFacility(p, q) || room;
    if (found) matches.set(p.id, found);
    return (
      !!found ||
      [
        p.name,
        p.summary,
        p.keywords,
        categories[p.type][0],
        ...p.departments,
        ...p.floors.map(([f]) => f),
      ].some((field) => normalize(field).includes(q))
    );
  });
  const heading = q
    ? '검색 결과'
    : tab === 'saved'
      ? '저장한 장소'
      : category.value
        ? categories[category.value][0]
        : '전체 장소';
  subhead.querySelector('h2').innerHTML = heading + '<em>' + (filtered.length + parking.length) + '</em>';
  $('label.filter span').textContent = category.value ? categories[category.value][0] : '전체 유형';
  $('label.filter').classList.toggle('active', !!category.value);
  const emptySaved = tab === 'saved' && !q && !category.value;
  content.innerHTML =
    filtered
      .map((p) => {
        const dept = q && p.departments.find((d) => normalize(d).includes(q));
        const match = matches.get(p.id);
        const room = match?.plan?.rooms[match.index];
        const desc = room
          ? escapeText(
              (match.plan.example ? '예시 · ' : '') + match.level + ' · ' + room.no + ' ' + room.name
            )
          : match
            ? match.level + ' · ' + match.item
            : dept || p.summary;
        return (
          '<div class="row"><button class="row-main" data-place="' +
          p.id +
          '"><img class="thumb" src="' +
          photo(p) +
          '" alt="" loading="lazy"><span><strong>' +
          p.name +
          '</strong><small>' +
          desc +
          '</small></span></button>' +
          saveButton(p) +
          '</div>'
        );
      })
      .join('') + parking.map(parkingRow).join('') ||
    '<div class="empty">' +
      icon(emptySaved ? 'bookmark' : 'search-x', 32) +
      (emptySaved
        ? '<strong>저장한 장소가 없어요</strong>장소 옆 책갈피를 눌러 저장하세요.'
        : '<strong>일치하는 장소가 없어요</strong>검색어나 장소 유형을 바꿔 보세요.') +
      '</div>';
  view.filter(q || category.value || tab === 'saved' ? new Set(filtered.map((p) => p.id)) : null);
}
function planBadge(p, level) {
  const plan = getPlan(p, level);
  return !plan?.rooms.length
    ? ''
    : plan.example
      ? '<small class="sample">예시 도면</small>'
      : storedPlan(p, level) ? '<small>내 도면</small>'
      : plan.key === 'c28/B1' ? '<small>사진 기반 추정</small>' : '<small>안내도 기준</small>';
}
function floorRows(p) {
  return levels(p).map((f) => {
    const entry = p.floors.find(([label]) => {
      if (label === f) return true;
      const span = label.match(/^(\d+)(?:–(\d+)F|F↑)$/);
      return span && parseInt(f) >= Number(span[1]) && parseInt(f) <= Number(span[2] || p.levels);
    });
    return [f, entry?.[1] || '시설 정보 미등록'];
  });
}
function defaultFloor(p) {
  if (p.id === 'c28') return '1F';
  return levels(p).find((f) => getPlan(p, f)?.rooms.length) || '1F';
}
function handleFloor(f) {
  if (
    currentFloor &&
    selected &&
    getPlan(selected, currentFloor)?.rooms.length &&
    !getPlan(selected, f)?.rooms.length
  )
    view.focus(selected);
  currentFloor = f;
  const all = $('#all-floors');
  if (all) all.hidden = !f;
  content
    .querySelectorAll('[data-floor]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.floor === f));
  view.showFloor(f);
  const edit = $('#open-plan');
  if (edit) {
    const target = f || defaultFloor(selected);
    edit.innerHTML = icon('plan', 17) + target + ' 실내 지도 · 편집' + planBadge(selected, target);
    edit.onclick = () => studio.open(selected, target);
  }
}
function detail(p) {
  const [type, symbol, tone] = categories[p.type];
  content.innerHTML = `
    <button class="back" id="back">${icon('arrow-left', 17)}목록으로<span>${p.name}</span></button>
    <div class="detail">
      <div class="building-photo">
        <img class="hero" src="${photo(p)}" alt="${p.name} 전경">
        ${frontViews[p.id] && !$('#three').disabled
          ? `<button id="exterior" aria-pressed="${view.exterior}">${icon('box', 16)}<span>3D 외관 보기</span><span>주변 지도 보기</span></button>`
          : ''}
      </div>
      <div class="detail-head"><h2>${p.name}</h2>${saveButton(p)}</div>
      <p class="detail-tag"><b class="category-dot" style="--tone:${tone}">${icon(symbol, 12)}</b>${type} · ${campus.name}</p>
      <div class="direction-actions"><button class="secondary" id="origin">${icon('circle-dot', 17)}출발</button><button class="primary" id="destination">${icon('navigation', 17)}도착</button></div>
      ${
        p.levels
          ? `<button id="open-plan"></button>
        <button id="edit-entries">${icon('door-open', 17)}출입문 설정<span>${p.entries.filter((e) => e.enabled).length}개 사용</span>${icon('chevron-right', 15)}</button>
        <div class="door-list">${p.entries.map((e, i) => `<button data-door="${i}" title="출입문 위치 보기"><b>${i + 1}</b>${escapeText(e.name)}<small>${!e.enabled ? '사용 안 함' : e.manual ? '직접 지정' : '추정'}</small>${icon('map-pin', 15)}</button>`).join('')}</div>`
          : ''
      }
      <h3>주요 시설</h3>
      <p class="note">${p.summary}</p>
      ${p.departments.length ? '<h3>관련 학과·전공</h3><p class="note">' + p.departments.join(' · ') + '</p>' : ''}
      ${
        p.levels
          ? '<h3 class="floor-title">층별 안내<button id="all-floors" hidden>전체 층 보기</button></h3><p class="floor-help">층을 선택하면 등록한 도면과 건물 단면이 보입니다.</p>' +
            floorRows(p)
              .map(
                ([f, s]) =>
                  '<button class="floor" data-floor="' +
                  f +
                  '" aria-pressed="false"><b>' +
                  f +
                  '</b><span>' +
                  s +
                  '</span>' +
                  planBadge(p, f) +
                  '</button>'
              )
              .join('')
          : ''
      }
    </div>`;
  handleFloor(currentFloor);
  const exterior = $('#exterior');
  if (exterior) exterior.onclick = () => {
    handleFloor(null);
    if (mobile.matches) expand(false);
    view.toggleExterior();
  };
  if (p.levels) {
    $('#edit-entries').onclick = () => editEntries(campus, p);
    content.querySelectorAll('[data-door]').forEach(
      (btn) =>
        (btn.onclick = () => {
          handleFloor(null);
          view.focus(p, Number(btn.dataset.door));
        })
    );
  }
  $('#back').onclick = () => select(null);
  $('#origin').onclick = () => {
    from = p.id;
    fromEntry = -1;
    if (to === from) {
      to = '';
      toEntry = -1;
    }
    switchTab('route');
  };
  $('#destination').onclick = () => {
    to = p.id;
    toEntry = -1;
    if (from === to) {
      from = '';
      fromEntry = -1;
    }
    switchTab('route');
  };
}
function doorField(id, place, index, label) {
  if (!place?.levels) return '';
  const options = place.entries
    .map(
      (e, i) =>
        `<option value="${i}" ${!e.enabled ? 'disabled' : ''} ${i === index ? 'selected' : ''}>${escapeText(e.enabled ? entryText(e) : e.name + ' · 사용 안 함')}</option>`
    )
    .join('');
  return `<label class="door-field">${icon('door-open', 15)}<span>${label}</span><select id="${id}" aria-label="${label} 출입문"><option value="-1">최단 경로 자동 선택</option>${options}</select></label>`;
}
function planner() {
  const preview = $('#route-preview');
  preview.hidden = !path;
  if (path)
    preview.innerHTML =
      icon('route', 18) +
      '도보 약 ' +
      Math.max(1, Math.round(path.metres / 70)) +
      '분 · ' +
      path.metres +
      ' m' +
      icon('chevron-down', 16);
  preview.onclick = () => expand();
  const options = places()
    .map((p) => '<option value="' + p.id + '">' + p.name + '</option>')
    .join('');
  content.innerHTML = `<div class="planner">
    <div class="fields">
      <label><b>출발</b><select id="from" aria-label="출발지"><option value="">출발지 선택</option>${options}</select></label>
      ${doorField('from-entry', byId(from), fromEntry, '나갈 문')}
      <label><b>도착</b><select id="to" aria-label="도착지"><option value="">도착지 선택</option>${options}</select></label>
      ${doorField('to-entry', byId(to), toEntry, '들어갈 문')}
      <button id="swap" title="출발지와 도착지 바꾸기" aria-label="출발지와 도착지 바꾸기">${icon('arrow-up-down')}</button>
    </div>
    <button class="primary" id="find" ${from && to ? '' : 'disabled'}>${icon('route', 18)}도보 길찾기</button>
    ${
      path
        ? `<div class="journey">
      <div class="route-summary"><strong>도보 약 ${Math.max(1, Math.round(path.metres / 70))}분</strong><span>${path.metres} m</span></div>
      <p>${path.from.name} → ${path.to.name}</p>
      ${[path.fromEntry, path.toEntry].map((e, i) => (e ? `<div class="journey-entry"><b>${i ? '도착' : '출발'}</b>${escapeText(entryText(e))}</div>` : '')).join('')}
    </div><button class="secondary" id="reset-route">${icon('rotate-ccw', 16)}길찾기 초기화</button>`
        : ''
    }
    <p class="note">지도에서 장소를 선택하거나 위 목록에서 출발지와 도착지를 정하세요.</p>
    <p class="note">예상 도보 경로로, 실제 출입구와 통행 상황에 따라 다를 수 있어요.</p>
    </div>`;
  $('#from').value = from;
  $('#to').value = to;
  const change = () => {
    if (from !== $('#from').value) fromEntry = -1;
    if (to !== $('#to').value) toEntry = -1;
    from = $('#from').value;
    to = $('#to').value;
    path = null;
    view.showRoute(null);
    planner();
  };
  $('#from').onchange = $('#to').onchange = change;
  for (const el of content.querySelectorAll('.door-field select'))
    el.onchange = () => {
      if (el.id === 'from-entry') fromEntry = Number(el.value);
      else toEntry = Number(el.value);
      if (path) find();
    };
  $('#swap').onclick = () => {
    [from, to] = [to, from];
    [fromEntry, toEntry] = [toEntry, fromEntry];
    if (path) find();
    else planner();
  };
  $('#find').onclick = find;
  if (path)
    $('#reset-route').onclick = () => {
      from = to = '';
      fromEntry = toEntry = -1;
      path = null;
      view.showRoute(null);
      view.home();
      planner();
    };
}
function find() {
  if (from === to) {
    notify('출발지와 도착지를 다르게 선택해 주세요.');
    return;
  }
  path = graph.route(byId(from), byId(to), fromEntry, toEntry);
  if (!path) {
    view.showRoute(null);
    planner();
    notify('두 장소 사이의 경로를 찾을 수 없어요.');
    return;
  }
  if (mobile.matches) expand(false);
  view.showRoute(path);
  planner();
}
function render() {
  $('#route-preview').hidden = true;
  document.body.classList.toggle('details', !!selected);
  document.body.classList.toggle('planning', tab === 'route');
  $('#clear').hidden = !query.value;
  $('#tabs')
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  subhead.hidden = !!selected || tab === 'route' || tab === 'parking';
  if (selected || tab === 'route') view.showParking([]);
  if (selected) detail(selected);
  else if (tab === 'route') planner();
  else if (tab === 'parking') parkingPanel();
  else list();
  content.scrollTop = 0;
}
function switchTab(name) {
  if (name === tab && !selected && name === 'route') {
    expand();
    return;
  }
  const reset = !!selected || path || query.value || category.value || tab === 'parking' || name === 'parking';
  selected = null;
  tab = name;
  path = null;
  query.value = '';
  category.value = '';
  view.focus(null);
  view.filter(null);
  view.showRoute(null);
  expand();
  render();
  if (reset) view.home();
}
function select(p) {
  if (tab === 'route') {
    if (!p) return;
    if (!from) {
      from = p.id;
      fromEntry = -1;
    } else if (!to) {
      to = p.id;
      toEntry = -1;
    } else {
      from = p.id;
      to = '';
      fromEntry = toEntry = -1;
    }
    path = null;
    view.showRoute(null);
    expand();
    planner();
    if (from && to) find();
    return;
  }
  if (!p && !selected) {
    if (mobile.matches) expand(false);
    return;
  }
  if (!selected) listTop = content.scrollTop;
  selected = p;
  currentFloor = null;
  expand();
  view.focus(p);
  render();
  if (!p) {
    view.home();
    content.scrollTop = listTop;
  }
}
function loadCampus(key) {
  campus = campuses[key];
  $('#walk-review').hidden = key !== 'ns';
  $('[data-tab="parking"]').hidden = key !== 'ns';
  graph = network(campus);
  selected = path = currentFloor = null;
  tab = 'list';
  from = to = '';
  fromEntry = toEntry = -1;
  query.value = '';
  category.innerHTML =
    '<option value="">전체 유형</option>' +
    Object.entries(categories)
      .filter(([k]) => places().some((p) => p.type === k))
      .map(([k, [txt]]) => '<option value="' + k + '">' + txt + '</option>')
      .join('');
  $('#address').textContent = campus.name + ' · ' + campus.address;
  document
    .querySelectorAll('[data-campus]')
    .forEach((el) => el.setAttribute('aria-pressed', el.dataset.campus === key));
  view.load(campus, graph);
  expand(false);
  render();
}
function events() {
  document.querySelectorAll('[data-campus]').forEach(
    (btn) =>
      (btn.onclick = () => {
        if (campus.key !== btn.dataset.campus) loadCampus(btn.dataset.campus);
        else view.home();
      })
  );
  document.querySelectorAll('[data-tab]').forEach((btn) => (btn.onclick = () => switchTab(btn.dataset.tab)));
  content.onclick = (e) => {
    const bay = e.target.closest('[data-parking]');
    if (bay) {
      const item = view.parking.find((p) => p.id === bay.dataset.parking);
      pickParking(item);
      return;
    }
    const save = e.target.closest('[data-save]'),
      btn = e.target.closest('[data-place]');
    const floor = e.target.closest('[data-floor]');
    if (floor || e.target.closest('#all-floors')) {
      const active = floor?.getAttribute('aria-pressed') === 'false' ? floor : null;
      handleFloor(active?.dataset.floor);
      return;
    }
    if (save) {
      const p = byId(save.dataset.save);
      if (saved.has(p.id)) saved.delete(p.id);
      else saved.add(p.id);
      storage.write('saved', [...saved]);
      if (tab === 'saved' && !selected) list();
      else save.outerHTML = saveButton(p);
    } else if (btn) {
      const p = byId(btn.dataset.place),
        match = matches.get(p.id);
      select(p);
      if (match?.plan) studio.open(p, match.level, match.index);
      else if (match && levels(p).includes(match.level)) {
        handleFloor(match.level);
        const row = content.querySelector('.floor[aria-pressed="true"] span');
        const text = row.textContent;
        const start = text.indexOf(match.item);
        if (start < 0) return;
        const mark = document.createElement('mark');
        mark.textContent = match.item;
        row.replaceChildren(text.slice(0, start), mark, text.slice(start + match.item.length));
        row.scrollIntoView({ block: mobile.matches ? 'center' : 'nearest' });
      }
    }
  };
  const search = () => {
    if (tab === 'route' || tab === 'parking') {
      tab = 'list';
      path = null;
      view.showRoute(null);
    }
    selected = null;
    view.focus(null);
    expand();
    render();
    view.home();
  };
  query.onfocus = () => {
    if (mobile.matches) {
      if (selected || tab === 'route') search();
      else expand();
    }
  };
  query.oninput = search;
  query.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      const first = $('.row-main');
      if (first) {
        // Prevent the same Enter key from activating the newly focused dialog button.
        e.preventDefault();
        query.blur();
        first.click();
      }
    }
  };
  category.onchange = search;
  $('#clear').onclick = () => {
    query.value = '';
    search();
    query.focus();
  };
  $('#fold').onclick = () => {
    const folded = document.body.classList.toggle('folded');
    $('#fold').title = folded ? '목록 펼치기' : '목록 접기';
    $('#fold').setAttribute('aria-label', $('#fold').title);
    view.layout();
  };
  $('#grip').onclick = () => expand(!document.body.classList.contains('expanded'));
  let y;
  $('#grip').ontouchstart = (e) => {
    y = e.touches[0].clientY;
  };
  $('#grip').ontouchend = (e) => {
    const delta = e.changedTouches[0].clientY - y;
    if (Math.abs(delta) > 22) {
      e.preventDefault();
      expand(delta < 0);
    }
  };
  $('#help').onclick = () => $('#guide').showModal();
  $('#close-guide').onclick = () => $('#guide').close();
  $('#guide').onclick = (e) => {
    const d = $('#guide'),
      box = d.getBoundingClientRect();
    if (
      e.target === d &&
      (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    )
      d.close();
  };
  $('#theme').onclick = () => {
    const on = !document.body.classList.contains('night');
    setNight(on);
    storage.write('night', on);
  };
  $('#dismiss').onclick = () => ($('#hints').hidden = true);
  function settings(open) {
    $('#settings').hidden = !open;
    $('#layers').setAttribute('aria-expanded', open);
  }
  $('#layers').onclick = () => settings($('#settings').hidden);
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#layers,#settings')) settings(false);
  });
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || e.defaultPrevented) return;
    if (e.key === '/' && e.target !== query && !e.ctrlKey) {
      e.preventDefault();
      switchTab('list');
      query.focus();
    }
    if (e.key === 'Escape') {
      if (!$('#settings').hidden) settings(false);
      else if (selected) select(null);
      else if (query.value) $('#clear').click();
      else if (tab !== 'list') switchTab('list');
      else expand(false);
    }
  });
}
async function init() {
  document.querySelectorAll('i[data-icon]').forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
  setNight(storage.read('night', false));
  const [model, roads] = await Promise.all([
    fetch(file('scene.glb')).then((r) => r.arrayBuffer()),
    fetch(file('roads.json')).then((r) => r.json()),
  ]);
  campuses = { ns: nonsan(model, roads), dj: daejeon() };
  campuses.ns.parkingMarks = storage.read('parking-marks-ns', {});
  Object.values(campuses).forEach(loadEntries);
  editEntries = createEntryEditor((p, next) => {
    graph = next;
    if (from === p.id) fromEntry = -1;
    if (to === p.id) toEntry = -1;
    view.refreshAccess(graph);
    select(p);
    notify(p.name + ' 출입문을 저장하고 길찾기에 반영했습니다.');
  });
  studio = createStudio(campuses, (p, level) => {
    const next = Object.values(campuses).find((c) => c.places.includes(p));
    if (next !== campus) loadCampus(next.key);
    if (tab !== 'list') switchTab('list');
    query.value = '';
    category.value = '';
    view.filter(null);
    matches.clear();
    select(p);
    handleFloor(level);
  });
  const indoors = () =>
    studio.open(
      selected?.levels ? selected : campus.key === 'ns' ? byId('c3') : byId('m4'),
      selected ? currentFloor : null
    );
  $('#indoor-launch').onclick = indoors;
  view = createView(
    select,
    notify,
    (index) => studio.open(selected, currentFloor, index),
    (p, i) => editEntries(campus, p, i)
  );
  loadCampus('ns');
  events();
  setupWalkReview(campuses.ns);
  if (location.hash === '#indoor' || location.hash === '#scan') indoors();
  if (location.hash === '#scan') studio.scan();
  const floorLink = location.hash.match(/^#indoor\/([a-z]\d+)\/(\d+F|B\d+|L)(?:\/([a-zA-Z0-9]+))?$/);
  if (floorLink) {
    const building = Object.values(campuses).flatMap((c) => c.places).find((p) => p.id === floorLink[1]);
    if (building?.levels && levels(building).includes(floorLink[2])) {
      if (floorLink[3]) studio.openDetail(building, floorLink[2], floorLink[3]);
      else studio.open(building, floorLink[2], -1);
    }
  }
  if (location.hash === '#parking') switchTab('parking');
  requestAnimationFrame(() => ($('#loading').hidden = true));
}
init().catch((err) => {
  console.error(err);
  $('#loading').textContent = '지도 데이터를 읽지 못했어요. 페이지를 새로고침해 주세요.';
});
