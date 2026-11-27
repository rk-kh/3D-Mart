export type Face = 1 | -1 // 1 = products face +X, -1 = products face -X

export interface ShelfRow {
  x: number
  faces: Face[]
}

export interface Aisle {
  id: string
  title: string
  subtitle: string
  x: number
  color: string
  palette: string[]
}

// Store interior: x from -10 to 10, z from -14 to 14
export const STORE = { halfWidth: 10, halfDepth: 14, height: 5.5 }

export const SHELF = {
  depth: 1,
  height: 2.5,
  zStart: -11,
  zEnd: 3,
  levels: [0.3, 0.85, 1.4, 1.95],
}

export const AISLES: Aisle[] = [
  {
    id: 'A',
    title: 'Pantry & Breakfast',
    subtitle: 'Aisle 1',
    x: -6.5,
    color: '#e8590c',
    palette: ['#e63946', '#f4a261', '#ffbe0b', '#8ac926', '#2a9d8f', '#ff7b00'],
  },
  {
    id: 'B',
    title: 'Drinks',
    subtitle: 'Aisle 2',
    x: 0,
    color: '#1971c2',
    palette: ['#1d70e8', '#00b4d8', '#7209b7', '#ef476f', '#06d6a0', '#ffd166'],
  },
  {
    id: 'C',
    title: 'Snacks & Treats',
    subtitle: 'Aisle 3',
    x: 6.5,
    color: '#9c36b5',
    palette: ['#ff006e', '#fb5607', '#ffbe0b', '#8338ec', '#3a86ff', '#e63946'],
  },
]

// Two walls shelves + two double-sided gondolas = three aisles between them
export const SHELF_ROWS: ShelfRow[] = [
  { x: -9.95, faces: [1] },
  { x: -3, faces: [-1, 1] },
  { x: 3, faces: [-1, 1] },
  { x: 9.95, faces: [-1] },
]

export function nearestAisle(x: number): number {
  let best = 0
  AISLES.forEach((a, i) => {
    if (Math.abs(a.x - x) < Math.abs(AISLES[best].x - x)) best = i
  })
  return best
}

// ---------------------------------------------------------------------------
// Phase 2: positions shared by the visuals (Decor, Checkout) and the collision map
// ---------------------------------------------------------------------------

// Refrigerated cases along the back wall
export const FRIDGE_XS = [-8.3, -5, -1.7, 1.7, 5, 8.3]
export const FRIDGE = { width: 3.1, depth: 0.9, z: -STORE.halfDepth + 0.45 }

// Fresh produce table (front left)
export const PRODUCE_TABLE = { x: -5.5, z: 8, width: 4, depth: 1.4 }

// Checkout counter (front right). The stacked baskets sit beside the counter.
export const CHECKOUT = { x: 5.2, z: 7, width: 3.5, depth: 1 }

// First-person player (units are meters)
export const PLAYER = {
  radius: 0.3, // collision circle on the floor
  eyeHeight: 1.7,
  speed: 3.2, // meters per second
  smoothing: 14, // higher = snappier acceleration
  fov: 70,
  sensitivity: 0.0022, // radians per mouse pixel
  start: { x: 0, z: 1.5 }, // middle of Aisle 2, looking down the aisle (toward -Z)
}

// ---------------------------------------------------------------------------
// Phase 3: product interaction
// ---------------------------------------------------------------------------
export const INTERACTION = {
  range: 3, // how far (meters) the crosshair can reach to target a product
  checkInterval: 0.05, // seconds between raycasts (20 per second is plenty and keeps it light)
}

// ---------------------------------------------------------------------------
// Phase 6: entrance, intro and checkout area
// ---------------------------------------------------------------------------

// The doorway cut into the front wall (z = +14), centered on x = 0
export const ENTRANCE = { halfWidth: 2, height: 3.2 }

// Entrance animation: the shopper walks in a straight line down the middle of Aisle 2, ending exactly on the
// first-person spawn point, so the hand-over to walking is seamless.
export const INTRO = {
  duration: 6.4, // seconds (the Skip button ends it at any time)
  startZ: 19, // outside, a few steps from the door
  walkTime: 6.0,
}

// The player is "at the checkout" when within this distance of the counter (meters, from the counter's edge)
export const CHECKOUT_ZONE = { enter: 1.5, leave: 2.6 }
