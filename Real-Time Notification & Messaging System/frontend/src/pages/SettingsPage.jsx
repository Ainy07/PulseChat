import { useState } from 'react'
import { Link } from 'react-router-dom'
import apiClient from '../api/client'
import Avatar from '../components/common/Avatar'
import { ArrowLeftIcon, MoonIcon, PulseLogoIcon, ShieldIcon, SunIcon } from '../components/common/Icons'
import PinLockScreen, { hasAppPin, removeAppPin } from '../components/security/PinLockScreen'
import { useAuth } from '../context/AuthContext'

const TABS = [
  { id: 'profile', label: 'My Profile' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'security', label: 'Security (PIN Lock)' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'about', label: 'About PulseChat' },
]

export default function SettingsPage() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState('profile')
  const [theme, setTheme] = useState(() => localStorage.getItem('pulsechat_theme') || 'dark')
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [lastSeenVisible, setLastSeenVisible] = useState(user?.last_seen_visible ?? true)
  const [pinEnabled, setPinEnabled] = useState(hasAppPin())
  const [showPinSetup, setShowPinSetup] = useState(false)
  const [locked, setLocked] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const toggleTheme = (next) => {
    setTheme(next)
    document.documentElement.setAttribute('data-theme', next)
    localStorage.setItem('pulsechat_theme', next)
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    setStatusMsg('')
    setErrorMsg('')
    try {
      await apiClient.patch('/users/me', {
        full_name: fullName.trim() || null,
        last_seen_visible: lastSeenVisible,
      })
      setStatusMsg('Saved to database!')
    } catch (err) {
      setErrorMsg(err.response?.data?.error?.message || 'Failed to save settings.')
    }
  }

  return (
    <div className="page-shell">
      <div className="notif-container" style={{ maxWidth: 880 }}>
        <header className="notif-header">
          <div className="notif-header-left">
            <Link to="/" className="icon-btn" title="Back to Chat" aria-label="Back to Chat">
              <ArrowLeftIcon />
            </Link>
            <h1>Settings</h1>
          </div>
          <button type="button" className="btn btn-secondary" onClick={logout}>
            Logout
          </button>
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 20 }}>
          <aside
            style={{
              background: 'var(--bg-sidebar)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              height: 'fit-content',
            }}
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`nav-item ${tab === t.id ? 'active' : ''}`}
                onClick={() => {
                  setTab(t.id)
                  setStatusMsg('')
                  setErrorMsg('')
                }}
              >
                <span>{t.label}</span>
              </button>
            ))}
          </aside>

          <section
            style={{
              background: 'var(--bg-sidebar)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {statusMsg && (
              <div
                style={{
                  background: 'rgba(34, 197, 94, 0.14)',
                  border: '1px solid rgba(34, 197, 94, 0.35)',
                  color: '#86EFAC',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: 13,
                }}
              >
                {statusMsg}
              </div>
            )}
            {errorMsg && <div className="error-banner" style={{ marginBottom: 0 }}>{errorMsg}</div>}

            {tab === 'profile' && (
              <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <Avatar name={fullName || user?.username || 'U'} size="lg" status="online" />
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 600 }}>@{user?.username}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{user?.email}</div>
                  </div>
                </div>
                <div>
                  <label className="form-label">Full Name</label>
                  <input
                    className="form-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: 'fit-content' }}>
                  Save Profile
                </button>
              </form>
            )}

            {tab === 'appearance' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h3>Theme</h3>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  Choose between Dark and Classic Light theme. For custom chat wallpapers and bubble colors, open any chat → Details → Chat Wallpaper &amp; Colors.
                </p>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => toggleTheme('dark')}
                  >
                    <MoonIcon size={15} />
                    <span>Dark Theme</span>
                  </button>
                  <button
                    type="button"
                    className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => toggleTheme('light')}
                  >
                    <SunIcon size={15} />
                    <span>Light Theme</span>
                  </button>
                </div>
              </div>
            )}

            {tab === 'security' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldIcon size={18} />
                  <h3>Application PIN Lock</h3>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  Protect your PulseChat interface with a hashed 4–6 digit PIN. (Client-side privacy barrier; not server-side E2EE.)
                </p>
                <div style={{ fontSize: 13 }}>
                  Status:{' '}
                  <strong style={{ color: pinEnabled ? 'var(--success)' : 'var(--text-muted)' }}>
                    {pinEnabled ? 'Enabled' : 'Not configured'}
                  </strong>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setShowPinSetup(true)}
                  >
                    {pinEnabled ? 'Change PIN' : 'Set Up PIN'}
                  </button>
                  {pinEnabled && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setLocked(true)}
                      >
                        Lock App Now
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ color: '#FCA5A5' }}
                        onClick={() => {
                          removeAppPin()
                          setPinEnabled(false)
                          setStatusMsg('PIN lock removed.')
                        }}
                      >
                        Remove PIN
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {tab === 'privacy' && (
              <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h3>Privacy Settings</h3>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border)',
                    cursor: 'pointer',
                    fontSize: 13.5,
                  }}
                >
                  <span>Last Seen Visibility</span>
                  <input
                    type="checkbox"
                    checked={lastSeenVisible}
                    onChange={(e) => setLastSeenVisible(e.target.checked)}
                    style={{ accentColor: 'var(--accent-primary)', width: 16, height: 16 }}
                  />
                </label>
                <button type="submit" className="btn btn-primary" style={{ width: 'fit-content' }}>
                  Save Privacy
                </button>
              </form>
            )}

            {tab === 'about' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="brand-mark">
                    <PulseLogoIcon size={18} />
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>PulseChat</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      Real-Time Messaging &amp; Notification Platform
                    </div>
                  </div>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Built with React, FastAPI, SQLAlchemy 2.0 Async, MySQL 8.0, Redis Pub/Sub, WebSockets, and Docker.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      {showPinSetup && (
        <PinLockScreen
          mode="setup"
          onUnlocked={() => {
            setPinEnabled(true)
            setStatusMsg('App PIN saved securely!')
          }}
          onClose={() => setShowPinSetup(false)}
        />
      )}

      {locked && <PinLockScreen mode="unlock" onUnlocked={() => setLocked(false)} />}
    </div>
  )
}
