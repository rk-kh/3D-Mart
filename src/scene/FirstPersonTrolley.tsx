import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { CartItem } from '../store/cart'
import { BASKET, BASKET_SLOTS, HANDLE_OFFSET, MAX_BASKET_ITEMS, createTrolleyFrame, trolleyState } from './trolleyGeometry'
import { specFor } from './packaging'

const noRaycast: THREE.Object3D['raycast'] = () => {}

interface FirstPersonTrolleyProps {
  groupRef: RefObject<THREE.Group | null>
  /** The real cart, so the basket shows what you have picked */
  items: CartItem[]
  /** Items still flying toward the basket: they are not in the pile yet */
  hidden: number
}

// A sleeve + hand reaching from the bottom of the screen to the handle
function Arm({ side, sleeve, skin }: { side: 1 | -1; sleeve: THREE.Material; skin: THREE.Material }) {
  const { position, quaternion, length } = useMemo(() => {
    const hand = new THREE.Vector3(side * 0.2, 0, 0.01)
    const elbow = new THREE.Vector3(side * 0.24, -0.32, 0.62)
    const dir = elbow.clone().sub(hand)
    return {
      length: dir.length(),
      position: hand.clone().add(elbow).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
    }
  }, [side])
  return (
    <>
      <mesh position={position} quaternion={quaternion} material={sleeve} renderOrder={1002} raycast={noRaycast} frustumCulled={false}>
        <capsuleGeometry args={[0.042, length - 0.08, 4, 8]} />
      </mesh>
      <mesh position={[side * 0.2, 0, 0.01]} material={skin} renderOrder={1003} raycast={noRaycast} frustumCulled={false}>
        <sphereGeometry args={[0.045, 12, 10]} />
      </mesh>
    </>
  )
}

/**
 * The shopping trolley the player pushes. It is placed from the camera every frame: same spot below and in front
 * of the eyes, turning with the player's left/right look direction (but not tipping when looking up or down).
 * It is drawn on top of the store (no depth test) so it never pokes into shelves when you stand close, and it is
 * invisible to the targeting ray so it can never block aiming at a product.
 */
export default function FirstPersonTrolley({ groupRef, items, hidden }: FirstPersonTrolleyProps) {
  const camera = useThree((s) => s.camera)
  const pile = useRef<THREE.InstancedMesh>(null)

  const assets = useMemo(() => {
    const flat = { depthTest: false, depthWrite: false } as const
    return {
      frame: createTrolleyFrame(),
      metal: new THREE.MeshStandardMaterial({ color: '#c3cad4', roughness: 0.45, metalness: 0.3, ...flat }),
      plastic: new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.55, ...flat }),
      sleeve: new THREE.MeshStandardMaterial({ color: '#1f9d57', roughness: 0.8, ...flat }),
      skin: new THREE.MeshStandardMaterial({ color: '#e0ac84', roughness: 0.7, ...flat }),
      goods: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, ...flat }),
      box: new THREE.BoxGeometry(1, 1, 1),
    }
  }, [])

  useEffect(
    () => () => {
      assets.frame.dispose()
      assets.box.dispose()
      for (const m of [assets.metal, assets.plastic, assets.sleeve, assets.skin, assets.goods]) m.dispose()
    },
    [assets],
  )

  // What is in the basket: one small colored block per item in the cart (up to 20), sized like the real product
  useLayoutEffect(() => {
    const mesh = pile.current
    if (!mesh) return
    const expanded: CartItem['product'][] = []
    for (const { product, quantity } of items) for (let i = 0; i < quantity && expanded.length < 999; i++) expanded.push(product)
    const shown = expanded.slice(0, Math.max(0, expanded.length - hidden)).slice(0, MAX_BASKET_ITEMS)

    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    shown.forEach((product, i) => {
      const spec = specFor(product.id, product.shape)
      const w = Math.min(0.1, spec.w * 0.6)
      const h = Math.min(0.22, spec.h * 0.55)
      const d = Math.min(0.1, spec.d * 0.8 + 0.02)
      const slot = BASKET_SLOTS[i]
      dummy.position.set(slot.x, BASKET.floorY + 0.012 + h / 2, slot.z)
      dummy.rotation.set(0, slot.rot, 0)
      dummy.scale.set(w, h, d)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color.set(product.color))
    })
    mesh.count = shown.length
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [items, hidden])

  // Follow the camera: same position, same left/right direction. Runs after the first-person controller each frame.
  useFrame((_, delta) => {
    const g = groupRef.current
    if (!g) return
    trolleyState.kick = Math.max(0, trolleyState.kick - delta * 5)
    const dip = Math.sin(trolleyState.kick * Math.PI) * 0.03 // a small bump when an item lands
    g.position.set(camera.position.x, camera.position.y - dip, camera.position.z)
    g.rotation.set(0, camera.rotation.y, 0) // yaw only
  })

  return (
    <group ref={groupRef}>
      <group position={HANDLE_OFFSET}>
        <mesh geometry={assets.frame} material={assets.metal} renderOrder={1000} raycast={noRaycast} frustumCulled={false} />

        {/* the handle bar */}
        <mesh rotation={[0, 0, Math.PI / 2]} material={assets.plastic} renderOrder={1002} raycast={noRaycast} frustumCulled={false}>
          <cylinderGeometry args={[0.02, 0.02, 0.56, 10]} />
        </mesh>

        <Arm side={-1} sleeve={assets.sleeve} skin={assets.skin} />
        <Arm side={1} sleeve={assets.sleeve} skin={assets.skin} />

        <instancedMesh
          ref={pile}
          args={[assets.box, assets.goods, MAX_BASKET_ITEMS]}
          renderOrder={1001}
          raycast={noRaycast}
          frustumCulled={false}
        />
      </group>
    </group>
  )
}
