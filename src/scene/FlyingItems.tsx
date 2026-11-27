import { useEffect, useRef } from 'react'
import type { MutableRefObject, RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export interface FlightApi {
  /** Lift a copy of one shelf item and fly it to the on-screen cart icon (ndc = where that icon is, -1..1) */
  launch: (mesh: THREE.InstancedMesh, index: number, ndc: { x: number; y: number }) => void
}

interface FlyingItemsProps {
  apiRef: MutableRefObject<FlightApi | null>
  /** The first-person trolley: items fly into its basket. Without it they fly to the cart icon instead. */
  target?: RefObject<THREE.Object3D | null>
  /** The basket's position in the target's own space */
  targetLocal?: THREE.Vector3
  /** Called when a flying item reaches the cart (for the little "bump" on the cart icon) */
  onArrive: () => void
}

interface Flight {
  item: THREE.Mesh
  ownMaterial: THREE.Material | null // only set when the copy needed its own color (the produce table)
  from: THREE.Vector3
  quat: THREE.Quaternion
  scale: THREE.Vector3
  ndc: THREE.Vector2
  t: number
}

const DURATION = 0.9 // seconds
const LIFT_END = 0.22 // the first part of the flight: the item rises off the shelf
const MAX_FLIGHTS = 8

const smooth = (t: number) => t * t * (3 - 2 * t)
const easeOut = (t: number) => 1 - (1 - t) * (1 - t)

/**
 * The "I picked that up" animation: a copy of the product lifts off its shelf, arcs toward the camera and shrinks
 * into the cart icon. The shelf keeps its product (it stands for inventory), so nothing is ever removed.
 * Pure Three.js on refs: no React state while it plays.
 */
export default function FlyingItems({ apiRef, target: trolley, targetLocal, onArrive }: FlyingItemsProps) {
  const camera = useThree((s) => s.camera)
  const groupRef = useRef<THREE.Group>(null)
  const flights = useRef<Flight[]>([])
  const arrive = useRef(onArrive)
  useEffect(() => {
    arrive.current = onArrive
  })

  const tmp = useRef({
    a: new THREE.Vector3(),
    b: new THREE.Vector3(),
    c: new THREE.Vector3(),
    lifted: new THREE.Vector3(),
    target: new THREE.Vector3(),
    q: new THREE.Quaternion(),
    spin: new THREE.Quaternion(),
    axis: new THREE.Vector3(0.25, 1, 0.12).normalize(),
    matrix: new THREE.Matrix4(),
    color: new THREE.Color(),
  })

  useEffect(() => {
    const group = groupRef.current
    const remove = (f: Flight) => {
      group?.remove(f.item)
      f.ownMaterial?.dispose() // the geometry and shelf material are shared with the shelf: never disposed here
    }

    apiRef.current = {
      launch: (mesh, index, ndc) => {
        if (!group) return
        if (flights.current.length >= MAX_FLIGHTS) {
          remove(flights.current.shift()!)
          arrive.current() // a dropped flight still counts as delivered, so the basket never lags behind the cart
        }
        const t = tmp.current
        mesh.getMatrixAt(index, t.matrix)
        t.matrix.premultiply(mesh.matrixWorld)
        const from = new THREE.Vector3()
        const quat = new THREE.Quaternion()
        const scale = new THREE.Vector3()
        t.matrix.decompose(from, quat, scale)

        let material = mesh.material as THREE.Material
        let ownMaterial: THREE.Material | null = null
        if (mesh.instanceColor) {
          // items colored per instance (fresh produce) need their own copy of the color
          mesh.getColorAt(index, t.color)
          ownMaterial = new THREE.MeshStandardMaterial({ color: t.color.clone(), roughness: 0.55 })
          material = ownMaterial
        }
        const item = new THREE.Mesh(mesh.geometry, material)
        item.frustumCulled = false
        item.renderOrder = 1001 // after the trolley frame, so the item is seen dropping INTO the basket
        item.position.copy(from)
        item.quaternion.copy(quat)
        item.scale.copy(scale)
        group.add(item)
        flights.current.push({ item, ownMaterial, from, quat, scale, ndc: new THREE.Vector2(ndc.x, ndc.y), t: 0 })
      },
    }

    // Test hook for automated browser tests. Removed from production builds.
    if (import.meta.env.DEV) {
      ;(window as unknown as { __flights?: unknown }).__flights = { count: () => flights.current.length, children: () => group?.children.length ?? 0 }
    }

    return () => {
      apiRef.current = null
      flights.current.forEach(remove)
      flights.current = []
    }
  }, [apiRef])

  useFrame((_, delta) => {
    const list = flights.current
    if (list.length === 0) return
    const dt = Math.min(delta, 0.05)
    const { a, b, c, lifted, target, q, spin, axis } = tmp.current
    const group = groupRef.current

    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i]
      f.t += dt / DURATION
      const t = Math.min(f.t, 1)

      if (trolley?.current && targetLocal) {
        // the middle of the trolley basket, wherever the player is looking right now
        trolley.current.updateMatrixWorld()
        trolley.current.localToWorld(target.copy(targetLocal))
      } else {
        // no trolley (preview): the cart icon, as a point half a meter in front of the camera
        a.set(f.ndc.x, f.ndc.y, 0.5).unproject(camera)
        a.sub(camera.position).normalize()
        target.copy(camera.position).addScaledVector(a, 0.5)
      }
      const endScale = trolley?.current ? 0.5 : 0.2

      // the lifted position: up a little and toward the shopper
      b.copy(camera.position).sub(f.from).normalize()
      const liftAmount = easeOut(Math.min(t / LIFT_END, 1))
      lifted.copy(f.from).addScaledVector(b, 0.07).add(c.set(0, 0.12, 0))

      if (t < LIFT_END) {
        f.item.position.lerpVectors(f.from, lifted, liftAmount)
        f.item.scale.copy(f.scale).multiplyScalar(1 + 0.06 * liftAmount)
        f.item.quaternion.copy(f.quat)
      } else {
        const e = smooth((t - LIFT_END) / (1 - LIFT_END))
        // curved path: a quadratic Bezier whose middle point arcs up and out
        c.copy(lifted).add(target).multiplyScalar(0.5).add(a.set(0, 0.3, 0))
        const m1 = 1 - e
        f.item.position
          .copy(lifted)
          .multiplyScalar(m1 * m1)
          .addScaledVector(c, 2 * m1 * e)
          .addScaledVector(target, e * e)
        f.item.scale.copy(f.scale).multiplyScalar(1.06 + (endScale - 1.06) * e)
        spin.setFromAxisAngle(axis, e * Math.PI * 2.2)
        q.copy(spin).multiply(f.quat)
        f.item.quaternion.copy(q)
      }

      if (t >= 1) {
        group?.remove(f.item)
        f.ownMaterial?.dispose()
        list.splice(i, 1)
        arrive.current()
      }
    }
  })

  return <group ref={groupRef} />
}
