import { useEffect, useMemo } from 'react'
import { AISLES, ENTRANCE, SHELF, STORE } from './constants'
import Entrance from './Entrance'
import { makeFloorTexture, makeSignTexture } from './textures'
import type { Vec3 } from './Box'

const W = STORE.halfWidth * 2
const D = STORE.halfDepth * 2
const H = STORE.height
const SHELF_CENTER_Z = (SHELF.zStart + SHELF.zEnd) / 2
const SHELF_LENGTH = SHELF.zEnd - SHELF.zStart

function Lights() {
  return (
    <>
      <ambientLight intensity={0.3} />
      <hemisphereLight args={['#ffffff', '#b8c4d6', 0.6]} />
      <directionalLight
        position={[6, 12, 9]}
        intensity={1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={40}
      />
    </>
  )
}

function Floor() {
  const map = useMemo(() => makeFloorTexture(W, D), [])
  useEffect(() => () => map.dispose(), [map])

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={map} roughness={0.35} metalness={0.05} />
      </mesh>
      {/* Colored lane under each aisle */}
      {AISLES.map((a) => (
        <mesh key={a.id} rotation={[-Math.PI / 2, 0, 0]} position={[a.x, 0.012, SHELF_CENTER_Z]}>
          <planeGeometry args={[1.2, SHELF_LENGTH]} />
          <meshBasicMaterial color={a.color} transparent opacity={0.22} depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}

interface WallProps {
  position: Vec3
  rotY: number // rotation so the plane's front (+z) faces into the store
  width: number
  height: number
  baseboard?: boolean
  /** Exterior preview: the outside cladding turns see-through so the aisles can be seen from outside */
  ghost?: boolean
}

// One wall panel: cream on the inside, dark green cladding on the outside (so the building looks right from the street)
function Wall({ position, rotY, width, height, baseboard = true, ghost = false }: WallProps) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh receiveShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color="#f3efe7" roughness={0.9} />
      </mesh>
      {baseboard && (
        <mesh position={[0, -height / 2 + 0.5, 0.01]}>
          <planeGeometry args={[width, 1]} />
          <meshStandardMaterial color="#2f4858" roughness={0.8} />
        </mesh>
      )}
      <mesh position={[0, 0, -0.03]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[width, height]} />
        {/* depthWrite off while ghosted, so the faint wall can never hide what is behind it. The key makes three.js
            build a fresh material when the mode changes: an opaque material ignores opacity until it is recompiled. */}
        <meshStandardMaterial key={ghost ? 'ghost' : 'solid'} color="#17402f" roughness={0.85} transparent={ghost} opacity={ghost ? 0.1 : 1} depthWrite={!ghost} />
      </mesh>
    </group>
  )
}

// A thin outline of the building (corner posts, base and roof edge) so the shape is still clear when the walls are ghosted
function GhostFrame() {
  const t = 0.14
  const hw = STORE.halfWidth
  const hd = STORE.halfDepth
  const side = hw - ENTRANCE.halfWidth
  const bars: { size: Vec3; position: Vec3 }[] = []
  for (const y of [0.05, H]) {
    bars.push({ size: [t, 0.1, D], position: [-hw, y, 0] }, { size: [t, 0.1, D], position: [hw, y, 0] })
    bars.push({ size: [W, 0.1, t], position: [0, y, -hd] })
    for (const sx of [-1, 1]) bars.push({ size: [side, 0.1, t], position: [sx * (ENTRANCE.halfWidth + side / 2), y, hd] })
  }
  for (const x of [-hw, hw]) for (const z of [-hd, hd]) bars.push({ size: [t, H, t], position: [x, H / 2, z] })
  return (
    <>
      {bars.map((b, i) => (
        <mesh key={i} position={b.position}>
          <boxGeometry args={b.size} />
          <meshBasicMaterial color="#2f7d57" toneMapped={false} />
        </mesh>
      ))}
    </>
  )
}

function Walls({ ghost }: { ghost: boolean }) {
  const sideWidth = STORE.halfWidth - ENTRANCE.halfWidth // each piece of the front wall beside the door
  const lintelH = H - ENTRANCE.height
  return (
    <>
      <Wall ghost={ghost} position={[0, H / 2, -STORE.halfDepth]} rotY={0} width={W} height={H} />
      <Wall ghost={ghost} position={[-STORE.halfWidth, H / 2, 0]} rotY={Math.PI / 2} width={D} height={H} />
      <Wall ghost={ghost} position={[STORE.halfWidth, H / 2, 0]} rotY={-Math.PI / 2} width={D} height={H} />
      {/* Front wall with the entrance opening: two sides and the piece above the door */}
      <Wall ghost={ghost} position={[-(ENTRANCE.halfWidth + sideWidth / 2), H / 2, STORE.halfDepth]} rotY={Math.PI} width={sideWidth} height={H} />
      <Wall ghost={ghost} position={[ENTRANCE.halfWidth + sideWidth / 2, H / 2, STORE.halfDepth]} rotY={Math.PI} width={sideWidth} height={H} />
      <Wall
        position={[0, ENTRANCE.height + lintelH / 2, STORE.halfDepth]}
        rotY={Math.PI}
        width={ENTRANCE.halfWidth * 2}
        height={lintelH}
        baseboard={false}
      />
    </>
  )
}

function Ceiling() {
  const xs = [-6.5, 0, 6.5]
  const zs = [-10, -4, 2, 8]
  return (
    <>
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#f2f4f7" roughness={1} />
      </mesh>
      {xs.flatMap((x) =>
        zs.map((z) => (
          <mesh key={`${x}-${z}`} position={[x, H - 0.03, z]}>
            <boxGeometry args={[1.8, 0.05, 0.5]} />
            <meshBasicMaterial color="#fffdf0" toneMapped={false} />
          </mesh>
        )),
      )}
    </>
  )
}

function BackBanner() {
  const tex = useMemo(() => makeSignTexture('FreshMart', 'Fresh · Local · Every day', '#16a34a'), [])
  useEffect(() => () => tex.dispose(), [tex])
  const width = 7
  return (
    <mesh position={[0, 4.1, -STORE.halfDepth + 0.02]}>
      <planeGeometry args={[width, (width * 340) / 1024]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  )
}

export default function Store({ ghostWalls = false }: { ghostWalls?: boolean }) {
  return (
    <>
      <Lights />
      <Floor />
      <Walls ghost={ghostWalls} />
      {ghostWalls && <GhostFrame />}
      <Ceiling />
      <BackBanner />
      <Entrance />
    </>
  )
}
