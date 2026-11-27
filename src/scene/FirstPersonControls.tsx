import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PLAYER } from './constants'
import { resolveCollisions } from './collision'

interface FirstPersonControlsProps {
  /** Called when the mouse is captured (true) or released (false), e.g. after pressing Escape. */
  onLockChange?: (locked: boolean) => void
  /** Set to false while a panel (product details, cart) is open: no looking, no walking, no re-capturing the mouse. */
  inputEnabled?: boolean
}

const FORWARD = ['KeyW', 'ArrowUp']
const BACK = ['KeyS', 'ArrowDown']
const LEFT = ['KeyA', 'ArrowLeft']
const RIGHT = ['KeyD', 'ArrowRight']
const MOVE_CODES = new Set([...FORWARD, ...BACK, ...LEFT, ...RIGHT])

const MAX_PITCH = Math.PI / 2 - 0.05

// Typing in a form field (checkout) must never be treated as walking
function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/**
 * First-person walking: WASD / arrow keys + pointer-lock mouse look + collisions.
 * Mount it to enter walk mode, unmount it to leave. All listeners and the pointer lock
 * are cleaned up on unmount.
 */
export default function FirstPersonControls({ onLockChange, inputEnabled = true }: FirstPersonControlsProps) {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)

  const lockCallback = useRef(onLockChange)
  useEffect(() => {
    lockCallback.current = onLockChange
  }, [onLockChange])

  const inputRef = useRef(inputEnabled)
  useEffect(() => {
    inputRef.current = inputEnabled
  }, [inputEnabled])

  const keys = useRef(new Set<string>())
  const locked = useRef(false)
  const look = useRef({ yaw: 0, pitch: 0 })
  const position = useRef({ x: PLAYER.start.x, z: PLAYER.start.z })
  const velocity = useRef({ x: 0, z: 0 })

  useEffect(() => {
    const canvas = gl.domElement
    const cam = camera as THREE.PerspectiveCamera
    const pressed = keys.current

    // Start at the spawn point, looking down the aisle (-Z)
    look.current = { yaw: 0, pitch: 0 }
    position.current = { x: PLAYER.start.x, z: PLAYER.start.z }
    velocity.current = { x: 0, z: 0 }
    cam.rotation.order = 'YXZ' // yaw first, then pitch: no roll while looking around
    cam.fov = PLAYER.fov
    cam.updateProjectionMatrix()
    cam.position.set(position.current.x, PLAYER.eyeHeight, position.current.z)
    cam.rotation.set(0, 0, 0)

    const requestLock = () => {
      try {
        const result: unknown = canvas.requestPointerLock()
        if (result instanceof Promise) result.catch(() => {})
      } catch {
        // Browser refused (e.g. the user just pressed Escape). Clicking again works.
      }
    }

    const syncLock = () => {
      const isLocked = document.pointerLockElement === canvas
      locked.current = isLocked
      if (!isLocked) {
        pressed.clear()
        velocity.current = { x: 0, z: 0 }
      }
      lockCallback.current?.(isLocked)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (!MOVE_CODES.has(e.code) || !inputRef.current || isTypingTarget(e.target)) return
      e.preventDefault() // stop arrow keys from scrolling the page
      pressed.add(e.code)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      pressed.delete(e.code)
    }
    const onBlur = () => pressed.clear()

    const onMouseMove = (e: MouseEvent) => {
      if (!locked.current || !inputRef.current) return
      // Some browsers send a huge spike on the first event after locking: ignore it
      const mx = THREE.MathUtils.clamp(e.movementX, -200, 200)
      const my = THREE.MathUtils.clamp(e.movementY, -200, 200)
      look.current.yaw -= mx * PLAYER.sensitivity
      look.current.pitch = THREE.MathUtils.clamp(
        look.current.pitch - my * PLAYER.sensitivity,
        -MAX_PITCH,
        MAX_PITCH,
      )
    }

    const onCanvasClick = () => {
      if (inputRef.current && document.pointerLockElement !== canvas) requestLock()
    }

    canvas.addEventListener('click', onCanvasClick)
    document.addEventListener('pointerlockchange', syncLock)
    document.addEventListener('mousemove', onMouseMove)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)

    // Test hook for automated browser tests. `import.meta.env.DEV` is false in production builds, so this is removed there.
    if (import.meta.env.DEV) {
      ;(window as unknown as { __mart?: unknown }).__mart = {
        setView: (x: number, z: number, yaw: number, pitch = 0) => {
          position.current = { x, z }
          look.current = { yaw, pitch }
        },
        getView: () => ({ ...position.current, ...look.current }),
        setLocked: (value: boolean) => {
          locked.current = value
          lockCallback.current?.(value)
        },
      }
    }

    syncLock() // the lock may already have been granted by the click that entered walk mode

    return () => {
      canvas.removeEventListener('click', onCanvasClick)
      document.removeEventListener('pointerlockchange', syncLock)
      document.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      pressed.clear()
      locked.current = false
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }
  }, [camera, gl])

  useFrame((_, delta) => {
    // Clamp so a long pause (tab switch, lag spike) can never teleport the player through a wall
    const dt = Math.min(delta, 0.05)
    const cam = camera as THREE.PerspectiveCamera
    const { yaw, pitch } = look.current
    const pressed = keys.current
    const has = (codes: string[]) => codes.some((c) => pressed.has(c))

    // Wanted direction from the keys (-1, 0 or 1 on each axis)
    const forward = (has(FORWARD) ? 1 : 0) - (has(BACK) ? 1 : 0)
    const strafe = (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0)

    let targetX = 0
    let targetZ = 0
    if (locked.current && inputRef.current && (forward !== 0 || strafe !== 0)) {
      const len = Math.hypot(forward, strafe) // keeps diagonal speed equal to straight speed
      const sin = Math.sin(yaw)
      const cos = Math.cos(yaw)
      // forward = (-sin, -cos), right = (cos, -sin) for a camera rotated by yaw around Y
      targetX = ((-sin * forward + cos * strafe) / len) * PLAYER.speed
      targetZ = ((-cos * forward - sin * strafe) / len) * PLAYER.speed
    }

    // Frame-rate independent smoothing: same feel at 30, 60 or 144 FPS
    const blend = 1 - Math.exp(-PLAYER.smoothing * dt)
    const v = velocity.current
    v.x += (targetX - v.x) * blend
    v.z += (targetZ - v.z) * blend
    if (Math.abs(v.x) < 1e-4) v.x = 0
    if (Math.abs(v.z) < 1e-4) v.z = 0

    const p = position.current
    p.x += v.x * dt
    p.z += v.z * dt
    resolveCollisions(p)

    cam.position.set(p.x, PLAYER.eyeHeight, p.z)
    cam.rotation.set(pitch, yaw, 0)
  })

  return null
}
