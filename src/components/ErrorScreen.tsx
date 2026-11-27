import type { ReactNode } from 'react'
import './Pages.css'

interface ErrorScreenProps {
  title: string
  message: string
  details?: string
  children: ReactNode // action buttons
}

export default function ErrorScreen({ title, message, details, children }: ErrorScreenProps) {
  return (
    <div className="error-screen" role="alert">
      <div className="error-card">
        <div className="error-icon" aria-hidden>
          ⚠️
        </div>
        <h1>{title}</h1>
        <p>{message}</p>
        {details && <p className="error-details">{details}</p>}
        <div className="error-actions">{children}</div>
      </div>
    </div>
  )
}
