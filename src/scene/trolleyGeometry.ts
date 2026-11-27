import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Shared by the first-person trolley and anything that needs to know where its basket is.
// Coordinates: the origin is the middle of the handle, +y is up and the basket extends toward -z (away from the shopper).

// Drives the little "dip" the trolley gives when an item lands in it (set to 1, decays on its own; no React state)
export const trolleyState = { kick: 0 }

export const BASKET = { rearZ: -0.25, frontZ: -0.95, rimY: -0.12, floorY: -0.46, halfRim: 0.29, halfFloor: 0.25 }

// Where the handle sits relative to the player's eyes (below and in front of them, in the lower part of the view)
export const HANDLE_OFFSET: [number, number, number] = [0, -0.54, -0.7]

// The middle of the basket in the same eye-relative frame: flying items end here
export const BASKET_TARGET = new THREE.Vector3(
  HANDLE_OFFSET[0],
  HANDLE_OFFSET[1] + BASKET.floorY + 0.16,
  HANDLE_OFFSET[2] + (BASKET.rearZ + BASKET.frontZ) / 2,
)

type V3 = [number, number, number]

// A thin square bar from a to b
function bar(a: V3, b: V3, t = 0.013): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a)
  const to = new THREE.Vector3(...b)
  const dir = to.clone().sub(from)
  const geometry = new THREE.BoxGeometry(t, t, dir.length())
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize())
  geometry.applyMatrix4(new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), quat, new THREE.Vector3(1, 1, 1)))
  return geometry
}

/** The wire basket: rim, floor, posts and a lattice, all merged into ONE geometry (one draw call). */
export function createTrolleyFrame(withLegs = false): THREE.BufferGeometry {
  const { rearZ: rz, frontZ: fz, rimY: ry, floorY: fy, halfRim: hr, halfFloor: hf } = BASKET
  const bars: THREE.BufferGeometry[] = []
  const add = (a: V3, b: V3) => bars.push(bar(a, b))

  // uprights from the handle to the rear rim, and the rim itself
  for (const s of [-1, 1]) add([s * 0.27, 0, 0], [s * hr, ry, rz])
  add([-hr, ry, rz], [hr, ry, rz])
  add([-hr, ry, fz], [hr, ry, fz])
  add([-hr, ry, rz], [-hr, ry, fz])
  add([hr, ry, rz], [hr, ry, fz])

  // floor frame
  const z0 = rz - 0.03
  const z1 = fz + 0.03
  add([-hf, fy, z0], [hf, fy, z0])
  add([-hf, fy, z1], [hf, fy, z1])
  add([-hf, fy, z0], [-hf, fy, z1])
  add([hf, fy, z0], [hf, fy, z1])

  // posts: corners and middles
  const zm = (rz + fz) / 2
  for (const s of [-1, 1]) {
    add([s * hf, fy, z0], [s * hr, ry, rz])
    add([s * hf, fy, z1], [s * hr, ry, fz])
    add([s * hf, fy, zm], [s * hr, ry, zm])
  }
  add([0, fy, z0], [0, ry, rz])
  add([0, fy, z1], [0, ry, fz])

  // lattice on the sides and the ends, at two heights
  for (const t of [0.34, 0.68]) {
    const y = fy + (ry - fy) * t
    const half = hf + (hr - hf) * t
    add([-half, y, rz], [-half, y, fz])
    add([half, y, rz], [half, y, fz])
    add([-half, y, rz], [half, y, rz])
    add([-half, y, fz], [half, y, fz])
  }

  // floor lattice
  for (const x of [-0.12, 0, 0.12]) add([x, fy, z0], [x, fy, z1])
  for (const k of [0.25, 0.5, 0.75]) {
    const z = z0 + (z1 - z0) * k
    add([-hf, fy, z], [hf, fy, z])
  }

  if (withLegs) {
    // legs and a lower rail down to the floor (the handle sits about 1 m above it)
    const ground = -1.0
    for (const s of [-1, 1]) {
      add([s * hf, fy, z0], [s * (hf - 0.02), ground + 0.05, z0 + 0.04])
      add([s * hf, fy, z1], [s * (hf - 0.02), ground + 0.05, z1 - 0.04])
      add([s * (hf - 0.02), ground + 0.05, z0 + 0.04], [s * (hf - 0.02), ground + 0.05, z1 - 0.04])
    }
    add([-hf + 0.02, ground + 0.05, z0 + 0.04], [hf - 0.02, ground + 0.05, z0 + 0.04])
    add([-hf + 0.02, ground + 0.05, z1 - 0.04], [hf - 0.02, ground + 0.05, z1 - 0.04])
    for (const s of [-1, 1]) for (const z of [z0 + 0.04, z1 - 0.04]) add([s * (hf - 0.02), ground + 0.05, z], [s * (hf - 0.02), ground, z])
  }

  const merged = mergeGeometries(bars)
  bars.forEach((g) => g.dispose())
  return merged
}

// Resting places for the groceries in the basket (up to 20). The far end fills first: it is the easiest part to see.
export const BASKET_SLOTS: { x: number; z: number; rot: number }[] = (() => {
  const slots: { x: number; z: number; rot: number }[] = []
  const xs = [-0.165, -0.055, 0.055, 0.165]
  const zs = [-0.81, -0.7, -0.59, -0.48, -0.37]
  zs.forEach((z, r) =>
    xs.forEach((x, c) => slots.push({ x: x + Math.sin(r * 3 + c) * 0.006, z: z + Math.cos(r + c * 2) * 0.006, rot: Math.sin(r * 5 + c * 7) * 0.5 })),
  )
  return slots
})()
export const MAX_BASKET_ITEMS = BASKET_SLOTS.length
