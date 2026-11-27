import { AISLE_PRODUCTS } from '../data/products'
import type { Product } from '../data/products'
import { AISLES, SHELF, SHELF_ROWS, nearestAisle } from './constants'
import { specFor } from './packaging'

// Where every package sits on the shelves. Pure data (no three.js), and identical on every load.
export interface Placement {
  x: number
  y: number
  z: number
  rotY: number // 0 = printed front faces +Z. +/- PI/2 turns it toward the aisle
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const MAX_HEIGHT = 0.48 // clear height between two planks
const PLANK_FRONT = 0.47 // the front edge of the packages sits just behind the price lip (0.49)
const END_MARGIN = 0.12

export function buildPlacements(): Map<string, Placement[]> {
  const rand = mulberry32(2026)
  const result = new Map<string, Placement[]>()

  for (const row of SHELF_ROWS) {
    for (const face of row.faces) {
      const aisle = AISLES[nearestAisle(row.x + face * 0.27)]
      const pool = AISLE_PRODUCTS[aisle.id as 'A' | 'B' | 'C']

      SHELF.levels.forEach((ly, level) => {
        const base = ly + 0.025 // top surface of the plank
        const zMax = SHELF.zEnd - END_MARGIN
        let z = SHELF.zStart + END_MARGIN

        // Bulky heavy things sit low, light things high, like a real store
        const weightFor = (p: Product) => {
          const spec = specFor(p.id, p.shape as never)
          let w = spec.weight ?? 1
          if (spec.h >= 0.3) w *= level <= 1 ? 2.2 : 0.2
          if (spec.h <= 0.14) w *= level >= 2 ? 1.5 : 0.9
          return spec.h > MAX_HEIGHT ? 0 : w
        }

        const pick = (): Product => {
          const weights = pool.map(weightFor)
          let roll = rand() * weights.reduce((a, b) => a + b, 0)
          for (let i = 0; i < pool.length; i++) {
            roll -= weights[i]
            if (roll <= 0) return pool[i]
          }
          return pool[pool.length - 1]
        }

        while (z < zMax - 0.05) {
          if (rand() < 0.06) {
            z += 0.1 + rand() * 0.22 // an empty spot, as if something just sold out
            continue
          }
          const product = pick()
          const spec = specFor(product.id, product.shape as never)
          const facings = 2 + Math.floor(rand() * 3) // 2 to 4 of the same product side by side

          for (let f = 0; f < facings; f++) {
            const w = spec.w * (0.985 + rand() * 0.03)
            if (z + w > zMax) break
            const list = result.get(product.id) ?? []
            list.push({
              x: row.x + face * (PLANK_FRONT - spec.d / 2) + (rand() - 0.5) * 0.012,
              y: base + spec.h / 2,
              z: z + w / 2,
              rotY: face * (Math.PI / 2) + (rand() - 0.5) * 0.07,
            })
            result.set(product.id, list)
            z += w + 0.004 + rand() * 0.01
          }
          z += 0.015 + rand() * 0.05 // space between different products
        }
      })
    }
  }
  return result
}
