import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

/**
 * Nothing in the store moves (the player has no body and the shelves never change), so the shadows only
 * need to be drawn once. Skipping the shadow pass on every frame is the biggest GPU saving for laptops.
 */
export default function StaticShadows() {
  const gl = useThree((s) => s.gl)
  const framesLeft = useRef(3)

  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    framesLeft.current = 3
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])

  // Draw the shadow map on the first few frames, once everything is in place, then leave it alone
  useFrame(() => {
    if (framesLeft.current > 0) {
      gl.shadowMap.needsUpdate = true
      framesLeft.current -= 1
    }
  })

  return null
}
