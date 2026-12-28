// One footprint per appliance, shared by the editor, 2D map and both 3D views.
// In Bongso this is the back wall against room 214. The fronts face the corridor.
export function loungeItems(r) {
  if (r.kind !== 'lounge' || (!r.fridges && !r.microwaves)) return [];
  const fridges = r.fridges || 0,
    ovens = r.microwaves || 0;
  const gap = fridges && ovens ? 0.12 : 0;
  const length = 0.71 * fridges + gap + 0.61 * ovens;
  const scale = Math.min(1, (r.h - 0.25) / length, (r.w - 0.32) / 0.74);
  const back = r.x + r.w - 0.15;
  let y = r.y + (r.h - length * scale) / 2;
  const items = [];
  function add(kind, depth, width, pitch) {
    items.push({
      kind,
      x: back - depth * scale,
      y: y + ((pitch - width) * scale) / 2,
      w: depth * scale,
      h: width * scale,
    });
    y += pitch * scale;
  }
  for (let i = 0; i < fridges; i++) add('fridge', 0.73, 0.665, 0.71);
  y += gap * scale;
  for (let i = 0; i < ovens; i++) add('microwave', 0.62, 0.61, 0.61);
  return items;
}

// Parts go into the existing instanced mesh. u is width across the front,
// v is height above the finished floor and depth runs towards the back.
export function furnishLounge(r, box) {
  let cooler = 0;
  for (const item of loungeItems(r)) {
    const fridge = item.kind === 'fridge';
    const scale = item.w / (fridge ? 0.73 : 0.62);
    function part(color, u, v, depth, width, height, thickness) {
      box(
        color,
        item.x + depth * scale,
        0.118 + v,
        item.y + item.h / 2 + u * scale,
        thickness * scale,
        height,
        width * scale
      );
    }
    if (fridge) {
      const cream = cooler++ % 2 === 0;
      part(cream ? '#ded7b9' : '#c2ced1', 0, 0.99, 0.39, 0.665, 1.96, 0.68);
      part(cream ? '#ab926c' : '#72797c', 0, 0.99, 0.045, 0.66, 1.95, 0.055);
      part('#e5f9f5', 0, 1.855, 0.014, 0.625, 0.164, 0.024);
      part('#168779', 0, 1.76, 0.014, 0.625, 0.024, 0.024);
      part(cream ? '#8ca6a0' : '#5c8493', 0, 0.987, 0.015, 0.56, 1.45, 0.014);
      for (let i = 0; i < 5; i++) {
        part('#9ecbd2', 0, 0.4 + i * 0.27, 0.006, 0.55, 0.019, 0.009);
      }
      part('#729ca9', -0.18, 0.987, 0.005, 0.06, 1.43, 0.005);
      part('#dee5e6', 0.29, 1.02, -0.013, 0.031, 0.58, 0.066);
      for (let i = 0; i < 4; i++) {
        part('#829399', 0, 0.064 + i * 0.037, 0.012, 0.51, 0.013, 0.019);
      }
    } else {
      for (const u of [-0.27, 0.27])
        for (const v of [0.055, 0.55]) {
          part('#303436', u, 0.45, v, 0.036, 0.83, 0.036);
          part('#191f25', u, 0.04, v, 0.064, 0.08, 0.065);
        }
      part('#b67646', 0, 0.73, 0.04, 0.61, 0.24, 0.04);
      part('#e2ae76', 0, 0.88, 0.31, 0.61, 0.06, 0.62);
      part('#25262a', 0, 1.08, 0.3, 0.53, 0.34, 0.45);
      part('#202b32', -0.045, 1.08, 0.067, 0.399, 0.296, 0.022);
      part('#405461', -0.055, 1.08, 0.052, 0.305, 0.19, 0.012);
      part('#c9d2d4', 0.13, 1.08, 0.04, 0.018, 0.24, 0.045);
      part('#20373c', 0.21, 1.19, 0.058, 0.079, 0.045, 0.038);
      part('#40e2ad', 0.21, 1.19, 0.036, 0.046, 0.013, 0.01);
      for (const y of [1.095, 0.99]) part('#657681', 0.21, y, 0.057, 0.053, 0.052, 0.054);
    }
  }
}
