import { useState } from 'react'
import apiClient from '../../api/client'
import Avatar from '../common/Avatar'
import { XIcon } from '../common/Icons'

const STORAGE_KEY = 'pulsechat_profile_extras'
const AVATAR_STICKERS = ['😎', '🥰', '🚀', '🦄', '🐱', '🦊', '🐼', '🦋', '🌸', '⚡', '👑', '🎧', '☕', '🔥', '💎', '🌈']

function loadExtras(userId) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return all[userId] || { bio: '', instagram: '', avatarPhoto: null, avatarSticker: null }
  } catch {
    return { bio: '', instagram: '', avatarPhoto: null, avatarSticker: null }
  }
}

function saveExtras(userId, data) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    all[userId] = data
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // ignore storage errors
  }
}

export default function ProfileModal({ user, connected, onClose, onSaved }) {
  const initialExtras = loadExtras(user?.id)
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [lastSeenVisible, setLastSeenVisible] = useState(user?.last_seen_visible ?? true)
  const [bio, setBio] = useState(initialExtras.bio || '')
  const [instagram, setInstagram] = useState(initialExtras.instagram || '')
  const [avatarPhoto, setAvatarPhoto] = useState(initialExtras.avatarPhoto || null)
  const [avatarSticker, setAvatarSticker] = useState(initialExtras.avatarSticker || null)
  const [showStickers, setShowStickers] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handlePhotoPick = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        const scale = Math.max(size / img.width, size / img.height)
        const w = img.width * scale
        const h = img.height * scale
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h)
        setAvatarPhoto(canvas.toDataURL('image/jpeg', 0.8))
        setAvatarSticker(null)
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (instagram.trim()) {
      const valid = /^https?:\/\/(www\.)?instagram\.com\/[A-Za-z0-9_.]+\/?$/i.test(instagram.trim())
      if (!valid) {
        setError('Please enter a valid Instagram profile URL (e.g. https://instagram.com/username).')
        return
      }
    }

    setSaving(true)
    try {
      const res = await apiClient.patch('/users/me', {
        full_name: fullName.trim() || null,
        last_seen_visible: lastSeenVisible,
      })
      saveExtras(user?.id, {
        bio: bio.trim(),
        instagram: instagram.trim(),
        avatarPhoto,
        avatarSticker,
      })
      if (user?.id) {
        apiClient
          .put(`/sync/avatars/${user.id}`, {
            bio: bio.trim(),
            instagram: instagram.trim(),
            avatarPhoto,
            avatarSticker,
          })
          .catch(() => {})
      }
      setSuccess('Profile updated successfully!')
      if (onSaved && res.data?.data) onSaved(res.data.data)
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>My Profile</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, paddingBottom: 8 }}>
              {avatarPhoto ? (
                <img
                  src={avatarPhoto}
                  alt="Profile"
                  style={{
                    width: 76,
                    height: 76,
                    borderRadius: '9999px',
                    objectFit: 'cover',
                    border: '2px solid var(--accent-primary)',
                    boxShadow: 'var(--accent-glow)',
                  }}
                />
              ) : avatarSticker ? (
                <div
                  style={{
                    width: 76,
                    height: 76,
                    borderRadius: '9999px',
                    background: 'var(--accent-gradient)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 38,
                    boxShadow: 'var(--accent-glow)',
                  }}
                >
                  {avatarSticker}
                </div>
              ) : (
                <Avatar
                  name={fullName || user?.username || 'U'}
                  size="xl"
                  status={connected ? 'online' : 'offline'}
                />
              )}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                <label className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 11.5, cursor: 'pointer' }}>
                  📷 Upload Photo
                  <input type="file" accept="image/*" onChange={handlePhotoPick} style={{ display: 'none' }} />
                </label>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  onClick={() => setShowStickers((s) => !s)}
                >
                  😎 Pick Sticker
                </button>
                {(avatarPhoto || avatarSticker) && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: '4px 8px', fontSize: 11.5, color: '#FCA5A5' }}
                    onClick={() => {
                      setAvatarPhoto(null)
                      setAvatarSticker(null)
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
              {showStickers && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(8, 1fr)',
                    gap: 4,
                    padding: 8,
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                  }}
                >
                  {AVATAR_STICKERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setAvatarSticker(st)
                        setAvatarPhoto(null)
                        setShowStickers(false)
                      }}
                      style={{
                        width: 30,
                        height: 30,
                        border: 'none',
                        borderRadius: 6,
                        background: avatarSticker === st ? 'var(--bg-active)' : 'transparent',
                        fontSize: 18,
                        cursor: 'pointer',
                      }}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
              <div style={{ fontSize: 16, fontWeight: 600 }}>@{user?.username}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{user?.email}</div>
              {instagram.trim() && (
                <a
                  href={instagram.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 12, color: '#A5B4FC', marginTop: 2 }}
                >
                  Open Instagram Profile ↗
                </a>
              )}
            </div>

            {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}
            {success && (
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
                {success}
              </div>
            )}

            <div>
              <label className="form-label" htmlFor="profile-fullname">Full Name</label>
              <input
                id="profile-fullname"
                className="form-input"
                placeholder="Your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label" htmlFor="profile-bio">Bio</label>
              <textarea
                id="profile-bio"
                className="form-input"
                rows={2}
                placeholder="Tell people a little about yourself..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                style={{ resize: 'none' }}
              />
            </div>

            <div>
              <label className="form-label" htmlFor="profile-instagram">Instagram Profile URL</label>
              <input
                id="profile-instagram"
                className="form-input"
                placeholder="https://instagram.com/yourusername"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
              />
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-main)',
                border: '1px solid var(--border)',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              <span>Show my Last Seen status</span>
              <input
                type="checkbox"
                checked={lastSeenVisible}
                onChange={(e) => setLastSeenVisible(e.target.checked)}
                style={{ accentColor: 'var(--accent-primary)', width: 16, height: 16 }}
              />
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
