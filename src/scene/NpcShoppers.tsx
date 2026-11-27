import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { dynamicObstacles } from './collision'
import type { Circle } from './collision'
import { CHECKOUT } from './constants'
import { LANES, NEIGHBORS, NODES, OUT_Z, pickNext } from './npcPaths'
import { createTrolleyFrame } from './trolleyGeometry'

// ---------------------------------------------------------------------------
// Who is in the store
// ---------------------------------------------------------------------------

type Outfit = 'tee' | 'kameez' | 'jacket'
type HairStyle = 'short' | 'long' | 'cap' | 'covered' | 'none'

interface NpcSpec {
  id: string
  outfit: Outfit
  shirt: string
  pants: string
  skin: string
  hair: string
  hairStyle: HairStyle
  scarf?: string // dupatta / head covering
  height: number
  trolley: boolean
  speed: number // meters per second
  start: string // path node to start at
  cashier?: boolean
}

const SPECS: NpcSpec[] = [
  { id: 'cashier', outfit: 'tee', shirt: '#1f9d57', pants: '#27303f', skin: '#d9a47c', hair: '#2a1d16', hairStyle: 'cap', height: 1, trolley: false, speed: 0, start: 'C3', cashier: true },
  { id: 'a', outfit: 'kameez', shirt: '#7c3aed', pants: '#e9e4f7', skin: '#e0ac84', hair: '#1a1a1a', hairStyle: 'covered', scarf: '#f5b942', height: 0.96, trolley: false, speed: 1.0, start: 'A1' },
  { id: 'b', outfit: 'tee', shirt: '#2a7fc4', pants: '#2c3e63', skin: '#c68642', hair: '#1a1a1a', hairStyle: 'short', height: 1.04, trolley: true, speed: 0.95, start: 'C0' },
  { id: 'c', outfit: 'jacket', shirt: '#475569', pants: '#3f3f46', skin: '#f1c9a5', hair: '#6b4423', hairStyle: 'short', height: 1.02, trolley: false, speed: 1.15, start: 'BN' },
  { id: 'd', outfit: 'kameez', shirt: '#0d9488', pants: '#0f766e', skin: '#e0ac84', hair: '#2a1d16', hairStyle: 'long', scarf: '#f8fafc', height: 0.94, trolley: false, speed: 0.9, start: 'P' },
  { id: 'e', outfit: 'kameez', shirt: '#f1f5f9', pants: '#f1f5f9', skin: '#c68642', hair: '#2a1d16', hairStyle: 'cap', height: 1.06, trolley: false, speed: 1.05, start: 'H2' },
  { id: 'f', outfit: 'tee', shirt: '#e11d48', pants: '#2c3e63', skin: '#8d5524', hair: '#1a1a1a', hairStyle: 'long', height: 0.97, trolley: true, speed: 0.85, start: 'A3' },
]

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------
// Simulation state (plain objects: it changes every frame, so it never goes through React)
// ---------------------------------------------------------------------------

interface Waypoint {
  x: number
  z: number
  kind: 'move' | 'browse' | 'pay' | 'exit'
  node?: string
  face?: number
  duration?: number
}

interface Parts {
  root: THREE.Group | null
  legL: THREE.Group | null
  legR: THREE.Group | null
  armL: THREE.Group | null
  armR: THREE.Group | null
  body: THREE.Group | null
  head: THREE.Group | null
}

interface Npc {
  spec: NpcSpec
  x: number
  z: number
  yaw: number
  face: number // the direction to turn to while standing still (at a shelf, at the counter)
  phase: number
  speedNow: number
  node: string
  prev: string | null
  wp: Waypoint | null
  pause: number
  pauseKind: 'browse' | 'pay' | null
  blocked: number
  outside: boolean
  outTimer: number
  leaving: boolean
  ox: number
  zo: number
  hx: number
  doorX: number
  rand: () => number
  circle: Circle
  parts: Parts
  clock: number
}

const RADIUS = 0.34

function nodePos(npc: Npc, id: string): { x: number; z: number } {
  const n = NODES[id]
  switch (n.kind) {
    case 'lane':
      return { x: n.x + npc.ox, z: n.z }
    case 'cross':
      return { x: n.x + npc.ox, z: n.z + (n.z > 0 ? npc.zo : npc.zo * 0.5) }
    case 'hall':
      return { x: n.x + npc.hx, z: n.z }
    case 'door':
    case 'out':
      return { x: n.x + npc.doorX, z: n.z }
    case 'produce':
      return { x: n.x + npc.ox * 0.3, z: n.z }
    default:
      return { x: n.x + npc.hx * 0.3, z: n.z }
  }
}

// Shortest route to a node: used when a walker decides to leave through the door
function nextToward(from: string, to: string): string {
  const prev = new Map<string, string>()
  const queue = [from]
  const seen = new Set([from])
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === to) break
    for (const n of NEIGHBORS[cur]) {
      if (!seen.has(n)) {
        seen.add(n)
        prev.set(n, cur)
        queue.push(n)
      }
    }
  }
  let step = to
  while (prev.has(step) && prev.get(step) !== from) step = prev.get(step)!
  return prev.has(step) || step === to ? step : from
}

function angleDiff(a: number, b: number) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}

interface World {
  avoidCenter: boolean
  outside: number // how many walkers are currently outside
}

function createNpc(spec: NpcSpec, index: number): Npc {
  const rand = mulberry32(1234 + index * 977)
  const npc: Npc = {
    spec,
    x: 0,
    z: 0,
    yaw: 0,
    face: 0,
    phase: rand() * 6,
    speedNow: 0,
    node: spec.start,
    prev: null,
    wp: null,
    pause: 0,
    pauseKind: null,
    blocked: 0,
    outside: false,
    outTimer: 0,
    leaving: false,
    ox: (rand() - 0.5) * 2,
    zo: (rand() - 0.5) * 1.2,
    hx: rand() - 0.5,
    doorX: (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.4),
    rand,
    circle: { x: 0, z: 0, r: RADIUS },
    parts: { root: null, legL: null, legR: null, armL: null, armR: null, body: null, head: null },
    clock: rand() * 10,
  }
  if (spec.cashier) {
    // behind the counter, facing the customers
    npc.x = CHECKOUT.x + 0.9
    npc.z = CHECKOUT.z - CHECKOUT.depth / 2 - 0.55
    npc.yaw = Math.PI
  } else {
    const p = nodePos(npc, spec.start)
    npc.x = p.x
    npc.z = p.z
    npc.yaw = rand() * Math.PI * 2
  }
  npc.circle.x = npc.x
  npc.circle.z = npc.z
  return npc
}

// Decide what to do after finishing a stop
function planNext(npc: Npc, world: World) {
  const next = npc.leaving ? nextToward(npc.node, 'Out') : pickNext(npc.node, npc.prev, npc.rand, world.avoidCenter, false)
  const p = nodePos(npc, next)
  npc.wp = { x: p.x, z: p.z, kind: 'move', node: next }
}

// Reached a waypoint: decide whether to browse, pay, leave...
function arrive(npc: Npc, wp: Waypoint, world: World) {
  npc.wp = null
  if (wp.kind === 'browse' || wp.kind === 'pay') {
    npc.pause = wp.duration ?? 3
    npc.pauseKind = wp.kind
    npc.face = wp.face ?? npc.yaw
    return
  }
  if (wp.kind === 'exit') {
    npc.outside = true
    npc.outTimer = 6 + npc.rand() * 8
    npc.circle.r = 0
    npc.leaving = false
    return
  }
  // a normal move: we are standing on a node
  npc.prev = npc.node
  npc.node = wp.node ?? npc.node
  const node = NODES[npc.node]
  const r = npc.rand

  if (node.kind === 'lane' && node.lane && r() < 0.55) {
    // step up to a shelf and look at the products
    const lane = LANES[node.lane]
    const side = r() < 0.5 ? -1 : 1
    npc.wp = { x: side < 0 ? lane.left : lane.right, z: node.z + (r() - 0.5) * 0.8, kind: 'browse', face: side < 0 ? Math.PI / 2 : -Math.PI / 2, duration: 3 + r() * 4 }
    return
  }
  if (node.kind === 'produce') {
    npc.wp = { x: npc.x, z: npc.z, kind: 'browse', face: Math.PI, duration: 4 + r() * 4 }
    return
  }
  if (node.kind === 'pay') {
    npc.wp = { x: npc.x, z: npc.z, kind: 'pay', face: 0, duration: 4 + r() * 3 }
    return
  }
  if (node.id === 'Hm' && !world.avoidCenter && world.outside < 1 && r() < 0.4) npc.leaving = true
  if (node.kind === 'out') {
    npc.wp = { x: npc.x, z: npc.z, kind: 'exit' }
    return
  }
  planNext(npc, world)
}

// ---------------------------------------------------------------------------
// Looks
// ---------------------------------------------------------------------------

interface Shared {
  mat: (color: string, rough?: number) => THREE.MeshStandardMaterial
  cache: Map<string, THREE.MeshStandardMaterial> // every material handed out, so they can all be disposed
  frame: THREE.BufferGeometry
  metal: THREE.MeshStandardMaterial
}

function NpcFigure({ npc, shared }: { npc: Npc; shared: Shared }) {
  const s = npc.spec
  const { mat } = shared
  const kameez = s.outfit === 'kameez'
  const trolleyItems: [string, [number, number, number], [number, number, number]][] = [
    ['#f59e0b', [0.16, 0.26, 0.12], [-0.12, -0.3, -0.45]],
    ['#2a7fc4', [0.14, 0.2, 0.12], [0.1, -0.33, -0.62]],
    ['#c62832', [0.2, 0.14, 0.14], [0.02, -0.38, -0.8]],
  ]

  return (
    <group ref={(g) => void (npc.parts.root = g)} scale={s.height}>
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={(g) => void (side < 0 ? (npc.parts.legL = g) : (npc.parts.legR = g))} position={[side * 0.095, 0.92, 0]}>
          <mesh position={[0, -0.34, 0]} material={mat(s.pants)}>
            <capsuleGeometry args={[kameez ? 0.085 : 0.07, 0.5, 4, 8]} />
          </mesh>
          <mesh position={[0, -0.8, -0.05]} material={mat('#26292f')}>
            <boxGeometry args={[0.12, 0.08, 0.26]} />
          </mesh>
        </group>
      ))}

      <group ref={(g) => void (npc.parts.body = g)}>
        <mesh position={[0, 1.2, 0]} material={mat(s.shirt)}>
          <capsuleGeometry args={[s.outfit === 'jacket' ? 0.2 : 0.18, 0.42, 4, 10]} />
        </mesh>
        {kameez && (
          <mesh position={[0, 0.86, 0]} material={mat(s.shirt)}>
            <cylinderGeometry args={[0.19, 0.25, 0.62, 12]} />
          </mesh>
        )}
        {s.scarf && s.hairStyle !== 'covered' && (
          <mesh position={[0, 1.4, 0.0]} rotation={[0.2, 0, 0]} material={mat(s.scarf)}>
            <boxGeometry args={[0.46, 0.05, 0.26]} />
          </mesh>
        )}
        <group ref={(g) => void (npc.parts.head = g)} position={[0, 1.66, 0]}>
          <mesh material={mat(s.skin)}>
            <sphereGeometry args={[0.115, 14, 12]} />
          </mesh>
          {s.hairStyle === 'covered' ? (
            <mesh position={[0, 0.02, 0.01]} scale={[1.08, 1.05, 1.1]} material={mat(s.scarf ?? '#f5b942')}>
              <sphereGeometry args={[0.125, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72]} />
            </mesh>
          ) : s.hairStyle !== 'none' ? (
            <mesh position={[0, 0.045, 0.025]} scale={[1, 0.8, 1.02]} material={mat(s.hair)}>
              <sphereGeometry args={[0.122, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            </mesh>
          ) : null}
          {s.hairStyle === 'long' && (
            <mesh position={[0, -0.06, 0.09]} material={mat(s.hair)}>
              <boxGeometry args={[0.22, 0.28, 0.07]} />
            </mesh>
          )}
          {s.hairStyle === 'cap' && (
            <>
              <mesh position={[0, 0.075, 0]} material={mat('#1f9d57')}>
                <sphereGeometry args={[0.125, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
              </mesh>
              <mesh position={[0, 0.05, -0.15]} material={mat('#1f9d57')}>
                <boxGeometry args={[0.18, 0.02, 0.12]} />
              </mesh>
            </>
          )}
        </group>
        {([-1, 1] as const).map((side) => (
          <group key={side} ref={(g) => void (side < 0 ? (npc.parts.armL = g) : (npc.parts.armR = g))} position={[side * 0.235, 1.42, 0]}>
            <mesh position={[0, -0.26, 0]} material={mat(s.shirt)}>
              <capsuleGeometry args={[0.05, 0.38, 4, 8]} />
            </mesh>
            <mesh position={[0, -0.55, 0]} material={mat(s.skin)}>
              <sphereGeometry args={[0.055, 10, 8]} />
            </mesh>
          </group>
        ))}
      </group>

      {s.trolley && (
        <group position={[0, 1.0, -0.42]}>
          <mesh geometry={shared.frame} material={shared.metal} />
          <mesh rotation={[0, 0, Math.PI / 2]} material={mat('#e63946')}>
            <cylinderGeometry args={[0.02, 0.02, 0.56, 8]} />
          </mesh>
          {trolleyItems.map(([color, size, pos], i) => (
            <mesh key={i} position={pos} material={mat(color)}>
              <boxGeometry args={size} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}

// ---------------------------------------------------------------------------
// The component
// ---------------------------------------------------------------------------

interface NpcShoppersProps {
  /** While the entrance animation plays the walkers keep off the middle of the store */
  avoidCenter: boolean
}

export default function NpcShoppers({ avoidCenter }: NpcShoppersProps) {
  const camera = useThree((s) => s.camera)

  const npcs = useMemo(() => SPECS.map((spec, i) => createNpc(spec, i)), [])
  const world = useMemo<World>(() => ({ avoidCenter, outside: 0 }), []) // eslint-disable-line react-hooks/exhaustive-deps

  const shared = useMemo<Shared>(() => {
    const cache = new Map<string, THREE.MeshStandardMaterial>()
    return {
      cache,
      mat: (color, rough = 0.8) => {
        let m = cache.get(color + rough)
        if (!m) {
          m = new THREE.MeshStandardMaterial({ color, roughness: rough })
          cache.set(color + rough, m)
        }
        return m
      },
      frame: createTrolleyFrame(true),
      metal: new THREE.MeshStandardMaterial({ color: '#b9c0ca', roughness: 0.45, metalness: 0.3 }),
    }
  }, [])

  useEffect(() => {
    world.avoidCenter = avoidCenter
  }, [avoidCenter, world])

  // Register the people as soft obstacles so the player cannot walk through them
  useEffect(() => {
    for (const npc of npcs) dynamicObstacles.push(npc.circle)
    return () => {
      for (const npc of npcs) {
        const i = dynamicObstacles.indexOf(npc.circle)
        if (i >= 0) dynamicObstacles.splice(i, 1)
      }
    }
  }, [npcs])

  useEffect(
    () => () => {
      shared.frame.dispose()
      shared.metal.dispose()
      shared.cache.forEach((m) => m.dispose())
    },
    [shared],
  )

  const stepAll = (dt: number) => {
    world.outside = npcs.filter((n) => n.outside).length

    for (const npc of npcs) {
      npc.clock += dt
      const root = npc.parts.root
      if (!root) continue

      if (npc.spec.cashier) {
        // standing behind the register: a slight sway and a scanning arm
        root.position.set(npc.x, 0, npc.z)
        root.rotation.y = npc.yaw
        if (npc.parts.armR) npc.parts.armR.rotation.x = 0.9 + Math.sin(npc.clock * 1.4) * 0.35
        if (npc.parts.armL) npc.parts.armL.rotation.x = 0.7
        if (npc.parts.body) npc.parts.body.position.y = Math.sin(npc.clock * 1.8) * 0.004
        continue
      }

      // inside or outside?
      if (npc.outside) {
        root.visible = false
        npc.outTimer -= dt
        if (npc.outTimer <= 0) {
          const p = nodePos(npc, 'Out')
          npc.x = p.x
          npc.z = OUT_Z
          npc.yaw = 0
          npc.node = 'Out'
          npc.prev = null
          npc.outside = false
          npc.circle.r = RADIUS
          root.visible = true
          planNext(npc, world)
        }
        continue
      }
      root.visible = true

      let speed = 0
      if (npc.pause > 0) {
        // standing still: face the shelf / the counter, look around, reach out
        npc.pause -= dt
        npc.yaw += angleDiff(npc.face, npc.yaw) * Math.min(1, 5 * dt)
        if (npc.pause <= 0) {
          npc.pauseKind = null
          planNext(npc, world)
        }
      } else if (!npc.wp) {
        planNext(npc, world)
      } else {
        const wp = npc.wp
        const dx = wp.x - npc.x
        const dz = wp.z - npc.z
        const dist = Math.hypot(dx, dz)
        if (dist < 0.14) {
          npc.x = wp.x
          npc.z = wp.z
          arrive(npc, wp, world)
        } else {
          const ux = dx / dist
          const uz = dz / dist
          // turn toward where we are going, slowing down while turning
          const target = Math.atan2(-ux, -uz)
          const err = angleDiff(target, npc.yaw)
          npc.yaw += err * Math.min(1, 6 * dt)
          const align = Math.max(0, Math.cos(err))

          // wait if the player or another walker is right in front
          let blocked = false
          const check = (ox: number, oz: number) => {
            const bx = ox - npc.x
            const bz = oz - npc.z
            const bd = Math.hypot(bx, bz)
            if (bd < 1.05 && bd > 0.01 && (bx * ux + bz * uz) / bd > 0.5) blocked = true
          }
          check(camera.position.x, camera.position.z)
          for (const o of npcs) if (o !== npc && !o.outside) check(o.x, o.z)

          if (blocked) {
            npc.blocked += dt
            if (npc.blocked > 3) {
              // Stuck behind someone: back off to the last node along the SAME route (a straight line already known to be
              // clear). Re-planning from here could cut a diagonal across a shelf corner.
              npc.blocked = 0
              const back = nodePos(npc, npc.node)
              npc.wp = { x: back.x, z: back.z, kind: 'move', node: npc.node }
            }
          } else {
            npc.blocked = 0
            speed = npc.spec.speed * (0.35 + 0.65 * align)
            npc.x += ux * speed * dt
            npc.z += uz * speed * dt
          }
        }
      }

      npc.speedNow += (speed - npc.speedNow) * Math.min(1, 8 * dt)
      npc.phase += npc.speedNow * dt * 4.4
      npc.circle.x = npc.x
      npc.circle.z = npc.z

      // apply to the model
      root.position.set(npc.x, 0, npc.z)
      root.rotation.y = npc.yaw
      const walk = Math.min(1, npc.speedNow / 1.0)
      const swing = Math.sin(npc.phase) * 0.6 * walk
      if (npc.parts.legL) npc.parts.legL.rotation.x = swing
      if (npc.parts.legR) npc.parts.legR.rotation.x = -swing
      const holding = npc.spec.trolley
      if (npc.parts.armL) npc.parts.armL.rotation.x = holding ? 1.15 : -swing * 0.9
      if (npc.parts.armR) {
        npc.parts.armR.rotation.x = holding
          ? 1.15
          : npc.pauseKind === 'browse'
            ? 1.35 + Math.sin(npc.clock * 1.6) * 0.18 // reaching toward a product
            : swing * 0.9
      }
      if (npc.parts.head) npc.parts.head.rotation.y = npc.pause > 0 ? Math.sin(npc.clock * 0.9) * 0.45 : 0
      if (npc.parts.body) npc.parts.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.02 * walk
    }
  }

  const step = useRef(stepAll)
  useEffect(() => {
    step.current = stepAll
  })
  useFrame((_, delta) => step.current(Math.min(delta, 0.05)))

  // Test hook for automated browser tests: fast-forward the simulation and read positions. Removed from production builds.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __npcs?: unknown }).__npcs = {
      step: (seconds: number) => {
        for (let t = 0; t < seconds; t += 0.05) step.current(0.05)
      },
      state: () => npcs.map((n) => ({ id: n.spec.id, x: +n.x.toFixed(2), z: +n.z.toFixed(2), node: n.node, outside: n.outside, pause: +n.pause.toFixed(1), kind: n.pauseKind })),
    }
  }, [npcs])

  return (
    <group>
      {npcs.map((npc) => (
        <NpcFigure key={npc.spec.id} npc={npc} shared={shared} />
      ))}
    </group>
  )
}
