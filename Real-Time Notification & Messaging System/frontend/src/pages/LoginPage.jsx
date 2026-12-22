import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EyeIcon, PulseLogoIcon } from '../components/common/Icons'
import { useAuth } from '../context/AuthContext'

function formatAuthError(err, fallback) {
  const data = err.response?.data
  if (!data) return err.message || fallback
  if (typeof data.error?.message === 'string' && data.error.message) {
    return data.error.message
  }
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : ''
        return field ? `${field}: ${item.msg}` : item.msg
      })
      .join(', ')
  }
  if (typeof data.detail === 'string') return data.detail
  if (typeof data.message === 'string' && data.message) return data.message
  return fallback
}

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(formatAuthError(err, 'Login failed. Please check your email and password.'))
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-brand">
          <span className="brand-mark">
            <PulseLogoIcon size={18} />
          </span>
          <span className="brand-name">PulseChat</span>
        </div>
        <h2>Welcome back</h2>
        <p className="auth-subtitle">Sign in to continue to your conversations.</p>
        {error && <div className="error-banner">{error}</div>}
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <div className="password-wrapper">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              <EyeIcon visible={showPassword} />
            </button>
          </div>
          <button type="submit">Sign In</button>
        </form>
        <p className="auth-footer">
          Don&apos;t have an account? <Link to="/register">Create one</Link>
        </p>
      </div>
    </div>
  )
}
