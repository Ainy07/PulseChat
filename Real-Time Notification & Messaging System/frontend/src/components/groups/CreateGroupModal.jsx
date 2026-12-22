import { useState } from 'react'
import Avatar from '../common/Avatar'
import { XIcon } from '../common/Icons'

export default function CreateGroupModal({ onClose, onCreate, users = [] }) {
  const [groupName, setGroupName] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const toggleMember = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!groupName.trim()) {
      setError('Please enter a group name.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await onCreate(groupName.trim(), selectedIds)
      onClose()
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create group.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Create New Group</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <XIcon />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}
            <div>
              <label className="form-label" htmlFor="group-name-input">Group Name</label>
              <input
                id="group-name-input"
                className="form-input"
                placeholder="e.g. Product Team, Engineering..."
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                autoFocus
                required
              />
            </div>

            {users.length > 0 && (
              <div>
                <label className="form-label">
                  Add Members ({selectedIds.length} selected)
                </label>
                <div
                  style={{
                    maxHeight: 190,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    padding: 6,
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                  }}
                >
                  {users.map((u) => {
                    const checked = selectedIds.includes(u.id)
                    return (
                      <label
                        key={u.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '7px 8px',
                          borderRadius: 'var(--radius-sm)',
                          cursor: 'pointer',
                          background: checked ? 'var(--bg-active)' : 'transparent',
                          fontSize: 13,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMember(u.id)}
                          style={{ accentColor: 'var(--accent-primary)' }}
                        />
                        <Avatar
                          name={u.full_name || u.username}
                          size="sm"
                          status={u.is_online ? 'online' : 'offline'}
                        />
                        <span style={{ flex: 1 }}>{u.full_name || u.username}</span>
                        <span style={{ fontSize: 11, color: u.is_online ? 'var(--success)' : 'var(--text-muted)' }}>
                          {u.is_online ? 'Active' : 'Offline'}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting || !groupName.trim()}>
              {submitting ? 'Creating...' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
