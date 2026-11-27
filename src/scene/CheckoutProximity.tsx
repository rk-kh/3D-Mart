import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CHECKOUT, CHECKOUT_ZONE } from './constants'

const MIN_X = CHECKOUT.x - CHECKOUT.width / 2
const MAX_X = CHECKOUT.x + CHECKOUT.width / 2
const MIN_Z = CHECKOUT.z - CHECKOUT.depth / 2
const MAX_Z = CHECKOUT.z + CHECKOUT.depth / 2

// Distance from a point on the floor to the edge of the counter (0 when over it)
export function distanceToCounter(x: number, z: number): number {
  const dx = Math.max(MIN_X - x, 0, x - MAX_X)
  const dz = Math.max(MIN_Z - z, 0, z - MAX_Z)
  return Math.hypot(dx, dz)
}

interface CheckoutProximityProps {
  enabled: boolean
  /** Called only when the player walks up to the checkout area or away from it (never every frame) */
  onChange: (near: boolean) => void
}

/**
 * Tells the page when the player is standing at the checkout counter. It only READS the camera position, so
 * it cannot affect walking, collisions or product targeting. Two distances (enter < leave) stop it flickering
 * on the edge of the zone.
 */
export default function CheckoutProximity({ enabled, onChange }: CheckoutProximityProps) {
  const camera = useThree((s) => s.camera)
  const near = useRef(false)
  const callback = useRef(onChange)
  useEffect(() => {
    callback.current = onChange
  })

  useFrame(() => {
    if (!enabled) {
      if (near.current) {
        near.current = false
        callback.current(false)
      }
      return
    }
    const d = distanceToCounter(camera.position.x, camera.position.z)
    if (!near.current && d <= CHECKOUT_ZONE.enter) {
      near.current = true
      callback.current(true)
    } else if (near.current && d > CHECKOUT_ZONE.leave) {
      near.current = false
      callback.current(false)
    }
  })

  return null
}
