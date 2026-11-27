import { useToast } from './Toast'
import './AuthButtons.css'

// Log in / Sign up. Accounts need a backend, which does not exist yet, so for now both buttons only
// tell the visitor that the feature is coming.
export default function AuthButtons() {
  const toast = useToast()
  const comingSoon = (what: string) => toast.show(`${what} will be available soon.`, 'info')

  return (
    <div className="auth">
      <button className="auth-login" onClick={() => comingSoon('Login')}>
        Log in
      </button>
      <button className="auth-signup" onClick={() => comingSoon('Sign up')}>
        Sign up
      </button>
    </div>
  )
}
