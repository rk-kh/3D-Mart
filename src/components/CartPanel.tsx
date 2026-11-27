import { DELIVERY, calculateTotals } from '../data/checkout'
import { MAX_QTY, useCart } from '../store/cart'
import { formatPKR } from '../utils/format'
import './Shopping.css'

interface CartPanelProps {
  onClose: () => void
  onCheckout: () => void
}

export default function CartPanel({ onClose, onCheckout }: CartPanelProps) {
  const { items, itemCount, subtotal, setQuantity, remove, clear } = useCart()
  const { deliveryFee } = calculateTotals(subtotal)

  return (
    <aside className="cart" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <header className="cart-head">
        <div>
          <h2>Your Cart</h2>
          <span className="cart-sub">
            {itemCount} item{itemCount === 1 ? '' : 's'}
          </span>
        </div>
        <button className="pp-close cart-close" onClick={onClose} aria-label="Close cart">
          ✕
        </button>
      </header>

      {items.length === 0 ? (
        <div className="cart-empty">
          <div className="cart-empty-icon" aria-hidden>
            🛒
          </div>
          <h3>Your cart is empty</h3>
          <p>
            Look at a product, press <kbd>E</kbd> to inspect it, then choose Add to Cart.
          </p>
        </div>
      ) : (
        <ul className="cart-list">
          {items.map(({ product, quantity, lineTotal }) => (
            <li className="cart-line" key={product.id}>
              <div className="cart-tile" style={{ background: `${product.color}33` }} aria-hidden>
                {product.emoji}
              </div>

              <div className="cart-info">
                <div className="cart-name">{product.name}</div>
                <div className="cart-unit">
                  {formatPKR(product.price)} · {product.unit}
                </div>
                <div className="cart-controls">
                  <div className="qty qty-small" role="group" aria-label={`Quantity of ${product.name}`}>
                    <button
                      className="qty-btn"
                      onClick={() => setQuantity(product.id, quantity - 1)}
                      disabled={quantity <= 1}
                      aria-label={`Decrease ${product.name}`}
                    >
                      −
                    </button>
                    <output className="qty-value">{quantity}</output>
                    <button
                      className="qty-btn"
                      onClick={() => setQuantity(product.id, quantity + 1)}
                      disabled={quantity >= MAX_QTY}
                      aria-label={`Increase ${product.name}`}
                    >
                      +
                    </button>
                  </div>
                  <button className="cart-remove" onClick={() => remove(product.id)} aria-label={`Remove ${product.name}`}>
                    Remove
                  </button>
                </div>
              </div>

              <div className="cart-line-total">{formatPKR(lineTotal)}</div>
            </li>
          ))}
        </ul>
      )}

      <footer className="cart-foot">
        <div className="cart-subtotal">
          <span>Subtotal</span>
          <strong>{formatPKR(subtotal)}</strong>
        </div>
        <p className="cart-delivery" id="cart-delivery-note">
          {items.length === 0
            ? 'Your cart is empty. Add at least one product to check out.'
            : `Delivery: ${deliveryFee === 0 ? 'Free' : formatPKR(deliveryFee)} · free over ${formatPKR(DELIVERY.freeOver)}. Final total is shown at checkout.`}
        </p>
        <button
          className="cart-checkout"
          onClick={onCheckout}
          disabled={items.length === 0}
          aria-describedby="cart-delivery-note"
        >
          Proceed to Checkout →
        </button>
        <div className="cart-foot-actions">
          <button className="cart-clear" onClick={clear} disabled={items.length === 0}>
            Clear cart
          </button>
          <button className="cart-continue" onClick={onClose}>
            Continue shopping
          </button>
        </div>
      </footer>
    </aside>
  )
}
