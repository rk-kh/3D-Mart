import { CHECKOUT, FRIDGE, FRIDGE_XS, PLAYER, PRODUCE_TABLE, SHELF, SHELF_ROWS, STORE } from './constants'

// Axis-aligned rectangle on the floor plane (x/z). Every solid obstacle is one of these.
export interface Rect {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

function rect(cx: number, cz: number, width: number, depth: number): Rect {
  return { minX: cx - width / 2, maxX: cx + width / 2, minZ: cz - depth / 2, maxZ: cz + depth / 2 }
}

function buildObstacles(): Rect[] {
  const list: Rect[] = []

  // Shelves: same math as ShelfUnit in Shelves.tsx (double-sided = full depth, wall shelves = half depth)
  const length = SHELF.zEnd - SHELF.zStart
  const cz = (SHELF.zStart + SHELF.zEnd) / 2
  for (const row of SHELF_ROWS) {
    const double = row.faces.length === 2
    const d = double ? SHELF.depth : SHELF.depth / 2
    const cx = row.x + (double ? 0 : row.faces[0] * (d / 2))
    list.push(rect(cx, cz, d + 0.04, length + 0.04)) // top frame is the widest part
  }

  // Refrigerated cases on the back wall (body + glass front)
  for (const x of FRIDGE_XS) {
    list.push(rect(x, FRIDGE.z + 0.01, FRIDGE.width, FRIDGE.depth + 0.02))
  }

  // Produce table
  list.push(rect(PRODUCE_TABLE.x, PRODUCE_TABLE.z, PRODUCE_TABLE.width, PRODUCE_TABLE.depth))

  // Checkout counter and the stack of baskets next to it (basket offsets match Checkout.tsx)
  list.push(rect(CHECKOUT.x, CHECKOUT.z, CHECKOUT.width, CHECKOUT.depth))
  list.push(rect(CHECKOUT.x - 2.3, CHECKOUT.z + 0.1, 0.5, 0.34))

  return list
}

export const OBSTACLES: Rect[] = buildObstacles()

// People walking around the store (and the cashier). They keep their own entries up to date each frame.
export interface Circle {
  x: number
  z: number
  r: number
}
export const dynamicObstacles: Circle[] = []

// The player's center must stay inside this box (store walls minus the player radius)
const WALL_MARGIN = 0.05
export const WALK_BOUNDS: Rect = {
  minX: -STORE.halfWidth + PLAYER.radius + WALL_MARGIN,
  maxX: STORE.halfWidth - PLAYER.radius - WALL_MARGIN,
  minZ: -STORE.halfDepth + PLAYER.radius + WALL_MARGIN,
  maxZ: STORE.halfDepth - PLAYER.radius - WALL_MARGIN,
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * Pushes a circle (the player) out of every obstacle and back inside the store.
 * Pushing along the contact normal means the player slides along walls and rolls
 * around corners instead of sticking. A few passes settle tight spots between obstacles.
 */
export function resolveCollisions(pos: { x: number; z: number }, radius: number = PLAYER.radius) {
  for (let pass = 0; pass < 3; pass++) {
    for (const o of OBSTACLES) {
      const nearestX = clamp(pos.x, o.minX, o.maxX)
      const nearestZ = clamp(pos.z, o.minZ, o.maxZ)
      const dx = pos.x - nearestX
      const dz = pos.z - nearestZ
      const distSq = dx * dx + dz * dz

      if (distSq >= radius * radius) continue

      if (distSq > 1e-10) {
        // Circle touches a face or corner: move out along the normal
        const dist = Math.sqrt(distSq)
        const push = (radius - dist) / dist
        pos.x += dx * push
        pos.z += dz * push
      } else {
        // Center is inside the rectangle: leave through the nearest side
        const left = pos.x - o.minX
        const right = o.maxX - pos.x
        const front = pos.z - o.minZ
        const back = o.maxZ - pos.z
        const m = Math.min(left, right, front, back)
        if (m === left) pos.x = o.minX - radius
        else if (m === right) pos.x = o.maxX + radius
        else if (m === front) pos.z = o.minZ - radius
        else pos.z = o.maxZ + radius
      }
    }

    // people are soft circles: the player is pushed around them, the same way they are pushed off a shelf
    for (const c of dynamicObstacles) {
      if (c.r <= 0) continue
      const dx = pos.x - c.x
      const dz = pos.z - c.z
      const min = c.r + radius
      const d2 = dx * dx + dz * dz
      if (d2 >= min * min) continue
      const d = Math.sqrt(d2)
      if (d > 1e-6) {
        pos.x += (dx / d) * (min - d)
        pos.z += (dz / d) * (min - d)
      } else {
        pos.x += min // exactly on top of each other: step aside
      }
    }

    pos.x = clamp(pos.x, WALK_BOUNDS.minX, WALK_BOUNDS.maxX)
    pos.z = clamp(pos.z, WALK_BOUNDS.minZ, WALK_BOUNDS.maxZ)
  }
}
