import { calculateTotals } from '../data/checkout'
import { MAX_QTY } from './cart'
import type { CartItem } from './cart'

export type PaymentMethod = 'cod' | 'demo-online'

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cod: 'Cash on Delivery',
  'demo-online': 'Online Payment (Demo)',
}

export interface DeliveryForm {
  fullName: string
  phone: string
  email: string
  city: string
  address: string
  notes: string
}

export const EMPTY_FORM: DeliveryForm = { fullName: '', phone: '', email: '', city: '', address: '', notes: '' }

// What the customer has typed so far. Kept in memory only (never written to storage) until an order is placed.
export interface CheckoutDraft {
  form: DeliveryForm
  payment: PaymentMethod
}

export const EMPTY_DRAFT: CheckoutDraft = { form: EMPTY_FORM, payment: 'cod' }

// A frozen copy of what was bought. It does not depend on the live catalog or cart afterwards.
export interface OrderItem {
  productId: string
  name: string
  category: string
  unit: string
  emoji: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface Order {
  schemaVersion: 1
  reference: string
  createdAt: string // ISO date
  items: OrderItem[]
  itemCount: number
  subtotal: number
  deliveryFee: number
  total: number
  customer: DeliveryForm
  paymentMethod: PaymentMethod
  demo: true
}

// ---------------------------------------------------------------------------
// Building an order
// ---------------------------------------------------------------------------

// Drops anything invalid (unknown price, quantity below 1, not a whole number, above the cap)
export function sanitizeCartItems(items: CartItem[]): CartItem[] {
  return items.filter(
    (i) =>
      Number.isInteger(i.quantity) &&
      i.quantity >= 1 &&
      i.quantity <= MAX_QTY &&
      Number.isFinite(i.product.price) &&
      i.product.price >= 0,
  )
}

// No 0/O or 1/I/L, so a reference is easy to read out over the phone
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function randomCode(length: number): string {
  const values = new Uint32Array(length)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values)
  } else {
    for (let i = 0; i < length; i++) values[i] = Math.floor(Math.random() * 0xffffffff)
  }
  return Array.from(values, (v) => CODE_ALPHABET[v % CODE_ALPHABET.length]).join('')
}

// Example: 3DM-20261028-7K2QXM  (date + 6 random characters, checked against saved orders)
export function generateOrderReference(taken: Set<string>, now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  for (let attempt = 0; attempt < 20; attempt++) {
    const reference = `3DM-${day}-${randomCode(6)}`
    if (!taken.has(reference)) return reference
  }
  return `3DM-${day}-${randomCode(10)}`
}

interface NewOrderInput {
  items: CartItem[]
  customer: DeliveryForm
  paymentMethod: PaymentMethod
}

export function createOrder({ items, customer, paymentMethod }: NewOrderInput): Order {
  const valid = sanitizeCartItems(items)
  if (valid.length === 0) throw new Error('Cannot create an order from an empty cart.')

  const orderItems: OrderItem[] = valid.map(({ product, quantity }) => ({
    productId: product.id,
    name: product.name,
    category: product.category,
    unit: product.unit,
    emoji: product.emoji,
    unitPrice: product.price,
    quantity,
    lineTotal: product.price * quantity,
  }))

  const totals = calculateTotals(orderItems.reduce((sum, i) => sum + i.lineTotal, 0))
  const taken = new Set(loadOrders().map((o) => o.reference))

  return {
    schemaVersion: 1,
    reference: generateOrderReference(taken),
    createdAt: new Date().toISOString(),
    items: orderItems,
    itemCount: orderItems.reduce((sum, i) => sum + i.quantity, 0),
    subtotal: totals.subtotal,
    deliveryFee: totals.deliveryFee,
    total: totals.total,
    customer,
    paymentMethod,
    demo: true,
  }
}

// ---------------------------------------------------------------------------
// Saving orders in this browser (localStorage). Nothing leaves the device.
// ---------------------------------------------------------------------------

const STORAGE_KEY = '3dmart.orders.v1'
const MAX_SAVED_ORDERS = 20

const isString = (v: unknown): v is string => typeof v === 'string'
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function isOrderItem(v: unknown): v is OrderItem {
  if (typeof v !== 'object' || v === null) return false
  const i = v as Record<string, unknown>
  return (
    isString(i.productId) &&
    isString(i.name) &&
    isString(i.category) &&
    isString(i.unit) &&
    isString(i.emoji) &&
    isNumber(i.unitPrice) &&
    isNumber(i.quantity) &&
    isNumber(i.lineTotal)
  )
}

// Saved data could be old, edited by hand or corrupted: never trust it blindly
function isOrder(v: unknown): v is Order {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  const c = o.customer as Record<string, unknown> | null
  return (
    o.schemaVersion === 1 &&
    isString(o.reference) &&
    isString(o.createdAt) &&
    Array.isArray(o.items) &&
    o.items.every(isOrderItem) &&
    isNumber(o.itemCount) &&
    isNumber(o.subtotal) &&
    isNumber(o.deliveryFee) &&
    isNumber(o.total) &&
    (o.paymentMethod === 'cod' || o.paymentMethod === 'demo-online') &&
    typeof c === 'object' &&
    c !== null &&
    isString(c.fullName) &&
    isString(c.phone) &&
    isString(c.email) &&
    isString(c.city) &&
    isString(c.address) &&
    isString(c.notes)
  )
}

export function loadOrders(): Order[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isOrder) : []
  } catch {
    return [] // storage blocked or data unreadable
  }
}

// Returns false if the browser refused to save (private mode, storage full, blocked)
export function saveOrder(order: Order): boolean {
  try {
    const others = loadOrders().filter((o) => o.reference !== order.reference)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([order, ...others].slice(0, MAX_SAVED_ORDERS)))
    invalidate()
    return true
  } catch {
    return false
  }
}

export function getOrder(reference: string): Order | undefined {
  return loadOrders().find((o) => o.reference === reference)
}

export function getLatestOrder(): Order | undefined {
  return loadOrders()[0]
}

export function deleteOrder(reference: string): boolean {
  try {
    const remaining = loadOrders().filter((o) => o.reference !== reference)
    if (remaining.length === 0) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining))
    invalidate()
    return true
  } catch {
    return false
  }
}

export function deleteAllOrders(): boolean {
  try {
    localStorage.removeItem(STORAGE_KEY)
    invalidate()
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Live view of the saved orders: every screen (header badge, history page, landing link)
// reads the same list and updates when an order is added or removed, even from another tab.
// ---------------------------------------------------------------------------

const listeners = new Set<() => void>()
let snapshot: Order[] | null = null

function invalidate() {
  snapshot = null
  listeners.forEach((notify) => notify())
}

export function subscribeOrders(notify: () => void): () => void {
  listeners.add(notify)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== STORAGE_KEY) return
    snapshot = null
    notify()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(notify)
    window.removeEventListener('storage', onStorage)
  }
}

export function getOrdersSnapshot(): Order[] {
  snapshot ??= loadOrders()
  return snapshot
}


