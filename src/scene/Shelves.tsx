import Box from './Box'
import { AISLES, SHELF, SHELF_ROWS, nearestAisle } from './constants'
import type { ShelfRow } from './constants'

const FRAME = '#2b3140'
const BACK = '#39415a'
const PLANK = '#eef1f5'

function ShelfUnit({ row }: { row: ShelfRow }) {
  const { depth, height, levels, zStart, zEnd } = SHELF
  const length = zEnd - zStart
  const cz = (zStart + zEnd) / 2
  const double = row.faces.length === 2
  const d = double ? depth : depth / 2 // wall shelves are single-sided
  const cx = double ? 0 : row.faces[0] * (d / 2)

  return (
    <group position={[row.x, 0, cz]}>
      <Box size={[d, 0.18, length]} position={[cx, 0.09, 0]} color={FRAME} />
      <Box size={[0.06, height, length]} position={[0, height / 2, 0]} color={BACK} />
      <Box size={[d + 0.04, 0.1, length + 0.04]} position={[cx, height + 0.05, 0]} color={FRAME} />
      {[-1, 1].map((s) => (
        <Box key={s} size={[d, height, 0.08]} position={[cx, height / 2, s * (length / 2 - 0.04)]} color={FRAME} />
      ))}

      {row.faces.map((face) => {
        const accent = AISLES[nearestAisle(row.x + face * 0.5)].color
        return (
          <group key={face}>
            {levels.map((ly) => (
              <group key={ly}>
                <Box size={[0.46, 0.05, length - 0.16]} position={[face * 0.27, ly, 0]} color={PLANK} />
                <Box size={[0.03, 0.09, length - 0.16]} position={[face * 0.49, ly + 0.02, 0]} color={accent} />
              </group>
            ))}
          </group>
        )
      })}
    </group>
  )
}

export default function Shelves() {
  return (
    <>
      {SHELF_ROWS.map((row) => (
        <ShelfUnit key={row.x} row={row} />
      ))}
    </>
  )
}
