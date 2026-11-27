import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { INTERACTION } from './constants'

const OUTLINE_PAD = 0.012 // the outline is this much bigger than the package (meters, total)
const GLOW_PAD = 0.004
const QUICK_ADD_COOLDOWN = 160 // ms: one click can never add twice

const noRaycast: THREE.Object3D['raycast'] = () => {}

/** What the crosshair is on: which mesh and which copy of it (instance) */
export interface TargetHit {
  mesh: THREE.InstancedMesh
  index: number
}

/**
 * The yellow outline + soft glow around the targeted product. It reuses the product's own geometry (a slightly
 * bigger copy drawn inside-out gives the outline), so it fits every package shape. Built once per shape and only
 * moved when the target changes: no React state involved.
 */
function createHighlight() {
  const group = new THREE.Group()
  group.visible = false

  const outlineMaterial = new THREE.MeshBasicMaterial({ color: '#ffe14d', side: THREE.BackSide, toneMapped: false })
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })

  const parts = new Map<THREE.BufferGeometry, { outline: THREE.Mesh; glow: THREE.Mesh; size: THREE.Vector3 }>()
  let active: { outline: THREE.Mesh; glow: THREE.Mesh } | null = null

  const partsFor = (geometry: THREE.BufferGeometry) => {
    let entry = parts.get(geometry)
    if (!entry) {
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      const size = geometry.boundingBox!.getSize(new THREE.Vector3())
      const outline = new THREE.Mesh(geometry, outlineMaterial)
      const glow = new THREE.Mesh(geometry, glowMaterial)
      outline.raycast = noRaycast // the highlight must never be "hit" by the targeting ray
      glow.raycast = noRaycast
      outline.visible = false
      glow.visible = false
      outline.renderOrder = 1
      glow.renderOrder = 2
      group.add(outline, glow)
      entry = { outline, glow, size }
      parts.set(geometry, entry)
    }
    return entry
  }

  const hide = () => {
    group.visible = false
    if (active) {
      active.outline.visible = false
      active.glow.visible = false
      active = null
    }
  }

  const show = (geometry: THREE.BufferGeometry, position: THREE.Vector3, quaternion: THREE.Quaternion, scale: THREE.Vector3) => {
    hide()
    const { outline, glow, size } = partsFor(geometry)
    for (const [mesh, pad] of [[outline, OUTLINE_PAD], [glow, GLOW_PAD]] as const) {
      mesh.position.copy(position)
      mesh.quaternion.copy(quaternion)
      mesh.scale.set(
        scale.x * (1 + pad / Math.max(size.x, 0.001)),
        scale.y * (1 + pad / Math.max(size.y, 0.001)),
        scale.z * (1 + pad / Math.max(size.z, 0.001)),
      )
      mesh.visible = true
    }
    active = { outline, glow }
    group.visible = true
  }

  const pulse = (time: number) => {
    glowMaterial.opacity = 0.18 + 0.1 * Math.sin(time * 6)
  }

  // The geometries belong to the product meshes, so only the highlight's own materials are disposed here
  const dispose = () => {
    outlineMaterial.dispose()
    glowMaterial.dispose()
  }

  return { group, show, hide, pulse, dispose }
}

interface ProductInteractionProps {
  /** Targeting only runs while this is true (mouse captured, no panel open). */
  enabled: boolean
  /** Called only when the targeted product changes (or is lost), never every frame. */
  onTargetChange: (productId: string | null) => void
  /** Called when E is pressed while a product is targeted. */
  onInspect: (productId: string) => void
  /** Called when the mouse is clicked (while captured) with a product targeted: the "+" quick-add. */
  onQuickAdd: (productId: string, hit: TargetHit) => void
}

/**
 * Finds the product under the center crosshair.
 *
 * The ray is cast against the whole store, so shelves, walls and fridges block it:
 * a product is only targeted if it is the first thing the ray hits.
 * Only instanced meshes that carry a product id can be targeted.
 */
export default function ProductInteraction({ enabled, onTargetChange, onInspect, onQuickAdd }: ProductInteractionProps) {
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)

  const enabledRef = useRef(enabled)
  const callbacks = useRef({ onTargetChange, onInspect, onQuickAdd })
  useEffect(() => {
    enabledRef.current = enabled
    callbacks.current = { onTargetChange, onInspect, onQuickAdd }
  })

  const raycaster = useMemo(() => {
    const r = new THREE.Raycaster()
    r.far = INTERACTION.range
    return r
  }, [])
  const centre = useMemo(() => new THREE.Vector2(0, 0), [])
  const highlight = useMemo(() => createHighlight(), [])
  const scratch = useMemo(
    () => ({
      instance: new THREE.Matrix4(),
      world: new THREE.Matrix4(),
      position: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      scale: new THREE.Vector3(),
    }),
    [],
  )

  const target = useRef<{ key: string; productId: string; hit: TargetHit } | null>(null)
  const timer = useRef(0)
  const lastPose = useRef<Float64Array | null>(null) // camera position + rotation at the last raycast
  const lastQuickAdd = useRef(0)

  const clearTarget = () => {
    if (!target.current) return
    target.current = null
    highlight.hide()
    callbacks.current.onTargetChange(null)
  }

  useFrame((state, delta) => {
    if (highlight.group.visible) highlight.pulse(state.clock.elapsedTime)

    if (!enabledRef.current) {
      clearTarget()
      lastPose.current = null // look again as soon as targeting is back on
      return
    }

    timer.current += delta
    if (timer.current < INTERACTION.checkInterval) return
    timer.current = 0

    // The store is static, so if the view has not moved since the last check the answer cannot have changed
    const { position: p, quaternion: q } = camera
    const last = lastPose.current
    if (last && last[0] === p.x && last[1] === p.y && last[2] === p.z && last[3] === q.x && last[4] === q.y && last[5] === q.z && last[6] === q.w) {
      return
    }
    lastPose.current = new Float64Array([p.x, p.y, p.z, q.x, q.y, q.z, q.w])

    camera.updateMatrixWorld()
    raycaster.setFromCamera(centre, camera)
    const first = raycaster.intersectObjects(scene.children, true)[0] // closest hit only

    const mesh = first?.object as THREE.InstancedMesh | undefined
    const index = first?.instanceId
    const productId =
      mesh && index !== undefined
        ? ((mesh.userData.productId as string | undefined) ?? (mesh.userData.productIds as (string | undefined)[] | undefined)?.[index])
        : undefined

    if (!mesh || index === undefined || !productId) {
      clearTarget() // looking at a shelf, wall, floor, sign... or nothing in range
      return
    }

    const key = `${mesh.id}:${index}`
    if (target.current?.key === key) return

    const productChanged = target.current?.productId !== productId
    target.current = { key, productId, hit: { mesh, index } }

    // Instance transform -> world transform (the produce table mesh sits inside a moved group)
    mesh.getMatrixAt(index, scratch.instance)
    scratch.world.multiplyMatrices(mesh.matrixWorld, scratch.instance)
    scratch.world.decompose(scratch.position, scratch.quaternion, scratch.scale)
    highlight.show(mesh.geometry, scratch.position, scratch.quaternion, scratch.scale)

    if (productChanged) callbacks.current.onTargetChange(productId)
  })

  useEffect(() => {
    const canvas = gl.domElement

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'KeyE' || e.repeat || !enabledRef.current) return
      if (target.current) callbacks.current.onInspect(target.current.productId)
    }

    // With the mouse captured, a click anywhere is the "+" button for the product under the crosshair.
    // The click that captures the mouse in the first place is ignored (the mouse is not locked yet).
    const onClick = () => {
      if (!enabledRef.current || document.pointerLockElement !== canvas) return
      const t = target.current
      if (!t) return
      const now = performance.now()
      if (now - lastQuickAdd.current < QUICK_ADD_COOLDOWN) return
      lastQuickAdd.current = now
      callbacks.current.onQuickAdd(t.productId, t.hit)
    }

    window.addEventListener('keydown', onKeyDown)
    canvas.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      canvas.removeEventListener('click', onClick)
    }
  }, [gl])

  // Test helper for automated browser tests: the yaw/pitch that aims the crosshair at the nearest copy of a product
  // from a given spot. Removed from production builds.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __aim?: unknown }).__aim = {
      at: (productId: string, px: number, pz: number) => {
        let best: { d: number; pos: THREE.Vector3 } | null = null
        const m = new THREE.Matrix4()
        const pos = new THREE.Vector3()
        scene.traverse((o) => {
          const mesh = o as THREE.InstancedMesh
          if (!mesh.isInstancedMesh || mesh.userData.productId !== productId) return
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, m)
            pos.setFromMatrixPosition(m)
            const d = Math.hypot(pos.x - px, pos.z - pz)
            if (!best || d < best.d) best = { d, pos: pos.clone() }
          }
        })
        if (!best) return null
        const b = best as { d: number; pos: THREE.Vector3 }
        const dx = b.pos.x - px
        const dy = b.pos.y - 1.7
        const dz = b.pos.z - pz
        return { x: px, z: pz, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }
      },
    }
  }, [scene])

  useEffect(
    () => () => {
      if (target.current) callbacks.current.onTargetChange(null)
      target.current = null
      highlight.hide()
      highlight.dispose()
    },
    [highlight],
  )

  return <primitive object={highlight.group} />
}
