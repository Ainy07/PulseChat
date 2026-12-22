import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import apiClient from '../api/client'
import Avatar from '../components/common/Avatar'
import AppearanceModal, { ACCENT_THEMES, WALLPAPERS } from '../components/chat/AppearanceModal'
import AttachmentContent, {
  ImageViewerModal,
  parseAttachmentMessage,
} from '../components/chat/AttachmentContent'
import AttachmentMenuButton from '../components/chat/AttachmentMenuButton'
import CallModal from '../components/chat/CallModal'
import CreatePollModal from '../components/chat/CreatePollModal'
import EmojiPickerButton from '../components/chat/EmojiPickerButton'
import LocationPickerModal from '../components/chat/LocationPickerModal'
import MemePickerButton from '../components/chat/MemePickerButton'
import MessageInfoModal from '../components/chat/MessageInfoModal'
import StickerPickerButton from '../components/chat/StickerPickerButton'
import VoiceRecorderButton from '../components/chat/VoiceRecorderButton'
import EmptyState from '../components/common/EmptyState'
import {
  ArrowLeftIcon,
  BellIcon,
  CheckDoubleIcon,
  CheckIcon,
  CopyIcon,
  EditIcon,
  HashIcon,
  InfoIcon,
  LogOutIcon,
  MessageSquareIcon,
  MoonIcon,
  MoreVerticalIcon,
  PaperclipIcon,
  PhoneIcon,
  PinIcon,
  PlusIcon,
  PulseLogoIcon,
  ReplyIcon,
  SearchIcon,
  SendIcon,
  ShieldIcon,
  SunIcon,
  TrashIcon,
  UsersIcon,
  XIcon,
} from '../components/common/Icons'
import CreateGroupModal from '../components/groups/CreateGroupModal'
import ProfileModal from '../components/profile/ProfileModal'
import StoriesBar from '../components/stories/StoriesBar'
import { useAuth } from '../context/AuthContext'
import { useWebSocket } from '../context/WebSocketContext'

const DEFAULT_REACTIONS = ['👍', '❤️', '😂', '🔥', '😮', '😢', '👏']

const genId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatDateLabel(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const { connected, sendEvent, subscribe } = useWebSocket()

  const [conversations, setConversations] = useState([])
  const [activeConv, setActiveConv] = useState(null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [typingUser, setTypingUser] = useState(null)
  const [userNames, setUserNames] = useState({})
  const [allUsers, setAllUsers] = useState([])
  const [unreadCounts, setUnreadCounts] = useState({})
  const [toast, setToast] = useState(null)
  const [reactionsMap, setReactionsMap] = useState({})
  const [replyTo, setReplyTo] = useState(null)
  const [highlightedMsgId, setHighlightedMsgId] = useState(null)
  const [openMenuMsgId, setOpenMenuMsgId] = useState(null)
  const [editingMsg, setEditingMsg] = useState(null)
  const [pendingFile, setPendingFile] = useState(null)
  const [pendingFilePreview, setPendingFilePreview] = useState(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [showScrollBottom, setShowScrollBottom] = useState(false)
  const [draftsByConv, setDraftsByConv] = useState({})
  const [msgStatuses, setMsgStatuses] = useState({})
  const [theme, setTheme] = useState(() => localStorage.getItem('pulsechat_theme') || 'dark')
  const [showAppearanceModal, setShowAppearanceModal] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [avatarVersion, setAvatarVersion] = useState(0)
  const [showPollModal, setShowPollModal] = useState(false)
  const [pollVotes, setPollVotes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pulsechat_poll_votes') || '{}')
    } catch {
      return {}
    }
  })

  const voteOnPoll = async (msgId, optIdx) => {
    setPollVotes((prev) => {
      const next = { ...prev, [msgId]: { ...(prev[msgId] || {}), [user?.id]: optIdx } }
      try {
        localStorage.setItem('pulsechat_poll_votes', JSON.stringify(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
    try {
      const res = await apiClient.post(`/sync/polls/${msgId}/vote`, { option_index: optIdx })
      if (res.data?.data) {
        setPollVotes((prev) => ({ ...prev, [msgId]: res.data.data }))
      }
    } catch {
      // keep optimistic vote
    }
  }

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'pulsechat_poll_votes' && e.newValue) {
        try {
          setPollVotes(JSON.parse(e.newValue))
        } catch {
          // ignore parse errors
        }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const handleCreatePoll = ({ question, options }) => {
    if (!activeConv) return
    const content = `__POLL__:${JSON.stringify({ question, options })}`
    const key = genId()
    setMessages((prev) => [
      ...prev,
      { id: key, sender_id: user.id, content, created_at: new Date().toISOString() },
    ])
    sendEvent('message.send', {
      conversation_id: activeConv.id,
      content,
      idempotency_key: key,
    })
  }
  const [viewerAtt, setViewerAtt] = useState(null)
  const [activeCall, setActiveCall] = useState(null)
  const [forwardingMsg, setForwardingMsg] = useState(null)
  const [showLocationModal, setShowLocationModal] = useState(false)
  const [galleryTab, setGalleryTab] = useState('media') // 'media' | 'files' | 'links'
  const [archivedIds, setArchivedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pulsechat_archived_convs') || '[]')
    } catch {
      return []
    }
  })

  const toggleArchiveConv = (convId) => {
    setArchivedIds((prev) => {
      const next = prev.includes(convId) ? prev.filter((id) => id !== convId) : [...prev, convId]
      try {
        localStorage.setItem('pulsechat_archived_convs', JSON.stringify(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }
  const [appearance, setAppearance] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('pulsechat_appearance') || 'null') || {
          accent: 'midnight',
          wallpaper: 'default',
          fontSize: 'md',
        }
      )
    } catch {
      return { accent: 'midnight', wallpaper: 'default', fontSize: 'md' }
    }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('pulsechat_theme', theme)
  }, [theme])

  useEffect(() => {
    const t =
      appearance.accent === 'custom' && appearance.customPrimary
        ? {
          primary: appearance.customPrimary,
          secondary: appearance.customSecondary || appearance.customPrimary,
        }
        : ACCENT_THEMES.find((x) => x.id === appearance.accent) || ACCENT_THEMES[0]
    document.documentElement.style.setProperty('--accent-primary', t.primary)
    document.documentElement.style.setProperty('--accent-secondary', t.secondary)
    document.documentElement.style.setProperty(
      '--accent-gradient',
      `linear-gradient(135deg, ${t.primary} 0%, ${t.secondary} 100%)`
    )
    try {
      localStorage.setItem('pulsechat_appearance', JSON.stringify(appearance))
    } catch {
      try {
        const { customImage: _, ...withoutImg } = appearance
        localStorage.setItem('pulsechat_appearance', JSON.stringify(withoutImg))
      } catch {
        // ignore storage errors
      }
    }
  }, [appearance])

  const activeWallpaperStyle =
    appearance.wallpaper === 'custom' && appearance.customImage
      ? {
        backgroundImage: `linear-gradient(rgba(11,16,32,0.4), rgba(11,16,32,0.5)), url(${appearance.customImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
      : (WALLPAPERS.find((w) => w.id === appearance.wallpaper) || WALLPAPERS[0]).style
  const activeFontSize =
    appearance.fontSize === 'sm' ? 12.5 : appearance.fontSize === 'lg' ? 15 : 13.75
  const [infoModalOpen, setInfoModalOpen] = useState(false)
  const [infoMessageId, setInfoMessageId] = useState(null)
  const [infoData, setInfoData] = useState(null)
  const [infoLoading, setInfoLoading] = useState(false)
  const [infoError, setInfoError] = useState('')

  const openMessageInfo = async (messageId) => {
    setOpenMenuMsgId(null)
    setInfoMessageId(messageId)
    setInfoModalOpen(true)
    setInfoLoading(true)
    setInfoError('')
    try {
      const res = await apiClient.get(`/messages/${messageId}/info`)
      setInfoData(res.data?.data || null)
    } catch (err) {
      setInfoError(err.response?.data?.error?.message || 'Failed to load message info.')
    } finally {
      setInfoLoading(false)
    }
  }
  const [pinnedIdsByConv, setPinnedIdsByConv] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pulsechat_pinned_messages') || '{}')
    } catch {
      return {}
    }
  })

  const togglePinMessage = async (convId, messageId) => {
    setOpenMenuMsgId(null)
    setPinnedIdsByConv((prev) => {
      const current = prev[convId] || []
      const nextList = current.includes(messageId)
        ? current.filter((id) => id !== messageId)
        : [...current, messageId]
      const next = { ...prev, [convId]: nextList }
      try {
        localStorage.setItem('pulsechat_pinned_messages', JSON.stringify(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
    try {
      const res = await apiClient.post(`/sync/conversations/${convId}/pins/${messageId}`)
      if (Array.isArray(res.data?.data)) {
        setPinnedIdsByConv((prev) => ({ ...prev, [convId]: res.data.data }))
      }
    } catch {
      // keep optimistic state
    }
  }

  const activePinnedIds = activeConv ? pinnedIdsByConv[activeConv.id] || [] : []
  const activePinnedMessages = messages.filter(
    (m) => activePinnedIds.includes(m.id) && !m.is_deleted
  )

  const [navFilter, setNavFilter] = useState('all') // 'all' | 'direct' | 'group' | 'archived'
  const [detailsOpen, setDetailsOpen] = useState(true)
  const [showGroupModal, setShowGroupModal] = useState(false)
  const [showMsgSearch, setShowMsgSearch] = useState(false)

  // User search & new direct chat
  const [userQuery, setUserQuery] = useState('')
  const [userResults, setUserResults] = useState([])

  // Message search
  const [msgQuery, setMsgQuery] = useState('')

  const fileInputRef = useRef(null)
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  const insertEmoji = (emoji) => {
    const el = textareaRef.current
    if (!el) {
      setText((prev) => prev + emoji)
      return
    }
    const start = el.selectionStart ?? text.length
    const end = el.selectionEnd ?? text.length
    const next = text.slice(0, start) + emoji + text.slice(end)
    setText(next)
    requestAnimationFrame(() => {
      el.focus()
      const caret = start + emoji.length
      el.setSelectionRange(caret, caret)
    })
  }

  const loadConversations = () => {
    apiClient.get('/conversations').then((res) => setConversations(res.data.data || []))
  }

  const loadUsers = () => {
    apiClient
      .get('/users')
      .then((res) => {
        const list = res.data.data || []
        setAllUsers(list)
        setUserNames((prev) => {
          const next = { ...prev }
          list.forEach((u) => {
            next[u.id] = u.full_name || u.username
          })
          return next
        })
      })
      .catch(() => { })
  }

  const playPing = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = 660
      gain.gain.value = 0.08
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.14)
    } catch {
      // ignore autoplay blocks
    }
  }

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => { })
    }
  }, [])

  useEffect(() => {
    loadConversations()
    loadUsers()
    apiClient
      .get('/sync/avatars')
      .then((res) => {
        if (res.data?.data) {
          localStorage.setItem('pulsechat_profile_extras', JSON.stringify(res.data.data))
          setAvatarVersion((v) => v + 1)
        }
      })
      .catch(() => {})
    const timer = setInterval(loadUsers, 15000)
    const joinId = new URLSearchParams(window.location.search).get('join')
    if (joinId && user?.id) {
      apiClient
        .post(`/conversations/${joinId}/members`, { user_ids: [user.id] })
        .then((res) => {
          loadConversations()
          if (res.data?.data) setActiveConv(res.data.data)
          window.history.replaceState({}, '', window.location.pathname)
        })
        .catch(() => { })
    }
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!activeConv) return
    setText(draftsByConv[activeConv.id] || '')
    setReplyTo(null)
    setEditingMsg(null)
    apiClient
      .get(`/sync/conversations/${activeConv.id}/pins`)
      .then((res) => {
        if (Array.isArray(res.data?.data)) {
          setPinnedIdsByConv((prev) => ({ ...prev, [activeConv.id]: res.data.data }))
        }
      })
      .catch(() => {})
    apiClient.get(`/conversations/${activeConv.id}/messages`).then((res) => {
      const items = (res.data.data?.items || []).slice().reverse()
      setMessages(items)
      items.forEach((m) => {
        if (m.id && String(m.id).includes('-')) {
          if (m.sender_id !== user?.id) {
            sendEvent('message.read', {
              message_id: m.id,
              conversation_id: activeConv.id,
            })
          }
          apiClient
            .get(`/messages/${m.id}/reactions`)
            .then((r) => {
              const list = r.data?.data || []
              if (list.length > 0) {
                setReactionsMap((prev) => ({ ...prev, [m.id]: list }))
              }
            })
            .catch(() => { })
        }
      })
    })
  }, [activeConv])

  const toggleReaction = async (messageId, emoji) => {
    const existingList = reactionsMap[messageId] || []
    const mine = existingList.find((r) => r.user_id === user?.id && r.emoji === emoji)
    try {
      if (mine) {
        await apiClient.delete(`/messages/${messageId}/reactions/${mine.id}`)
      } else {
        await apiClient.post(`/messages/${messageId}/reactions`, { emoji })
      }
    } catch {
      // ignore if message is still optimistic
    }
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typingUser])

  useEffect(() => {
    return subscribe((evt) => {
      if (evt.event === 'message.new') {
        const msg = evt.data
        sendEvent('message.delivered', { message_id: msg.id })
        if (msg.conversation_id === activeConv?.id) {
          setMessages((prev) => [...prev, msg])
          if (msg.sender_id !== user?.id) {
            sendEvent('message.read', {
              message_id: msg.id,
              conversation_id: msg.conversation_id,
            })
          }
        } else if (msg.sender_id !== user?.id) {
          setUnreadCounts((prev) => ({
            ...prev,
            [msg.conversation_id]: (prev[msg.conversation_id] || 0) + 1,
          }))
          loadConversations()
          const senderName = userNames[msg.sender_id] || 'Someone'
          playPing()
          if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(`PulseChat — ${senderName}`, { body: msg.content.slice(0, 120) })
            } catch {
              // ignore notification error
            }
          }
          setToast({
            id: msg.id,
            senderName,
            content: msg.content,
            conversationId: msg.conversation_id,
          })
          setTimeout(() => setToast(null), 5000)
        }
      } else if (evt.event === 'message.status.updated') {
        const s = evt.data
        if (s?.message_id && s?.status) {
          setMsgStatuses((prev) => {
            const curr = prev[s.message_id]
            if (curr === 'READ') return prev
            return { ...prev, [s.message_id]: s.status }
          })
        }
        if (infoModalOpen && infoMessageId && s?.message_id === infoMessageId) {
          apiClient
            .get(`/messages/${infoMessageId}/info`)
            .then((res) => setInfoData(res.data?.data || null))
            .catch(() => { })
        }
      } else if (evt.event === 'reaction.added') {
        const r = evt.data
        setReactionsMap((prev) => {
          const list = prev[r.message_id] || []
          if (list.some((x) => x.id === r.id)) return prev
          return { ...prev, [r.message_id]: [...list, r] }
        })
      } else if (evt.event === 'reaction.removed') {
        const r = evt.data
        setReactionsMap((prev) => ({
          ...prev,
          [r.message_id]: (prev[r.message_id] || []).filter((x) => x.id !== r.id),
        }))
      } else if (evt.event === 'call.offer' && !activeCall) {
        const fromId = evt.data?.from_user_id
        if (fromId) {
          setActiveCall({
            peerId: fromId,
            peerName: userNames[fromId] || 'Caller',
            mode: evt.data?.mode === 'video' ? 'video' : 'audio',
            direction: 'incoming',
            incomingOffer: evt.data?.sdp,
          })
        }
      } else if (evt.event === 'user.typing' && evt.data.conversation_id === activeConv?.id) {
        setTypingUser(evt.data.user_id)
        setTimeout(() => setTypingUser(null), 3000)
      }
    })
  }, [activeConv, subscribe, sendEvent, user?.id, userNames])

  const getConvName = (c) => {
    if (!c) return ''
    if (c.name) return c.name
    if (c.type === 'direct' && Array.isArray(c.members)) {
      const other = c.members.find((m) => m.user_id !== user?.id)
      if (other && userNames[other.user_id]) return userNames[other.user_id]
    }
    return 'Direct Chat'
  }

  useEffect(() => {
    if (!user?.id || conversations.length === 0) return
    const missingIds = new Set()
    conversations.forEach((c) => {
      if (c.type === 'direct' && Array.isArray(c.members)) {
        const other = c.members.find((m) => m.user_id !== user.id)
        if (other && !userNames[other.user_id]) missingIds.add(other.user_id)
      }
    })
    if (missingIds.size === 0) return
    missingIds.forEach((uid) => {
      apiClient
        .get(`/users/${uid}`)
        .then((res) => {
          const u = res.data?.data
          if (u) {
            setUserNames((prev) => ({ ...prev, [uid]: u.full_name || u.username }))
          }
        })
        .catch(() => { })
    })
  }, [conversations, user?.id])

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      const isArchived = archivedIds.includes(c.id)
      if (navFilter === 'archived') {
        if (!isArchived) return false
      } else {
        if (isArchived) return false
        if (navFilter === 'direct' && c.type !== 'direct') return false
        if (navFilter === 'group' && c.type !== 'group') return false
      }
      if (userQuery.trim()) {
        const name = getConvName(c).toLowerCase()
        return name.includes(userQuery.trim().toLowerCase())
      }
      return true
    })
  }, [conversations, navFilter, userQuery, userNames, archivedIds])

  const handleUserSearch = async (q) => {
    setUserQuery(q)
    if (!q.trim()) {
      setUserResults([])
      return
    }
    try {
      const res = await apiClient.get(`/users/search?q=${encodeURIComponent(q)}`)
      setUserResults(res.data.data || [])
    } catch {
      setUserResults([])
    }
  }

  const startDirectChat = async (recipientId) => {
    const res = await apiClient.post('/conversations/direct', { recipient_id: recipientId })
    const conv = res.data.data
    setUserQuery('')
    setUserResults([])
    loadConversations()
    setActiveConv(conv)
  }

  const createGroup = async (groupName, memberIds = []) => {
    const res = await apiClient.post('/conversations/group', { name: groupName, member_ids: memberIds })
    loadConversations()
    setActiveConv(res.data.data)
  }

  const renderHighlighted = (content, query) => {
    const q = query.trim()
    if (!q || !content) return content
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const parts = String(content).split(new RegExp(`(${escaped})`, 'gi'))
    return parts.map((part, i) =>
      part.toLowerCase() === q.toLowerCase() ? (
        <mark key={i} className="search-highlight">
          {part}
        </mark>
      ) : (
        part
      )
    )
  }

  const handleSearchMessages = async (e) => {
    e.preventDefault()
    if (!activeConv) return
    if (!msgQuery.trim()) {
      const res = await apiClient.get(`/conversations/${activeConv.id}/messages`)
      setMessages((res.data.data?.items || []).slice().reverse())
      return
    }
    const res = await apiClient.get(
      `/search/messages?q=${encodeURIComponent(msgQuery)}&conversation_id=${activeConv.id}`
    )
    setMessages((res.data.data?.items || []).slice().reverse())
  }

  const clearPendingFile = () => {
    if (pendingFilePreview) URL.revokeObjectURL(pendingFilePreview)
    setPendingFile(null)
    setPendingFilePreview(null)
  }

  const stageFile = (file) => {
    if (!file || !activeConv) return
    if (pendingFilePreview) URL.revokeObjectURL(pendingFilePreview)
    setPendingFile(file)
    if (file.type?.startsWith('image/')) {
      setPendingFilePreview(URL.createObjectURL(file))
    } else {
      setPendingFilePreview(null)
    }
  }

  const handleShareLocation = () => {
    if (!activeConv) return
    setShowLocationModal(true)
  }

  const sendPickedLocation = ({ lat, lng, place, live, duration }) => {
    if (!activeConv) return
    const content = `__LOC__:${JSON.stringify({ lat, lng, place, live, duration })}`
    const key = genId()
    setMessages((prev) => [
      ...prev,
      { id: key, sender_id: user.id, content, created_at: new Date().toISOString() },
    ])
    sendEvent('message.send', {
      conversation_id: activeConv.id,
      content,
      idempotency_key: key,
    })
  }

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (file) stageFile(file)
    e.target.value = ''
  }

  const sendPendingFile = async () => {
    if (!pendingFile || !activeConv || uploadingFile) return
    setUploadingFile(true)
    try {
      const formData = new FormData()
      formData.append('conversation_id', activeConv.id)
      formData.append('file', pendingFile)
      const res = await apiClient.post('/attachments/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const att = res.data.data
      const key = genId()
      const content = `__ATT__:${JSON.stringify({
        id: att.id,
        name: att.original_filename,
        type: att.content_type,
        size: att.file_size,
      })}`
      setMessages((prev) => [
        ...prev,
        { id: key, sender_id: user.id, content, created_at: new Date().toISOString() },
      ])
      sendEvent('message.send', {
        conversation_id: activeConv.id,
        content,
        idempotency_key: key,
        message_type: 'file',
      })
      clearPendingFile()
    } finally {
      setUploadingFile(false)
    }
  }

  const handleSendSticker = (stickerContent) => {
    if (!activeConv) return
    const key = genId()
    const optimistic = {
      id: key,
      sender_id: user.id,
      content: stickerContent,
      message_type: 'sticker',
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, optimistic])
    const ok = sendEvent('message.send', {
      conversation_id: activeConv.id,
      content: stickerContent,
      idempotency_key: key,
      message_type: 'text',
    })
    if (!ok) {
      setMessages((prev) => prev.filter((m) => m.id !== key))
    }
  }

  const handleSend = async (e) => {
    if (e) e.preventDefault()
    if (!text.trim() || !activeConv) return

    if (editingMsg) {
      try {
        const res = await apiClient.patch(`/messages/${editingMsg.id}`, { content: text })
        const updated = res.data?.data
        setMessages((prev) =>
          prev.map((m) =>
            m.id === editingMsg.id
              ? { ...m, ...(updated || {}), content: text, is_edited: true }
              : m
          )
        )
      } catch {
        // ignore edit error
      }
      setEditingMsg(null)
      setText('')
      return
    }

    const key = genId()
    const optimistic = {
      id: key,
      sender_id: user.id,
      content: text,
      reply_to_id: replyTo?.id || null,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, optimistic])
    const payload = {
      conversation_id: activeConv.id,
      content: text,
      idempotency_key: key,
    }
    if (replyTo?.id) payload.reply_to_id = replyTo.id
    const ok = sendEvent('message.send', payload)
    if (!ok) {
      setMessages((prev) => prev.filter((m) => m.id !== key))
    }
    setText('')
    if (activeConv?.id) {
      setDraftsByConv((prev) => ({ ...prev, [activeConv.id]: '' }))
    }
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
    setReplyTo(null)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    } else if (e.key === 'Escape') {
      if (replyTo) setReplyTo(null)
      if (editingMsg) {
        setEditingMsg(null)
        setText('')
      }
      if (openMenuMsgId) setOpenMenuMsgId(null)
    }
  }

  const handleCopyMessage = (content) => {
    navigator.clipboard?.writeText(content).catch(() => { })
    setOpenMenuMsgId(null)
  }

  const handleStartEdit = (m) => {
    setReplyTo(null)
    setEditingMsg(m)
    setText(m.content)
    setOpenMenuMsgId(null)
    textareaRef.current?.focus()
  }

  const handleDeleteMessage = async (m) => {
    setOpenMenuMsgId(null)
    if (!window.confirm('Delete this message?')) return
    try {
      await apiClient.delete(`/messages/${m.id}`)
      setMessages((prev) =>
        prev.map((x) => (x.id === m.id ? { ...x, is_deleted: true, content: 'This message was deleted' } : x))
      )
    } catch {
      // ignore delete error
    }
  }

  const scrollToMessage = (messageId) => {
    const el = document.getElementById(`msg-${messageId}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightedMsgId(messageId)
    setTimeout(() => setHighlightedMsgId(null), 1500)
  }

  const activeName = getConvName(activeConv)

  const layoutClasses = [
    'dashboard-layout',
    !detailsOpen || !activeConv ? 'details-closed' : '',
    activeConv ? 'has-active-conv' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={layoutClasses}>
      {/* ================================================================
          LEFT SIDEBAR — Brand, Profile, Nav, Search, Conversations
         ================================================================ */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-left">
            <span className="brand-mark">
              <PulseLogoIcon size={17} />
            </span>
            <span className="brand-name">PulseChat</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 28, height: 28 }}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
            </button>
            <span className="connection-pill" title={connected ? 'WebSocket connected' : 'WebSocket offline'}>
              <span className={`connection-dot ${connected ? 'online' : 'offline'}`} />
              <span style={{ color: connected ? '#86EFAC' : '#FCA5A5' }}>
                {connected ? 'Live' : 'Offline'}
              </span>
            </span>
          </div>
        </div>

        <div
          className="sidebar-profile"
          onClick={() => setShowProfileModal(true)}
          style={{ cursor: 'pointer' }}
          title="Edit profile & privacy"
        >
          <Avatar userId={user?.id} name={user?.full_name || user?.username || user?.email || 'U'} size="sm" status={connected ? 'online' : 'offline'} />
          <div className="profile-info">
            <div className="profile-name">{user?.full_name || user?.username || 'User'}</div>
            <div className="profile-status">{connected ? 'Active now' : 'Disconnected'}</div>
          </div>
          <button
            type="button"
            className="icon-btn danger"
            onClick={(e) => {
              e.stopPropagation()
              logout()
            }}
            title="Logout"
            aria-label="Logout"
          >
            <LogOutIcon size={16} />
          </button>
        </div>

        <StoriesBar
          user={user}
          onReplyToStory={async (story, replyText) => {
            if (!story.userId || story.userId === user?.id) return
            try {
              const res = await apiClient.post('/conversations/direct', { recipient_id: story.userId })
              const conv = res.data?.data
              if (!conv) return
              loadConversations()
              setActiveConv(conv)
              const snippet = story.text ? ` ("${story.text.slice(0, 40)}")` : ''
              const content = `↪️ Replied to your status${snippet}: ${replyText}`
              const key = genId()
              setMessages((prev) => [
                ...prev,
                { id: key, sender_id: user.id, content, created_at: new Date().toISOString() },
              ])
              sendEvent('message.send', {
                conversation_id: conv.id,
                content,
                idempotency_key: key,
              })
            } catch {
              // ignore errors
            }
          }}
        />

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`nav-item ${navFilter === 'all' ? 'active' : ''}`}
            onClick={() => setNavFilter('all')}
          >
            <MessageSquareIcon size={16} />
            <span>All Messages</span>
          </button>
          <button
            type="button"
            className={`nav-item ${navFilter === 'direct' ? 'active' : ''}`}
            onClick={() => setNavFilter('direct')}
          >
            <HashIcon size={16} />
            <span>Direct Messages</span>
          </button>
          <button
            type="button"
            className={`nav-item ${navFilter === 'group' ? 'active' : ''}`}
            onClick={() => setNavFilter('group')}
          >
            <UsersIcon size={16} />
            <span>Groups</span>
          </button>
          <button
            type="button"
            className={`nav-item ${navFilter === 'archived' ? 'active' : ''}`}
            onClick={() => setNavFilter('archived')}
            style={{ justifyContent: 'space-between' }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <PinIcon size={16} />
              <span>Archived</span>
            </span>
            {archivedIds.length > 0 && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{archivedIds.length}</span>
            )}
          </button>
          <Link to="/notifications" className="nav-item" style={{ justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <BellIcon size={16} />
              <span>Notifications</span>
            </span>
            {Object.values(unreadCounts).reduce((a, b) => a + b, 0) > 0 && (
              <span className="badge">{Object.values(unreadCounts).reduce((a, b) => a + b, 0)}</span>
            )}
          </Link>
          <Link to="/settings" className="nav-item">
            <ShieldIcon size={16} />
            <span>Settings</span>
          </Link>
          {user?.role === 'admin' && (
            <Link to="/admin" className="nav-item">
              <ShieldIcon size={16} />
              <span>Admin Panel</span>
            </Link>
          )}
        </nav>

        <div className="sidebar-actions">
          <span className="sidebar-section-title">Conversations</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowGroupModal(true)}
            title="Create New Group"
            aria-label="Create New Group"
          >
            <PlusIcon size={17} />
          </button>
        </div>

        <div className="sidebar-search">
          <div className="search-box">
            <span className="search-icon">
              <SearchIcon size={15} />
            </span>
            <input
              type="text"
              placeholder="Search people or chats..."
              value={userQuery}
              onChange={(e) => handleUserSearch(e.target.value)}
            />
            {userQuery && (
              <button
                type="button"
                className="search-clear"
                onClick={() => {
                  setUserQuery('')
                  setUserResults([])
                }}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {userResults.length > 0 && (
          <div className="user-search-results">
            {userResults.map((u) => (
              <div
                key={u.id}
                className="user-search-item"
                onClick={() => startDirectChat(u.id)}
              >
                <Avatar name={u.username} size="sm" />
                <span>
                  Chat with <strong>{u.username}</strong>
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="conv-list">
          {filteredConversations.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No conversations yet.
            </div>
          ) : (
            filteredConversations.map((c) => {
              const name = getConvName(c)
              const unread = unreadCounts[c.id] || 0
              const otherMember =
                c.type === 'direct' && Array.isArray(c.members)
                  ? c.members.find((m) => m.user_id !== user?.id)
                  : null
              const otherUser = otherMember ? allUsers.find((u) => u.id === otherMember.user_id) : null
              return (
                <div
                  key={c.id}
                  className={`conv-item ${activeConv?.id === c.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveConv(c)
                    setUnreadCounts((prev) => ({ ...prev, [c.id]: 0 }))
                  }}
                >
                  <Avatar
                    userId={c.type === 'group' ? c.id : otherMember?.user_id}
                    name={name}
                    size="md"
                    status={otherUser ? (otherUser.is_online ? 'online' : 'offline') : undefined}
                  />
                  <div className="conv-item-body">
                    <div className="conv-item-top">
                      <span className="conv-item-name">{name}</span>
                      {unread > 0 ? (
                        <span className="badge">{unread}</span>
                      ) : (
                        <span className="conv-item-time">{c.type === 'group' ? `${c.members?.length || 0}` : ''}</span>
                      )}
                    </div>
                    <div className="conv-item-preview">
                      {c.type === 'group'
                        ? 'Group conversation'
                        : otherUser
                          ? otherUser.is_online
                            ? 'Active now'
                            : 'Offline'
                          : 'Direct message'}
                    </div>
                  </div>
                </div>
              )
            })
          )}

          {allUsers.length > 0 && (
            <>
              <div className="sidebar-section-title" style={{ padding: '14px 6px 6px' }}>
                People ({allUsers.filter((u) => u.is_online).length} active)
              </div>
              {allUsers.map((u) => (
                <div
                  key={u.id}
                  className="conv-item"
                  onClick={() => startDirectChat(u.id)}
                  style={{ padding: '7px 10px' }}
                >
                  <Avatar
                    userId={u.id}
                    name={u.full_name || u.username}
                    size="sm"
                    status={u.is_online ? 'online' : 'offline'}
                  />
                  <div className="conv-item-body">
                    <div className="conv-item-name" style={{ fontSize: 13 }}>
                      {u.full_name || u.username}
                    </div>
                    <div
                      className="conv-item-preview"
                      style={{ color: u.is_online ? 'var(--success)' : 'var(--text-muted)', fontSize: 11 }}
                    >
                      {u.is_online ? 'Active' : 'Offline'}
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </aside>

      {/* ================================================================
          CENTER PANEL — Main Chat Interface
         ================================================================ */}
      <main
        className="chat-panel"
        onDragOver={(e) => {
          if (!activeConv) return
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setIsDragging(false)
        }}
        onDrop={(e) => {
          if (!activeConv) return
          e.preventDefault()
          setIsDragging(false)
          const file = e.dataTransfer.files?.[0]
          if (file) stageFile(file)
        }}
      >
        {isDragging && (
          <div className="drop-overlay">
            <PaperclipIcon size={28} />
            <span>Drop file to attach</span>
          </div>
        )}
        {activeConv ? (
          <>
            <header className="chat-header">
              <div className="chat-header-left">
                <button
                  type="button"
                  className="icon-btn mobile-back-btn"
                  onClick={() => setActiveConv(null)}
                  aria-label="Back to conversations"
                >
                  <ArrowLeftIcon />
                </button>
                <Avatar
                  userId={activeConv.type === 'group' ? activeConv.id : (activeConv.members || []).find((m) => m.user_id !== user?.id)?.user_id}
                  name={activeName}
                  size="md"
                />
                <div style={{ minWidth: 0 }}>
                  <div className="chat-header-title">{activeName}</div>
                  <div className="chat-header-sub">
                    {activeConv.type === 'group'
                      ? `${activeConv.members?.length || 0} members`
                      : connected
                        ? 'Online'
                        : 'Offline'}
                  </div>
                </div>
              </div>

              <div className="chat-header-actions">
                {showMsgSearch ? (
                  <form className="chat-search-form" onSubmit={handleSearchMessages}>
                    <input
                      placeholder="Search messages..."
                      value={msgQuery}
                      onChange={(e) => setMsgQuery(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        setShowMsgSearch(false)
                        if (msgQuery.trim() && activeConv) {
                          apiClient
      .get(`/sync/conversations/${activeConv.id}/pins`)
      .then((res) => {
        if (Array.isArray(res.data?.data)) {
          setPinnedIdsByConv((prev) => ({ ...prev, [activeConv.id]: res.data.data }))
        }
      })
      .catch(() => {})
    apiClient.get(`/conversations/${activeConv.id}/messages`).then((res) => {
                            setMessages((res.data.data?.items || []).slice().reverse())
                          })
                        }
                        setMsgQuery('')
                      }}
                      aria-label="Close message search"
                    >
                      <XIcon size={15} />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setShowMsgSearch(true)}
                    title="Search messages"
                    aria-label="Search messages"
                  >
                    <SearchIcon size={17} />
                  </button>
                )}
                {activeConv.type === 'direct' && (() => {
                  const other = (activeConv.members || []).find((m) => m.user_id !== user?.id)
                  if (!other) return null
                  return (
                    <>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Voice call"
                        aria-label="Voice call"
                        onClick={() =>
                          setActiveCall({
                            peerId: other.user_id,
                            peerName: activeName,
                            mode: 'audio',
                            direction: 'outgoing',
                          })
                        }
                      >
                        <PhoneIcon size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Video call"
                        aria-label="Video call"
                        onClick={() =>
                          setActiveCall({
                            peerId: other.user_id,
                            peerName: activeName,
                            mode: 'video',
                            direction: 'outgoing',
                          })
                        }
                      >
                        <span style={{ fontSize: 14 }}>📹</span>
                      </button>
                    </>
                  )
                })()}
                <button
                  type="button"
                  className={`icon-btn ${detailsOpen ? 'active' : ''}`}
                  onClick={() => setDetailsOpen((prev) => !prev)}
                  title="Conversation details"
                  aria-label="Toggle details panel"
                >
                  <InfoIcon size={17} />
                </button>
              </div>
            </header>

            <div
              className="chat-messages"
              style={activeWallpaperStyle}
              onScroll={(e) => {
                const el = e.currentTarget
                const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
                setShowScrollBottom(distanceFromBottom > 180)
              }}
            >
              {messages.length === 0 ? (
                <EmptyState
                  icon={<MessageSquareIcon size={26} />}
                  title="No messages yet"
                  description="Send the first message below to start the conversation."
                />
              ) : (
                messages.map((m, idx) => {
                  const isOwn = m.sender_id === user?.id
                  const senderName = isOwn
                    ? user?.full_name || user?.username || 'You'
                    : userNames[m.sender_id] || activeName
                  const repliedMsg = m.reply_to_id
                    ? messages.find((x) => x.id === m.reply_to_id)
                    : null
                  const repliedSender = repliedMsg
                    ? repliedMsg.sender_id === user?.id
                      ? 'You'
                      : userNames[repliedMsg.sender_id] || activeName
                    : ''
                  const prevDate = idx > 0 ? formatDateLabel(messages[idx - 1].created_at) : null
                  const currDate = formatDateLabel(m.created_at)
                  const showDate = currDate && currDate !== prevDate

                  return (
                    <div key={m.id} id={`msg-${m.id}`}>
                      {showDate && (
                        <div className="date-separator">
                          <span>{currDate}</span>
                        </div>
                      )}
                      <div className={`msg-row ${isOwn ? 'own' : ''}`}>
                        {!isOwn && <Avatar userId={m.sender_id} name={senderName} size="sm" />}
                        <div className="msg-content-wrap">
                          <div className="reaction-toolbar" role="toolbar" aria-label="Message actions">
                            {DEFAULT_REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => toggleReaction(m.id, emoji)}
                                title={`React with ${emoji}`}
                              >
                                {emoji}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                setReplyTo(m)
                                textareaRef.current?.focus()
                              }}
                              title="Reply"
                              aria-label="Reply to message"
                              style={{ color: 'var(--text-secondary)', marginLeft: 2 }}
                            >
                              <ReplyIcon size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuMsgId((prev) => (prev === m.id ? null : m.id))
                              }
                              title="More actions"
                              aria-label="More message actions"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <MoreVerticalIcon size={14} />
                            </button>
                          </div>
                          {openMenuMsgId === m.id && (
                            <div className="msg-menu" role="menu">
                              <button
                                type="button"
                                className="msg-menu-item"
                                onClick={() => {
                                  setReplyTo(m)
                                  setOpenMenuMsgId(null)
                                  textareaRef.current?.focus()
                                }}
                              >
                                <ReplyIcon size={14} />
                                <span>Reply</span>
                              </button>
                              {!m.is_deleted && (
                                <>
                                  <button
                                    type="button"
                                    className="msg-menu-item"
                                    onClick={() => handleCopyMessage(m.content)}
                                  >
                                    <CopyIcon size={14} />
                                    <span>Copy</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="msg-menu-item"
                                    onClick={() => {
                                      setForwardingMsg(m)
                                      setOpenMenuMsgId(null)
                                    }}
                                  >
                                    <SendIcon size={13} />
                                    <span>Forward</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="msg-menu-item"
                                    onClick={() => openMessageInfo(m.id)}
                                  >
                                    <InfoIcon size={14} />
                                    <span>Message Info</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="msg-menu-item"
                                    onClick={() => togglePinMessage(activeConv.id, m.id)}
                                  >
                                    <PinIcon size={14} />
                                    <span>{activePinnedIds.includes(m.id) ? 'Unpin' : 'Pin'}</span>
                                  </button>
                                </>
                              )}
                              {isOwn && !m.is_deleted && (
                                <>
                                  <button
                                    type="button"
                                    className="msg-menu-item"
                                    onClick={() => handleStartEdit(m)}
                                  >
                                    <EditIcon size={14} />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="msg-menu-item danger"
                                    onClick={() => handleDeleteMessage(m)}
                                  >
                                    <TrashIcon size={14} />
                                    <span>Delete</span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                          <div
                            className={`msg-bubble ${isOwn ? 'own' : ''} ${highlightedMsgId === m.id ? 'highlighted' : ''
                              }`}
                            style={{ fontSize: activeFontSize }}
                          >
                            {!isOwn && activeConv.type === 'group' && (
                              <div
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: '#A5B4FC',
                                  marginBottom: 3,
                                }}
                              >
                                {senderName}
                              </div>
                            )}
                            {repliedMsg && (
                              <button
                                type="button"
                                className="reply-quote"
                                onClick={() => scrollToMessage(repliedMsg.id)}
                                title="Jump to original message"
                              >
                                <div className="reply-quote-sender">{repliedSender}</div>
                                <div className="reply-quote-text">{repliedMsg.content}</div>
                              </button>
                            )}
                            <div className={m.is_deleted ? 'msg-deleted' : ''}>
                              {m.is_deleted ? (
                                'This message was deleted'
                              ) : (() => {
                                const parsedAtt = parseAttachmentMessage(m.content)
                                if (parsedAtt) {
                                  return (
                                    <AttachmentContent
                                      att={parsedAtt}
                                      onOpenImage={(att) => setViewerAtt(att)}
                                    />
                                  )
                                }
                                if (typeof m.content === 'string' && m.content.startsWith('__STK__:')) {
                                  try {
                                    const stk = JSON.parse(m.content.slice(8))
                                    const em = stk.emoji || ''
                                    const animClass = ['❤️', '🥰', '💯'].includes(em)
                                      ? 'stk-anim-heart'
                                      : ['👋', '👏', '🔥', '🚀'].includes(em)
                                        ? 'stk-anim-wave'
                                        : ['😂', '🤣', '🎉', '😭', '🤯', '🤩'].includes(em)
                                          ? 'stk-anim-bounce'
                                          : 'stk-anim-float'
                                    return (
                                      <div
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: 4,
                                          padding: '6px 14px',
                                        }}
                                      >
                                        <span className={animClass} style={{ fontSize: 58, lineHeight: 1.05 }}>
                                          {em}
                                        </span>
                                        <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.9 }}>{stk.label}</span>
                                      </div>
                                    )
                                  } catch {
                                    // fall through
                                  }
                                }
                                if (typeof m.content === 'string' && m.content.startsWith('__LOC__:')) {
                                  try {
                                    const loc = JSON.parse(m.content.slice(8))
                                    const lat = Number(loc.lat)
                                    const lng = Number(loc.lng)
                                    const d = 0.008
                                    const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d}%2C${lat - d}%2C${lng + d}%2C${lat + d}&layer=mapnik&marker=${lat}%2C${lng}`
                                    const gmapUrl = `https://www.google.com/maps?q=${lat},${lng}`
                                    return (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 250 }}>
                                        <iframe
                                          title="Shared location map"
                                          src={mapSrc}
                                          style={{
                                            width: '100%',
                                            height: 170,
                                            border: 'none',
                                            borderRadius: 10,
                                            background: '#1E293B',
                                          }}
                                        />
                                        {loc.place && (
                                          <div style={{ fontSize: 11.5, opacity: 0.9, lineHeight: 1.35 }}>
                                            📍 {loc.place}
                                          </div>
                                        )}
                                        <a
                                          href={gmapUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{
                                            fontSize: 11.5,
                                            fontWeight: 600,
                                            color: '#E0E7FF',
                                            textDecoration: 'underline',
                                          }}
                                        >
                                          Open in Google Maps ↗
                                        </a>
                                      </div>
                                    )
                                  } catch {
                                    // fall through
                                  }
                                }
                                if (typeof m.content === 'string' && m.content.startsWith('__MEME__:')) {
                                  try {
                                    const meme = JSON.parse(m.content.slice(9))
                                    return (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                        <img
                                          src={meme.url}
                                          alt={meme.label}
                                          style={{ maxWidth: 240, borderRadius: 10, display: 'block' }}
                                        />
                                        <span style={{ fontSize: 11, opacity: 0.78 }}>{meme.label}</span>
                                      </div>
                                    )
                                  } catch {
                                    // fall through
                                  }
                                }
                                if (typeof m.content === 'string' && m.content.startsWith('__POLL__:')) {
                                  try {
                                    const poll = JSON.parse(m.content.slice(9))
                                    const votesObj = pollVotes[m.id] || {}
                                    const allVoteIdxs = Object.values(votesObj)
                                    const totalVotes = allVoteIdxs.length
                                    const myVote = votesObj[user?.id]
                                    return (
                                      <div style={{ minWidth: 220, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>📊 {poll.question}</div>
                                        {poll.options.map((opt, idx) => {
                                          const count = allVoteIdxs.filter((v) => v === idx).length
                                          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0
                                          const active = myVote === idx
                                          return (
                                            <button
                                              key={idx}
                                              type="button"
                                              onClick={() => voteOnPoll(m.id, idx)}
                                              style={{
                                                position: 'relative',
                                                overflow: 'hidden',
                                                textAlign: 'left',
                                                padding: '6px 10px',
                                                borderRadius: 8,
                                                border: `1px solid ${active ? '#A5B4FC' : 'rgba(255,255,255,0.2)'}`,
                                                background: 'rgba(11,16,32,0.25)',
                                                color: 'inherit',
                                                cursor: 'pointer',
                                                fontSize: 12.5,
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                              }}
                                            >
                                              <span
                                                style={{
                                                  position: 'absolute',
                                                  inset: 0,
                                                  width: `${pct}%`,
                                                  background: 'rgba(99, 102, 241, 0.35)',
                                                  pointerEvents: 'none',
                                                }}
                                              />
                                              <span style={{ position: 'relative' }}>{opt}</span>
                                              <span style={{ position: 'relative', opacity: 0.85 }}>
                                                {count} ({pct}%)
                                              </span>
                                            </button>
                                          )
                                        })}
                                        <div style={{ fontSize: 10.5, opacity: 0.72 }}>
                                          {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                                        </div>
                                      </div>
                                    )
                                  } catch {
                                    // fall through to text
                                  }
                                }
                                return renderHighlighted(m.content, msgQuery)
                              })()}
                            </div>
                            <div
                              className="msg-meta"
                              onClick={() => !m.is_deleted && openMessageInfo(m.id)}
                              title="Click to view message info & read receipts"
                              style={{ cursor: m.is_deleted ? 'default' : 'pointer' }}
                            >
                              {m.is_edited && !m.is_deleted && (
                                <span className="msg-edited-label">(edited)</span>
                              )}
                              <span>{formatTime(m.created_at)}</span>
                              {isOwn && (() => {
                                const st = msgStatuses[m.id] || m.status || 'SENT'
                                if (st === 'READ') {
                                  return (
                                    <span className="tick-read" title="Read">
                                      <CheckDoubleIcon size={13} />
                                    </span>
                                  )
                                }
                                if (st === 'DELIVERED') {
                                  return (
                                    <span className="tick-delivered" title="Delivered">
                                      <CheckDoubleIcon size={13} />
                                    </span>
                                  )
                                }
                                return (
                                  <span className="tick-sent" title="Sent">
                                    <CheckIcon size={13} />
                                  </span>
                                )
                              })()}
                            </div>
                          </div>
                          {(reactionsMap[m.id] || []).length > 0 && (
                            <div className="reactions-list">
                              {Object.entries(
                                (reactionsMap[m.id] || []).reduce((acc, r) => {
                                  if (!acc[r.emoji]) acc[r.emoji] = []
                                  acc[r.emoji].push(r)
                                  return acc
                                }, {})
                              ).map(([emoji, list]) => {
                                const mine = list.some((r) => r.user_id === user?.id)
                                const who = list
                                  .map((r) =>
                                    r.user_id === user?.id
                                      ? 'You'
                                      : userNames[r.user_id] || 'User'
                                  )
                                  .join(', ')
                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    className={`reaction-pill ${mine ? 'active' : ''}`}
                                    onClick={() => toggleReaction(m.id, emoji)}
                                    title={who}
                                  >
                                    <span>{emoji}</span>
                                    <span>{list.length}</span>
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}

              {typingUser && (
                <div className="typing-indicator">
                  <span className="typing-dots">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span>{userNames[typingUser] ? `${userNames[typingUser]} is typing...` : 'Typing...'}</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {showScrollBottom && (
              <button
                type="button"
                className="scroll-bottom-btn"
                onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
                title="Scroll to latest messages"
                aria-label="Scroll to latest messages"
              >
                ↓
              </button>
            )}

            <div className="composer-wrap">
              {pendingFile && (
                <div className="attachment-preview-bar">
                  {pendingFilePreview ? (
                    <img src={pendingFilePreview} alt={pendingFile.name} className="attachment-thumb" />
                  ) : (
                    <div className="icon-btn active" style={{ pointerEvents: 'none' }}>
                      <PaperclipIcon size={16} />
                    </div>
                  )}
                  <div className="attachment-meta">
                    <div className="attachment-name">{pendingFile.name}</div>
                    <div className="attachment-size">
                      {(pendingFile.size / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '6px 12px', fontSize: 12 }}
                    onClick={sendPendingFile}
                    disabled={uploadingFile}
                  >
                    {uploadingFile ? 'Uploading...' : 'Send File'}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={clearPendingFile}
                    disabled={uploadingFile}
                    aria-label="Remove attachment"
                  >
                    <XIcon size={15} />
                  </button>
                </div>
              )}
              {editingMsg && (
                <div className="reply-bar" style={{ borderLeftColor: 'var(--warning)' }}>
                  <div className="reply-bar-body">
                    <div className="reply-bar-sender" style={{ color: '#FCD34D' }}>
                      Editing message
                    </div>
                    <div className="reply-bar-text">{editingMsg.content}</div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => {
                      setEditingMsg(null)
                      setText('')
                    }}
                    aria-label="Cancel edit"
                  >
                    <XIcon size={15} />
                  </button>
                </div>
              )}
              {replyTo && (
                <div className="reply-bar">
                  <div className="reply-bar-body">
                    <div className="reply-bar-sender">
                      Replying to{' '}
                      {replyTo.sender_id === user?.id
                        ? 'yourself'
                        : userNames[replyTo.sender_id] || activeName}
                    </div>
                    <div className="reply-bar-text">{replyTo.content}</div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setReplyTo(null)}
                    aria-label="Cancel reply"
                  >
                    <XIcon size={15} />
                  </button>
                </div>
              )}
              <form className="composer" onSubmit={handleSend}>
                <AttachmentMenuButton
                  onPickFile={stageFile}
                  onShareLocation={handleShareLocation}
                  onShareContact={() => {
                    if (!activeConv || allUsers.length === 0) return
                    const list = allUsers.map((u, i) => `${i + 1}. ${u.full_name || u.username}`).join('\n')
                    const choice = window.prompt(`Select contact number to share:\n${list}`)
                    const idx = Number(choice) - 1
                    const selected = allUsers[idx]
                    if (!selected) return
                    const content = `👤 Contact: ${selected.full_name || selected.username} (@${selected.username})`
                    const key = genId()
                    setMessages((prev) => [
                      ...prev,
                      { id: key, sender_id: user.id, content, created_at: new Date().toISOString() },
                    ])
                    sendEvent('message.send', {
                      conversation_id: activeConv.id,
                      content,
                      idempotency_key: key,
                    })
                  }}
                  onCreatePoll={() => setShowPollModal(true)}
                />
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={text}
                  onChange={(e) => {
                    const val = e.target.value
                    setText(val)
                    if (activeConv?.id && !editingMsg) {
                      setDraftsByConv((prev) => ({ ...prev, [activeConv.id]: val }))
                    }
                    e.target.style.height = 'auto'
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`
                    sendEvent('user.typing', { conversation_id: activeConv.id })
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Write a message..."
                />
                <EmojiPickerButton onSelect={insertEmoji} />
                <StickerPickerButton onSelect={handleSendSticker} />
                <MemePickerButton onSelect={handleSendSticker} />
                <VoiceRecorderButton onRecorded={stageFile} />
                <button
                  type="submit"
                  className="composer-send"
                  disabled={!text.trim()}
                  title="Send message"
                  aria-label="Send message"
                >
                  <SendIcon size={17} />
                </button>
              </form>
            </div>
          </>
        ) : (
          <EmptyState
            icon={<PulseLogoIcon size={28} />}
            title="Welcome to PulseChat"
            description="Select a conversation from the sidebar or search for someone to start messaging in real time."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setShowGroupModal(true)}>
                <PlusIcon size={16} />
                <span>Create Group</span>
              </button>
            }
          />
        )}
      </main>

      {/* ================================================================
          RIGHT SIDEBAR — Collapsible Conversation Details
         ================================================================ */}
      {activeConv && detailsOpen && (
        <aside className="right-panel">
          <div className="right-panel-header">
            <h3>Details</h3>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setDetailsOpen(false)}
              aria-label="Close details"
            >
              <XIcon size={16} />
            </button>
          </div>

          <div className="details-hero">
            <Avatar
              userId={activeConv.type === 'group' ? activeConv.id : (activeConv.members || []).find((m) => m.user_id !== user?.id)?.user_id}
              name={activeName}
              size="xl"
            />
            <h4>{activeName}</h4>
            <p>{activeConv.type === 'group' ? 'Group conversation' : 'Direct message'}</p>
            {activeConv.type === 'group' && (
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <label className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 11.5, cursor: 'pointer' }}>
                  📷 Group Photo
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const reader = new FileReader()
                      reader.onload = () => {
                        const img = new Image()
                        img.onload = () => {
                          const size = 256
                          const canvas = document.createElement('canvas')
                          canvas.width = size
                          canvas.height = size
                          const ctx = canvas.getContext('2d')
                          const scale = Math.max(size / img.width, size / img.height)
                          ctx.drawImage(img, (size - img.width * scale) / 2, (size - img.height * scale) / 2, img.width * scale, img.height * scale)
                          const all = JSON.parse(localStorage.getItem('pulsechat_profile_extras') || '{}')
                          all[activeConv.id] = { ...(all[activeConv.id] || {}), avatarPhoto: canvas.toDataURL('image/jpeg', 0.8), avatarSticker: null }
                          localStorage.setItem('pulsechat_profile_extras', JSON.stringify(all))
                          setAvatarVersion((v) => v + 1)
                        }
                        img.src = reader.result
                      }
                      reader.readAsDataURL(file)
                      e.target.value = ''
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  onClick={() => {
                    const sticker = window.prompt('Pick a group sticker emoji:', '🚀')
                    if (!sticker || !sticker.trim()) return
                    const all = JSON.parse(localStorage.getItem('pulsechat_profile_extras') || '{}')
                    all[activeConv.id] = { ...(all[activeConv.id] || {}), avatarPhoto: null, avatarSticker: sticker.trim().slice(0, 4) }
                    localStorage.setItem('pulsechat_profile_extras', JSON.stringify(all))
                    setAvatarVersion((v) => v + 1)
                  }}
                >
                  😎 Sticker
                </button>
              </div>
            )}
          </div>

          <div className="details-section">
            <div className="details-section-title">Overview</div>
            <div className="details-stat-row">
              <span className="details-stat-label">Type</span>
              <span className="details-stat-value">{activeConv.type}</span>
            </div>
            <div className="details-stat-row">
              <span className="details-stat-label">Members</span>
              <span className="details-stat-value">{activeConv.members?.length || 0}</span>
            </div>
            <div className="details-stat-row">
              <span className="details-stat-label">Connection</span>
              <span className="details-stat-value" style={{ color: connected ? 'var(--success)' : 'var(--danger)' }}>
                {connected ? 'Live' : 'Offline'}
              </span>
            </div>
          </div>

          {activeConv.type === 'group' && (
            <div className="details-section">
              <div className="details-section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Members ({(activeConv.members || []).filter((m) => !m.left_at).length})</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                {(activeConv.members || [])
                  .filter((m) => !m.left_at)
                  .map((m) => {
                    const mName =
                      m.user_id === user?.id
                        ? user?.full_name || user?.username || 'You'
                        : userNames[m.user_id] || 'Member'
                    const onlineInfo = allUsers.find((u) => u.id === m.user_id)
                    const isMeAdmin = (activeConv.members || []).some(
                      (x) => x.user_id === user?.id && x.role === 'admin' && !x.left_at
                    )
                    return (
                      <div
                        key={m.user_id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-main)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                          <Avatar
                            userId={m.user_id}
                            name={mName}
                            size="sm"
                            status={
                              m.user_id === user?.id
                                ? connected
                                  ? 'online'
                                  : 'offline'
                                : onlineInfo
                                  ? onlineInfo.is_online
                                    ? 'online'
                                    : 'offline'
                                  : undefined
                            }
                          />
                          <span style={{ flex: 1, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {mName}
                          </span>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: 9999,
                              background: m.role === 'admin' ? 'var(--bg-active)' : 'var(--bg-secondary)',
                              color: m.role === 'admin' ? '#A5B4FC' : 'var(--text-muted)',
                              textTransform: 'capitalize',
                            }}
                          >
                            {m.role}
                          </span>
                        </div>
                        {isMeAdmin && m.user_id !== user?.id && (
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '3px 8px', fontSize: 11 }}
                              onClick={async () => {
                                const nextRole = m.role === 'admin' ? 'member' : 'admin'
                                try {
                                  await apiClient.patch(
                                    `/conversations/${activeConv.id}/members/${m.user_id}/role`,
                                    { role: nextRole }
                                  )
                                  const updated = await apiClient.get(`/conversations/${activeConv.id}`)
                                  if (updated.data?.data) setActiveConv(updated.data.data)
                                  loadConversations()
                                } catch {
                                  // ignore if forbidden
                                }
                              }}
                            >
                              {m.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: '3px 8px', fontSize: 11, color: '#FCA5A5' }}
                              onClick={async () => {
                                if (!window.confirm(`Remove ${mName} from group?`)) return
                                try {
                                  await apiClient.delete(
                                    `/conversations/${activeConv.id}/members/${m.user_id}`
                                  )
                                  const updated = await apiClient.get(`/conversations/${activeConv.id}`)
                                  if (updated.data?.data) setActiveConv(updated.data.data)
                                  loadConversations()
                                } catch {
                                  // ignore if forbidden
                                }
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
              </div>
              {allUsers.filter(
                (u) => !(activeConv.members || []).some((m) => m.user_id === u.id && !m.left_at)
              ).length > 0 && (
                  <select
                    className="form-input"
                    style={{ fontSize: 12, padding: '6px 8px' }}
                    defaultValue=""
                    onChange={async (e) => {
                      const uid = e.target.value
                      if (!uid) return
                      e.target.value = ''
                      try {
                        const res = await apiClient.post(`/conversations/${activeConv.id}/members`, {
                          user_ids: [uid],
                        })
                        if (res.data?.data) setActiveConv(res.data.data)
                        loadConversations()
                      } catch {
                        // non-admin or error
                      }
                    }}
                  >
                    <option value="">+ Add member...</option>
                    {allUsers
                      .filter(
                        (u) => !(activeConv.members || []).some((m) => m.user_id === u.id && !m.left_at)
                      )
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name || u.username}
                        </option>
                      ))}
                  </select>
                )}
            </div>
          )}

          <div className="details-section">
            <div className="details-section-title">
              Pinned Messages ({activePinnedMessages.length})
            </div>
            {activePinnedMessages.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                No pinned messages yet. Use ⋮ on a message to pin it.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {activePinnedMessages.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    className="reply-quote"
                    style={{ marginBottom: 0 }}
                    onClick={() => scrollToMessage(pm.id)}
                  >
                    <div className="reply-quote-sender">
                      {pm.sender_id === user?.id
                        ? 'You'
                        : userNames[pm.sender_id] || activeName}
                    </div>
                    <div className="reply-quote-text">{pm.content}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="details-section">
            <div className="details-section-title">Shared Gallery</div>
            <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
              {['media', 'files', 'links'].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`notif-tab ${galleryTab === t ? 'active' : ''}`}
                  style={{ flex: 1, padding: '4px 6px', fontSize: 11, textTransform: 'capitalize' }}
                  onClick={() => setGalleryTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {(() => {
              const token = encodeURIComponent(sessionStorage.getItem('access_token') || '')
              const mediaItems = []
              const fileItems = []
              const linkItems = []
              messages.forEach((m) => {
                if (m.is_deleted || typeof m.content !== 'string') return
                const att = parseAttachmentMessage(m.content)
                if (att) {
                  const mime = String(att.type || '').toLowerCase()
                  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(att.name)) {
                    mediaItems.push({ ...att, url: `/api/v1/attachments/${att.id}/download?token=${token}` })
                  } else {
                    fileItems.push({ ...att, url: `/api/v1/attachments/${att.id}/download?token=${token}` })
                  }
                  return
                }
                if (m.content.startsWith('__MEME__:')) {
                  try {
                    const meme = JSON.parse(m.content.slice(9))
                    mediaItems.push({ id: m.id, name: meme.label, url: meme.url, isMeme: true })
                  } catch {
                    // ignore
                  }
                  return
                }
                const urls = m.content.match(/https?:\/\/[^\s]+/g)
                if (urls) urls.forEach((u) => linkItems.push({ id: `${m.id}-${u}`, url: u }))
              })

              if (galleryTab === 'media') {
                if (mediaItems.length === 0) {
                  return <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No shared images yet.</div>
                }
                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                    {mediaItems.map((it) => (
                      <img
                        key={it.id}
                        src={it.url}
                        alt={it.name}
                        onClick={() => !it.isMeme && setViewerAtt(it)}
                        style={{
                          width: '100%',
                          height: 60,
                          objectFit: 'cover',
                          borderRadius: 6,
                          cursor: it.isMeme ? 'default' : 'pointer',
                        }}
                      />
                    ))}
                  </div>
                )
              }

              if (galleryTab === 'files') {
                if (fileItems.length === 0) {
                  return <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No shared files yet.</div>
                }
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {fileItems.map((f) => (
                      <a
                        key={f.id}
                        href={f.url}
                        download={f.name}
                        style={{
                          fontSize: 12,
                          color: 'var(--text-primary)',
                          padding: '5px 8px',
                          borderRadius: 6,
                          background: 'var(--bg-main)',
                          border: '1px solid var(--border-subtle)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        📄 {f.name}
                      </a>
                    ))}
                  </div>
                )
              }

              if (linkItems.length === 0) {
                return <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No shared links yet.</div>
              }
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {linkItems.map((l) => (
                    <a
                      key={l.id}
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: 11.5,
                        color: '#6366F1',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      🔗 {l.url}
                    </a>
                  ))}
                </div>
              )
            })()}
          </div>

          <div className="details-section">
            <div className="details-section-title">Quick Actions</div>
            <button
              type="button"
              className="nav-item"
              onClick={() => setShowAppearanceModal(true)}
            >
              <SunIcon size={15} />
              <span>Chat Wallpaper &amp; Colors</span>
            </button>
            <button
              type="button"
              className="nav-item"
              onClick={() => setShowMsgSearch(true)}
            >
              <SearchIcon size={15} />
              <span>Search in conversation</span>
            </button>
            <button
              type="button"
              className="nav-item"
              onClick={() => toggleArchiveConv(activeConv.id)}
            >
              <PinIcon size={15} />
              <span>
                {archivedIds.includes(activeConv.id) ? 'Unarchive conversation' : 'Archive conversation'}
              </span>
            </button>
            {activeConv.type === 'group' && (
              <button
                type="button"
                className="nav-item"
                onClick={() => {
                  const link = `${window.location.origin}/?join=${activeConv.id}`
                  navigator.clipboard?.writeText(link).catch(() => { })
                  setToast({
                    id: genId(),
                    senderName: 'Invite Link Copied',
                    content: link,
                    conversationId: activeConv.id,
                  })
                  setTimeout(() => setToast(null), 4000)
                }}
              >
                <PlusIcon size={15} />
                <span>Copy invite link</span>
              </button>
            )}
            {activeConv.type === 'group' && (
              <button
                type="button"
                className="nav-item"
                onClick={async () => {
                  const nextName = window.prompt('Enter new group name:', activeName)
                  if (!nextName || !nextName.trim() || nextName.trim() === activeName) return
                  try {
                    const res = await apiClient.patch(`/conversations/${activeConv.id}`, {
                      name: nextName.trim(),
                    })
                    if (res.data?.data) setActiveConv(res.data.data)
                    loadConversations()
                  } catch {
                    // non-admin or error
                  }
                }}
              >
                <EditIcon size={15} />
                <span>Rename group</span>
              </button>
            )}
            {activeConv.type === 'group' && (
              <button
                type="button"
                className="nav-item"
                style={{ color: '#FCA5A5' }}
                onClick={async () => {
                  if (!window.confirm(`Leave group "${activeName}"?`)) return
                  try {
                    await apiClient.delete(`/conversations/${activeConv.id}/members/${user?.id}`)
                    setActiveConv(null)
                    loadConversations()
                  } catch {
                    // ignore if last admin or forbidden
                  }
                }}
              >
                <LogOutIcon size={15} />
                <span>Leave group</span>
              </button>
            )}
          </div>
        </aside>
      )}

      {showLocationModal && (
        <LocationPickerModal
          onSend={sendPickedLocation}
          onClose={() => setShowLocationModal(false)}
        />
      )}

      {forwardingMsg && (
        <div className="modal-overlay" onClick={() => setForwardingMsg(null)}>
          <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Forward Message</h3>
              <button type="button" className="icon-btn" onClick={() => setForwardingMsg(null)}>
                <XIcon size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ maxHeight: 320, overflowY: 'auto', gap: 6 }}>
              {conversations.map((c) => {
                const cName = getConvName(c)
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="conv-item"
                    style={{ width: '100%', textAlign: 'left', background: 'var(--bg-main)', border: '1px solid var(--border-subtle)' }}
                    onClick={() => {
                      const key = genId()
                      sendEvent('message.send', {
                        conversation_id: c.id,
                        content: forwardingMsg.content,
                        idempotency_key: key,
                      })
                      if (c.id === activeConv?.id) {
                        setMessages((prev) => [
                          ...prev,
                          {
                            id: key,
                            sender_id: user.id,
                            content: forwardingMsg.content,
                            created_at: new Date().toISOString(),
                          },
                        ])
                      }
                      setForwardingMsg(null)
                      setToast({
                        id: key,
                        senderName: 'Forwarded',
                        content: `Sent to ${cName}`,
                        conversationId: c.id,
                      })
                      setTimeout(() => setToast(null), 3000)
                    }}
                  >
                    <Avatar userId={c.type === 'group' ? c.id : undefined} name={cName} size="sm" />
                    <span style={{ flex: 1, fontWeight: 500, fontSize: 13 }}>{cName}</span>
                    <span style={{ fontSize: 11, color: 'var(--accent-primary)' }}>Send →</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {activeCall && (
        <CallModal
          peerId={activeCall.peerId}
          peerName={activeCall.peerName}
          mode={activeCall.mode}
          direction={activeCall.direction}
          incomingOffer={activeCall.incomingOffer}
          sendEvent={sendEvent}
          subscribe={subscribe}
          onClose={() => setActiveCall(null)}
        />
      )}

      {showPollModal && (
        <CreatePollModal
          onClose={() => setShowPollModal(false)}
          onCreate={handleCreatePoll}
        />
      )}

      {viewerAtt && (
        <ImageViewerModal att={viewerAtt} onClose={() => setViewerAtt(null)} />
      )}

      {showProfileModal && (
        <ProfileModal
          user={user}
          connected={connected}
          onClose={() => setShowProfileModal(false)}
          onSaved={() => {
            window.location.reload()
          }}
        />
      )}

      {showAppearanceModal && (
        <AppearanceModal
          prefs={appearance}
          onChange={setAppearance}
          onReset={() => setAppearance({ accent: 'midnight', wallpaper: 'default', fontSize: 'md' })}
          onClose={() => setShowAppearanceModal(false)}
        />
      )}

      {infoModalOpen && (
        <MessageInfoModal
          info={infoData}
          loading={infoLoading}
          error={infoError}
          onClose={() => {
            setInfoModalOpen(false)
            setInfoMessageId(null)
          }}
        />
      )}

      {showGroupModal && (
        <CreateGroupModal
          onClose={() => setShowGroupModal(false)}
          onCreate={createGroup}
          users={allUsers}
        />
      )}

      {toast && (
        <div
          onClick={() => {
            const target = conversations.find((c) => c.id === toast.conversationId)
            if (target) {
              setActiveConv(target)
              setUnreadCounts((prev) => ({ ...prev, [target.id]: 0 }))
            }
            setToast(null)
          }}
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 999,
            maxWidth: 320,
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-card)',
            border: '1px solid var(--accent-primary)',
            boxShadow: 'var(--shadow-lg)',
            cursor: 'pointer',
            animation: 'fadeIn 180ms ease',
          }}
        >
          <div style={{ fontSize: 12, color: '#A5B4FC', fontWeight: 600, marginBottom: 2 }}>
            New message from {toast.senderName}
          </div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {toast.content}
          </div>
        </div>
      )}
    </div>
  )
}
