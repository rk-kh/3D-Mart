import { useEffect, useRef, useState } from 'react'
import { PRODUCTS, getProduct } from '../data/products'
import AuthButtons from './AuthButtons'
import BrandMark from './landing/BrandMark'
import AislePreview from './landing/AislePreview'
import ProductImage from './ProductImage'
import './LandingPage.css'

interface LandingPageProps {
  onEnter: () => void
  /** Reference of the most recent saved order, if any */
  lastOrderRef?: string
  onViewOrder?: () => void
  onCart?: () => void
  cartCount?: number
  orderCount?: number
}

const FLOATERS = ['drk-mango', 'snk-chips', 'brk-cornflakes', 'drk-water'].map((id) => getProduct(id)).filter((p) => !!p)
const SHOWCASE = ['brk-rice', 'drk-orange', 'snk-nuts', 'drk-cola15', 'brk-honey'].map((id) => getProduct(id)).filter((p) => !!p)

const STEPS = [
  { n: '01', title: 'Walk in', text: 'Step through the doors and look around with your mouse. Move with W A S D.' },
  { n: '02', title: 'Aim and click +', text: 'Point at any product to see its price. One click puts it in your cart.' },
  { n: '03', title: 'Check out at the counter', text: 'Walk up to the register, or press C to open your cart any time.' },
]

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden focusable="false">
      <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function LandingPage({ onEnter, lastOrderRef, onViewOrder, onCart, cartCount = 0, orderCount = 0 }: LandingPageProps) {
  const root = useRef<HTMLDivElement>(null)
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  // Entering: the page fades into the store's green before the 3D scene takes over
  const enter = () => {
    if (leaving) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onEnter()
      return
    }
    setLeaving(true)
    timer.current = window.setTimeout(onEnter, 520)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Sections below the first screen fade up as they scroll into view
  useEffect(() => {
    const el = root.current
    if (!el) return
    const items = el.querySelectorAll<HTMLElement>('.reveal')
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      items.forEach((i) => i.classList.add('is-in'))
      return
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in')
            io.unobserve(e.target)
          }
        }),
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
    )
    items.forEach((i) => io.observe(i))
    return () => io.disconnect()
  }, [])

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className={`lp${leaving ? ' is-leaving' : ''}`} ref={root}>
      <section className="lp-hero">
        <div className="lp-glow lp-glow-a" aria-hidden />
        <div className="lp-glow lp-glow-b" aria-hidden />
        <header className="lp-nav">
          <a className="lp-brand" href="#/" aria-label="3D Mart home">
            <BrandMark />
            <span>
              FreshMart <em>3D</em>
            </span>
          </a>
          <nav className="lp-links" aria-label="Main">
            <button className="lp-link lp-link-hide" onClick={() => scrollTo('lp-how')}>
              How it works
            </button>
            <a className="lp-link" href="#/catalog">
              Catalog
            </a>
            <a className="lp-link" href="#/orders">
              Orders{orderCount > 0 && <span className="lp-count">{orderCount}</span>}
            </a>
            <AuthButtons />
            {onCart && (
              <button className="lp-cart" onClick={onCart} aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}>
                <svg viewBox="0 0 32 32" width="20" height="20" aria-hidden focusable="false">
                  <path d="M3 5h4l3.2 15.2a2 2 0 0 0 2 1.6h10.6a2 2 0 0 0 1.9-1.4L27 11H8.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="13" cy="26" r="2.2" fill="currentColor" />
                  <circle cx="23" cy="26" r="2.2" fill="currentColor" />
                </svg>
                <span className={`lp-count${cartCount === 0 ? ' is-zero' : ''}`}>{cartCount}</span>
              </button>
            )}
          </nav>
        </header>

        <div className="lp-hero-grid">
          <div className="lp-copy">
            <span className="lp-eyebrow lp-rise" style={{ '--d': '0.05s' } as React.CSSProperties}>
              <i aria-hidden /> Interactive 3D shopping
            </span>
            <h1 className="lp-rise" style={{ '--d': '0.15s' } as React.CSSProperties}>
              The supermarket you can <em>walk&nbsp;through.</em>
            </h1>
            <p className="lp-lede lp-rise" style={{ '--d': '0.28s' } as React.CSSProperties}>
              Stroll stocked aisles in first person, pick products straight off the shelf and check out at the counter. Nothing to install.
            </p>
            <div className="lp-actions lp-rise" style={{ '--d': '0.4s' } as React.CSSProperties}>
              <button className="lp-cta" onClick={enter}>
                <span>Enter 3D Mart</span>
                <Arrow />
              </button>
              <a className="lp-ghost" href="#/catalog">
                Browse catalog
              </a>
            </div>
            <ul className="lp-facts lp-rise" style={{ '--d': '0.52s' } as React.CSSProperties}>
              <li>
                <b>{PRODUCTS.length}</b> products on 3 aisles
              </li>
              <li>
                <b>Click</b> to add, <b>E</b> to inspect
              </li>
              <li>
                A real <b>checkout</b> counter
              </li>
            </ul>
            {lastOrderRef && onViewOrder && (
              <button className="lp-order-link lp-rise" style={{ '--d': '0.6s' } as React.CSSProperties} onClick={onViewOrder}>
                View your last order <strong>{lastOrderRef}</strong>
              </button>
            )}
          </div>

          <div className="lp-visual lp-rise" style={{ '--d': '0.3s' } as React.CSSProperties}>
            <AislePreview />
            {FLOATERS.map((p, i) => (
              <div key={p.id} className={`lp-float lp-float-${i + 1}`} aria-hidden>
                <ProductImage product={p} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <main className="lp-body">
        <section className="lp-ways reveal" aria-labelledby="lp-ways-title">
          <h2 id="lp-ways-title">Shop your way</h2>
          <div className="lp-ways-grid">
            <article className="lp-way lp-way-dark">
              <div className="lp-way-art" aria-hidden>
                {SHOWCASE.map((p, i) => (
                  <div key={p.id} style={{ '--i': i } as React.CSSProperties}>
                    <ProductImage product={p} />
                  </div>
                ))}
              </div>
              <h3>Walk the aisles</h3>
              <p>A full 3D supermarket with stocked shelves. Look around, walk up to anything and add it with a click.</p>
              <button className="lp-cta lp-cta-sm" onClick={enter}>
                <span>Enter 3D Mart</span>
                <Arrow />
              </button>
            </article>

            <article className="lp-way lp-way-light">
              <div className="lp-way-chips" aria-hidden>
                <span>Juices</span>
                <span className="is-on">Staples</span>
                <span>Snacks</span>
                <span>Dairy</span>
                <span>Sauces</span>
              </div>
              <h3>Just browse</h3>
              <p>In a hurry? Search, filter and sort every product, then add to the same cart you use in the store.</p>
              <a className="lp-cta lp-cta-sm lp-cta-light" href="#/catalog">
                <span>Open catalog</span>
                <Arrow />
              </a>
            </article>
          </div>
        </section>

        <section className="lp-how" id="lp-how" aria-labelledby="lp-how-title">
          <h2 id="lp-how-title" className="reveal">
            How it works
          </h2>
          <ol className="lp-steps">
            {STEPS.map((s, i) => (
              <li key={s.n} className="lp-step reveal" style={{ '--d': `${i * 0.1}s` } as React.CSSProperties}>
                <span className="lp-step-n">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-final reveal">
          <h2>
            Ready to <em>go shopping?</em>
          </h2>
          <button className="lp-cta" onClick={enter}>
            <span>Enter 3D Mart</span>
            <Arrow />
          </button>
        </section>
      </main>

      <footer className="lp-footer">
        <span>© 3D Mart</span>
        <span>Built with React, Three.js and TypeScript</span>
      </footer>

      <div className="lp-curtain" aria-hidden />
    </div>
  )
}
