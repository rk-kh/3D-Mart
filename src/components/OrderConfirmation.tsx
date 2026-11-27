import { useEffect, useRef, useState } from 'react'
import { PAYMENT_LABELS, deleteOrder } from '../store/orders'
import type { Order } from '../store/orders'
import { formatPKR } from '../utils/format'
import BrandMark from './landing/BrandMark'
import Steps from './Steps'
import './CheckoutPage.css'

interface OrderConfirmationProps {
  order: Order
  /** false = the browser refused to save the order (e.g. private mode); it will not survive a refresh */
  persisted?: boolean
  primaryLabel: string
  onPrimary: () => void
  secondaryLabel?: string
  onSecondary?: () => void
  onHome?: () => void
  /** Inside a page that already has the site header (hides the brand bar) */
  embedded?: boolean
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return iso
  }
}

export default function OrderConfirmation({
  order,
  persisted = true,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  onHome,
  embedded = false,
}: OrderConfirmationProps) {
  const [copied, setCopied] = useState(false)
  const [removed, setRemoved] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { customer } = order
  const isDemoPayment = order.paymentMethod === 'demo-online'

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(t)
  }, [copied])

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(order.reference)
      setCopied(true)
    } catch {
      // clipboard blocked: the reference is selectable text anyway
    }
  }

  const removeSavedCopy = () => {
    deleteOrder(order.reference)
    setRemoved(true)
  }

  return (
    <div className="co-wrap">
      {!embedded && (
        <div className="co-top">
          <div className="co-brand">
            <BrandMark size={34} />
            FreshMart <span>3D</span>
          </div>
          {onHome && (
            <div className="co-top-actions">
              <button className="co-ghost" onClick={onHome}>
                Back to Home
              </button>
            </div>
          )}
        </div>
      )}

      <Steps current={3} />

      <section className="co-card co-hero">
        <div className="co-check" aria-hidden>
          ✓
        </div>
        <h1 ref={headingRef} tabIndex={-1}>
          Order placed successfully!
        </h1>
        <p>
          Thank you, {customer.fullName.split(' ')[0]}. Your order is confirmed. Keep the reference below.
        </p>
        <div className="co-ref">
          <span>Order reference</span>
          <strong>{order.reference}</strong>
          <button className="co-copy" onClick={copyReference} type="button">
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
        </div>
        <small className="co-hero-date">Placed on {formatDate(order.createdAt)}</small>
      </section>

      {!persisted && !removed && (
        <div className="co-alert" role="alert">
          Your browser would not let us save this order, so it will disappear when you refresh or leave this page.
        </div>
      )}
      {removed && (
        <div className="co-ok" role="status">
          The saved copy was removed from this browser. This page is the last place it is shown.
        </div>
      )}

      <div className="co-grid">
        <section className="co-card" aria-label="Items ordered">
          <h2>
            Order summary <span className="co-count">{order.itemCount} item{order.itemCount === 1 ? '' : 's'}</span>
          </h2>
          <ul className="co-lines">
            {order.items.map((item) => (
              <li key={item.productId} className="co-line">
                <span className="co-line-tile" aria-hidden>
                  {item.emoji}
                </span>
                <span className="co-line-info">
                  <strong>{item.name}</strong>
                  <small>
                    {item.quantity} × {formatPKR(item.unitPrice)} · {item.unit}
                  </small>
                </span>
                <span className="co-line-total">{formatPKR(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="co-totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatPKR(order.subtotal)}</dd>
            </div>
            <div>
              <dt>Delivery fee</dt>
              <dd>{order.deliveryFee === 0 ? <span className="co-free">Free</span> : formatPKR(order.deliveryFee)}</dd>
            </div>
            <div className="co-total">
              <dt>Total</dt>
              <dd>{formatPKR(order.total)}</dd>
            </div>
          </dl>
        </section>

        <div className="co-side">
          <section className="co-card" aria-label="Payment">
            <h2>Payment</h2>
            <p className="co-detail-main">{PAYMENT_LABELS[order.paymentMethod]}</p>
            <p className="co-detail-sub">
              {isDemoPayment
                ? 'Simulated payment. No real charge was made.'
                : `Pay ${formatPKR(order.total)} in cash when the order arrives.`}
            </p>
          </section>

          <section className="co-card" aria-label="Delivery address">
            <h2>Delivery details</h2>
            <p className="co-detail-main">{customer.fullName}</p>
            <p className="co-detail-sub">
              {customer.address}
              <br />
              {customer.city}
            </p>
            <p className="co-detail-sub">
              📞 {customer.phone}
              {customer.email && (
                <>
                  <br />✉️ {customer.email}
                </>
              )}
            </p>
            {customer.notes && (
              <p className="co-detail-sub">
                <strong>Notes:</strong> {customer.notes}
              </p>
            )}
          </section>
        </div>
      </div>

      <div className="co-actions">
        <button className="co-btn" onClick={onPrimary}>
          {primaryLabel}
        </button>
        {secondaryLabel && onSecondary && (
          <button className="co-btn co-btn-secondary" onClick={onSecondary}>
            {secondaryLabel}
          </button>
        )}
      </div>

      {persisted && !removed && (
        <p className="co-remove">
          Your order is saved on this device.{' '}
          <button className="co-linkish" onClick={removeSavedCopy}>
            Remove saved copy
          </button>
        </p>
      )}
    </div>
  )
}
