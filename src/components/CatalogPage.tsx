import { useMemo, useState } from 'react'
import { AISLE_OPTIONS, CATEGORIES, PRODUCTS } from '../data/products'
import type { Product, ProductAisle } from '../data/products'
import { hrefFor } from '../router'
import { MAX_QTY, useCart } from '../store/cart'
import { formatPKR } from '../utils/format'
import ProductImage from './ProductImage'
import { useToast } from './Toast'
import './CatalogPage.css'
import './CheckoutPage.css'
import './Shopping.css'

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'name'

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name: A to Z' },
]

function ProductCard({ product }: { product: Product }) {
  const { add, quantityOf } = useCart()
  const toast = useToast()
  const [quantity, setQuantity] = useState(1)
  const inCart = quantityOf(product.id)

  const handleAdd = () => {
    add(product.id, quantity)
    toast.show(`Added ${quantity} × ${product.name} to your cart`)
    setQuantity(1)
  }

  return (
    <li className="pc">
      <div className="pc-visual" style={{ background: `${product.color}22` }}>
        <ProductImage product={product} className="pc-img" />
        {inCart > 0 && <span className="pc-incart">{inCart} in cart</span>}
      </div>

      <div className="pc-body">
        <span className="pc-category">{product.category}</span>
        <h3 className="pc-name">{product.name}</h3>
        <p className="pc-unit">{product.unit}</p>
        <p className="pc-price">{formatPKR(product.price)}</p>

        <div className="pc-actions">
          <div className="qty qty-small" role="group" aria-label={`Quantity of ${product.name}`}>
            <button
              className="qty-btn"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              aria-label={`Decrease quantity of ${product.name}`}
            >
              −
            </button>
            <output className="qty-value" aria-live="polite">
              {quantity}
            </output>
            <button
              className="qty-btn"
              onClick={() => setQuantity((q) => Math.min(MAX_QTY, q + 1))}
              disabled={quantity >= MAX_QTY}
              aria-label={`Increase quantity of ${product.name}`}
            >
              +
            </button>
          </div>
          <button className="pc-add" onClick={handleAdd} aria-label={`Add ${quantity} ${product.name} to cart`}>
            Add to Cart
          </button>
        </div>
      </div>
    </li>
  )
}

export default function CatalogPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('all')
  const [aisle, setAisle] = useState<'all' | ProductAisle>('all')
  const [sort, setSort] = useState<SortKey>('featured')

  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of PRODUCTS) map.set(p.category, (map.get(p.category) ?? 0) + 1)
    return map
  }, [])

  const results = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
    const list = PRODUCTS.filter((p) => {
      if (category !== 'all' && p.category !== category) return false
      if (aisle !== 'all' && p.aisle !== aisle) return false
      if (terms.length === 0) return true
      const haystack = `${p.name} ${p.category} ${p.description} ${p.unit}`.toLowerCase()
      return terms.every((t) => haystack.includes(t))
    })
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price)
    else if (sort === 'price-desc') list.sort((a, b) => b.price - a.price)
    else if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [query, category, aisle, sort])

  const filtersActive = query !== '' || category !== 'all' || aisle !== 'all'
  const clearFilters = () => {
    setQuery('')
    setCategory('all')
    setAisle('all')
  }

  return (
    <div className="cat">
      <div className="cat-head">
        <div>
          <h1>Product Catalog</h1>
          <p>Browse everything on our shelves. Items you add here land in the same cart as the 3D store.</p>
        </div>
        <a className="cat-3d" href={hrefFor({ name: 'store' })}>
          <span aria-hidden>🚶</span>
          <span>
            <strong>Prefer to walk the aisles?</strong>
            <small>Shop in the 3D supermarket</small>
          </span>
        </a>
      </div>

      <div className="cat-tools" role="search">
        <div className="cat-field cat-search">
          <label htmlFor="cat-q" className="sr-only">
            Search products
          </label>
          <span className="cat-search-icon" aria-hidden>
            🔍
          </span>
          <input
            id="cat-q"
            name="q"
            type="search"
            className="co-input"
            placeholder="Search products, e.g. juice, honey, chips"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="cat-field">
          <label htmlFor="cat-aisle">Aisle</label>
          <select id="cat-aisle" name="aisle" className="co-input" value={aisle} onChange={(e) => setAisle(e.target.value as 'all' | ProductAisle)}>
            <option value="all">All aisles</option>
            {AISLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cat-field">
          <label htmlFor="cat-sort">Sort by</label>
          <select id="cat-sort" name="sort" className="co-input" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="cat-chips" role="group" aria-label="Filter by category">
        <button className={`cat-chip${category === 'all' ? ' is-on' : ''}`} aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
          All <span>{PRODUCTS.length}</span>
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} className={`cat-chip${category === c ? ' is-on' : ''}`} aria-pressed={category === c} onClick={() => setCategory(c)}>
            {c} <span>{counts.get(c)}</span>
          </button>
        ))}
      </div>

      <p className="cat-count" aria-live="polite">
        Showing {results.length} of {PRODUCTS.length} products
        {filtersActive && (
          <>
            {' · '}
            <button className="co-linkish" onClick={clearFilters}>
              Clear filters
            </button>
          </>
        )}
      </p>

      {results.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon" aria-hidden>
            🔎
          </div>
          <h2>No products found</h2>
          <p>Nothing matches your search and filters. Try a different word or clear the filters.</p>
          <button className="co-btn" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="cat-grid">
          {results.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </ul>
      )}
    </div>
  )
}
