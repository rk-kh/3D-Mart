export type Vec3 = [number, number, number]

interface BoxProps {
  size: Vec3
  position: Vec3
  color: string
  rotation?: Vec3
  roughness?: number
  metalness?: number
  emissive?: string
  emissiveIntensity?: number
  shadows?: boolean
}

export default function Box({
  size,
  position,
  color,
  rotation,
  roughness = 0.6,
  metalness = 0.05,
  emissive = '#000000',
  emissiveIntensity = 1,
  shadows = true,
}: BoxProps) {
  return (
    <mesh position={position} rotation={rotation} castShadow={shadows} receiveShadow={shadows}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={roughness}
        metalness={metalness}
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
      />
    </mesh>
  )
}
