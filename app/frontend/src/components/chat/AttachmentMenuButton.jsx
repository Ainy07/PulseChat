import { useEffect, useRef, useState } from 'react'
import { PaperclipIcon } from '../common/Icons'

export default function AttachmentMenuButton({ onPickFile, onShareLocation, onShareContact, onCreatePoll }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const mediaInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const docInputRef = useRef(null)
  const audioInputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false)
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

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || [])
    files.forEach((f) => onPickFile(f))
    e.target.value = ''
    setOpen(false)
  }

  return (
    <div className="emoji-picker-anchor" ref={containerRef}>
      <input
        type="file"
        accept="image/*,video/*"
        multiple
        ref={mediaInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={cameraInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      <input
        type="file"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar"
        multiple
        ref={docInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      <input
        type="file"
        accept="audio/*"
        ref={audioInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

      {open && (
        <div
          className="msg-menu"
          role="menu"
          style={{
            top: 'auto',
            bottom: 'calc(100% + 10px)',
            left: 0,
            right: 'auto',
            minWidth: 195,
          }}
        >
          <button
            type="button"
            className="msg-menu-item"
            onClick={() => mediaInputRef.current?.click()}
          >
            <span>🖼️</span>
            <span>Photos &amp; Videos</span>
          </button>
          <button
            type="button"
            className="msg-menu-item"
            onClick={() => cameraInputRef.current?.click()}
          >
            <span>📷</span>
            <span>Camera</span>
          </button>
          <button
            type="button"
            className="msg-menu-item"
            onClick={() => docInputRef.current?.click()}
          >
            <span>📄</span>
            <span>Documents</span>
          </button>
          <button
            type="button"
            className="msg-menu-item"
            onClick={() => audioInputRef.current?.click()}
          >
            <span>🎵</span>
            <span>Audio File</span>
          </button>
          <button
            type="button"
            className="msg-menu-item"
            onClick={() => {
              setOpen(false)
              onShareLocation?.()
            }}
          >
            <span>📍</span>
            <span>Share Location</span>
          </button>
          <button
            type="button"
            className="msg-menu-item"
            onClick={() => {
              setOpen(false)
              onShareContact?.()
            }}
          >
            <span>👤</span>
            <span>Share Contact</span>
          </button>
          <button
            type="button"
            className="msg-menu-item"
            onClick={() => {
              setOpen(false)
              onCreatePoll?.()
            }}
          >
            <span>📊</span>
            <span>Create Poll</span>
          </button>
        </div>
      )}

      <button
        type="button"
        className={`icon-btn ${open ? 'active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        title="Attach media, documents, or location"
        aria-label="Open attachment menu"
        aria-expanded={open}
      >
        <PaperclipIcon size={18} />
      </button>
    </div>
  )
}
