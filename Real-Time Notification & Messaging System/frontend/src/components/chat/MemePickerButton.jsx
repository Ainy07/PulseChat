import { useEffect, useRef, useState } from 'react'
import apiClient from '../../api/client'

const FALLBACK_MEMES = [
  { id: '181913649', name: 'Drake Hotline Bling', url: 'https://i.imgflip.com/30b1gx.jpg' },
  { id: '112126428', name: 'Distracted Boyfriend', url: 'https://i.imgflip.com/1ur9b0.jpg' },
  { id: '87743020', name: 'Two Buttons', url: 'https://i.imgflip.com/1g8my4.jpg' },
  { id: '129242436', name: 'Change My Mind', url: 'https://i.imgflip.com/24y43o.jpg' },
  { id: '61544', name: 'Success Kid', url: 'https://i.imgflip.com/1bhk.jpg' },
  { id: '55311130', name: 'This Is Fine', url: 'https://i.imgflip.com/wxica.jpg' },
  { id: '8072285', name: 'Doge', url: 'https://i.imgflip.com/4t0m5.jpg' },
  { id: '155067746', name: 'Surprised Pikachu', url: 'https://i.imgflip.com/2kbn1e.jpg' },
]

const QUICK_TAGS = [
  { label: 'Trending', q: '' },
  { label: 'Indian Memes', q: 'indian meme' },
  { label: 'Bollywood', q: 'bollywood funny' },
  { label: 'Hera Pheri', q: 'hera pheri' },
  { label: 'Funny', q: 'funny' },
  { label: 'Angry', q: 'angry' },
  { label: 'Teasing', q: 'teasing laugh' },
  { label: 'Shocked', q: 'shocked' },
  { label: 'Love', q: 'love heart' },
  { label: 'Dance', q: 'dance' },
  { label: 'Cat', q: 'funny cat' },
  { label: 'Crying', q: 'crying funny' },
]

export default function MemePickerButton({ onSelect }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(FALLBACK_MEMES)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => {
      setLoading(true)
      apiClient
        .get(`/search/gifs?q=${encodeURIComponent(query.trim())}&limit=24`)
        .then((res) => {
          const list = res.data?.data || []
          if (list.length > 0) setItems(list)
        })
        .catch(() => {
          // keep current items / fallback
        })
        .finally(() => setLoading(false))
    }, 300)
    return () => clearTimeout(timer)
  }, [open, query])

  return (
    <div className="emoji-picker-anchor" ref={ref}>
      {open && (
        <div className="sticker-popover" role="dialog" aria-label="GIF and Meme picker" style={{ width: 370 }}>
          <div className="sticker-header">
            <input
              type="text"
              className="form-input"
              style={{ padding: '6px 10px', fontSize: 12.5 }}
              placeholder="Search unlimited GIFs & Indian memes..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            <div className="sticker-tabs" style={{ overflowX: 'auto', paddingBottom: 2 }}>
              {QUICK_TAGS.map((tag) => {
                const isActive = query === tag.q
                return (
                  <button
                    key={tag.label}
                    type="button"
                    className={`notif-tab ${isActive ? 'active' : ''}`}
                    style={{ padding: '3px 8px', fontSize: 10.5, whiteSpace: 'nowrap' }}
                    onClick={() => setQuery(tag.q)}
                  >
                    {tag.label}
                  </button>
                )
              })}
            </div>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 6,
              padding: 10,
              maxHeight: 280,
              overflowY: 'auto',
            }}
          >
            {loading ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 20, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Searching Giphy...
              </div>
            ) : items.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 20, fontSize: 12.5, color: 'var(--text-muted)' }}>
                No GIFs found. Try another search!
              </div>
            ) : (
              items.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelect(`__MEME__:${JSON.stringify({ url: m.url, label: m.name })}`)
                    setOpen(false)
                  }}
                  title={m.name}
                  style={{
                    padding: 0,
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    overflow: 'hidden',
                    background: 'var(--bg-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <img
                    src={m.thumb || m.url}
                    alt={m.name}
                    loading="lazy"
                    style={{ width: '100%', height: 96, objectFit: 'cover', display: 'block' }}
                  />
                </button>
              ))
            )}
          </div>
          <div className="sticker-footer">
            Live GIFs &amp; Memes • Powered by GIPHY
          </div>
        </div>
      )}
      <button
        type="button"
        className={`icon-btn ${open ? 'active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        title="Search GIFs & Memes"
        aria-label="Search GIFs & Memes"
      >
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.02em' }}>MEME</span>
      </button>
    </div>
  )
}
