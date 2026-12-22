import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useAuth } from './AuthContext'

const WebSocketContext = createContext(null)

export function WebSocketProvider({ children }) {
  const { user } = useAuth()
  const wsRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const listenersRef = useRef(new Set())

  useEffect(() => {
    if (!user) return
    const token = sessionStorage.getItem('access_token')
    if (!token) return

    let reconnectTimer = null
    let heartbeatTimer = null

    const connect = () => {
      const apiBase = import.meta.env.VITE_API_BASE_URL
      let wsBase
      if (apiBase && apiBase.startsWith('http')) {
        wsBase = apiBase.replace(/^http/, 'ws').replace(/\/+$/, '')
      } else {
        const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
        wsBase = `${proto}://${window.location.host}/api/v1`
      }
      const ws = new WebSocket(`${wsBase}/ws?token=${token}`)
      wsRef.current = ws

      ws.onopen = () => {
        setConnected(true)
        heartbeatTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ event: 'heartbeat', data: {} }))
          }
        }, 25000)
      }

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data)
          listenersRef.current.forEach((cb) => cb(msg))
        } catch {
          // ignore malformed frames
        }
      }

      ws.onclose = () => {
        setConnected(false)
        clearInterval(heartbeatTimer)
        reconnectTimer = setTimeout(connect, 3000)
      }
    }

    connect()
    return () => {
      clearTimeout(reconnectTimer)
      clearInterval(heartbeatTimer)
      wsRef.current?.close()
    }
  }, [user])

  const sendEvent = (event, data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event, data }))
      return true
    }
    return false
  }

  const subscribe = (cb) => {
    listenersRef.current.add(cb)
    return () => listenersRef.current.delete(cb)
  }

  return (
    <WebSocketContext.Provider value={{ connected, sendEvent, subscribe }}>
      {children}
    </WebSocketContext.Provider>
  )
}

export const useWebSocket = () => useContext(WebSocketContext)
