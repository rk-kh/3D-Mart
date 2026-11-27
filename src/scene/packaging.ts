// Physical size of every package (meters) plus color overrides. Keyed by product id so every model on a shelf
// stays tied to the single product catalog. For round packages w is the diameter.
export interface PackSpec {
  w: number // width of the front face
  h: number // total height
  d: number // depth (front to back)
  body?: string // color of the body / contents (liquid, jar contents...)
  cap?: string // cap or lid color
  paper?: string // color of the printed label background (jars, bottles)
  ink?: string // text color on light labels
  roof?: number // cartons: height of the pitched roof
  weight?: number // how often it appears on shelves (default 1)
}

// Fallback sizes by package kind, so a product that has no entry above is still drawn sensibly
const DEFAULTS: Record<string, PackSpec> = {
  box: { w: 0.2, h: 0.28, d: 0.07 },
  carton: { w: 0.08, h: 0.25, d: 0.08 },
  bottle: { w: 0.08, h: 0.26, d: 0.08 },
  can: { w: 0.066, h: 0.125, d: 0.066 },
  jar: { w: 0.09, h: 0.12, d: 0.09 },
  tin: { w: 0.12, h: 0.14, d: 0.12 },
  tube: { w: 0.075, h: 0.25, d: 0.075 },
  bag: { w: 0.24, h: 0.38, d: 0.09 },
  packet: { w: 0.2, h: 0.26, d: 0.06 },
}

export function specFor(id: string, kind: string): PackSpec {
  return PACKAGING[id] ?? DEFAULTS[kind] ?? { w: 0.12, h: 0.18, d: 0.08 }
}

export const PACKAGING: Record<string, PackSpec> = {
  // Pantry & Breakfast
  'brk-cornflakes': { w: 0.22, h: 0.33, d: 0.08 },
  'brk-oats': { w: 0.2, h: 0.3, d: 0.075 },
  'brk-rusk': { w: 0.24, h: 0.17, d: 0.07 },
  'brk-bread': { w: 0.3, h: 0.22, d: 0.1 },
  'brk-paratha': { w: 0.21, h: 0.25, d: 0.05 },
  'brk-salt': { w: 0.12, h: 0.17, d: 0.05 },
  'brk-lentils': { w: 0.15, h: 0.22, d: 0.06 },
  'brk-beans': { w: 0.085, h: 0.12, d: 0.085, cap: '#b9bec6' },
  'brk-pbutter': { w: 0.09, h: 0.12, d: 0.09, body: '#a8692a', cap: '#c8352b', paper: '#fff4dc' },
  'brk-jam': { w: 0.08, h: 0.11, d: 0.08, body: '#8c1325', cap: '#f4e4b5', paper: '#fff4dc' },
  'brk-ghee': { w: 0.13, h: 0.17, d: 0.13, cap: '#c9a227' },
  'brk-honey': { w: 0.075, h: 0.19, d: 0.075, body: '#d98400', cap: '#3a2a14', paper: '#fff4dc' },
  'brk-oil': { w: 0.09, h: 0.34, d: 0.09, body: '#e8b92a', cap: '#d6452f', paper: '#ffffff' },
  'brk-milk': { w: 0.085, h: 0.26, d: 0.085, body: '#f6f8fb' },
  'brk-rice': { w: 0.26, h: 0.4, d: 0.1, weight: 1.3 },
  'brk-flour': { w: 0.27, h: 0.42, d: 0.1, weight: 1.3 },
  'brk-sugar': { w: 0.15, h: 0.23, d: 0.07 },

  // Drinks
  'drk-mango': { w: 0.08, h: 0.25, d: 0.08, body: '#f7f1e3' },
  'drk-orange': { w: 0.08, h: 0.25, d: 0.08, body: '#f7f1e3' },
  'drk-apple': { w: 0.08, h: 0.25, d: 0.08, body: '#f3f7ea' },
  'drk-teabags': { w: 0.17, h: 0.12, d: 0.07 },
  'drk-cola': { w: 0.066, h: 0.125, d: 0.066, cap: '#c9ced6', weight: 1.4 },
  'drk-lemon': { w: 0.066, h: 0.125, d: 0.066, cap: '#c9ced6' },
  'drk-energy': { w: 0.06, h: 0.14, d: 0.06, cap: '#c9ced6' },
  'drk-sparkling': { w: 0.066, h: 0.125, d: 0.066, cap: '#c9ced6' },
  'drk-water': { w: 0.085, h: 0.31, d: 0.085, body: '#cfe8f6', cap: '#1a8fd0', paper: '#ffffff', weight: 1.4 },
  'drk-cola15': { w: 0.09, h: 0.33, d: 0.09, body: '#3a1d12', cap: '#c62832', paper: '#c62832' },
  'drk-rose': { w: 0.08, h: 0.27, d: 0.08, body: '#c2185b', cap: '#e8d9b0', paper: '#fff0f4' },
  'drk-lassi': { w: 0.07, h: 0.19, d: 0.07, body: '#fffaf0', cap: '#e8a31c', paper: '#fff6e0' },

  // Snacks & Treats
  'snk-biscuit': { w: 0.18, h: 0.1, d: 0.06 },
  'snk-wafer': { w: 0.15, h: 0.1, d: 0.06 },
  'snk-choc': { w: 0.2, h: 0.12, d: 0.05 },
  'snk-popcorn': { w: 0.17, h: 0.22, d: 0.06 },
  'snk-chips': { w: 0.24, h: 0.3, d: 0.08 },
  'snk-crisps': { w: 0.075, h: 0.25, d: 0.075, cap: '#2a2a2a' },
  'snk-nuts': { w: 0.12, h: 0.14, d: 0.12, cap: '#d9d9d9' },
  'snk-cashew': { w: 0.1, h: 0.12, d: 0.1, cap: '#d9d9d9' },
  'snk-gulab': { w: 0.12, h: 0.1, d: 0.12, cap: '#d9d9d9' },
  'snk-chocsyrup': { w: 0.07, h: 0.2, d: 0.07, body: '#3b1f14', cap: '#5a2d82', paper: '#f4e8ff' },
  'snk-ketchup': { w: 0.075, h: 0.22, d: 0.075, body: '#b8281c', cap: '#e8e8e8', paper: '#fff3ea' },
  'snk-chilli': { w: 0.055, h: 0.19, d: 0.055, body: '#c33a12', cap: '#1f7a3a', paper: '#fff1e4' },
  'snk-strawberry': { w: 0.065, h: 0.19, d: 0.065, body: '#d6285f', cap: '#ffffff', paper: '#fff0f5' },
}
