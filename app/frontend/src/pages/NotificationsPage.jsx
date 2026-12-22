import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import apiClient from '../api/client'
import EmptyState from '../components/common/EmptyState'
import { ArrowLeftIcon, BellIcon, CheckDoubleIcon, CheckIcon, TrashIcon } from '../components/common/Icons'

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function NotificationsPage() {
  const [items, setItems] = useState([])
  const [tab, setTab] = useState('all') // 'all' | 'unread'

  const load = () => {
    apiClient.get('/notifications').then((res) => setItems(res.data.data || []))
  }

  useEffect(() => {
    load()
  }, [])

  const markAllRead = async () => {
    await apiClient.post('/notifications/read-all')
    load()
  }

  const markOneRead = async (id) => {
    await apiClient.patch(`/notifications/${id}/read`)
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
  }

  const deleteOne = async (id) => {
    await apiClient.delete(`/notifications/${id}`)
    setItems((prev) => prev.filter((n) => n.id !== id))
  }

  const unreadCount = useMemo(() => items.filter((n) => !n.is_read).length, [items])
  const visibleItems = useMemo(
    () => (tab === 'unread' ? items.filter((n) => !n.is_read) : items),
    [items, tab]
  )

  return (
    <div className="page-shell">
      <div className="notif-container">
        <header className="notif-header">
          <div className="notif-header-left">
            <Link to="/" className="icon-btn" title="Back to Chat" aria-label="Back to Chat">
              <ArrowLeftIcon />
            </Link>
            <h1>Notifications</h1>
            {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={markAllRead}
              disabled={unreadCount === 0}
            >
              <CheckDoubleIcon size={15} />
              <span>Mark All Read</span>
            </button>
          </div>
        </header>

        <div className="notif-tabs">
          <button
            type="button"
            className={`notif-tab ${tab === 'all' ? 'active' : ''}`}
            onClick={() => setTab('all')}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            className={`notif-tab ${tab === 'unread' ? 'active' : ''}`}
            onClick={() => setTab('unread')}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {visibleItems.length === 0 ? (
          <div style={{ background: 'var(--bg-sidebar)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-subtle)' }}>
            <EmptyState
              icon={<BellIcon size={26} />}
              title={tab === 'unread' ? 'All caught up!' : 'No notifications yet'}
              description={
                tab === 'unread'
                  ? 'You have no unread notifications right now.'
                  : 'Real-time alerts for messages and group updates will appear here.'
              }
            />
          </div>
        ) : (
          <div className="notif-list">
            {visibleItems.map((n) => (
              <div key={n.id} className={`notif-card ${!n.is_read ? 'unread' : ''}`}>
                <div className="icon-btn active" style={{ pointerEvents: 'none' }}>
                  <BellIcon size={16} />
                </div>
                <div className="notif-card-body">
                  <div className="notif-card-title">{n.title}</div>
                  <div className="notif-card-text">{n.body}</div>
                  {n.created_at && <div className="notif-card-time">{formatTime(n.created_at)}</div>}
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {!n.is_read && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => markOneRead(n.id)}
                      title="Mark as read"
                      aria-label="Mark as read"
                    >
                      <CheckIcon size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => deleteOne(n.id)}
                    title="Delete notification"
                    aria-label="Delete notification"
                  >
                    <TrashIcon size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
