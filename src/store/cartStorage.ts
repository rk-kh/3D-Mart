import { getProduct } from '../data/products'

export const MAX_QTY = 99
export const CART_STORAGE_KEY = '3dmart.cart.v1'
const MAX_LINES = 200

export interface CartLine {
  productId: string
  quantity: number
}

// Whole units only, never below 1, never above the cap
export const clampQty = (n: number) => Math.min(MAX_QTY, Math.max(1, Math.floor(n)))

export interface LoadedCart {
  lines: CartLine[]
  dropped: number // saved entries that could not be restored (unknown product, bad quantity...)
}

const EMPTY: LoadedCart = { lines: [], dropped: 0 }

/**
 * Turns saved text into a safe cart. Only product ids and quantities are saved, never prices or names:
 * prices always come from the current catalog, so totals can never go stale.
 * Anything unknown, invalid or duplicated is dropped or merged instead of crashing the app.
 */
export function parseStoredCart(raw: string | null): LoadedCart {
  if (!raw) return EMPTY

  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return EMPTY // unreadable: start with an empty cart
  }

  let entries: unknown[]
  if (Array.isArray(data)) {
    entries = data // a bare list (older or hand-edited data)
  } else if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>
    if (record.version !== 1 || !Array.isArray(record.lines)) return EMPTY // newer/unknown format
    entries = record.lines
  } else {
    return EMPTY
  }

  const merged = new Map<string, number>()
  let dropped = 0

  for (const entry of entries.slice(0, MAX_LINES)) {
    const e = typeof entry === 'object' && entry !== null ? (entry as Record<string, unknown>) : null
    const id = e && typeof e.productId === 'string' ? e.productId : null
    const qty = e && typeof e.quantity === 'number' && Number.isFinite(e.quantity) ? Math.floor(e.quantity) : 0

    if (!id || !getProduct(id) || qty < 1) {
      dropped += 1
      continue
    }
    merged.set(id, clampQty((merged.get(id) ?? 0) + qty))
  }
  dropped += Math.max(0, entries.length - MAX_LINES)

  return { lines: Array.from(merged, ([productId, quantity]) => ({ productId, quantity })), dropped }
}

export function loadCart(): LoadedCart {
  try {
    return parseStoredCart(localStorage.getItem(CART_STORAGE_KEY))
  } catch {
    return EMPTY // storage blocked
  }
}

// Returns false if the browser refused to save (private mode, storage full)
export function saveCart(lines: CartLine[]): boolean {
  try {
    if (lines.length === 0) {
      localStorage.removeItem(CART_STORAGE_KEY)
      return true
    }
    const json = JSON.stringify({
      version: 1,
      lines: lines.map(({ productId, quantity }) => ({ productId, quantity })),
    })
    if (localStorage.getItem(CART_STORAGE_KEY) !== json) localStorage.setItem(CART_STORAGE_KEY, json)
    return true
  } catch {
    return false
  }
}
