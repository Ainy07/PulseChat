import { useState } from 'react'
import { XIcon } from '../common/Icons'

export const ACCENT_THEMES = [
  { id: 'midnight', name: 'Midnight Purple', primary: '#6366F1', secondary: '#8B5CF6' },
  { id: 'ocean', name: 'Ocean Blue', primary: '#0EA5E9', secondary: '#2563EB' },
  { id: 'emerald', name: 'Emerald', primary: '#10B981', secondary: '#059669' },
  { id: 'sunset', name: 'Sunset', primary: '#F97316', secondary: '#EC4899' },
  { id: 'rose', name: 'Rose', primary: '#F43F5E', secondary: '#A855F7' },
  { id: 'graphite', name: 'Graphite', primary: '#64748B', secondary: '#475569' },
  { id: 'lavender', name: 'Lavender', primary: '#A78BFA', secondary: '#C084FC' },
  { id: 'mint', name: 'Mint', primary: '#2DD4BF', secondary: '#14B8A6' },
  { id: 'peach', name: 'Peach', primary: '#FB923C', secondary: '#F43F5E' },
  { id: 'gold', name: 'Gold', primary: '#EAB308', secondary: '#F97316' },
  { id: 'crimson', name: 'Crimson', primary: '#DC2626', secondary: '#9333EA' },
  { id: 'cyan', name: 'Cyan', primary: '#06B6D4', secondary: '#3B82F6' },
]

const photoStyle = (url, alpha = 0.42) => ({
  backgroundImage: `linear-gradient(rgba(11,16,32,${alpha}), rgba(11,16,32,${alpha + 0.1})), url(${url}?auto=format&fit=crop&w=1200&q=75)`,
  backgroundSize: 'cover',
  backgroundPosition: 'center',
})

export const WALLPAPER_CATEGORIES = ['All', 'Nature', 'AI / Tech', 'Calm Sky', 'Water', 'Aurora', 'Funny', 'Gradients']

export const WALLPAPERS = [
  { id: 'default', name: 'Default', category: 'Gradients', style: {} },
  // Nature (3)
  { id: 'nature-1', name: 'Forest Mist', category: 'Nature', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1441974231531-c6227db76b6e') },
  { id: 'nature-2', name: 'Mountains', category: 'Nature', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b') },
  { id: 'nature-3', name: 'Green Valley', category: 'Nature', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05') },
  // AI / Tech (3)
  { id: 'ai-1', name: 'Neural Glow', category: 'AI / Tech', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1677442136019-21780ecad995', 0.5) },
  { id: 'ai-2', name: 'Cyber Grid', category: 'AI / Tech', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1518770660439-4636190af475', 0.52) },
  { id: 'ai-3', name: 'Data Wave', category: 'AI / Tech', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1451187580459-43490279c0fa', 0.48) },
  // Calm Sky (3)
  { id: 'calm-1', name: 'Pastel Beach', category: 'Calm Sky', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1507525428034-b723cf961d3e', 0.34) },
  { id: 'calm-2', name: 'Soft Clouds', category: 'Calm Sky', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1513002749550-c59d786b8e6c', 0.35) },
  { id: 'calm-3', name: 'Golden Dusk', category: 'Calm Sky', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1495616811223-4d98c6e9c869', 0.38) },
  // Water (3)
  { id: 'water-1', name: 'Ocean Waves', category: 'Water', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1518837695005-2083093ee35b', 0.4) },
  { id: 'water-2', name: 'Still Lake', category: 'Water', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1501785888041-af3ef285b470', 0.38) },
  { id: 'water-3', name: 'Deep Blue', category: 'Water', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1505118380757-91f5f5632de0', 0.38) },
  // Aurora (3)
  { id: 'aurora-1', name: 'Northern Lights', category: 'Aurora', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1483347756197-71ef80e95f73', 0.38) },
  { id: 'aurora-2', name: 'Starry Sky', category: 'Aurora', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1531366936337-7c912a4589a7', 0.4) },
  { id: 'aurora-3', name: 'Polar Night', category: 'Aurora', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1506744038136-46273834b3fb', 0.42) },
  // Funny (3)
  { id: 'funny-1', name: 'Happy Dog', category: 'Funny', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1517849845537-4d257902454a', 0.38) },
  { id: 'funny-2', name: 'Cool Cat', category: 'Funny', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba', 0.4) },
  { id: 'funny-3', name: 'Cute Pug', category: 'Funny', isPhoto: true, style: photoStyle('https://images.unsplash.com/photo-1518020382113-a7e8fc38eac9', 0.4) },
  // Gradients (3)
  { id: 'ocean', name: 'Deep Ocean', category: 'Gradients', isPhoto: true, style: { background: 'linear-gradient(160deg, #071A2F 0%, #0B1020 55%, #0A2540 100%)' } },
  { id: 'emerald', name: 'Emerald Dusk', category: 'Gradients', isPhoto: true, style: { background: 'linear-gradient(160deg, #05221C 0%, #0B1020 55%, #0A2F26 100%)' } },
  { id: 'sunset', name: 'Warm Sunset', category: 'Gradients', isPhoto: true, style: { background: 'linear-gradient(160deg, #4C1D3D 0%, #1E1B4B 55%, #431407 100%)' } },
]

export default function AppearanceModal({ prefs, onChange, onReset, onClose }) {
  const [category, setCategory] = useState('All')
  const customStyle =
    prefs.wallpaper === 'custom' && prefs.customImage
      ? {
          backgroundImage: `linear-gradient(rgba(11,16,32,0.4), rgba(11,16,32,0.5)), url(${prefs.customImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : null
  const selectedWallpaper = customStyle
    ? { id: 'custom', name: 'Custom', style: customStyle }
    : WALLPAPERS.find((w) => w.id === prefs.wallpaper) || WALLPAPERS[0]
  const selectedAccent =
    prefs.accent === 'custom' && prefs.customPrimary
      ? {
          id: 'custom',
          name: 'Custom',
          primary: prefs.customPrimary,
          secondary: prefs.customSecondary || prefs.customPrimary,
        }
      : ACCENT_THEMES.find((t) => t.id === prefs.accent) || ACCENT_THEMES[0]
  const visibleWallpapers =
    category === 'All' ? WALLPAPERS : WALLPAPERS.filter((w) => w.category === category)

  const handleCustomUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxW = 1280
        const scale = img.width > maxW ? maxW / img.width : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const compressed = canvas.toDataURL('image/jpeg', 0.72)
        onChange({ ...prefs, wallpaper: 'custom', customImage: compressed })
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Appearance &amp; Wallpaper</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon />
          </button>
        </div>

        <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
          {/* Live Preview */}
          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              ...selectedWallpaper.style,
            }}
          >
            <div
              style={{
                alignSelf: 'flex-start',
                padding: '7px 12px',
                borderRadius: '14px 14px 14px 4px',
                background: 'var(--bg-card)',
                fontSize: prefs.fontSize === 'sm' ? 12.5 : prefs.fontSize === 'lg' ? 15 : 13.75,
                color: 'var(--text-primary)',
              }}
            >
              Hey! Loving the new look ✨
            </div>
            <div
              style={{
                alignSelf: 'flex-end',
                padding: '7px 12px',
                borderRadius: '14px 14px 4px 14px',
                background: `linear-gradient(135deg, ${selectedAccent.primary} 0%, ${selectedAccent.secondary} 100%)`,
                fontSize: prefs.fontSize === 'sm' ? 12.5 : prefs.fontSize === 'lg' ? 15 : 13.75,
                color: '#fff',
              }}
            >
              Looks super clean! 🔥
            </div>
          </div>

          {/* Color Themes */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div className="form-label" style={{ marginBottom: 0 }}>Accent &amp; Bubble Color</div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <span>Custom:</span>
                <input
                  type="color"
                  value={selectedAccent.primary}
                  onChange={(e) =>
                    onChange({
                      ...prefs,
                      accent: 'custom',
                      customPrimary: e.target.value,
                      customSecondary: prefs.customSecondary || selectedAccent.secondary,
                    })
                  }
                  style={{ width: 26, height: 22, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
                <input
                  type="color"
                  value={selectedAccent.secondary}
                  onChange={(e) =>
                    onChange({
                      ...prefs,
                      accent: 'custom',
                      customPrimary: prefs.customPrimary || selectedAccent.primary,
                      customSecondary: e.target.value,
                    })
                  }
                  style={{ width: 26, height: 22, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {ACCENT_THEMES.map((t) => {
                const active = prefs.accent === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChange({ ...prefs, accent: t.id })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${active ? t.primary : 'var(--border)'}`,
                      background: active ? 'var(--bg-active)' : 'var(--bg-main)',
                      color: 'var(--text-primary)',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: '9999px',
                        background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {t.name.split(' ')[0]}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Wallpapers */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div className="form-label" style={{ marginBottom: 0 }}>
                Chat Wallpaper ({visibleWallpapers.length})
              </div>
              <label
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: 11.5, cursor: 'pointer' }}
              >
                + Upload Custom
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCustomUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {WALLPAPER_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`notif-tab ${category === cat ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {visibleWallpapers.map((w) => {
                const active = prefs.wallpaper === w.id
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onChange({ ...prefs, wallpaper: w.id })}
                    style={{
                      height: 54,
                      borderRadius: 'var(--radius-sm)',
                      border: `2px solid ${active ? 'var(--accent-primary)' : 'var(--border)'}`,
                      color: w.isPhoto ? '#FFFFFF' : 'var(--text-primary)',
                      textShadow: w.isPhoto ? '0 1px 4px rgba(0,0,0,0.85)' : 'none',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      backgroundColor: 'var(--bg-main)',
                      ...w.style,
                    }}
                  >
                    {w.name}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Font Size */}
          <div>
            <div className="form-label">Message Font Size</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {[
                { id: 'sm', label: 'Small' },
                { id: 'md', label: 'Medium' },
                { id: 'lg', label: 'Large' },
              ].map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  className={`btn ${prefs.fontSize === sz.id ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1, padding: '7px 10px', fontSize: 12.5 }}
                  onClick={() => onChange({ ...prefs, fontSize: sz.id })}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onReset}>
            Reset Default
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
