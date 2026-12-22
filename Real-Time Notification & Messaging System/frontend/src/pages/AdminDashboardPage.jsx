import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import apiClient from '../api/client'

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    apiClient.get('/admin/stats').then((res) => setStats(res.data.data)).catch(() => {})
  }, [])

  return (
    <div style={{ maxWidth: 800, margin: '40px auto', padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
        <h2>Admin Dashboard</h2>
        <Link to="/" style={{ color: '#60a5fa' }}>Back to Chat</Link>
      </div>
      {stats ? (
        <pre style={{ background: '#1e293b', padding: 16, borderRadius: 8 }}>{JSON.stringify(stats, null, 2)}</pre>
      ) : (
        <p>Loading metrics...</p>
      )}
    </div>
  )
}
