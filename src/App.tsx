import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import AppHeader from './components/AppHeader'
import CartDrawer from './components/CartDrawer'
import CatalogPage from './components/CatalogPage'
import CheckoutPage from './components/CheckoutPage'
import ErrorBoundary from './components/ErrorBoundary'
import ErrorScreen from './components/ErrorScreen'
import LandingPage from './components/LandingPage'
import LoadingScreen from './components/LoadingScreen'
import OrderConfirmation from './components/OrderConfirmation'
import OrdersPage from './components/OrdersPage'
import { ToastProvider, useToast } from './components/Toast'
import { hrefFor, titleFor, useRoute } from './router'
import type { Route } from './router'
import { CartProvider, useCart } from './store/cart'
import { EMPTY_DRAFT } from './store/orders'
import type { CheckoutDraft, Order } from './store/orders'
import { useOrders } from './store/useOrders'
import { isWebGLAvailable } from './utils/webgl'
import './components/Pages.css'

// The 3D code is only downloaded when the user opens the 3D store.
const SupermarketScene = lazy(() => import('./components/SupermarketScene'))

type Navigate = (route: Route, replace?: boolean) => void

// ---------------------------------------------------------------------------
// 3D store route: checks the device, shows loading and error screens
// ---------------------------------------------------------------------------

function StoreRoute({ navigate }: { navigate: Navigate }) {
  const [supported] = useState(isWebGLAvailable)

  const actions = (reset?: () => void) => (
    <>
      {reset && (
        <button className="co-btn" onClick={reset}>
          Try again
        </button>
      )}
      <a className={reset ? 'co-btn co-btn-secondary' : 'co-btn'} href={hrefFor({ name: 'catalog' })}>
        Browse the Catalog
      </a>
      <a className="co-btn co-btn-secondary" href={hrefFor({ name: 'home' })}>
        Home
      </a>
    </>
  )

  if (!supported) {
    return (
      <ErrorScreen
        title="The 3D store can't run here"
        message="This browser or device doesn't support WebGL, which the 3D supermarket needs. You can still shop everything in the regular catalog, and your cart works the same way."
      >
        {actions()}
      </ErrorScreen>
    )
  }

  return (
    <ErrorBoundary
      fallback={(error, reset) => (
        <ErrorScreen
          title="The 3D store couldn't start"
          message="Something went wrong while loading the supermarket. Your cart is safe. You can try again, or shop in the regular catalog."
          details={error.message}
        >
          {actions(reset)}
        </ErrorScreen>
      )}
    >
      <Suspense fallback={<LoadingScreen message="Loading the supermarket…" />}>
        <SupermarketScene onExit={() => navigate({ name: 'home' })} onOpenCatalog={() => navigate({ name: 'catalog' })} />
      </Suspense>
    </ErrorBoundary>
  )
}

// ---------------------------------------------------------------------------
// Order confirmation page (also reached by refreshing, or from the history list)
// ---------------------------------------------------------------------------

function OrderRoute({
  reference,
  justPlaced,
  navigate,
}: {
  reference: string
  justPlaced: { order: Order; persisted: boolean } | null
  navigate: Navigate
}) {
  const orders = useOrders()
  // Kept in state so removing the saved copy does not make the page disappear under the customer
  const [shown] = useState(() => {
    const saved = orders.find((o) => o.reference === reference)
    if (saved) return { order: saved, persisted: true }
    if (justPlaced?.order.reference === reference) return justPlaced
    return null
  })

  if (!shown) {
    return (
      <div className="empty-state">
        <div className="empty-icon" aria-hidden>
          🧾
        </div>
        <h1>Order not found</h1>
        <p>
          We couldn't find order {reference} in this browser. Orders are only saved on the device they were placed on, and they disappear if you clear your browser data.
        </p>
        <div className="empty-actions">
          <a className="co-btn" href={hrefFor({ name: 'orders' })}>
            View Order History
          </a>
          <a className="co-btn co-btn-secondary" href={hrefFor({ name: 'catalog' })}>
            Browse Catalog
          </a>
        </div>
      </div>
    )
  }

  return (
    <OrderConfirmation
      embedded
      order={shown.order}
      persisted={shown.persisted}
      primaryLabel="Visit the 3D Store"
      onPrimary={() => navigate({ name: 'store' })}
      secondaryLabel="Browse Catalog"
      onSecondary={() => navigate({ name: 'catalog' })}
    />
  )
}

// ---------------------------------------------------------------------------
// Pages that share the site header + cart drawer
// ---------------------------------------------------------------------------

function PageShell({ children, route, routeKey, cartOpen, onToggleCart }: { children: ReactNode; route: Route; routeKey: string; cartOpen: boolean; onToggleCart: () => void }) {
  return (
    <div className="page">
      <AppHeader route={route} cartOpen={cartOpen} onToggleCart={onToggleCart} />
      <main id="main" className="page-main" tabIndex={-1}>
        <div className="page-view" key={routeKey}>
          {children}
        </div>
      </main>
      <footer className="page-footer">
        © 3D Mart · Built with React, Three.js and TypeScript
      </footer>
    </div>
  )
}

function AppRoutes() {
  const { route, navigate } = useRoute()
  const { itemCount, droppedCount, dismissDropped } = useCart()
  const orders = useOrders()
  const toast = useToast()

  const [cartOpen, setCartOpen] = useState(false)
  const [draft, setDraft] = useState<CheckoutDraft>(EMPTY_DRAFT)
  const [justPlaced, setJustPlaced] = useState<{ order: Order; persisted: boolean } | null>(null)
  const firstRender = useRef(true)

  // Tell the customer if some saved cart items no longer exist in the catalog
  useEffect(() => {
    if (droppedCount > 0) {
      toast.show('Some items saved in your cart are no longer available and were removed.', 'info')
      dismissDropped()
    }
  }, [droppedCount, dismissDropped, toast])

  // On every screen change: new page title, back to the top, close the cart, and move focus to the page
  const routeKey = route.name === 'order' ? `order:${route.reference}` : route.name
  useEffect(() => {
    document.title = titleFor(route)
    setCartOpen(false)
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the screen identity matters here
  }, [routeKey])

  const closeCart = useCallback(() => setCartOpen(false), [])
  const toggleCart = useCallback(() => setCartOpen((open) => !open), [])
  const goCheckout = useCallback(() => {
    setCartOpen(false)
    navigate({ name: 'checkout' })
  }, [navigate])

  if (route.name === 'store') return <StoreRoute navigate={navigate} />

  const lastOrder = orders[0]

  return (
    <>
      {route.name === 'home' ? (
        <LandingPage
          onEnter={() => navigate({ name: 'store' })}
          lastOrderRef={lastOrder?.reference}
          onViewOrder={() => lastOrder && navigate({ name: 'order', reference: lastOrder.reference })}
          onCart={toggleCart}
          cartCount={itemCount}
          orderCount={orders.length}
        />
      ) : (
        <PageShell route={route} routeKey={routeKey} cartOpen={cartOpen} onToggleCart={toggleCart}>
          {route.name === 'catalog' && <CatalogPage />}
          {route.name === 'orders' && <OrdersPage />}
          {route.name === 'order' && (
            <OrderRoute key={route.reference} reference={route.reference} justPlaced={justPlaced} navigate={navigate} />
          )}
          {route.name === 'checkout' && (
            <CheckoutPage
              embedded
              draft={draft}
              onDraftChange={setDraft}
              storeLabel="Continue Shopping"
              onBackToCart={() => setCartOpen(true)}
              onBackToStore={() => navigate({ name: 'catalog' })}
              onPlaced={(order, persisted) => {
                setDraft(EMPTY_DRAFT) // personal details are not kept once the order exists
                setJustPlaced({ order, persisted })
                navigate({ name: 'order', reference: order.reference }, true)
              }}
            />
          )}
        </PageShell>
      )}

      <CartDrawer open={cartOpen} onClose={closeCart} onCheckout={goCheckout} />
    </>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <CartProvider>
        <AppRoutes />
      </CartProvider>
    </ToastProvider>
  )
}
