import { useState } from 'react'
import { hrefFor } from '../router'
import { PAYMENT_LABELS, deleteAllOrders, deleteOrder } from '../store/orders'
import type { Order } from '../store/orders'
import { useOrders } from '../store/useOrders'
import { formatPKR } from '../utils/format'
import { useToast } from './Toast'
import './Pages.css'
import './CheckoutPage.css'
import './Shopping.css'

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return iso
  }
}

function summary(order: Order): string {
  const names = order.items.slice(0, 3).map((i) => i.name)
  const more = order.items.length - names.length
  return names.join(', ') + (more > 0 ? ` +${more} more` : '')
}

export default function OrdersPage() {
  const orders = useOrders()
  const toast = useToast()
  const [confirmClear, setConfirmClear] = useState(false)

  const remove = (order: Order) => {
    if (deleteOrder(order.reference)) toast.show(`Removed order ${order.reference}`, 'info')
    else toast.show('Could not remove the order. Browser storage is not available.', 'error')
  }

  const clearAll = () => {
    if (deleteAllOrders()) toast.show('Order history cleared', 'info')
    else toast.show('Could not clear the history. Browser storage is not available.', 'error')
    setConfirmClear(false)
  }

  return (
    <div className="ord">
      <div className="ord-head">
        <div>
          <h1>Order History</h1>
          <p>Orders you have placed on this device.</p>
        </div>
        {orders.length > 0 &&
          (confirmClear ? (
            <div className="ord-confirm" role="group" aria-label="Confirm clearing order history">
              <span>Remove all {orders.length} saved orders?</span>
              <button className="co-btn ord-danger" onClick={clearAll}>
                Yes, clear all
              </button>
              <button className="co-ghost" onClick={() => setConfirmClear(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button className="co-ghost" onClick={() => setConfirmClear(true)}>
              Clear history
            </button>
          ))}
      </div>

      {orders.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon" aria-hidden>
            🧾
          </div>
          <h2>No orders yet</h2>
          <p>When you place an order it will show up here, even after you refresh the page.</p>
          <div className="empty-actions">
            <a className="co-btn" href={hrefFor({ name: 'store' })}>
              Shop in the 3D Store
            </a>
            <a className="co-btn co-btn-secondary" href={hrefFor({ name: 'catalog' })}>
              Browse Catalog
            </a>
          </div>
        </div>
      ) : (
        <ul className="ord-list">
          {orders.map((order) => (
            <li key={order.reference} className="ord-card">
              <div className="ord-main">
                <div className="ord-ref">{order.reference}</div>
                <div className="ord-meta">
                  {formatDate(order.createdAt)} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'} · {PAYMENT_LABELS[order.paymentMethod]}
                </div>
                <div className="ord-items">{summary(order)}</div>
              </div>
              <div className="ord-side">
                <div className="ord-total">{formatPKR(order.total)}</div>
                <div className="ord-actions">
                  <a className="co-btn ord-view" href={hrefFor({ name: 'order', reference: order.reference })}>
                    View
                  </a>
                  <button className="co-ghost" onClick={() => remove(order)} aria-label={`Remove order ${order.reference}`}>
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
