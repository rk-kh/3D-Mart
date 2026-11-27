import { useEffect, useState } from 'react'
import { hrefFor } from '../router'
import { useToast } from './Toast'
import AuthButtons from './AuthButtons'
import BrandMark from './landing/BrandMark'
import type { Route } from '../router'
import { useCart } from '../store/cart'
import { useOrders } from '../store/useOrders'
import './AppHeader.css'

interface AppHeaderProps {
  route: Route
  cartOpen: boolean
  onToggleCart: () => void
}

const LINKS: { label: string; route: Route; match: Route['name'][] }[] = [
  { label: 'Home', route: { name: 'home' }, match: ['home'] },
  { label: '3D Store', route: { name: 'store' }, match: ['store'] },
  { label: 'Catalog', route: { name: 'catalog' }, match: ['catalog'] },
  { label: 'Orders', route: { name: 'orders' }, match: ['orders', 'order'] },
]

export default function AppHeader({ route, cartOpen, onToggleCart }: AppHeaderProps) {
  const { itemCount } = useCart()
  const orders = useOrders()
  const [menuOpen, setMenuOpen] = useState(false)
  const toast = useToast()

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  return (
    <header className="hdr">
      <button className="skip-link" onClick={() => document.getElementById('main')?.focus()}>
        Skip to main content
      </button>

      <div className="hdr-inner">
        <a className="hdr-brand" href={hrefFor({ name: 'home' })} aria-label="3D Mart home">
          <BrandMark size={36} />
          <span>
            FreshMart <span className="hdr-3d">3D</span>
          </span>
        </a>

        <nav id="site-nav" className={`hdr-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main" onClick={() => setMenuOpen(false)}>
          {LINKS.map((link) => {
            const active = link.match.includes(route.name)
            return (
              <a
                key={link.label}
                href={hrefFor(link.route)}
                className={`hdr-link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                {link.label}
                {link.label === 'Orders' && orders.length > 0 && <span className="hdr-count">{orders.length}</span>}
              </a>
            )
          })}
          {/* on very narrow screens "Log in" lives in the menu */}
          <button className="hdr-link hdr-link-auth" onClick={() => toast.show('Login will be available soon.', 'info')}>
            Log in
          </button>
        </nav>

        <div className="hdr-actions">
          <AuthButtons />
          <button
            className={`hdr-cart${cartOpen ? ' is-open' : ''}`}
            onClick={onToggleCart}
            aria-expanded={cartOpen}
            aria-label={`Cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
          >
            <span aria-hidden>🛒</span>
            <span className="hdr-cart-label">Cart</span>
            <span className={`hdr-badge${itemCount === 0 ? ' is-empty' : ''}`}>{itemCount > 99 ? '99+' : itemCount}</span>
          </button>

          <button
            className="hdr-menu"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="site-nav"
            aria-label="Menu"
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>
    </header>
  )
}
