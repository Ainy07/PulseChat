import { useEffect, useState } from 'react'
import Avatar from '../common/Avatar'
import { PlusIcon, SendIcon, TrashIcon, XIcon } from '../common/Icons'

const STORAGE_KEY = 'pulsechat_stories_v2'
const BG_COLORS = ['#6366F1', '#8B5CF6', '#EC4899', '#0EA5E9', '#10B981', '#F59E0B']

function loadActiveStories() {
  try {
    const now = Date.now()
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return raw.filter((s) => s.expiresAt > now)
  } catch {
    return []
  }
}

function saveStories(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // ignore storage quota errors
  }
}

export default function StoriesBar({ user, onReplyToStory }) {
  const [stories, setStories] = useState(loadActiveStories)
  const [creating, setCreating] = useState(false)
  const [viewingId, setViewingId] = useState(null)
  const [showViewers, setShowViewers] = useState(false)

  const [text, setText] = useState('')
  const [song, setSong] = useState('')
  const [songData, setSongData] = useState(null)
  const [songQuery, setSongQuery] = useState('')
  const [songResults, setSongResults] = useState([])
  const [songLoading, setSongLoading] = useState(false)
  const [bg, setBg] = useState(BG_COLORS[0])
  const [mediaData, setMediaData] = useState(null)
  const [mediaType, setMediaType] = useState('text') // 'text' | 'image' | 'video'
  const [replyText, setReplyText] = useState('')

  const viewing = stories.find((s) => s.id === viewingId) || null

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setStories(loadActiveStories())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const updateStories = (updater) => {
    setStories((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      saveStories(next)
      return next
    })
  }

  const handleMediaPick = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (file.type.startsWith('image/')) {
        const img = new Image()
        img.onload = () => {
          const maxW = 720
          const scale = img.width > maxW ? maxW / img.width : 1
          const canvas = document.createElement('canvas')
          canvas.width = Math.round(img.width * scale)
          canvas.height = Math.round(img.height * scale)
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
          setMediaData(canvas.toDataURL('image/jpeg', 0.72))
          setMediaType('image')
        }
        img.src = reader.result
      } else if (file.type.startsWith('video/')) {
        setMediaData(reader.result)
        setMediaType('video')
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  useEffect(() => {
    if (!creating) return
    const q = songQuery.trim() || 'Arijit Singh'
    const timer = setTimeout(() => {
      setSongLoading(true)
      fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=8`
      )
        .then((res) => res.json())
        .then((json) => {
          setSongResults(
            (json?.results || []).filter((t) => Boolean(t.previewUrl))
          )
        })
        .catch(() => setSongResults([]))
        .finally(() => setSongLoading(false))
    }, 350)
    return () => clearTimeout(timer)
  }, [creating, songQuery])

  const addStory = (e) => {
    e.preventDefault()
    if (!text.trim() && !mediaData) return
    const now = Date.now()
    const newStory = {
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      userId: user?.id,
      userName: user?.full_name || user?.username || 'You',
      text: text.trim(),
      song: song.trim(),
      songData,
      mediaType,
      mediaData,
      bg,
      createdAt: new Date(now).toISOString(),
      expiresAt: now + 24 * 60 * 60 * 1000,
      viewers: [],
      likes: [],
    }
    updateStories((prev) => [newStory, ...prev])
    setText('')
    setSong('')
    setSongData(null)
    setMediaData(null)
    setMediaType('text')
    setCreating(false)
  }

  const openStory = (story) => {
    setViewingId(story.id)
    setShowViewers(false)
    setReplyText('')
    if (story.userId !== user?.id && user?.id) {
      updateStories((prev) =>
        prev.map((s) => {
          if (s.id !== story.id) return s
          const viewers = s.viewers || []
          if (viewers.some((v) => v.userId === user.id)) return s
          return {
            ...s,
            viewers: [
              ...viewers,
              {
                userId: user.id,
                name: user.full_name || user.username || 'User',
                at: new Date().toISOString(),
              },
            ],
          }
        })
      )
    }
  }

  const toggleLike = (storyId) => {
    if (!user?.id) return
    updateStories((prev) =>
      prev.map((s) => {
        if (s.id !== storyId) return s
        const likes = s.likes || []
        const hasLiked = likes.includes(user.id)
        return {
          ...s,
          likes: hasLiked ? likes.filter((id) => id !== user.id) : [...likes, user.id],
        }
      })
    )
  }

  const deleteStory = (storyId) => {
    updateStories((prev) => prev.filter((s) => s.id !== storyId))
    setViewingId(null)
  }

  const handleReplySubmit = (e) => {
    e.preventDefault()
    if (!replyText.trim() || !viewing) return
    onReplyToStory?.(viewing, replyText.trim())
    setReplyText('')
    setViewingId(null)
  }

  return (
    <div style={{ padding: '6px 12px 8px', borderBottom: '1px solid var(--border-subtle)' }}>
      <div className="sidebar-section-title" style={{ marginBottom: 6 }}>
        Stories (24h)
      </div>
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        <button
          type="button"
          onClick={() => setCreating(true)}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--text-secondary)',
            fontSize: 10.5,
            flexShrink: 0,
          }}
        >
          <span
            style={{
              width: 38,
              height: 38,
              borderRadius: '9999px',
              border: '1.5px dashed var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent-primary)',
              background: 'var(--bg-secondary)',
            }}
          >
            <PlusIcon size={16} />
          </span>
          <span>Add</span>
        </button>

        {stories.map((s) => {
          const seen = (s.viewers || []).some((v) => v.userId === user?.id)
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => openStory(s)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-secondary)',
                fontSize: 10.5,
                flexShrink: 0,
                maxWidth: 52,
              }}
            >
              <span
                style={{
                  padding: 2,
                  borderRadius: '9999px',
                  background: seen ? 'var(--border)' : 'var(--accent-gradient)',
                  display: 'inline-flex',
                }}
              >
                <Avatar userId={s.userId} name={s.userName} size="sm" />
              </span>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 48 }}>
                {s.userId === user?.id ? 'You' : s.userName}
              </span>
            </button>
          )
        })}
      </div>

      {/* Create Story Modal */}
      {creating && (
        <div className="modal-overlay" onClick={() => setCreating(false)}>
          <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>New 24h Status</h3>
              <button type="button" className="icon-btn" onClick={() => setCreating(false)}>
                <XIcon />
              </button>
            </div>
            <form onSubmit={addStory}>
              <div className="modal-body">
                <div
                  style={{
                    minHeight: 160,
                    borderRadius: 'var(--radius-md)',
                    background: mediaData ? '#0B1020' : bg,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 14,
                    gap: 8,
                    overflow: 'hidden',
                  }}
                >
                  {mediaType === 'image' && mediaData && (
                    <img src={mediaData} alt="preview" style={{ maxHeight: 180, maxWidth: '100%', borderRadius: 8 }} />
                  )}
                  {mediaType === 'video' && mediaData && (
                    <video src={mediaData} controls style={{ maxHeight: 180, maxWidth: '100%', borderRadius: 8 }} />
                  )}
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={mediaData ? 'Add a caption...' : 'Share a quick update...'}
                    maxLength={180}
                    rows={mediaData ? 1 : 3}
                    autoFocus
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      color: '#fff',
                      fontSize: mediaData ? 13.5 : 17,
                      fontWeight: mediaData ? 400 : 600,
                      textAlign: 'center',
                      resize: 'none',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: 12, cursor: 'pointer' }}>
                    + Photo / Video
                    <input type="file" accept="image/*,video/*" onChange={handleMediaPick} style={{ display: 'none' }} />
                  </label>
                  {mediaData && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: '5px 8px', fontSize: 11.5 }}
                      onClick={() => {
                        setMediaData(null)
                        setMediaType('text')
                      }}
                    >
                      Remove media
                    </button>
                  )}
                  {songData && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: '5px 8px', fontSize: 11.5 }}
                      onClick={() => {
                        setSongData(null)
                        setSong('')
                      }}
                    >
                      Remove song
                    </button>
                  )}
                </div>

                {songData ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ fontSize: 12, color: '#A5B4FC', fontWeight: 600 }}>🎵 {song}</div>
                    <audio src={songData} controls autoPlay style={{ width: '100%', height: 32 }} />
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <input
                      className="form-input"
                      placeholder="🎵 Search any song (e.g. Kesariya, Tum Hi Ho...)"
                      value={songQuery}
                      onChange={(e) => setSongQuery(e.target.value)}
                    />
                    <div
                      style={{
                        maxHeight: 130,
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border)',
                        background: 'var(--bg-main)',
                        padding: 4,
                      }}
                    >
                      {songLoading ? (
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', textAlign: 'center', padding: 8 }}>
                          Searching songs...
                        </div>
                      ) : songResults.length === 0 ? (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: 8 }}>
                          No songs found.
                        </div>
                      ) : (
                        songResults.map((track) => (
                          <button
                            key={track.trackId}
                            type="button"
                            onClick={() => {
                              setSong(`${track.trackName} — ${track.artistName}`)
                              setSongData(track.previewUrl)
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '5px 6px',
                              borderRadius: 6,
                              border: 'none',
                              background: 'transparent',
                              color: 'var(--text-primary)',
                              cursor: 'pointer',
                              textAlign: 'left',
                            }}
                          >
                            <img
                              src={track.artworkUrl60}
                              alt=""
                              style={{ width: 28, height: 28, borderRadius: 4, flexShrink: 0 }}
                            />
                            <span style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {track.trackName}
                              </div>
                              <div style={{ fontSize: 10.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {track.artistName}
                              </div>
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {!mediaData && (
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                    {BG_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBg(c)}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '9999px',
                          background: c,
                          border: bg === c ? '2px solid #fff' : '2px solid transparent',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={!text.trim() && !mediaData}>
                  Post Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Story Viewer Modal */}
      {viewing && (
        <div className="modal-overlay" onClick={() => setViewingId(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 400, background: viewing.mediaData ? '#0B1020' : viewing.bg, border: 'none' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', color: '#fff' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Avatar name={viewing.userName} size="sm" />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{viewing.userName}</div>
                  <div style={{ fontSize: 11, opacity: 0.85 }}>
                    {new Date(viewing.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {viewing.song ? ` • 🎵 ${viewing.song}` : ''}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {viewing.userId === user?.id && (
                  <button type="button" className="icon-btn" style={{ color: '#fff' }} onClick={() => deleteStory(viewing.id)} title="Delete status">
                    <TrashIcon size={15} />
                  </button>
                )}
                <button type="button" className="icon-btn" style={{ color: '#fff' }} onClick={() => setViewingId(null)}>
                  <XIcon />
                </button>
              </div>
            </div>

            <div style={{ padding: '20px 18px 28px', textAlign: 'center', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              {viewing.mediaType === 'image' && viewing.mediaData && (
                <img src={viewing.mediaData} alt="status" style={{ maxHeight: 320, maxWidth: '100%', borderRadius: 10 }} />
              )}
              {viewing.mediaType === 'video' && viewing.mediaData && (
                <video src={viewing.mediaData} controls autoPlay style={{ maxHeight: 320, maxWidth: '100%', borderRadius: 10 }} />
              )}
              {viewing.text && (
                <div style={{ fontSize: viewing.mediaData ? 15 : 20, fontWeight: 600, lineHeight: 1.4 }}>
                  {viewing.text}
                </div>
              )}
              {viewing.songData && (
                <audio
                  src={viewing.songData}
                  controls
                  autoPlay
                  loop
                  style={{ width: '100%', maxWidth: 320, height: 34, marginTop: 4 }}
                />
              )}
            </div>

            <div style={{ padding: '10px 14px 14px', borderTop: '1px solid rgba(255,255,255,0.16)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#fff', fontSize: 12 }}>
                {viewing.userId === user?.id ? (
                  <span style={{ opacity: 0.9, fontSize: 12 }}>
                    ❤️ {(viewing.likes || []).length} likes
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleLike(viewing.id)}
                    style={{
                      background: 'rgba(255,255,255,0.15)',
                      border: 'none',
                      borderRadius: 9999,
                      padding: '4px 10px',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: 12,
                    }}
                  >
                    {(viewing.likes || []).includes(user?.id) ? '❤️' : '🤍'} {(viewing.likes || []).length}
                  </button>
                )}
                {viewing.userId === user?.id && (
                  <button
                    type="button"
                    onClick={() => setShowViewers((v) => !v)}
                    style={{
                      background: 'rgba(255,255,255,0.15)',
                      border: 'none',
                      borderRadius: 9999,
                      padding: '4px 10px',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: 12,
                    }}
                  >
                    👁 {(viewing.viewers || []).length} viewed
                  </button>
                )}
              </div>

              {showViewers && viewing.userId === user?.id && (
                <div style={{ background: 'rgba(0,0,0,0.35)', borderRadius: 8, padding: 8, maxHeight: 120, overflowY: 'auto', color: '#fff', fontSize: 12 }}>
                  {(viewing.viewers || []).length === 0 ? (
                    <div style={{ opacity: 0.75 }}>No viewers yet.</div>
                  ) : (
                    viewing.viewers.map((v) => (
                      <div key={v.userId} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                        <span>{v.name}</span>
                        <span style={{ opacity: 0.75 }}>
                          {new Date(v.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {viewing.userId !== user?.id && (
                <form onSubmit={handleReplySubmit} style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="form-input"
                    placeholder="Reply to status (sends in chat)..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)', fontSize: 12.5, padding: '6px 10px' }}
                  />
                  <button type="submit" className="composer-send" style={{ width: 34, height: 34 }}>
                    <SendIcon size={15} />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
