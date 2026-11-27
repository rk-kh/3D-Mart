import type { Product } from '../data/products'
import { formatPKR } from '../utils/format'

// Small pieces of on-screen UI that sit on top of the 3D store.

/** Shown beside the crosshair while a product is targeted: name, price, a "+" quick-add and the inspect hint. */
export function ProductPrompt({ product, onAdd }: { product: Product; onAdd: () => void }) {
  return (
    <div className="hud-prompt" role="group" aria-label={`${product.name}, ${formatPKR(product.price)}`}>
      <div className="hud-prompt-info">
        <strong className="hud-prompt-name">{product.name}</strong>
        <span className="hud-prompt-price">
          {formatPKR(product.price)} <i>· {product.unit}</i>
        </span>
        <span className="hud-prompt-keys">
          <kbd>E</kbd> Inspect
        </span>
      </div>
      <button className="hud-plus" onClick={onAdd} aria-label={`Add one ${product.name} to cart`}>
        <span aria-hidden>+</span>
        <small>Click</small>
      </button>
    </div>
  )
}

/** A short "+1 Mango Juice" that rises next to the crosshair after a quick-add */
export function AddedPopup({ text }: { text: string }) {
  return (
    <div className="hud-popup" role="status">
      <span aria-hidden>＋</span> {text}
    </div>
  )
}

interface CheckoutPromptProps {
  itemCount: number
  subtotal: number
  onCheckout: () => void
  onContinue: () => void
}

/** "Ready to check out?" at the counter. The mouse is released while it is open so both buttons can be clicked. */
export function CheckoutPrompt({ itemCount, subtotal, onCheckout, onContinue }: CheckoutPromptProps) {
  return (
    <div className="hud-checkout" role="dialog" aria-label="Ready to check out?">
      <div className="hud-checkout-card">
        <div className="hud-checkout-icon" aria-hidden>
          🧾
        </div>
        <h2>Ready to check out?</h2>
        <p>
          {itemCount} item{itemCount === 1 ? '' : 's'} in your cart · <strong>{formatPKR(subtotal)}</strong>
        </p>
        <div className="hud-checkout-actions">
          <button className="hud-btn hud-btn-primary" onClick={onCheckout} autoFocus>
            Checkout <kbd>E</kbd>
          </button>
          <button className="hud-btn" onClick={onContinue}>
            Continue shopping <kbd>Esc</kbd>
          </button>
        </div>
      </div>
    </div>
  )
}
