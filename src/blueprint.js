import { types, doorInfo, labelOf } from './indoor.js';
import { icon } from './icons.js';
import { loungeItems } from './lounge.js';
import { fittings } from './residence.js';
import { feature, layouts } from './bongso.js';

export function escapeText(value) {
  return String(value).replace(
    /[&<>"']/g,
    (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[k]
  );
}
function door(r) {
  const gap = doorInfo(r);
  if (!gap) return '';
  const { span, start } = gap,
    { x, y, w, h } = r;
  const [a, b] = gap.horizontal
    ? [x + start, y + (r.door === 'top' ? 0 : h)]
    : [x + (r.door === 'left' ? 0 : w), y + start];
  const scale = r.door === 'top' || r.door === 'left' ? 1 : -1;
  const transform = gap.horizontal ? 'scale(1 ' + scale + ')' : 'matrix(0 1 ' + scale + ' 0 0 0)';
  return `<g transform="translate(${a} ${b}) ${transform}">
    <path d="M0 0h${span}" stroke="#fff" stroke-width=".46"/>
    <path d="M0 ${span}A${span} ${span} 0 0 0 ${span} 0" stroke="#728698" fill="none" stroke-width=".095"/>
    <path d="M0 0v${span}" stroke="#475c6b" stroke-width=".2"/></g>`;
}

function loungeSymbols(r, k) {
  const items = loungeItems(r);
  const free = items.length ? Math.min(...items.map((item) => item.x)) - r.x : r.w;
  const letters = [...r.name];
  const vertical = free * k < (letters.length + 1) * 16;
  const size = Math.min(16 / k, free * 0.56, (r.h - 0.2) / Math.max(1, letters.length * 1.2));
  const title = vertical
    ? letters
        .map(
          (c, i) => `<tspan x="0" y="${(i - (letters.length - 1) / 2) * 1.2 * size}">${escapeText(c)}</tspan>`
        )
        .join('')
    : escapeText(r.name);
  let svg =
    size * k < 7
      ? ''
      : `<text transform="translate(${r.x + free / 2} ${r.y + r.h / 2})"
      font-weight="700" fill="#35682f" font-size="${size}">${title}</text>`;
  for (const { kind, x, y, w, h } of items) {
    const fridge = kind === 'fridge';
    const title = fridge ? '음료 냉장고' : '전자레인지';
    const color = fridge ? '#19617c' : '#97511b';
    const label = fridge ? '냉장고' : '전자레인지';
    const font = Math.min(14 / k, (0.9 * w) / label.length, h * 0.4);
    svg += `<g data-appliance="${kind}" transform="translate(${x} ${y})">
      <title>${title}</title>
      <rect width="${w}" height="${h}" rx="0.04" fill="${fridge ? '#c8e7f5' : '#ffe5bc'}" stroke="${color}" stroke-width=".035"/>
      <rect x="0" y="${h * 0.08}" width="${w * 0.09}" height="${h * 0.84}" rx=".015" fill="${color}"/>
      ${font * k >= 8 ? `<text x="${w * 0.55}" y="${h / 2}" font-weight="650" font-size="${font}" fill="${color}">${label}</text>` : ''}
    </g>`;
  }
  return svg;
}

function label(r, k) {
  const { x, y, w, h, kind } = r;
  if (kind === 'wall') return '';
  if (kind === 'lounge' && (r.open || r.fridges || r.microwaves)) return loungeSymbols(r, k);
  const [, symbol, tone] = types[kind],
    cx = x + w / 2,
    cy = y + h / 2;
  if (kind === 'hall') {
    if (Math.max(w, h) < 5 && r.name === types.hall[0]) return '';
    const wide = w >= h;
    const size = Math.min(14 / k, Math.max(w, h) / Math.max(4, r.name.length * 1.12), Math.min(w, h) * 0.59);
    if (size * k < 7) return '';
    return `<text transform="translate(${cx} ${cy}) rotate(${wide ? 0 : 90})" fill="#516573" font-weight="600" font-size="${size}" letter-spacing=".08em">${escapeText(r.name)}</text>`;
  }
  const size = Math.min(
    17 / k,
    h * (k < 5 ? 0.48 : 0.26),
    w / Math.max(2.4, (r.no || '').length * 0.72 + 0.7)
  );
  const title =
    r.name === '인성관 행정실' && w * k < 82
      ? '행정실'
      : r.layout && kind === 'dorm'
        ? layouts[r.layout]
        : kind === 'lift' && w < 3 && r.name === types.lift[0]
          ? '승강기'
          : r.name;
  const fs = Math.min(
    size * 0.79,
    (w - 0.42) / Math.max(2, title.replaceAll(' ', '').length + (title.match(/ /g)?.length || 0) * 0.32)
  );
  const hasName = fs * k >= 8 && h * k >= 32;
  const numY = hasName ? -0.55 * size : 0;
  let body = '';
  if (r.no) {
    body = `<text y="${numY}" font-size="${size}" font-weight="750" fill="${tone}">${escapeText(r.no)}</text>`;
  } else {
    const sz = Math.min(size * 1.4, w * 0.62);
    body = `<g transform="translate(${-sz / 2} ${hasName ? -sz + size * 0.08 : -sz / 2})" color="${tone}">${icon(symbol, sz)}</g>`;
  }
  if (hasName)
    body += `<text y="${size * 0.78}" font-size="${fs}" fill="#304656" font-weight="600">${escapeText(title)}</text>`;
  return `<g transform="translate(${cx} ${cy})">${body}</g>`;
}

function referenceImage(frame, ref) {
  const sideways = ref.turns % 2 !== 0;
  const box = ref.box || { x: 0, y: 0, w: frame.w, h: frame.h };
  const width = (sideways ? box.h : box.w) * ref.scale;
  const height = (sideways ? box.w : box.h) * ref.scale;
  const cx = ref.x + box.x + (box.w * ref.scale) / 2,
    cy = ref.y + box.y + (box.h * ref.scale) / 2;
  return `<image href="${ref.url}" transform="translate(${cx} ${cy}) rotate(${ref.turns * 90 + ref.angle})"
    x="${-width / 2}" y="${-height / 2}" width="${width}" height="${height}"
    opacity="${ref.opacity}" preserveAspectRatio="${ref.box ? 'none' : 'xMidYMid meet'}"/>`;
}

export function blueprint(frame, plan, index, k, invalid, reference) {
  const poly = frame.poly.map((p) => p.join(',')).join(' ');
  const { rooms } = plan;
  let fill = '',
    doors = '',
    labels = '',
    handles = '';
  const ref = !!reference;
  const residence = rooms.some((r) => r.kind === 'dorm');
  rooms.forEach((r, i) => {
    const { x, y, w, h, kind } = r;
    const active = i === index,
      wall = kind === 'wall';
    const tone = active ? (invalid ? '#e95241' : '#008361') : '#526577';
    const open = kind === 'lounge' && r.open;
    const edge = open || (kind === 'hall' && residence) ? 'none' : kind === 'hall' ? '#9eafb9' : '#546774';
    fill += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${active ? (invalid ? '#ffdfdb' : '#c8f2e1') : types[kind][3]}" fill-opacity="${ref ? 0.56 : 1}" stroke="${edge}" stroke-width="${wall ? 0.05 : kind === 'hall' ? 0.1 : 0.255}"/>`;
    if (feature(plan.key, r) === 'dim' && !active)
      fill += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#c4cdd2"/>`;
    for (const item of fittings(plan.key, r, active && k > 24)) {
      const appliance = ['microwave', 'purifier'].includes(item.shape);
      const attr = appliance ? `data-appliance="${item.shape}"` : '';
      const text = item.label;
      const font = Math.min(13 / k, (item.w * 0.94) / text.length, item.h * 0.38);
      const show =
        font * k >= 8 &&
        (appliance ||
          ['청소칸', '비데', '침대', '이층 침대', '옷장', '건조기', '세탁기', '책상', '세면대'].includes(
            text
          ));
      fill += `<g ${attr}><title>${text}</title><rect x="${item.x}" y="${item.y}" width="${item.w}" height="${item.h}"
        rx="${item.shape === 'y' ? 0.21 : 0.05}" fill="${item.color}" fill-opacity="${appliance ? 0.78 : 0.42}"
        stroke="${appliance ? '#2d495b' : '#577687'}" stroke-width=".024" stroke-opacity=".68"/>
        ${show ? `<text x="${item.x + item.w / 2}" y="${item.y + item.h / 2}" fill="${appliance ? '#fff' : '#254458'}" font-size="${font}" font-weight="650">${text}</text>` : ''}</g>`;
    }
    if (kind === 'stairs') {
      for (let j = 1; j < 11; j++) {
        fill += `<path d="M${x + 0.2} ${y + (h * j) / 11}h${w - 0.4}" stroke="#b6c5d1" stroke-width=".09"/>`;
      }
    }
    if (kind === 'classroom' || kind === 'lab') {
      const front = y + (r.door === 'top' ? h - 0.35 : 0.35);
      fill += `<path d="M${x + w * 0.25} ${front}h${w * 0.5}" stroke="${types[kind][2]}" stroke-opacity=".52" stroke-width=".2"/>`;
      if (w > 8 && h > 4) {
        for (const dx of [x + 0.68, x + w - 1.94])
          for (let j = 0; j < 3; j++) {
            fill += `<rect x="${dx}" y="${y + (h * (j + 1)) / 4 - 0.32}" width="1.25" height=".64" rx=".12" fill="${types[kind][2]}" fill-opacity=".14"/>`;
          }
      }
    }
    if (kind === 'lobby' || kind === 'recess' || kind === 'parcel') {
      doors += `<path d="M${x + 0.15} ${y}h${w - 0.3}" stroke="${types[kind][3]}" stroke-width=".35"/>`;
    }
    if (kind === 'lobby')
      doors += `<path d="M${x + 0.15} ${y + h}h${w - 0.3}" stroke="#53a7aa" stroke-width=".35" stroke-dasharray="1.15 .14"/>`;
    if (feature(plan.key, r) === 'connected')
      doors += `<path d="M${x} ${y + h - 1.93}v1.5" stroke="#a3dcdf" stroke-width=".35"/>`;
    if (!open) doors += door(r);
    labels += `<g aria-label="${escapeText(labelOf(r))}">${label(r, k)}</g>`;
    if (active) {
      handles = `<rect x="${x}" y="${y}" width="${w}" height="${h}" stroke="${tone}" stroke-width="${2.5 / k}" fill="none" ${open ? `stroke-dasharray="${6 / k} ${4 / k}"` : ''}/>`;
      for (const a of [x, x + w])
        for (const b of [y, y + h]) {
          handles += `<rect x="${a - 4 / k}" y="${b - 4 / k}" width="${8 / k}" height="${8 / k}" rx="${1 / k}" fill="#fff" stroke="${tone}" stroke-width="${1.8 / k}"/>`;
        }
    }
  });
  const dim = (
    d,
    transform
  ) => `<g transform="${transform}" stroke="#899baa" stroke-width="${1 / k}"><path d="M0 0H${d}M0 ${-5 / k}v${10 / k}M${d} ${-5 / k}v${10 / k}"/>
    <text x="${d / 2}" y="${-10 / k}" fill="#687e8d" stroke="none" font-size="${12 / k}">${d.toFixed(1)} m</text></g>`;
  return `<g letter-spacing="0" text-rendering="geometricPrecision" font-family="Pretendard,sans-serif" text-anchor="middle" dominant-baseline="central">
    ${dim(frame.w, 'translate(0 ' + -21 / k + ')')}${dim(frame.h, 'translate(' + -21 / k + ' ' + frame.h + ') rotate(-90)')}
    <polygon points="${poly}" fill="#fff" stroke="#fff" stroke-width=".42" class="paper-shadow"/>
    <polygon points="${poly}" fill="url(#ruler)"/>
    <defs><clipPath id="ed-footprint"><polygon points="${poly}"/></clipPath></defs>
    <g clip-path="url(#ed-footprint)">
      ${ref ? referenceImage(frame, reference) : ''}
      ${fill}${doors}${labels}
    </g>
    <polygon points="${poly}" fill="none" stroke="#35485a" stroke-linejoin="round" stroke-width=".44"/>
    ${handles}
  </g>`;
}
