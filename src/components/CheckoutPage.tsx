import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { CITIES, DELIVERY, amountToFreeDelivery, calculateTotals } from '../data/checkout'
import { useCart } from '../store/cart'
import { createOrder, sanitizeCartItems, saveOrder } from '../store/orders'
import type { CheckoutDraft, DeliveryForm, Order, PaymentMethod } from '../store/orders'
import { formatPKR } from '../utils/format'
import { FIELD_ORDER, LIMITS, cleanDelivery, validateDelivery } from '../utils/validation'
import BrandMark from './landing/BrandMark'
import Steps from './Steps'
import './CheckoutPage.css'

interface CheckoutPageProps {
  draft: CheckoutDraft
  onDraftChange: (draft: CheckoutDraft) => void
  onBackToCart: () => void
  onBackToStore: () => void
  onPlaced: (order: Order, persisted: boolean) => void
  /** Inside a page that already has the site header (hides the brand bar) */
  embedded?: boolean
  /** Text of the "go shop" buttons (default: Back to Supermarket) */
  storeLabel?: string
}

type Touched = Partial<Record<keyof DeliveryForm, boolean>>

interface FieldProps {
  id: string
  label: string
  required?: boolean
  error?: string
  hint?: string
  full?: boolean
  children: ReactNode
}

function Field({ id, label, required, error, hint, full, children }: FieldProps) {
  return (
    <div className={`co-field${full ? ' is-full' : ''}${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>
        {label}
        {required ? <span className="co-req"> *</span> : <span className="co-opt"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="co-error" id={`${id}-msg`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="co-hint" id={`${id}-msg`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export default function CheckoutPage({
  draft,
  onDraftChange,
  onBackToCart,
  onBackToStore,
  onPlaced,
  embedded = false,
  storeLabel = 'Back to Supermarket',
}: CheckoutPageProps) {
  const { items, clear } = useCart()
  const { form, payment } = draft

  // Only valid lines ever count: quantity 1 to 99 whole units, known price
  const lines = useMemo(() => sanitizeCartItems(items), [items])
  const totals = calculateTotals(lines.reduce((sum, l) => sum + l.lineTotal, 0))
  const toFree = amountToFreeDelivery(totals.subtotal)

  const [touched, setTouched] = useState<Touched>({})
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const submitLock = useRef(false) // blocks double clicks, double Enter, anything while processing
  const timer = useRef<number | undefined>(undefined)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const latest = useRef({ lines, form, payment, onPlaced, clear })
  useEffect(() => {
    latest.current = { lines, form, payment, onPlaced, clear }
  })

  useEffect(() => {
    headingRef.current?.focus()
    return () => window.clearTimeout(timer.current) // leaving mid-processing cancels the order
  }, [])

  const errors = useMemo(() => validateDelivery(form), [form])
  const shown = (field: keyof DeliveryForm) => (touched[field] || submitAttempted ? errors[field] : undefined)
  const invalidCount = FIELD_ORDER.filter((f) => errors[f]).length

  const setField =
    (field: keyof DeliveryForm) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onDraftChange({ ...draft, form: { ...form, [field]: e.target.value } })
    }
  const blurField = (field: keyof DeliveryForm) => () => setTouched((t) => ({ ...t, [field]: true }))
  const setPayment = (method: PaymentMethod) => onDraftChange({ ...draft, payment: method })

  const fieldProps = (field: keyof DeliveryForm, hasHint = false) => ({
    id: `co-${field}`,
    name: field,
    value: form[field],
    onChange: setField(field),
    onBlur: blurField(field),
    'aria-invalid': shown(field) ? true : undefined,
    'aria-describedby': shown(field) || hasHint ? `co-${field}-msg` : undefined,
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (submitLock.current) return // already processing

    setSubmitAttempted(true)
    setSubmitError(null)

    if (lines.length === 0) {
      setSubmitError('Your cart is empty, so there is nothing to order.')
      return
    }
    const firstBad = FIELD_ORDER.find((f) => errors[f])
    if (firstBad) {
      document.getElementById(`co-${firstBad}`)?.focus()
      return
    }

    submitLock.current = true
    setSubmitting(true)

    // A short pause so the customer sees that the order is being processed
    const delay = payment === 'demo-online' ? 1400 : 800
    timer.current = window.setTimeout(() => {
      try {
        const current = latest.current
        const order = createOrder({
          items: current.lines,
          customer: cleanDelivery(current.form),
          paymentMethod: current.payment,
        })
        const persisted = saveOrder(order)
        current.clear() // the cart is emptied only now, after the order exists
        current.onPlaced(order, persisted) // the page is replaced, so the lock stays on
      } catch (err) {
        console.error('Order creation failed', err)
        submitLock.current = false
        setSubmitting(false)
        setSubmitError('Something went wrong while placing your order. Your cart has not been changed. Please try again.')
      }
    }, delay)
  }

  // ----- Empty cart -----
  if (lines.length === 0) {
    return (
      <div className="co-wrap">
        <div className="co-card co-empty">
          <div className="co-empty-icon" aria-hidden>
            🛒
          </div>
          <h1 ref={headingRef} tabIndex={-1}>
            Your cart is empty
          </h1>
          <p>Add a few products in the supermarket, then come back to check out.</p>
          <button className="co-btn" onClick={onBackToStore}>
            {storeLabel}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="co-wrap">
      <div className="co-top">
        {!embedded && (
          <div className="co-brand">
            <BrandMark size={34} />
            FreshMart <span>3D</span> · Checkout
          </div>
        )}
        <div className="co-top-actions">
          <button className="co-ghost" onClick={onBackToCart} disabled={submitting}>
            ← Back to Cart
          </button>
          <button className="co-ghost" onClick={onBackToStore} disabled={submitting}>
            {storeLabel}
          </button>
        </div>
      </div>

      <Steps current={2} />

      <h1 className="co-title" ref={headingRef} tabIndex={-1}>
        Checkout
      </h1>

      <div className="co-grid">
        <form id="checkout-form" className="co-main" onSubmit={handleSubmit} noValidate>
          {submitAttempted && invalidCount > 0 && (
            <div className="co-alert" role="alert">
              Please fix the {invalidCount} highlighted field{invalidCount === 1 ? '' : 's'} below.
            </div>
          )}

          <section className="co-card">
            <h2>Delivery details</h2>
            <div className="co-fields">
              <Field id="co-fullName" label="Full name" required error={shown('fullName')} full>
                <input
                  className="co-input"
                  type="text"
                  autoComplete="name"
                  maxLength={LIMITS.name}
                  placeholder="e.g. Ayesha Khan"
                  {...fieldProps('fullName')}
                />
              </Field>

              <Field
                id="co-phone"
                label="Phone number"
                required
                error={shown('phone')}
                hint="Mobile or landline, e.g. 0300 1234567 or +92 300 1234567"
              >
                <input
                  className="co-input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={22}
                  placeholder="0300 1234567"
                  {...fieldProps('phone', true)}
                />
              </Field>

              <Field id="co-email" label="Email" error={shown('email')} hint="Optional. For your order receipt">
                <input
                  className="co-input"
                  type="email"
                  autoComplete="email"
                  maxLength={LIMITS.email}
                  placeholder="name@example.com"
                  {...fieldProps('email', true)}
                />
              </Field>

              <Field id="co-city" label="City" required error={shown('city')}>
                <input
                  className="co-input"
                  type="text"
                  autoComplete="address-level2"
                  list="co-cities"
                  maxLength={LIMITS.city}
                  placeholder="e.g. Lahore"
                  {...fieldProps('city')}
                />
                <datalist id="co-cities">
                  {CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>

              <Field id="co-address" label="Complete delivery address" required error={shown('address')} full>
                <textarea
                  className="co-input co-textarea"
                  rows={3}
                  autoComplete="street-address"
                  maxLength={LIMITS.address}
                  placeholder="House / street, area, nearby landmark"
                  {...fieldProps('address')}
                />
              </Field>

              <Field
                id="co-notes"
                label="Order notes"
                error={shown('notes')}
                hint={`${form.notes.length}/${LIMITS.notes} · e.g. “Call on arrival”`}
                full
              >
                <textarea
                  className="co-input co-textarea"
                  rows={2}
                  maxLength={LIMITS.notes}
                  placeholder="Anything the rider should know"
                  {...fieldProps('notes', true)}
                />
              </Field>
            </div>
          </section>

          <section className="co-card">
            <h2>Payment method</h2>
            <div className="co-pay" role="radiogroup" aria-label="Payment method">
              <label className={`co-pay-option${payment === 'cod' ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="payment"
                  value="cod"
                  checked={payment === 'cod'}
                  onChange={() => setPayment('cod')}
                />
                <span className="co-pay-icon" aria-hidden>
                  💵
                </span>
                <span className="co-pay-text">
                  <strong>Cash on Delivery</strong>
                  <small>Pay in cash when your order arrives.</small>
                </span>
              </label>

              <label className={`co-pay-option${payment === 'demo-online' ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="payment"
                  value="demo-online"
                  checked={payment === 'demo-online'}
                  onChange={() => setPayment('demo-online')}
                />
                <span className="co-pay-icon" aria-hidden>
                  💳
                </span>
                <span className="co-pay-text">
                  <strong>
                    Online Payment <em className="co-badge">DEMO</em>
                  </strong>
                  <small>Simulated payment. Nothing is charged.</small>
                </span>
              </label>
            </div>
          </section>
        </form>

        <aside className="co-summary co-card" aria-label="Order summary">
          <h2>Order summary</h2>

          <ul className="co-lines">
            {lines.map(({ product, quantity, lineTotal }) => (
              <li key={product.id} className="co-line">
                <span className="co-line-tile" style={{ background: `${product.color}33` }} aria-hidden>
                  {product.emoji}
                </span>
                <span className="co-line-info">
                  <strong>{product.name}</strong>
                  <small>
                    {quantity} × {formatPKR(product.price)}
                  </small>
                </span>
                <span className="co-line-total">{formatPKR(lineTotal)}</span>
              </li>
            ))}
          </ul>

          <dl className="co-totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatPKR(totals.subtotal)}</dd>
            </div>
            <div>
              <dt>Delivery fee</dt>
              <dd>{totals.deliveryFee === 0 ? <span className="co-free">Free</span> : formatPKR(totals.deliveryFee)}</dd>
            </div>
            <div className="co-total">
              <dt>Total</dt>
              <dd>{formatPKR(totals.total)}</dd>
            </div>
          </dl>

          <p className="co-delivery-note">
            {toFree > 0
              ? `Add ${formatPKR(toFree)} more for free delivery (orders over ${formatPKR(DELIVERY.freeOver)}).`
              : `Free delivery on orders over ${formatPKR(DELIVERY.freeOver)}.`}
          </p>

          {submitError && (
            <div className="co-alert" role="alert">
              {submitError}
            </div>
          )}

          <button className="co-place" type="submit" form="checkout-form" disabled={submitting}>
            {submitting ? (
              <>
                <span className="co-spinner" aria-hidden />
                {payment === 'demo-online' ? 'Simulating payment…' : 'Placing order…'}
              </>
            ) : (
              <>Place Order · {formatPKR(totals.total)}</>
            )}
          </button>
          <p className="co-fine">
            {payment === 'cod' ? 'You will pay in cash on delivery.' : 'Simulated payment: no real charge is made.'}
          </p>
        </aside>
      </div>
    </div>
  )
}
