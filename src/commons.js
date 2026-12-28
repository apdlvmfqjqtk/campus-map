// Furniture visible on the B1 walk. Quantities and offsets are illustrative.
const red = '#b52439',
  pad = '#303945',
  white = '#f6f7f3',
  chrome = '#91a2ac',
  wood = '#cc9662';
const both = [-1, 1];

export function basementFurniture(kind, kit) {
  const { w, d, part, footprint, floor, table, oven, bins, glass, windowBay } = kit;
  function seat(x, z, dir, color) {
    footprint('의자', x, z, 0.38, 0.38, color, 'y');
    part(color, x, z, 0.42, 0.434, 0.425, 0.073, 'y');
    part(color, x, z + dir * 0.18, 0.46, 0.416, 0.08, 0.386);
    for (const i of both)
      for (const j of both) part(chrome, x + i * 0.145, z + j * 0.14, 0.015, 0.032, 0.032, 0.41);
  }
  if (kind === 'service') {
    const double = w > d * 0.7 && d > 7;
    for (const s of double ? both : [0]) {
      const x = double ? w - 0.13 : w / 2,
        z = double ? d - 1.5 + s * 0.51 : d - 0.13;
      part('#3e95b5', x, z, 0.01, double ? 0.12 : 1.02, double ? 1 : 0.12, 1.85);
      part(white, x, z, 1.21, double ? 0.15 : 0.43, double ? 0.45 : 0.15, 0.19);
    }
  } else if (kind === 'recess') {
    glass(w / 2, d - 0.11, w);
    for (let i = 0; i < 3; i++)
      for (const z of [1.85, 4.4]) table(1.36 + i * 2.08, z, 1.95, 1.15, i === 1 ? '#aa584c' : wood);
  } else if (kind === 'dining') {
    floor('#bb8364', '#a36f58');
    windowBay(w * 0.32, 2.25);
    windowBay(w * 0.68, 2.25);
    bins(0.71, 0.51);
    table(w * 0.48, 0.57, 2.48, 0.78, wood);
    for (const s of both) oven(w * 0.48 + s * 0.4, 0.56, 0.785, s === 1 ? white : pad);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        if (i === 0 && j === 1) continue;
        const x = 1.72 + i * 2.77,
          z = 2.45 + j * 2.59;
        table(x, z, 1.61, 0.81, wood, true);
        for (const s of both)
          for (const t of both)
            seat(x + 0.45 * s, z + t * 0.72, t, (i + j + s + t) % 3 === 0 ? '#a0c337' : white);
      }
  } else if (kind === 'laundry') {
    floor('#c7ccc9', '#b0b8b9', 0.62);
    windowBay(w / 2, 2.56);
    glass(w - 0.11, d / 2 + 1.1, d - 2.3, true);
    glass(w - 0.11, 0.31, 0.54, true);
    glass(w / 2, d - 0.105, w);
    // Front doors face across the folding table. The model uses one row of
    // round windows and a shorter opposing bank with taller dryer cabinets.
    for (const s of both) {
      const x = s < 0 ? 0.71 : w - 0.73,
        n = s < 0 ? 8 : 4;
      const dryer = s > 0;
      const start = dryer ? 2.29 : 0.25;
      const length = d - start - 0.28;
      part(chrome, x, start + length / 2, 0.02, 1.1, length, 0.15);
      for (let i = 0; i < n; i++) {
        const z = start + (length * (i + 0.5)) / n;
        const width = Math.min(0.8, length / n - 0.022);
        footprint(dryer ? '건조기' : '세탁기', x, z, 0.9, width, dryer ? '#a0b7ba' : '#7796ae');
        part(white, x, z, 0.17, 0.84, width, dryer ? 1.14 : 0.96);
        part(chrome, x - 0.429 * s, z, 0.94, 0.042, width * 0.9, 0.15);
        part('#25446c', x - 0.46 * s, z + width * 0.19, 0.965, 0.023, width * 0.32, 0.082);
        for (const [depth, diameter, color] of [
          [0.45, 0.55, chrome],
          [0.485, 0.46, pad],
          [0.508, 0.36, '#586979'],
        ])
          part(color, x - depth * s, z, 0.58 - diameter / 2, 0.05, diameter, diameter, 'x');
      }
    }
    table(w / 2, d / 2, 0.87, 2.92, wood);
    part('#ece8db', w / 2, d / 2 + 1.82, 0.02, 0.55, 0.53, 1.93);
    part('#5193ae', w - 1.65, d - 0.54, 0.03, 0.5, 0.48, 1.49);
    part(pad, w - 1.65, d - 0.795, 1.06, 0.36, 0.036, 0.28);
  } else if (kind === 'gym') {
    floor('#ca9569', '#ae7f5a', 0.66);
    glass(w - 0.075, d / 2 - 1.1, d - 2.3, true);
    glass(w - 0.075, d - 0.31, 0.54, true);
    windowBay(w * 0.3, 2.08);
    windowBay(w * 0.7, 2.08);
    function bar(x, z, y, size, diameter) {
      part(chrome, x, z, y, size, 0.042, 0.042, 'x');
      for (const s of both)
        for (let i = 0; i < 2; i++)
          part(
            i ? pad : '#234a76',
            x + s * (size / 2 - 0.08 - i * 0.076),
            z,
            y - diameter / 2,
            0.063,
            diameter,
            diameter,
            'x'
          );
    }
    function bench(x, z, rack) {
      footprint('운동 벤치', x, z, 0.56, 1.73, red);
      for (const s of both) {
        part(red, x, z + s * 0.63, 0.018, 0.69, 0.087, 0.075);
        part(red, x, z + s * 0.63, 0.05, 0.082, 0.075, 0.38);
        if (rack) part(red, x + s * 0.65, z - 0.65, 0.017, 0.077, 0.082, 1.34);
      }
      part(red, x, z, 0.35, 0.132, 1.76, 0.072);
      part(pad, x, z - 0.25, 0.42, 0.41, 1.19, 0.11);
      part(pad, x, z + 0.59, 0.42, 0.43, 0.41, 0.11);
      if (rack) bar(x, z - 0.65, 1.16, 1.94, 0.45);
      else part(pad, x, z + 0.92, 0.45, 0.68, 0.21, 0.21, 'x');
    }
    bench(1.61, 2.08, true);
    bench(4.36, 2.05, true);
    bench(3.45, 4.61, false);
    bench(5.48, 4.63, true);
    for (const s of both) {
      part(red, 6.56 + s * 0.83, 0.71, 0.015, 0.089, 0.095, 1.96);
      part(red, 6.56 + s * 0.83, 0.9, 0.015, 0.097, 1.15, 0.092);
      part(chrome, 6.56 + s * 0.73, 0.72, 0.15, 0.026, 0.025, 1.73);
    }
    part(red, 6.56, 0.71, 1.95, 1.73, 0.088, 0.076);
    for (const y of [0.31, 0.66]) {
      part(white, 1.26, 5.96, y, 2.12, 0.43, 0.061);
      for (let i = 0; i < 4; i++) bar(0.54 + i * 0.48, 5.96, y + 0.17, 0.44, 0.205);
    }
    for (const s of both) part(white, 1.26 + s * 0.97, 5.96, 0.02, 0.052, 0.43, 0.7);
    part('#429886', 7.31, 3.1, 0.02, 0.78, 1.94, 0.07);
    footprint('운동 매트', 7.31, 3.1, 0.78, 1.94, '#429886');
  } else if (kind === 'canteen') {
    floor('#e2dfd5', '#c7cac6', 0.82);
    glass(0.15, 4.2, 6.72, true);
    glass(0.15, 11.16, 3.34, true);
    bins(0.69, 4.13, true);
    for (let i = 0; i < 4; i++) {
      const x = 2.5 + i * 3.34;
      part(wood, x, 0.46, 0.012, 3.2, 0.61, 1.85);
      for (let j = 0; j < 4; j++) {
        part(white, x, 0.81, 0.31 + j * 0.4, 3.14, 0.29, 0.055);
        for (let k = 0; k < 9; k++)
          part(
            ['#d59252', '#6f9e80', '#e8d68a', '#a9c6d1'][(i + j + k) % 4],
            x - 1.36 + k * 0.34,
            0.84,
            0.37 + j * 0.4,
            0.25,
            0.18,
            0.26
          );
      }
    }
    part(white, 3.8, 1.9, 0.02, 3.6, 0.86, 0.81);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) oven(2.87 + i * 0.65, 1.95, 0.84 + j * 0.37);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) {
        const x = 2.52 + i * 2.8,
          z = 4.2 + j * 3.17;
        table(x, z, 2.31, 0.99, wood);
        for (const s of both)
          for (let k = -1; k <= 1; k++) seat(x + k * 0.71, z + s * 0.86, s, (i + j) % 2 ? '#deb486' : white);
        part(white, x, z, 0.79, 0.27, 0.17, 0.11);
      }
    for (let i = 0; i < 4; i++) {
      part(pad, w - 0.62, 4.95 + i * 0.92, 0.06, 0.85, 0.88, 0.38);
      part(pad, w - 0.28, 4.95 + i * 0.92, 0.41, 0.17, 0.88, 0.49);
    }
  } else if (kind === 'parcel') {
    floor('#e2dfd5', '#c7cac6', 0.82);
    for (let i = 0; i < 5; i++) {
      const x = 2 + i * 3.23;
      footprint('택배 보관함', x, d - 0.55, 2.76, 0.74, wood);
      part('#926543', x, d - 0.24, 0, 2.75, 0.09, 1.94);
      for (let j = 0; j <= 4; j++) {
        part(wood, x, d - 0.56, j * 0.48, 2.76, 0.75, 0.058);
        part(wood, x - 1.35 + j * 0.675, d - 0.56, 0, 0.063, 0.75, 1.95);
      }
      for (let j = 0; j < 3; j++)
        part('#c29d70', x - 1.02 + 0.675 * ((i + 2 * j) % 4), d - 0.62, 0.06 + j * 0.48, 0.48, 0.47, 0.29);
    }
  }
}
