import { useMemo } from 'react'
import * as THREE from 'three'
import Box from './Box'
import { Instanced } from './Products'
import type { Item } from './Products'
import { Sign } from './AisleSigns'
import { FRIDGE, FRIDGE_XS, PRODUCE_TABLE } from './constants'
import { PRODUCE_PRODUCTS } from '../data/products'

const FRIDGE_STRIPS = ['#ff7b00', '#2a9d8f', '#e63946']

function Fridge({ x }: { x: number }) {
  return (
    <group position={[x, 0, FRIDGE.z]}>
      <Box size={[3.1, 2.7, 0.9]} position={[0, 1.35, 0]} color="#dfe6ee" />
      <mesh position={[0, 1.35, 0.46]}>
        <planeGeometry args={[2.8, 2.3]} />
        <meshStandardMaterial color="#d6f1ff" emissive="#7cc8f0" emissiveIntensity={0.55} roughness={0.15} />
      </mesh>
      {[0.55, 1.2, 1.85].map((y, i) => (
        <group key={y}>
          <Box size={[2.8, 0.04, 0.05]} position={[0, y, 0.47]} color="#6f9db8" shadows={false} />
          <Box size={[2.6, 0.3, 0.04]} position={[0, y + 0.18, 0.46]} color={FRIDGE_STRIPS[i]} shadows={false} />
        </group>
      ))}
    </group>
  )
}

function ProduceTable() {
  const items = useMemo(() => {
    const list: Item[] = []
    const cols = ['#e63946', '#8ac926', '#f4a261', '#ffd23f']
    for (let i = 0; i < 11; i++) {
      for (let j = 0; j < 4; j++) {
        list.push({
          position: [-1.8 + i * 0.36, 0.98, -0.5 + j * 0.33],
          scale: [0.24, 0.24, 0.24],
          color: new THREE.Color(cols[Math.floor(i / 3)]),
          productId: PRODUCE_PRODUCTS[Math.floor(i / 3)].id, // 4 produce products, 3 columns each
        })
      }
    }
    return list
  }, [])

  return (
    <group position={[PRODUCE_TABLE.x, 0, PRODUCE_TABLE.z]}>
      <Box size={[4, 0.8, 1.4]} position={[0, 0.4, 0]} color="#a67c52" />
      <Box size={[3.8, 0.06, 1.2]} position={[0, 0.83, 0]} color="#7a5230" />
      <Instanced items={items} shape="sphere" />
      <Sign position={[0, 3.6, 0]} title="Fresh Produce" subtitle="Seasonal picks" color="#d97706" width={2.4} />
    </group>
  )
}

export default function Decor() {
  return (
    <>
      {FRIDGE_XS.map((x) => (
        <Fridge key={x} x={x} />
      ))}
      <ProduceTable />
    </>
  )
}
