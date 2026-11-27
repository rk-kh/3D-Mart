import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { getProduct } from '../../data/products'
import { formatPKR } from '../../utils/format'
import ProductImage from '../ProductImage'
import { buildAisleStrip } from './aisleStrip'

const BASE_W = 640
const LIGHTS = [-250, -560, -870, -1180]

/**
 * A live preview of the store: a real aisle drawn with CSS 3D, with shelves built from the same package artwork
 * the 3D store uses, and a looping mock of the on-screen controls (aim, "+", item flying into the cart).
 * No WebGL and no three.js here, so the landing page stays light.
 */
export default function AislePreview() {
  const frame = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [strips, setStrips] = useState<{ left: string; right: string } | null>(null)
  const mango = getProduct('drk-mango')

  // Fit the fixed-size scene to whatever width the layout gives it
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => el.style.setProperty('--s', String(entry.contentRect.width / BASE_W)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // The shelf pictures are generated once the page is idle, so they never delay the first paint
  useEffect(() => {
    const hasIdle = 'requestIdleCallback' in window
    let cancelled = false
    const build = () => {
      if (cancelled) return
      const left = buildAisleStrip('B', 11)
      const right = buildAisleStrip('C', 23)
      if (left && right) setStrips({ left, right })
    }
    const handle = hasIdle ? window.requestIdleCallback(build, { timeout: 1500 }) : window.setTimeout(build, 250)
    return () => {
      cancelled = true
      if (hasIdle) window.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
    }
  }, [])

  // A touch of parallax that follows the pointer (skipped on touch screens and for reduced motion)
  useEffect(() => {
    const el = stage.current
    if (!el || !window.matchMedia('(hover: hover)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth - 0.5
        const y = e.clientY / window.innerHeight - 0.5
        el.style.setProperty('--ry', `${x * 6}deg`)
        el.style.setProperty('--rx', `${-y * 3.5}deg`)
      })
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  const wallStyle = (url: string | undefined): CSSProperties => (url ? { backgroundImage: `url(${url})` } : {})

  return (
    <div className="ap" ref={frame} role="img" aria-label="A preview of the 3D supermarket: a stocked aisle with the shopping controls on screen">
      <div className="ap-scale">
        <div className="ap-viewport">
          <div className="ap-stage" ref={stage}>
            <div className="ap-world">
              <div className="ap-plane ap-ceiling" />
              <div className="ap-plane ap-floor" />
              {LIGHTS.map((z) => (
                <div key={z} className="ap-light" style={{ '--z': `${z}px` } as CSSProperties} />
              ))}
              <div className="ap-plane ap-wall ap-wall-left">
                <div className={`ap-wall-img${strips ? ' is-ready' : ''}`} style={wallStyle(strips?.left)} />
              </div>
              <div className="ap-plane ap-wall ap-wall-right">
                <div className={`ap-wall-img${strips ? ' is-ready' : ''}`} style={wallStyle(strips?.right)} />
              </div>
              <div className="ap-plane ap-back">
                <i /><i /><i /><i />
              </div>
              <div className="ap-sign">
                <small>Aisle 2</small>
                <strong>Drinks</strong>
              </div>
            </div>
          </div>
          <div className="ap-vignette" />

          {/* the on-screen controls, looping */}
          <div className="ap-cross" />
          {mango && (
            <div className="ap-prompt" aria-hidden>
              <div>
                <strong>{mango.name}</strong>
                <span>{formatPKR(mango.price)}</span>
              </div>
              <b className="ap-plus">+</b>
            </div>
          )}
          {mango && (
            <div className="ap-fly" aria-hidden>
              <ProductImage product={mango} />
            </div>
          )}
          <div className="ap-cart" aria-hidden>
            <svg viewBox="0 0 32 32" width="18" height="18">
              <path d="M3 5h4l3.2 15.2a2 2 0 0 0 2 1.6h10.6a2 2 0 0 0 1.9-1.4L27 11H8.6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="13" cy="26" r="2.2" fill="currentColor" />
              <circle cx="23" cy="26" r="2.2" fill="currentColor" />
            </svg>
            <span className="ap-badge">
              <i className="ap-n0">0</i>
              <i className="ap-n1">1</i>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
