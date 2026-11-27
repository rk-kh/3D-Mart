// Delivery pricing (PKR)
export const DELIVERY = {
  fee: 250,
  freeOver: 5000,
} as const

export interface Totals {
  subtotal: number
  deliveryFee: number
  total: number
}

// One place that decides all the money math, so the cart, checkout and saved order always agree.
export function calculateTotals(subtotalInput: number): Totals {
  const subtotal = Number.isFinite(subtotalInput) ? Math.max(0, Math.round(subtotalInput)) : 0
  const deliveryFee = subtotal === 0 || subtotal >= DELIVERY.freeOver ? 0 : DELIVERY.fee
  return { subtotal, deliveryFee, total: subtotal + deliveryFee }
}

// How much more the customer needs to spend for free delivery (0 = already free / empty cart)
export function amountToFreeDelivery(subtotal: number): number {
  return subtotal > 0 && subtotal < DELIVERY.freeOver ? DELIVERY.freeOver - subtotal : 0
}

// Suggestions for the city field. Customers can still type any city.
export const CITIES = [
  'Lahore',
  'Karachi',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
]
