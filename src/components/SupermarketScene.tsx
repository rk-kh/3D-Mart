import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import Store from '../scene/Store'
import Shelves from '../scene/Shelves'
import Products from '../scene/Products'
import AisleSigns from '../scene/AisleSigns'
import Decor from '../scene/Decor'
import Checkout from '../scene/Checkout'
import FirstPersonControls from '../scene/FirstPersonControls'
import ProductInteraction from '../scene/ProductInteraction'
import type { TargetHit } from '../scene/ProductInteraction'
import IntroSequence from '../scene/IntroSequence'
import FlyingItems from '../scene/FlyingItems'
import type { FlightApi } from '../scene/FlyingItems'
import CheckoutProximity from '../scene/CheckoutProximity'
import FirstPersonTrolley from '../scene/FirstPersonTrolley'
import NpcShoppers from '../scene/NpcShoppers'
import { BASKET_TARGET, trolleyState } from '../scene/trolleyGeometry'
import StaticShadows from '../scene/StaticShadows'
import { AISLES } from '../scene/constants'
import { getProduct } from '../data/products'
import type { Product } from '../data/products'
import { replaceRoute } from '../router'
import { useCart } from '../store/cart'
import { EMPTY_DRAFT } from '../store/orders'
import type { CheckoutDraft, Order } from '../store/orders'
import CartButton from './CartButton'
import CartPanel from './CartPanel'
import CheckoutPage from './CheckoutPage'
import OrderConfirmation from './OrderConfirmation'
import ProductPanel from './ProductPanel'
import { AddedPopup, CheckoutPrompt, ProductPrompt } from './SceneHud'
import './SupermarketScene.css'

interface SupermarketSceneProps {
  onExit: () => void
  /** Leave the 3D store for the regular product catalog */
  onOpenCatalog: () => void
}

// 'intro' = the entrance animation, 'walk' = first person, 'preview' = orbit view
type Mode = 'intro' | 'preview' | 'walk'

// The entrance plays once per browser session (and never for people who asked for reduced motion)
const INTRO_KEY = '3dmart.intro.seen'
function shouldPlayIntro(): boolean {
  try {
    if (sessionStorage.getItem(INTRO_KEY)) return false
  } catch {
    // storage blocked: just play it
  }
  return !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
}
function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_KEY, '1')
  } catch {
    // not critical
  }
}

// 'shop' = the 3D store. 'checkout' and 'confirmation' are full-screen pages shown on top of it.
type Screen = 'shop' | 'checkout' | 'confirmation'

// Typing in a checkout field must never trigger shortcuts like C
function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

const PREVIEW_CAMERA = { position: [0, 5, 12.5] as const, fov: 55 }

// Render resolution steps. The scene starts sharp and steps down by itself if the laptop cannot keep ~60 FPS.
const DPR_LEVELS: (number | [number, number])[] = [[1, 1.5], 1, 0.75]

// Orbit preview (Phase 1). Resets the camera each time we come back from walk mode.
function PreviewControls() {
  const camera = useThree((s) => s.camera)

  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.position.set(...PREVIEW_CAMERA.position)
    cam.fov = PREVIEW_CAMERA.fov
    cam.updateProjectionMatrix()
    // Test hook for automated browser tests (orbit to a given angle). Removed from production builds.
    if (import.meta.env.DEV) {
      ;(window as unknown as { __preview?: unknown }).__preview = {
        setOrbit: (azimuth: number, polar: number, distance: number) => {
          const target = new THREE.Vector3(0, 1.3, -2)
          cam.position.set(
            target.x + distance * Math.sin(polar) * Math.sin(azimuth),
            target.y + distance * Math.cos(polar),
            target.z + distance * Math.sin(polar) * Math.cos(azimuth),
          )
        },
      }
    }
  }, [camera])

  return (
    <OrbitControls
      target={[0, 1.3, -2]}
      enablePan={false}
      enableDamping
      minDistance={4}
      maxDistance={30}
      minPolarAngle={0.2}
      maxPolarAngle={1.5}
    />
  )
}

export default function SupermarketScene({ onExit, onOpenCatalog }: SupermarketSceneProps) {
  const [mode, setMode] = useState<Mode>(() => (shouldPlayIntro() ? 'intro' : 'walk'))
  const cart = useCart()
  const [locked, setLocked] = useState(false)
  const [targetId, setTargetId] = useState<string | null>(null) // product under the crosshair
  const [inspectId, setInspectId] = useState<string | null>(null) // product shown in the details panel
  const [cartOpen, setCartOpen] = useState(false)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [screen, setScreen] = useState<Screen>('shop')
  const [draft, setDraft] = useState<CheckoutDraft>(EMPTY_DRAFT) // checkout form, kept while moving between cart and checkout
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null)
  const [orderPersisted, setOrderPersisted] = useState(true)
  const [quality, setQuality] = useState(0) // index into DPR_LEVELS
  const [ready, setReady] = useState(false) // first frames rendered
  const [contextLost, setContextLost] = useState(false) // the browser took the graphics context away
  const [popup, setPopup] = useState<{ id: number; text: string } | null>(null) // "+1 Mango Juice" after a quick-add
  const [bump, setBump] = useState(0) // changes when an item lands in the basket (replays the cart icon bump)
  const [pending, setPending] = useState(0) // items still flying to the basket
  const [nearCheckout, setNearCheckout] = useState(false)
  const [checkoutDismissed, setCheckoutDismissed] = useState(false)
  const [hasLocked, setHasLocked] = useState(false) // the shopper has taken control at least once
  const rootRef = useRef<HTMLDivElement>(null)
  const alive = useRef(true)
  const skipRef = useRef(false) // set by the Skip button
  const flightsRef = useRef<FlightApi | null>(null)
  const cartBtnRef = useRef<HTMLButtonElement>(null)
  const trolleyRef = useRef<THREE.Group>(null)

  const intro = mode === 'intro'
  const walking = mode === 'walk'
  const panelOpen = inspectId !== null || cartOpen
  const overlayOpen = screen !== 'shop' // checkout or confirmation covers the store
  const modalOpen = panelOpen || overlayOpen
  // Standing at the counter with something in the cart: offer to check out (once per visit to the counter)
  const showCheckoutPrompt = walking && nearCheckout && cart.itemCount > 0 && !checkoutDismissed && !modalOpen
  const blocking = modalOpen || showCheckoutPrompt
  const targetProduct = targetId ? getProduct(targetId) : undefined
  const inspectProduct = inspectId ? getProduct(inspectId) : undefined

  const requestLock = useCallback(() => {
    const canvas = rootRef.current?.querySelector('canvas')
    if (!canvas) return
    try {
      const result: unknown = canvas.requestPointerLock()
      if (result instanceof Promise) result.catch(() => {})
    } catch {
      // The browser can refuse right after Escape; the "click to resume" card handles that.
    }
  }, [])

  const releaseMouse = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock()
  }, [])

  // Panels need a free cursor, so opening one releases the mouse and walking pauses.
  const openInspect = useCallback(
    (productId: string) => {
      setCartOpen(false)
      setTargetId(null)
      setInspectId(productId)
      releaseMouse()
    },
    [releaseMouse],
  )

  const openCart = useCallback(() => {
    setInspectId(null)
    setTargetId(null)
    setCartOpen(true)
    releaseMouse()
  }, [releaseMouse])

  // Closing puts you back where you were standing, with the mouse captured again.
  const closePanels = useCallback(
    (resume: boolean) => {
      setInspectId(null)
      setCartOpen(false)
      if (resume && walking) requestLock()
    },
    [walking, requestLock],
  )

  // Quick-add: one click on the "+" adds one unit and flies a copy of the product into the cart icon
  const quickAdd = (productId: string, hit?: TargetHit) => {
    const product = getProduct(productId)
    if (!product) return
    cart.add(productId, 1)
    setPopup({ id: Date.now(), text: `+1 ${product.name}` })
    const button = cartBtnRef.current
    const canvas = rootRef.current?.querySelector('canvas')
    if (hit && button && canvas) {
      const b = button.getBoundingClientRect()
      const c = canvas.getBoundingClientRect()
      if (flightsRef.current) {
        flightsRef.current.launch(hit.mesh, hit.index, {
          x: ((b.left + b.width / 2 - c.left) / c.width) * 2 - 1,
          y: -(((b.top + b.height / 2 - c.top) / c.height) * 2 - 1),
        })
        setPending((n) => n + 1) // the basket shows the item once it has landed
      }
    }
  }

  const handleArrive = useCallback(() => {
    trolleyState.kick = 1 // the trolley dips a little as the item lands
    setBump((n) => n + 1)
    setPending((n) => Math.max(0, n - 1))
  }, [])

  // Leaving first-person mode ends any flights, so nothing may stay "pending"
  useEffect(() => {
    if (!walking) setPending(0)
  }, [walking])

  const dismissCheckout = () => {
    setCheckoutDismissed(true)
    requestLock() // a click on "Continue shopping" is a gesture; after Esc the click-to-resume card covers it
  }

  const finishIntro = useCallback(() => {
    markIntroSeen()
    setMode('walk')
  }, [])

  const skipIntro = () => {
    skipRef.current = true
    requestLock() // this click is a gesture, so the mouse can be captured right away
  }

  const handleAdded = (product: Product, quantity: number) => {
    closePanels(true)
    setToast({ id: Date.now(), text: `Added ${quantity} × ${product.name} to cart` })
  }

  const startWalking = () => {
    setMode('walk')
    requestLock() // runs inside the button click, so the browser allows it
  }

  const backToPreview = () => {
    closePanels(false)
    setTargetId(null)
    setMode('preview')
    setLocked(false)
  }

  // ----- Checkout flow -----

  const openCheckout = () => {
    setCheckoutDismissed(true) // coming back from checkout should not pop the prompt up again
    setCartOpen(false)
    setInspectId(null)
    setTargetId(null)
    releaseMouse()
    setScreen('checkout')
  }

  const backToCart = () => {
    setScreen('shop')
    openCart()
  }

  const backToStore = () => {
    replaceRoute({ name: 'store' }) // address bar back to the store (it showed the order while confirming)
    setScreen('shop')
    if (walking) requestLock() // runs inside a button click, so the browser allows it
  }

  const handlePlaced = (order: Order, persisted: boolean) => {
    setPlacedOrder(order)
    setOrderPersisted(persisted)
    setDraft(EMPTY_DRAFT) // personal details are not kept in memory once the order exists
    if (persisted) replaceRoute({ name: 'order', reference: order.reference }) // refreshing the page shows this order again
    setScreen('confirmation')
  }

  const startNewSession = () => {
    replaceRoute({ name: 'store' })
    setPlacedOrder(null)
    setDraft(EMPTY_DRAFT)
    setScreen('shop')
    backToPreview()
  }

  const goHome = () => onExit()

  const openCatalog = () => {
    closePanels(false)
    onOpenCatalog() // leaving the store: the pointer lock is released when the scene unmounts
  }

  const handleCreated = useCallback(() => {
    // Two animation frames after the renderer exists = the first image is on screen
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (alive.current) setReady(true)
      }),
    )
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // If the browser drops the WebGL context (GPU reset, too many tabs...) say so instead of showing a frozen scene
  useEffect(() => {
    const canvas = rootRef.current?.querySelector('canvas')
    if (!canvas) return
    const onLost = (e: Event) => {
      e.preventDefault() // lets the browser try to restore it
      setContextLost(true)
    }
    const onRestored = () => setContextLost(false)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
    }
  }, [])

  // Esc closes an open panel; C toggles the cart
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || overlayOpen || isTypingTarget(e.target)) return
      if (intro) {
        if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault()
          skipRef.current = true
        }
        return
      }
      if (showCheckoutPrompt) {
        if (e.code === 'KeyE') {
          e.preventDefault()
          openCheckout()
        } else if (e.code === 'Escape') {
          e.preventDefault()
          dismissCheckout()
        }
        return
      }
      if (e.code === 'Escape' && panelOpen) {
        e.preventDefault()
        closePanels(true)
      } else if (e.code === 'KeyC' && !inspectId) {
        e.preventDefault()
        if (cartOpen) closePanels(true)
        else openCart()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [intro, showCheckoutPrompt, panelOpen, overlayOpen, inspectId, cartOpen, closePanels, openCart]) // eslint-disable-line react-hooks/exhaustive-deps

  // Walking starts with the mouse captured when the browser allows it (it needs a recent click; otherwise the card asks for one)
  useEffect(() => {
    if (mode === 'walk') requestLock()
  }, [mode, requestLock])

  useEffect(() => {
    if (locked) setHasLocked(true)
  }, [locked])

  // The checkout prompt needs a free mouse so its buttons can be clicked
  useEffect(() => {
    if (showCheckoutPrompt) releaseMouse()
  }, [showCheckoutPrompt, releaseMouse])

  // Leaving the counter re-arms the prompt for the next visit
  useEffect(() => {
    if (!nearCheckout) setCheckoutDismissed(false)
  }, [nearCheckout])

  useEffect(() => {
    if (!popup) return
    const timer = window.setTimeout(() => setPopup(null), 1100)
    return () => window.clearTimeout(timer)
  }, [popup])

  // Toast disappears by itself
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  return (
    <div className={`scene-root${walking ? ' is-walking' : ''}`} ref={rootRef}>
      <Canvas
        frameloop={overlayOpen ? 'never' : 'always'} // no GPU work while checkout is on screen
        shadows="percentage" // three r186 removed the soft shadow type, so ask for the supported one
        dpr={DPR_LEVELS[quality]}
        onCreated={handleCreated}
        camera={{ position: [...PREVIEW_CAMERA.position], fov: PREVIEW_CAMERA.fov, near: 0.1, far: 80 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#cfd8e3']} />

        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setQuality((q) => Math.min(q + 1, DPR_LEVELS.length - 1))}
          onIncline={() => setQuality((q) => Math.max(q - 1, 0))}
          onFallback={() => setQuality((q) => Math.max(q, 1))}
        />
        <StaticShadows />

        <Store ghostWalls={mode === 'preview'} />
        <NpcShoppers avoidCenter={intro} />
        <Shelves />
        <Products />
        <AisleSigns />
        <Decor />
        <Checkout />

        {intro && <IntroSequence onDone={finishIntro} skipRef={skipRef} active={ready} />}
        {mode === 'preview' && <PreviewControls />}
        {walking && (
          <>
            <FirstPersonControls onLockChange={setLocked} inputEnabled={!blocking} />
            <ProductInteraction
              enabled={locked && !blocking}
              onTargetChange={setTargetId}
              onInspect={openInspect}
              onQuickAdd={quickAdd}
            />
            <CheckoutProximity enabled onChange={setNearCheckout} />
            <FirstPersonTrolley groupRef={trolleyRef} items={cart.items} hidden={pending} />
          </>
        )}
        <FlyingItems apiRef={flightsRef} target={walking ? trolleyRef : undefined} targetLocal={BASKET_TARGET} onArrive={handleArrive} />
      </Canvas>

      <div className="scene-ui">
        {intro && ready && (
          <>
            <div className="scene-intro-title" aria-hidden>
              <span>Welcome to</span>
              <strong>FreshMart 3D</strong>
            </div>
            <button className="scene-skip" onClick={skipIntro}>
              Skip intro <kbd>Esc</kbd>
            </button>
          </>
        )}

        {!intro && (
          <>
            <CartButton innerRef={cartBtnRef} bumpKey={bump} open={cartOpen} onClick={() => (cartOpen ? closePanels(true) : openCart())} />

            <div className="scene-legend">
              {AISLES.map((a) => (
                <span key={a.id} className="scene-chip" style={{ background: a.color }}>
                  {a.subtitle}: {a.title}
                </span>
              ))}
            </div>
          </>
        )}

        {mode === 'preview' && (
          <>
            <div className="scene-nav">
              <button className="scene-back" onClick={onExit}>
                ← Exit
              </button>
              <button className="scene-back" onClick={openCatalog}>
                🛍 Catalog
              </button>
            </div>
            <button className="scene-walk" onClick={startWalking}>
              🚶 Walk Inside
            </button>
            <div className="scene-hint">Drag to rotate · Scroll to zoom</div>
          </>
        )}

        {walking && (
          <>
            {locked && !blocking && (
              <div className={`scene-crosshair${targetProduct ? ' is-targeting' : ''}`} aria-hidden />
            )}

            {locked && !blocking && targetProduct && (
              <ProductPrompt product={targetProduct} onAdd={() => quickAdd(targetProduct.id)} />
            )}

            {popup && !blocking && <AddedPopup key={popup.id} text={popup.text} />}

            {showCheckoutPrompt && (
              <CheckoutPrompt itemCount={cart.itemCount} subtotal={cart.subtotal} onCheckout={openCheckout} onContinue={dismissCheckout} />
            )}

            <div className="scene-controls">
              <div className="scene-controls-title">Controls</div>
              <div className="scene-controls-row">
                <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></span>
                <span>Move</span>
              </div>
              <div className="scene-controls-row">
                <span>Mouse</span>
                <span>Look around</span>
              </div>
              <div className="scene-controls-row">
                <span>Click</span>
                <span>Add aimed product</span>
              </div>
              <div className="scene-controls-row">
                <span><kbd>E</kbd></span>
                <span>Inspect product</span>
              </div>
              <div className="scene-controls-row">
                <span><kbd>C</kbd></span>
                <span>Open cart</span>
              </div>
              <div className="scene-controls-row">
                <span><kbd>Esc</kbd></span>
                <span>Release mouse / close panel</span>
              </div>
            </div>

            {!locked && !blocking && (
              <div className="scene-pause">
                <div className="scene-pause-card">
                  <h2>{hasLocked ? 'Walking mode' : "You're inside!"}</h2>
                  <p>
                    {hasLocked
                      ? 'Click the scene (or Resume) to capture the mouse and keep walking.'
                      : 'Click the scene to take control, then look around with the mouse and walk with W A S D.'}
                  </p>
                  <div className="scene-pause-actions">
                    <button className="scene-btn scene-btn-primary" onClick={requestLock}>
                      {hasLocked ? 'Resume' : 'Start shopping'}
                    </button>
                    <button className="scene-btn" onClick={backToPreview}>
                      Back to Preview
                    </button>
                    <button className="scene-btn" onClick={openCatalog}>
                      Browse Catalog
                    </button>
                    <button className="scene-btn" onClick={onExit}>
                      Exit to Home
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {!ready && (
          <div className="scene-loading" role="status" aria-live="polite">
            <div className="loading-spinner" aria-hidden />
            <p>Setting up the supermarket…</p>
          </div>
        )}

        {contextLost && (
          <div className="scene-lost" role="alert">
            <div className="scene-lost-card">
              <h2>The 3D view stopped</h2>
              <p>Your browser released the graphics resources (this can happen after a GPU reset or with many open tabs). Your cart is safe.</p>
              <div className="scene-pause-actions">
                <button className="scene-btn scene-btn-primary" onClick={() => window.location.reload()}>
                  Reload the 3D store
                </button>
                <button className="scene-btn" onClick={openCatalog}>
                  Browse Catalog instead
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div className="scene-toast" key={toast.id} role="status">
            ✓ {toast.text}
          </div>
        )}

        {panelOpen && <div className="scene-backdrop" onClick={() => closePanels(true)} />}
        {inspectProduct && (
          <ProductPanel
            key={inspectProduct.id}
            product={inspectProduct}
            onClose={() => closePanels(true)}
            onAdded={handleAdded}
          />
        )}
        {cartOpen && <CartPanel onClose={() => closePanels(true)} onCheckout={openCheckout} />}
      </div>

      {overlayOpen && (
        <div className="co-screen">
          {screen === 'checkout' && (
            <CheckoutPage
              draft={draft}
              onDraftChange={setDraft}
              onBackToCart={backToCart}
              onBackToStore={backToStore}
              onPlaced={handlePlaced}
            />
          )}
          {screen === 'confirmation' && placedOrder && (
            <OrderConfirmation
              order={placedOrder}
              persisted={orderPersisted}
              primaryLabel="Return to Supermarket"
              onPrimary={backToStore}
              secondaryLabel="Start New Shopping Session"
              onSecondary={startNewSession}
              onHome={goHome}
            />
          )}
        </div>
      )}
    </div>
  )
}
