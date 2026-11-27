import { useEffect, useRef } from 'react'
import { useFocusTrap } from '../utils/useFocusTrap'
import CartPanel from './CartPanel'
import './Pages.css'

interface CartDrawerProps {
  open: boolean
  onClose: () => void
  onCheckout: () => void
}

function DrawerContent({ onClose, onCheckout }: Omit<CartDrawerProps, 'open'>) {
  const hostRef = useRef<HTMLDivElement>(null)
  useFocusTrap(hostRef)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="drawer-host" ref={hostRef} tabIndex={-1}>
      <div className="drawer-backdrop" onClick={onClose} aria-hidden />
      <CartPanel onClose={onClose} onCheckout={onCheckout} />
    </div>
  )
}

// The cart as a slide-in panel for every page outside the 3D store
export default function CartDrawer({ open, onClose, onCheckout }: CartDrawerProps) {
  return open ? <DrawerContent onClose={onClose} onCheckout={onCheckout} /> : null
}
