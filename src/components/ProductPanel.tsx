import { useEffect, useRef, useState } from 'react'
import { aisleLabel } from '../data/products'
import type { Product } from '../data/products'
import { MAX_QTY, useCart } from '../store/cart'
import { formatPKR } from '../utils/format'
import './Shopping.css'

interface ProductPanelProps {
  product: Product
  onClose: () => void
  onAdded: (product: Product, quantity: number) => void
}

export default function ProductPanel({ product, onClose, onAdded }: ProductPanelProps) {
  const { add, quantityOf } = useCart()
  const [quantity, setQuantity] = useState(1)
  const addRef = useRef<HTMLButtonElement>(null)
  const inCart = quantityOf(product.id)

  useEffect(() => {
    addRef.current?.focus()
  }, [])

  const handleAdd = () => {
    add(product.id, quantity)
    onAdded(product, quantity)
  }

  return (
    <div className="pp" role="dialog" aria-modal="true" aria-label={`${product.name} details`}>
      <button className="pp-close" onClick={onClose} aria-label="Close">
        ✕
      </button>

      <div
        className="pp-visual"
        style={{ background: `linear-gradient(145deg, ${product.color} 0%, ${product.color}99 100%)` }}
      >
        <span className="pp-emoji" aria-hidden>
          {product.emoji}
        </span>
      </div>

      <div className="pp-body">
        <span className="pp-chip">{product.category}</span>
        <h2 className="pp-name">{product.name}</h2>
        <p className="pp-meta">
          {product.unit} · {aisleLabel(product.aisle)}
        </p>
        <p className="pp-desc">{product.description}</p>

        <div className="pp-price-row">
          <span className="pp-price">{formatPKR(product.price)}</span>
          {inCart > 0 && <span className="pp-incart">{inCart} already in cart</span>}
        </div>

        <div className="pp-qty-row">
          <div className="qty" role="group" aria-label="Quantity">
            <button
              className="qty-btn"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              aria-label="Decrease quantity"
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
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
          <div className="pp-total">
            <span>Total</span>
            <strong>{formatPKR(product.price * quantity)}</strong>
          </div>
        </div>

        <button className="pp-add" ref={addRef} onClick={handleAdd}>
          Add to Cart
        </button>
        <p className="pp-hint">
          <kbd>Esc</kbd> to close and keep walking
        </p>
      </div>
    </div>
  )
}
