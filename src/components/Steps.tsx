import './CheckoutPage.css'

export default function Steps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ['Cart', 'Checkout', 'Confirmation']
  return (
    <ol className="co-steps" aria-label="Progress">
      {steps.map((label, i) => {
        const n = i + 1
        const state = n < current ? 'is-done' : n === current ? 'is-current' : ''
        return (
          <li key={label} className={`co-step ${state}`} aria-current={n === current ? 'step' : undefined}>
            <span className="co-step-dot">{n < current ? '✓' : n}</span>
            {label}
          </li>
        )
      })}
    </ol>
  )
}
