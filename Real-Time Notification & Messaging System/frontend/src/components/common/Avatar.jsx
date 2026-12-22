const GRADIENTS = [
  'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
  'linear-gradient(135deg, #3B82F6 0%, #6366F1 100%)',
  'linear-gradient(135deg, #10B981 0%, #059669 100%)',
  'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
  'linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)',
  'linear-gradient(135deg, #06B6D4 0%, #3B82F6 100%)',
]

function getGradient(seed = '') {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  }
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length]
}

function getInitials(name = '?') {
  const parts = String(name).trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return String(name).slice(0, 2).toUpperCase() || '?'
}

function getProfileAvatar(userId) {
  if (!userId) return null
  try {
    const all = JSON.parse(localStorage.getItem('pulsechat_profile_extras') || '{}')
    return all[userId] || null
  } catch {
    return null
  }
}

export default function Avatar({ userId, name, size = 'md', status, className = '' }) {
  const extra = getProfileAvatar(userId)
  const photo = extra?.avatarPhoto
  const sticker = extra?.avatarSticker

  return (
    <span
      className={`avatar avatar-${size} ${className}`}
      style={{
        background: photo ? 'transparent' : getGradient(name || ''),
        overflow: photo ? 'visible' : undefined,
      }}
    >
      {photo ? (
        <img
          src={photo}
          alt={name || 'Avatar'}
          style={{
            width: '100%',
            height: '100%',
            borderRadius: '9999px',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : sticker ? (
        <span style={{ fontSize: size === 'xl' ? 34 : size === 'lg' ? 22 : size === 'md' ? 19 : 16, lineHeight: 1 }}>
          {sticker}
        </span>
      ) : (
        getInitials(name)
      )}
      {status && <span className={`avatar-status ${status}`} />}
    </span>
  )
}
