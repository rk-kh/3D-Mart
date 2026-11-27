import Box from './Box'
import { Sign } from './AisleSigns'
import { CHECKOUT } from './constants'

const BELT_ITEMS: { x: number; size: [number, number, number]; color: string }[] = [
  { x: -1.3, size: [0.25, 0.3, 0.18], color: '#e63946' },
  { x: -1.0, size: [0.2, 0.24, 0.2], color: '#ffbe0b' },
  { x: -0.7, size: [0.28, 0.2, 0.2], color: '#3a86ff' },
  { x: -0.4, size: [0.18, 0.34, 0.18], color: '#8ac926' },
]

export default function Checkout() {
  return (
    <group position={[CHECKOUT.x, 0, CHECKOUT.z]}>
      {/* Counter body + top */}
      <Box size={[3.4, 0.95, 0.9]} position={[0, 0.475, 0]} color="#2f4858" />
      <Box size={[3.42, 0.15, 0.03]} position={[0, 0.6, 0.46]} color="#e63946" shadows={false} />
      <Box size={[3.5, 0.06, 1]} position={[0, 0.98, 0]} color="#eef1f5" />

      {/* Conveyor belt */}
      <Box size={[2, 0.03, 0.6]} position={[-0.6, 1.03, -0.15]} color="#1f2430" />
      <Box size={[2, 0.05, 0.03]} position={[-0.6, 1.05, -0.47]} color="#9aa3b2" />
      <Box size={[2, 0.05, 0.03]} position={[-0.6, 1.05, 0.17]} color="#9aa3b2" />
      {BELT_ITEMS.map((it) => (
        <Box key={it.x} size={it.size} position={[it.x, 1.045 + it.size[1] / 2, -0.15]} color={it.color} />
      ))}

      {/* Register */}
      <Box size={[0.5, 0.25, 0.4]} position={[1.1, 1.14, 0.2]} color="#222831" />
      <Box
        size={[0.38, 0.24, 0.03]}
        position={[1.1, 1.4, 0.05]}
        rotation={[-0.5, 0, 0]}
        color="#0b1d2a"
        emissive="#4cc9f0"
        emissiveIntensity={0.8}
        shadows={false}
      />
      <Box size={[0.3, 0.02, 0.2]} position={[0.35, 1.02, 0.2]} color="#111111" shadows={false} />

      {/* Stacked baskets */}
      {[0, 1, 2].map((i) => (
        <Box key={i} size={[0.5, 0.18, 0.34]} position={[-2.3, 0.1 + i * 0.16, 0.1]} color="#e63946" />
      ))}

      <Sign position={[0, 3.6, 0]} title="Checkout" subtitle="Lane 1" color="#e63946" width={2.4} />
    </group>
  )
}
