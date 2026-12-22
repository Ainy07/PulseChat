import Avatar from '../common/Avatar'
import { CheckDoubleIcon, XIcon } from '../common/Icons'

function formatFullTimestamp(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString([], {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function MessageInfoModal({ info, loading, error, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Message Info</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon />
          </button>
        </div>

        <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
          {loading && (
            <div style={{ color: 'var(--text-secondary)', fontSize: 13.5, textAlign: 'center', padding: 20 }}>
              Loading receipt details...
            </div>
          )}

          {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}

          {!loading && info && (
            <>
              <div
                style={{
                  padding: 12,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 600, color: '#A5B4FC', marginBottom: 4 }}>
                  {info.message.sender_name} • {info.message.conversation_name}
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--text-primary)', marginBottom: 8 }}>
                  {info.message.content}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Sent: {formatFullTimestamp(info.message.created_at)}
                  {info.message.is_edited ? ' (edited)' : ''}
                </div>
              </div>

              <div>
                <div className="details-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ color: '#60A5FA', display: 'inline-flex' }}>
                    <CheckDoubleIcon size={14} />
                  </span>
                  Read By ({info.summary.read_count})
                </div>
                {info.read_by.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No one has read this yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {info.read_by.map((r) => (
                      <div key={r.user_id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar name={r.name} size="sm" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{r.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                            Seen at: {formatFullTimestamp(r.read_at)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="details-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ color: 'var(--text-secondary)', display: 'inline-flex' }}>
                    <CheckDoubleIcon size={14} />
                  </span>
                  Delivered but Not Read ({info.summary.delivered_count})
                </div>
                {info.delivered_not_read.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>None</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {info.delivered_not_read.map((r) => (
                      <div key={r.user_id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar name={r.name} size="sm" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{r.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                            Delivered at: {formatFullTimestamp(r.delivered_at)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="details-section-title">
                  Not Delivered ({info.summary.pending_count})
                </div>
                {info.pending.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>All recipients received this message.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {info.pending.map((r) => (
                      <div key={r.user_id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar name={r.name} size="sm" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{r.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Pending delivery</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
