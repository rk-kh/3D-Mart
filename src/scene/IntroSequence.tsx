import { useLayoutEffect, useRef } from 'react'
import type { MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { INTRO, PLAYER } from './constants'
import { entranceState } from './Entrance'
import Shopper from './Shopper'
import type { WalkMotion } from './Shopper'

interface IntroSequenceProps {
  onDone: () => void
  /** Set .current to true (from the Skip button) to end the animation right away */
  skipRef: MutableRefObject<boolean>
  /** The clock only starts once the store has been drawn, so the loading screen never eats part of the animation */
  active: boolean
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => {
  const t = clamp01(v)
  return t * t * (3 - 2 * t)
}
const easeInOutSine = (t: number) => (1 - Math.cos(Math.PI * clamp01(t))) / 2

// Camera keyframes
const ESTABLISH = { pos: new THREE.Vector3(5.5, 2.1, 27), look: new THREE.Vector3(0, 1.8, 14) }
const END_Z = PLAYER.start.z

/**
 * The entrance: a shopper pushes a trolley through the sliding doors and down Aisle 2, and the camera glides
 * from a wide street shot, to a follow shot, into the shopper's eyes: exactly the first-person spawn pose.
 * Everything runs on refs inside one useFrame: no React state changes while it plays.
 */
export default function IntroSequence({ onDone, skipRef, active }: IntroSequenceProps) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const shopper = useRef<THREE.Group>(null)
  const motion = useRef<WalkMotion>({ phase: 0, speed: 1 })
  const time = useRef(0)
  const finished = useRef(false)
  const activeRef = useRef(active)
  useLayoutEffect(() => {
    activeRef.current = active
  })
  const scratch = useRef({ pos: new THREE.Vector3(), look: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() })

  useLayoutEffect(() => {
    camera.rotation.order = 'YXZ'
    entranceState.open = 0 // doors start closed
    // Test hook for automated browser tests (the intro is time based). Removed from production builds.
    if (import.meta.env.DEV) {
      ;(window as unknown as { __intro?: unknown }).__intro = {
        setTime: (t: number) => (time.current = t),
        state: () => ({ t: time.current, finished: finished.current, active: activeRef.current, shopperZ: shopper.current?.position.z, cam: camera.position.toArray() }),
      }
    }
    return () => {
      entranceState.open = 1 // and stay open afterwards
    }
  }, [camera])

  useFrame((_, delta) => {
    if (finished.current) return
    if (!activeRef.current && !skipRef.current) return
    const dt = Math.min(delta, 0.05)
    time.current += dt
    const t = time.current

    const finish = () => {
      finished.current = true
      entranceState.open = 1
      onDone()
    }
    if (skipRef.current || t >= INTRO.duration) {
      finish()
      return
    }

    // Shopper: straight down the middle, slowing gently at the end
    const walkU = clamp01(t / INTRO.walkTime)
    const z = INTRO.startZ + (END_Z - INTRO.startZ) * easeInOutSine(walkU)
    const prevZ = INTRO.startZ + (END_Z - INTRO.startZ) * easeInOutSine(clamp01((t - dt) / INTRO.walkTime))
    const speedNow = dt > 0 ? Math.abs(z - prevZ) / dt : 0
    motion.current.phase += speedNow * dt * 3.4
    motion.current.speed = Math.min(1, speedNow / 2.2)
    if (shopper.current) {
      shopper.current.position.set(0, 0, z)
      shopper.current.rotation.y = 0
    }

    // Doors open as the shopper approaches
    entranceState.open = smooth((INTRO.startZ + 0.6 - z) / 2.4)

    // Camera: street shot -> follow shot -> shopper's eyes
    const { pos, look, a, b } = scratch.current
    const wFollow = smooth(t / 2.4)
    a.set(0.9, 1.9, z + 3.8) // follow position (inside the doorway width, so it passes through the door)
    b.set(0, 1.25, z - 1)
    pos.lerpVectors(ESTABLISH.pos, a, wFollow)
    look.lerpVectors(ESTABLISH.look, b, wFollow)

    const wEyes = smooth((t - (INTRO.duration - 1.7)) / 1.7)
    a.set(0, PLAYER.eyeHeight, z)
    b.set(0, PLAYER.eyeHeight, z - 5)
    pos.lerp(a, wEyes)
    look.lerp(b, wEyes)

    const dx = look.x - pos.x
    const dy = look.y - pos.y
    const dz = look.z - pos.z
    camera.position.copy(pos)
    camera.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0)
    camera.fov = 50 + (PLAYER.fov - 50) * wEyes
    camera.updateProjectionMatrix()

    if (shopper.current) shopper.current.visible = wEyes < 0.72 // hide the body once the camera is inside the head
  })

  return <Shopper groupRef={shopper} motion={motion} />
}
