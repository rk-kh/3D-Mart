import { useEffect, useMemo } from 'react'
import type { MutableRefObject, RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// What drives the walk cycle. The intro sets it every frame; nothing here touches React state.
export interface WalkMotion {
  phase: number // radians, advances while walking
  speed: number // 0 = standing, 1 = full walking pace
}

interface ShopperProps {
  groupRef: RefObject<THREE.Group | null>
  motion: MutableRefObject<WalkMotion>
}

const SKIN = '#e0ac84'

// A friendly low-poly shopper pushing a trolley, built from a handful of primitive shapes (no model files).
// Facing: the character walks toward -Z.
export default function Shopper({ groupRef, motion }: ShopperProps) {
  const refs = useMemo(
    () => ({
      legL: { current: null as THREE.Group | null },
      legR: { current: null as THREE.Group | null },
      body: { current: null as THREE.Group | null },
      armL: { current: null as THREE.Group | null },
      armR: { current: null as THREE.Group | null },
    }),
    [],
  )

  // Shared materials, disposed with the character
  const mats = useMemo(
    () => ({
      shirt: new THREE.MeshStandardMaterial({ color: '#1f9d57', roughness: 0.8 }),
      jeans: new THREE.MeshStandardMaterial({ color: '#2c3e63', roughness: 0.9 }),
      skin: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.7 }),
      hair: new THREE.MeshStandardMaterial({ color: '#2a1d16', roughness: 0.9 }),
      cap: new THREE.MeshStandardMaterial({ color: '#f5b942', roughness: 0.7 }),
      shoe: new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.6 }),
      metal: new THREE.MeshStandardMaterial({ color: '#b9c0ca', roughness: 0.35, metalness: 0.7 }),
      plastic: new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.6 }),
      dark: new THREE.MeshStandardMaterial({ color: '#14181f', roughness: 0.8 }),
    }),
    [],
  )
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])

  useFrame(() => {
    const { phase, speed } = motion.current
    const swing = Math.sin(phase) * 0.62 * speed
    if (refs.legL.current) refs.legL.current.rotation.x = swing
    if (refs.legR.current) refs.legR.current.rotation.x = -swing
    if (refs.body.current) refs.body.current.position.y = Math.abs(Math.sin(phase)) * 0.025 * speed
  })

  const groceries: [string, [number, number, number], [number, number, number]][] = [
    ['#f59e0b', [0.16, 0.26, 0.12], [-0.14, 0.78, -0.05]],
    ['#2a7fc4', [0.14, 0.2, 0.12], [0.12, 0.74, -0.2]],
    ['#c62832', [0.2, 0.14, 0.14], [0.06, 0.7, 0.14]],
    ['#7ea32a', [0.18, 0.18, 0.12], [-0.12, 0.72, 0.18]],
  ]

  return (
    <group ref={groupRef}>
      {/* legs (pivot at the hips) */}
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={(side < 0 ? refs.legL : refs.legR) as RefObject<THREE.Group>} position={[side * 0.095, 0.92, 0]}>
          <mesh position={[0, -0.34, 0]} material={mats.jeans}>
            <capsuleGeometry args={[0.07, 0.5, 4, 8]} />
          </mesh>
          <mesh position={[0, -0.8, -0.05]} material={mats.shoe}>
            <boxGeometry args={[0.12, 0.08, 0.26]} />
          </mesh>
        </group>
      ))}

      <group ref={refs.body as RefObject<THREE.Group>}>
        {/* torso */}
        <mesh position={[0, 1.2, 0]} material={mats.shirt}>
          <capsuleGeometry args={[0.18, 0.42, 4, 10]} />
        </mesh>
        {/* head, hair, cap */}
        <mesh position={[0, 1.66, 0]} material={mats.skin}>
          <sphereGeometry args={[0.115, 14, 12]} />
        </mesh>
        <mesh position={[0, 1.71, 0.025]} scale={[1, 0.8, 1.02]} material={mats.hair}>
          <sphereGeometry args={[0.122, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        </mesh>
        <mesh position={[0, 1.745, 0]} material={mats.cap}>
          <sphereGeometry args={[0.125, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
        </mesh>
        <mesh position={[0, 1.72, -0.15]} material={mats.cap}>
          <boxGeometry args={[0.18, 0.02, 0.12]} />
        </mesh>
        {/* arms reach forward to the trolley handle */}
        {([-1, 1] as const).map((side) => (
          <group key={side} ref={(side < 0 ? refs.armL : refs.armR) as RefObject<THREE.Group>} position={[side * 0.235, 1.42, 0]} rotation={[1.2, 0, side * 0.08]}>
            <mesh position={[0, -0.26, 0]} material={mats.shirt}>
              <capsuleGeometry args={[0.05, 0.38, 4, 8]} />
            </mesh>
            <mesh position={[0, -0.55, 0]} material={mats.skin}>
              <sphereGeometry args={[0.055, 10, 8]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* the trolley: frame, wire-style basket, handle, wheels, groceries */}
      <group position={[0, 0, -0.78]}>
        {/* handle + uprights */}
        <mesh position={[0, 1.02, 0.42]} rotation={[0, 0, Math.PI / 2]} material={mats.plastic}>
          <cylinderGeometry args={[0.022, 0.022, 0.56, 8]} />
        </mesh>
        {([-1, 1] as const).map((s) => (
          <mesh key={s} position={[s * 0.27, 0.8, 0.42]} rotation={[0.35, 0, 0]} material={mats.metal}>
            <cylinderGeometry args={[0.015, 0.015, 0.5, 6]} />
          </mesh>
        ))}
        {/* basket: rim, floor and bars */}
        <mesh position={[0, 0.9, 0]} material={mats.metal}>
          <boxGeometry args={[0.6, 0.02, 0.9]} />
        </mesh>
        <mesh position={[0, 0.56, 0]} material={mats.metal}>
          <boxGeometry args={[0.5, 0.02, 0.78]} />
        </mesh>
        {([-1, 1] as const).flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}${sz}`} position={[sx * 0.29, 0.73, sz * 0.44]} rotation={[0, 0, sx * 0.06]} material={mats.metal}>
              <boxGeometry args={[0.018, 0.36, 0.018]} />
            </mesh>
          )),
        )}
        {[0.64, 0.73, 0.82].map((y) =>
          ([-1, 1] as const).map((sx) => (
            <mesh key={`${y}${sx}`} position={[sx * 0.29, y, 0]} material={mats.metal}>
              <boxGeometry args={[0.012, 0.012, 0.88]} />
            </mesh>
          )),
        )}
        {[0.64, 0.73, 0.82].map((y) =>
          ([-1, 1] as const).map((sz) => (
            <mesh key={`${y}${sz}`} position={[0, y, sz * 0.44]} material={mats.metal}>
              <boxGeometry args={[0.58, 0.012, 0.012]} />
            </mesh>
          )),
        )}
        {groceries.map(([color, size, pos], i) => (
          <mesh key={i} position={pos}>
            <boxGeometry args={size} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        ))}
        {/* lower frame + wheels */}
        <mesh position={[0, 0.2, 0]} material={mats.metal}>
          <boxGeometry args={[0.46, 0.02, 0.7]} />
        </mesh>
        {([-1, 1] as const).flatMap((sx) =>
          [-1, 1].map((sz) => (
            <group key={`${sx}${sz}`}>
              <mesh position={[sx * 0.21, 0.38, sz * 0.32]} material={mats.metal}>
                <boxGeometry args={[0.014, 0.36, 0.014]} />
              </mesh>
              <mesh position={[sx * 0.21, 0.06, sz * 0.32]} rotation={[0, 0, Math.PI / 2]} material={mats.dark}>
                <cylinderGeometry args={[0.06, 0.06, 0.035, 12]} />
              </mesh>
            </group>
          )),
        )}
      </group>
    </group>
  )
}
