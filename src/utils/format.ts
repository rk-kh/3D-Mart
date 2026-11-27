// Pakistani rupees, whole rupees only: 1350 -> "Rs. 1,350"
export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-US')}`
}
