import { useSyncExternalStore } from 'react'
import { getOrdersSnapshot, subscribeOrders } from './orders'
import type { Order } from './orders'

const NONE: Order[] = []

// Saved demo orders, newest first. Re-renders when an order is added or removed.
export function useOrders(): Order[] {
  return useSyncExternalStore(subscribeOrders, getOrdersSnapshot, () => NONE)
}
