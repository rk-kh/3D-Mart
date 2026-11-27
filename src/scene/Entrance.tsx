import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Box from './Box'
import { ENTRANCE, STORE } from './constants'
import { makeSignTexture } from './textures'

// How far the sliding doors are open (0 = closed, 1 = open). The intro animation drives it; nothing re-renders.
export const entranceState = { open: 1 }

const Z = STORE.halfDepth
const PANEL_W = ENTRANCE.halfWidth // each of the two panels is half the doorway wide

function SlidingDoors() {
  const left = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)
  const lastOpen = useRef(-1)

  useFrame(() => {
    const open = entranceState.open
    if (open === lastOpen.current) return
    lastOpen.current = open
    const slide = open * (PANEL_W - 0.1)
    if (left.current) left.current.position.x = -PANEL_W / 2 - slide
    if (right.current) right.current.position.x = PANEL_W / 2 + slide
  })

  const panel = (ref: React.RefObject<THREE.Group | null>, x: number) => (
    <group ref={ref} position={[x, 0, Z + 0.12]}>
      <mesh position={[0, ENTRANCE.height / 2 - 0.1, 0]}>
        <boxGeometry args={[PANEL_W - 0.04, ENTRANCE.height - 0.2, 0.03]} />
        <meshStandardMaterial color="#bfe3f5" transparent opacity={0.28} roughness={0.08} metalness={0.2} depthWrite={false} />
      </mesh>
      <Box size={[PANEL_W - 0.04, 0.1, 0.06]} position={[0, ENTRANCE.height - 0.15, 0]} color="#1b2430" shadows={false} />
      <Box size={[PANEL_W - 0.04, 0.12, 0.06]} position={[0, 0.06, 0]} color="#1b2430" shadows={false} />
      <Box size={[0.05, 1.1, 0.07]} position={[x < 0 ? PANEL_W / 2 - 0.2 : -PANEL_W / 2 + 0.2, 1.1, 0]} color="#9aa3b2" shadows={false} />
    </group>
  )

  return (
    <>
      {panel(left, -PANEL_W / 2)}
      {panel(right, PANEL_W / 2)}
    </>
  )
}

function Frame() {
  const t = 0.16
  return (
    <>
      <Box size={[t, ENTRANCE.height, 0.34]} position={[-ENTRANCE.halfWidth - t / 2, ENTRANCE.height / 2, Z]} color="#1b2430" shadows={false} />
      <Box size={[t, ENTRANCE.height, 0.34]} position={[ENTRANCE.halfWidth + t / 2, ENTRANCE.height / 2, Z]} color="#1b2430" shadows={false} />
      <Box size={[ENTRANCE.halfWidth * 2 + t * 2, 0.14, 0.34]} position={[0, ENTRANCE.height + 0.07, Z]} color="#1b2430" shadows={false} />
      {/* entrance mat, inside and out */}
      <Box size={[ENTRANCE.halfWidth * 2 - 0.3, 0.02, 1.6]} position={[0, 0.01, Z - 1.0]} color="#26323f" shadows={false} />
      <Box size={[ENTRANCE.halfWidth * 2 - 0.3, 0.02, 1.4]} position={[0, 0.01, Z + 1.0]} color="#26323f" shadows={false} />
    </>
  )
}

function FacadeSign() {
  const tex = useMemo(() => makeSignTexture('FreshMart 3D', 'Fresh · Local · Open daily', '#0e3a28'), [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh position={[0, ENTRANCE.height + 1.1, Z + 0.06]}>
      <planeGeometry args={[6.2, (6.2 * 340) / 1024]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  )
}

function Plant({ x }: { x: number }) {
  return (
    <group position={[x, 0, Z + 1.3]}>
      <Box size={[0.9, 0.7, 0.9]} position={[0, 0.35, 0]} color="#2b3140" shadows={false} />
      <mesh position={[0, 1.15, 0]}>
        <sphereGeometry args={[0.6, 12, 10]} />
        <meshStandardMaterial color="#2f8f4e" roughness={0.9} />
      </mesh>
    </group>
  )
}

function LampPost({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 2.4, 0]}>
        <cylinderGeometry args={[0.06, 0.08, 4.8, 8]} />
        <meshStandardMaterial color="#3a4452" />
      </mesh>
      <mesh position={[0, 4.85, 0]}>
        <sphereGeometry args={[0.22, 10, 8]} />
        <meshBasicMaterial color="#fff6d6" toneMapped={false} />
      </mesh>
    </group>
  )
}

function Car({ x, z, color, rotY = 0 }: { x: number; z: number; color: string; rotY?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <Box size={[1.8, 0.7, 4.2]} position={[0, 0.65, 0]} color={color} shadows={false} />
      <Box size={[1.6, 0.6, 2.2]} position={[0, 1.25, -0.2]} color="#c8d6e4" shadows={false} />
      {[-0.85, 0.85].flatMap((wx) =>
        [-1.3, 1.3].map((wz) => (
          <mesh key={`${wx}${wz}`} position={[wx, 0.32, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.32, 0.32, 0.22, 12]} />
            <meshStandardMaterial color="#14181f" />
          </mesh>
        )),
      )}
    </group>
  )
}

// The street in front of the shop. Only seen during the entrance animation, so it is kept very light.
function Outdoors() {
  return (
    <>
      {/* pavement + road */}
      <mesh position={[0, -0.01, Z + 22]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[160, 52]} />
        <meshStandardMaterial color="#8d969f" roughness={1} />
      </mesh>
      <mesh position={[0, 0.0, Z + 5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[44, 10]} />
        <meshStandardMaterial color="#d6dadf" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.01, Z + 24]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[160, 12]} />
        <meshStandardMaterial color="#4a5058" roughness={1} />
      </mesh>
      {[-24, -12, 0, 12, 24].map((x) => (
        <Box key={x} size={[4, 0.01, 0.25]} position={[x, 0.02, Z + 24]} color="#e8e8e8" shadows={false} />
      ))}
      <Plant x={-3.6} />
      <Plant x={3.6} />
      <LampPost x={-8} z={Z + 3} />
      <LampPost x={8} z={Z + 3} />
      <Car x={-13} z={Z + 14} color="#c0392b" rotY={Math.PI / 2} />
      <Car x={15} z={Z + 15} color="#2c6fb5" rotY={Math.PI / 2} />
    </>
  )
}

export default function Entrance() {
  return (
    <>
      <Frame />
      <SlidingDoors />
      <FacadeSign />
      <Outdoors />
    </>
  )
}
