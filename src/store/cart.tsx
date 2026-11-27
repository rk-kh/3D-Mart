import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react'
import type { ReactNode } from 'react'
import { getProduct } from '../data/products'
import type { Product } from '../data/products'
import { CART_STORAGE_KEY, MAX_QTY, clampQty, loadCart, saveCart } from './cartStorage'
import type { CartLine } from './cartStorage'

export { MAX_QTY }
export type { CartLine }

export interface CartItem {
  product: Product
  quantity: number
  lineTotal: number
}

type CartAction =
  | { type: 'add'; productId: string; quantity: number }
  | { type: 'setQuantity'; productId: string; quantity: number }
  | { type: 'remove'; productId: string }
  | { type: 'replace'; lines: CartLine[] }
  | { type: 'clear' }

export function cartReducer(state: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case 'add': {
      const qty = clampQty(action.quantity)
      // Same product again = bigger quantity on the existing row, never a duplicate row
      if (state.some((l) => l.productId === action.productId)) {
        return state.map((l) =>
          l.productId === action.productId ? { ...l, quantity: clampQty(l.quantity + qty) } : l,
        )
      }
      return [...state, { productId: action.productId, quantity: qty }]
    }
    case 'setQuantity':
      return state.map((l) =>
        l.productId === action.productId ? { ...l, quantity: clampQty(action.quantity) } : l,
      )
    case 'remove':
      return state.filter((l) => l.productId !== action.productId)
    case 'replace':
      return action.lines
    case 'clear':
      return []
  }
}

interface CartContextValue {
  items: CartItem[]
  itemCount: number // total units, shown on the cart badge
  subtotal: number // PKR
  quantityOf: (productId: string) => number
  add: (productId: string, quantity?: number) => void
  setQuantity: (productId: string, quantity: number) => void
  remove: (productId: string) => void
  clear: () => void
  /** How many saved items could not be restored on load (0 = everything restored) */
  droppedCount: number
  dismissDropped: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

// Lives above the whole app, so the cart is shared by the 3D store, catalog, cart and checkout.
// It is saved in localStorage, so it also survives a page refresh.
export function CartProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(loadCart)
  const [lines, dispatch] = useReducer(cartReducer, initial.lines)
  const [droppedCount, setDroppedCount] = useState(initial.dropped)

  // Save after every change (also repairs saved data that contained invalid entries)
  useEffect(() => {
    saveCart(lines)
  }, [lines])

  // Another tab changed the cart: follow it, so every open tab shows the same cart
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== CART_STORAGE_KEY) return
      dispatch({ type: 'replace', lines: loadCart().lines })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const dismissDropped = useCallback(() => setDroppedCount(0), [])

  const value = useMemo<CartContextValue>(() => {
    const items: CartItem[] = lines.flatMap((line) => {
      const product = getProduct(line.productId)
      return product
        ? [{ product, quantity: line.quantity, lineTotal: product.price * line.quantity }]
        : []
    })

    return {
      items,
      itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
      subtotal: items.reduce((sum, i) => sum + i.lineTotal, 0),
      quantityOf: (productId) => lines.find((l) => l.productId === productId)?.quantity ?? 0,
      add: (productId, quantity = 1) => dispatch({ type: 'add', productId, quantity }),
      setQuantity: (productId, quantity) => dispatch({ type: 'setQuantity', productId, quantity }),
      remove: (productId) => dispatch({ type: 'remove', productId }),
      clear: () => dispatch({ type: 'clear' }),
      droppedCount,
      dismissDropped,
    }
  }, [lines, droppedCount, dismissDropped])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}
