import { useState } from 'react'
import { PulseLogoIcon } from '../common/Icons'

const PIN_HASH_KEY = 'pulsechat_app_pin_hash'
const MAX_ATTEMPTS = 5
const LOCKOUT_MS = 30 * 1000

async function hashPin(pin) {
  const encoded = new TextEncoder().encode(`pulsechat:${pin}`)
  const buf = await crypto.subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function hasAppPin() {
  return Boolean(localStorage.getItem(PIN_HASH_KEY))
}

export function removeAppPin() {
  localStorage.removeItem(PIN_HASH_KEY)
}

export async function setAppPin(pin) {
  const digest = await hashPin(pin)
  localStorage.setItem(PIN_HASH_KEY, digest)
}

export default function PinLockScreen({ mode = 'unlock', onUnlocked, onClose }) {
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [error, setError] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [lockedUntil, setLockedUntil] = useState(0)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (Date.now() < lockedUntil) {
      const secs = Math.ceil((lockedUntil - Date.now()) / 1000)
      setError(`Too many attempts. Try again in ${secs}s.`)
      return
    }

    if (!/^\d{4,6}$/.test(pin)) {
      setError('PIN must be 4 to 6 digits.')
      return
    }

    if (mode === 'setup') {
      if (pin !== confirmPin) {
        setError('PINs do not match.')
        return
      }
      await setAppPin(pin)
      onUnlocked?.()
      onClose?.()
      return
    }

    const stored = localStorage.getItem(PIN_HASH_KEY)
    const entered = await hashPin(pin)
    if (entered === stored) {
      setAttempts(0)
      onUnlocked?.()
    } else {
      const next = attempts + 1
      setAttempts(next)
      setPin('')
      if (next >= MAX_ATTEMPTS) {
        setLockedUntil(Date.now() + LOCKOUT_MS)
        setError('Too many wrong attempts. Locked for 30 seconds.')
      } else {
        setError(`Incorrect PIN. ${MAX_ATTEMPTS - next} attempts remaining.`)
      }
    }
  }

  return (
    <div className="modal-overlay" style={{ zIndex: 2000 }}>
      <div className="modal-card" style={{ maxWidth: 380 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="brand-mark" style={{ width: 28, height: 28 }}>
              <PulseLogoIcon size={15} />
            </span>
            <h3>{mode === 'setup' ? 'Set App PIN Lock' : 'PulseChat Locked'}</h3>
          </div>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {mode === 'setup'
                ? 'Choose a 4–6 digit PIN to lock your PulseChat interface.'
                : 'Enter your 4–6 digit PIN to unlock your conversations.'}
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              className="form-input"
              placeholder="Enter 4–6 digit PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              autoFocus
              required
              style={{ textAlign: 'center', letterSpacing: '0.35em', fontSize: 18 }}
            />
            {mode === 'setup' && (
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                className="form-input"
                placeholder="Confirm PIN"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                required
                style={{ textAlign: 'center', letterSpacing: '0.35em', fontSize: 18 }}
              />
            )}
          </div>
          <div className="modal-footer">
            {mode === 'setup' && onClose && (
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Cancel
              </button>
            )}
            <button type="submit" className="btn btn-primary">
              {mode === 'setup' ? 'Save PIN' : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
