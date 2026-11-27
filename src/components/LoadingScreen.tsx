import './Pages.css'

export default function LoadingScreen({ message = 'Loading…' }: { message?: string }) {
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <div className="loading-card">
        <div className="loading-mark" aria-hidden>
          🛒
        </div>
        <div className="loading-spinner" aria-hidden />
        <p>{message}</p>
      </div>
    </div>
  )
}
