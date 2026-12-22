import { useEffect, useState } from 'react'
import { PaperclipIcon, XIcon } from '../common/Icons'

const ATT_PREFIX = '__ATT__:'

export function parseAttachmentMessage(content) {
  if (typeof content !== 'string' || !content.startsWith(ATT_PREFIX)) return null
  try {
    const data = JSON.parse(content.slice(ATT_PREFIX.length))
    if (data && data.id && data.name) return data
  } catch {
    return null
  }
  return null
}

function getDownloadUrl(id) {
  const token = sessionStorage.getItem('access_token') || ''
  return `/api/v1/attachments/${id}/download?token=${encodeURIComponent(token)}`
}

function formatSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function ImageViewerModal({ att, onClose }) {
  const [zoom, setZoom] = useState(1)
  const url = getDownloadUrl(att.id)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, z + 0.25))
      if (e.key === '-') setZoom((z) => Math.max(0.5, z - 0.25))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="modal-overlay"
      style={{ zIndex: 2000, flexDirection: 'column', gap: 12 }}
      onClick={onClose}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 14px',
          borderRadius: 'var(--radius-full)',
          background: 'rgba(17, 24, 39, 0.92)',
          border: '1px solid var(--border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <span style={{ fontSize: 13, fontWeight: 500, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {att.name}
        </span>
        <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>−</button>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{Math.round(zoom * 100)}%</span>
        <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>+</button>
        <a href={url} download={att.name} className="btn btn-primary" style={{ padding: '4px 10px', fontSize: 12 }}>
          Download
        </a>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close viewer">
          <XIcon size={16} />
        </button>
      </div>
      <div style={{ maxWidth: '92vw', maxHeight: '82vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <img
          src={url}
          alt={att.name}
          style={{
            display: 'block',
            maxWidth: zoom === 1 ? '88vw' : 'none',
            maxHeight: zoom === 1 ? '78vh' : 'none',
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            borderRadius: 10,
            transition: 'transform 140ms ease',
          }}
        />
      </div>
    </div>
  )
}

export default function AttachmentContent({ att, onOpenImage }) {
  const url = getDownloadUrl(att.id)
  const mime = String(att.type || '').toLowerCase()
  const isImage = mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(att.name)
  const isAudio = mime.startsWith('audio/') || /\.(webm|ogg|mp3|wav|m4a)$/i.test(att.name)
  const isVideo = mime.startsWith('video/') || /\.(mp4|mov|mkv)$/i.test(att.name)

  if (isImage) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <img
          src={url}
          alt={att.name}
          onClick={() => onOpenImage(att)}
          style={{
            maxWidth: 280,
            maxHeight: 260,
            width: '100%',
            borderRadius: 10,
            objectFit: 'cover',
            cursor: 'zoom-in',
            display: 'block',
          }}
        />
        <span style={{ fontSize: 11, opacity: 0.78 }}>
          {att.name} • {formatSize(att.size)}
        </span>
      </div>
    )
  }

  if (isAudio) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 220 }}>
        <audio controls src={url} style={{ width: '100%', height: 34 }} />
        <span style={{ fontSize: 11, opacity: 0.78 }}>{att.name}</span>
      </div>
    )
  }

  if (isVideo) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <video controls src={url} style={{ maxWidth: 280, maxHeight: 240, borderRadius: 10 }} />
        <span style={{ fontSize: 11, opacity: 0.78 }}>{att.name}</span>
      </div>
    )
  }

  return (
    <a
      href={url}
      download={att.name}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '8px 10px',
        borderRadius: 10,
        background: 'rgba(11, 16, 32, 0.28)',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        minWidth: 210,
      }}
    >
      <span className="icon-btn active" style={{ pointerEvents: 'none', width: 32, height: 32 }}>
        <PaperclipIcon size={15} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {att.name}
        </div>
        <div style={{ fontSize: 11, opacity: 0.75 }}>{formatSize(att.size)} • Download</div>
      </span>
    </a>
  )
}
