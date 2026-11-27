import type { Ref } from 'react'
import { useCart } from '../store/cart'
import { formatPKR } from '../utils/format'
import './Shopping.css'

interface CartButtonProps {
  open: boolean
  onClick: () => void
  innerRef?: Ref<HTMLButtonElement>
  /** Changes every time something flies into the cart: replays the little bump */
  bumpKey?: number
}

// A small shopping-trolley icon (SVG, no image files)
function Trolley() {
  return (
    <svg className="cart-trolley" viewBox="0 0 32 32" width="26" height="26" aria-hidden focusable="false">
      <path d="M3 5h4l3.2 15.2a2 2 0 0 0 2 1.6h10.6a2 2 0 0 0 1.9-1.4L27 11H8.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="13" cy="26" r="2.2" fill="currentColor" />
      <circle cx="23" cy="26" r="2.2" fill="currentColor" />
    </svg>
  )
}

export default function CartButton({ open, onClick, innerRef, bumpKey = 0 }: CartButtonProps) {
  const { itemCount, subtotal } = useCart()

  return (
    <button
      ref={innerRef}
      key={`b${bumpKey}`}
      className={`cart-btn${open ? ' is-open' : ''}${bumpKey > 0 ? ' is-bumping' : ''}`}
      onClick={onClick}
      aria-label={`Cart, ${itemCount} item${itemCount === 1 ? '' : 's'}, ${formatPKR(subtotal)}`}
    >
      <Trolley />
      <span className="cart-btn-text">
        <span className="cart-btn-label">Cart</span>
        {itemCount > 0 && <span className="cart-btn-total">{formatPKR(subtotal)}</span>}
      </span>
      <span key={itemCount} className={`cart-badge${itemCount === 0 ? ' is-empty' : ' is-pop'}`}>
        {itemCount > 99 ? '99+' : itemCount}
      </span>
      <kbd className="cart-btn-key">C</kbd>
    </button>
  )
}
