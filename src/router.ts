import { useCallback, useEffect, useState } from 'react'

// Hash routing (#/catalog): works on any static host with no server setup, and the browser Back button works.
export type Route =
  | { name: 'home' }
  | { name: 'store' }
  | { name: 'catalog' }
  | { name: 'checkout' }
  | { name: 'orders' }
  | { name: 'order'; reference: string }

const REFERENCE = /^[A-Z0-9-]{6,40}$/

export function parseHash(hash: string): Route {
  const legacy = /^#order=([A-Z0-9-]{6,40})$/.exec(hash) // links from earlier versions
  if (legacy) return { name: 'order', reference: legacy[1] }

  const [first, second] = hash.replace(/^#\/?/, '').split('/')
  switch (first) {
    case 'store':
      return { name: 'store' }
    case 'catalog':
      return { name: 'catalog' }
    case 'checkout':
      return { name: 'checkout' }
    case 'orders':
      return { name: 'orders' }
    case 'order':
      return second && REFERENCE.test(second) ? { name: 'order', reference: second } : { name: 'orders' }
    default:
      return { name: 'home' }
  }
}

export function hrefFor(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/'
    case 'order':
      return `#/order/${route.reference}`
    default:
      return `#/${route.name}`
  }
}

export function sameRoute(a: Route, b: Route): boolean {
  return a.name === b.name && (a.name !== 'order' || (b.name === 'order' && a.reference === b.reference))
}

const TITLES: Record<Route['name'], string> = {
  home: '3D Mart – Virtual Supermarket',
  store: '3D Store · 3D Mart',
  catalog: 'Product Catalog · 3D Mart',
  checkout: 'Checkout · 3D Mart',
  orders: 'Order History · 3D Mart',
  order: 'Order Confirmation · 3D Mart',
}

export const titleFor = (route: Route) => TITLES[route.name]

// Updates the address bar without adding a history entry (the app is already showing that screen)
export function replaceRoute(route: Route) {
  try {
    window.history.replaceState(null, '', hrefFor(route))
  } catch {
    // not critical
  }
}

export function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash(window.location.hash)
      setRoute((prev) => (sameRoute(prev, next) ? prev : next))
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = useCallback((next: Route, replace = false) => {
    const href = hrefFor(next)
    if (replace) {
      replaceRoute(next)
    } else if (window.location.hash !== href) {
      window.location.hash = href
    }
    setRoute((prev) => (sameRoute(prev, next) ? prev : next))
  }, [])

  return { route, navigate }
}
