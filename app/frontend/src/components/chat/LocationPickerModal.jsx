import { useEffect, useState } from 'react'
import { XIcon } from '../common/Icons'

export default function LocationPickerModal({ onSend, onClose }) {
  const [coords, setCoords] = useState(null)
  const [place, setPlace] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [duration, setDuration] = useState('1h') // '15m' | '1h' | '8h'
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)

  const handleSearch = async (e) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    setSearching(true)
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery.trim())}&format=json&limit=5`
      )
      const list = await r.json()
      setSearchResults(Array.isArray(list) ? list : [])
    } catch {
      setSearchResults([])
    } finally {
      setSearching(false)
    }
  }

  useEffect(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
      setLoading(false)
      return
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setCoords({ lat, lng })
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`
          )
          const data = await r.json()
          if (data?.display_name) setPlace(data.display_name)
        } catch {
          // keep empty address
        } finally {
          setLoading(false)
        }
      },
      () => {
        setError('Location permission denied. Please allow location access.')
        setLoading(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }, [])

  const d = 0.008
  const mapSrc = coords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${coords.lng - d}%2C${coords.lat - d}%2C${coords.lng + d}%2C${coords.lat + d}&layer=mapnik&marker=${coords.lat}%2C${coords.lng}`
    : ''

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Send Location</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: 6 }}>
            <input
              className="form-input"
              placeholder="🔍 Search any place (e.g. Hawa Mahal, Delhi...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary" style={{ padding: '0 14px', whiteSpace: 'nowrap' }} disabled={searching}>
              {searching ? '...' : 'Search'}
            </button>
          </form>

          {searchResults.length > 0 && (
            <div
              style={{
                maxHeight: 130,
                overflowY: 'auto',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                background: 'var(--bg-main)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {searchResults.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => {
                    setCoords({
                      lat: Number(Number(item.lat).toFixed(6)),
                      lng: Number(Number(item.lon).toFixed(6)),
                    })
                    setPlace(item.display_name)
                    setSearchResults([])
                    setError('')
                    setLoading(false)
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '7px 10px',
                    border: 'none',
                    borderBottom: '1px solid var(--border-subtle)',
                    background: 'transparent',
                    color: 'var(--text-primary)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  📍 {item.display_name}
                </button>
              ))}
            </div>
          )}

          {loading && (
            <div style={{ textAlign: 'center', padding: 30, fontSize: 13, color: 'var(--text-secondary)' }}>
              Fetching your current GPS location...
            </div>
          )}
          {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}
          {!loading && coords && (
            <>
              <iframe
                title="Location preview"
                src={mapSrc}
                style={{ width: '100%', height: 210, border: 'none', borderRadius: 10, background: '#1E293B' }}
              />
              {place && (
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  📍 {place}
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => {
                  onSend({ lat: coords.lat, lng: coords.lng, place, live: false })
                  onClose()
                }}
              >
                📍 Send your current location
              </button>

              <div
                style={{
                  padding: 12,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-main)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>🟢 Share live location</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {['15m', '1h', '8h'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`btn ${duration === opt ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ flex: 1, padding: '5px 8px', fontSize: 12 }}
                      onClick={() => setDuration(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    onSend({ lat: coords.lat, lng: coords.lng, place, live: true, duration })
                    onClose()
                  }}
                >
                  Start Live Sharing ({duration})
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
