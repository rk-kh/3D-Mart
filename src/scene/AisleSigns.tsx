import { useEffect, useMemo } from 'react'
import Box from './Box'
import type { Vec3 } from './Box'
import { AISLES, SHELF, STORE } from './constants'
import { makeSignTexture } from './textures'

interface SignProps {
  position: Vec3
  title: string
  subtitle: string
  color: string
  width?: number
}

// Double-sided hanging sign. Reused by the checkout and produce display.
export function Sign({ position, title, subtitle, color, width = 2.8 }: SignProps) {
  const texture = useMemo(() => makeSignTexture(title, subtitle, color), [title, subtitle, color])
  useEffect(() => () => texture.dispose(), [texture])

  const h = (width * 340) / 1024
  const rodLength = STORE.height - (position[1] + h / 2)

  return (
    <group position={position}>
      <Box size={[width + 0.08, h + 0.08, 0.06]} position={[0, 0, 0]} color="#1f2430" shadows={false} />
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[width, h]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.032]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[width, h]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * width * 0.35, h / 2 + rodLength / 2, 0]}>
          <cylinderGeometry args={[0.02, 0.02, rodLength, 8]} />
          <meshStandardMaterial color="#9aa3b2" />
        </mesh>
      ))}
    </group>
  )
}

export default function AisleSigns() {
  return (
    <>
      {AISLES.map((a) => (
        <Sign
          key={a.id}
          position={[a.x, 4.2, SHELF.zEnd - 0.3]}
          title={a.title}
          subtitle={a.subtitle}
          color={a.color}
        />
      ))}
    </>
  )
}
