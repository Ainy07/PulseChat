import { useEffect, useRef, useState } from 'react'
import Avatar from '../common/Avatar'
import { MicIcon, PhoneIcon, XIcon } from '../common/Icons'

const RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
}

function formatCallTime(secs) {
  const m = String(Math.floor(secs / 60)).padStart(2, '0')
  const s = String(secs % 60).padStart(2, '0')
  return `${m}:${s}`
}

export default function CallModal({
  peerId,
  peerName,
  mode, // 'audio' | 'video'
  direction, // 'outgoing' | 'incoming'
  incomingOffer,
  sendEvent,
  subscribe,
  onClose,
}) {
  const [status, setStatus] = useState(direction === 'outgoing' ? 'Calling...' : 'Incoming call...')
  const [accepted, setAccepted] = useState(direction === 'outgoing')
  const [muted, setMuted] = useState(false)
  const [camOff, setCamOff] = useState(mode === 'audio')
  const [sharing, setSharing] = useState(false)
  const [seconds, setSeconds] = useState(0)

  const pcRef = useRef(null)
  const localStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)
  const timerRef = useRef(null)
  const pendingIceRef = useRef([])

  const cleanup = () => {
    clearInterval(timerRef.current)
    localStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
    pcRef.current?.close()
    pcRef.current = null
  }

  const endCall = (notify = true) => {
    if (notify && peerId) {
      sendEvent('call.end', { target_user_id: peerId })
    }
    cleanup()
    onClose()
  }

  const setupPeerConnection = () => {
    const pc = new RTCPeerConnection(RTC_CONFIG)
    pcRef.current = pc

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        sendEvent('call.ice', { target_user_id: peerId, candidate: e.candidate })
      }
    }

    pc.ontrack = (e) => {
      if (remoteVideoRef.current && e.streams[0]) {
        remoteVideoRef.current.srcObject = e.streams[0]
      }
      setStatus('Connected')
      if (!timerRef.current) {
        timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000)
      }
    }

    return pc
  }

  const startLocalMedia = async (withVideo) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: withVideo,
    })
    localStreamRef.current = stream
    if (localVideoRef.current) localVideoRef.current.srcObject = stream
    return stream
  }

  const flushPendingIce = async (pc) => {
    for (const c of pendingIceRef.current) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c))
      } catch {
        // ignore invalid candidate
      }
    }
    pendingIceRef.current = []
  }

  useEffect(() => {
    const unsub = subscribe(async (evt) => {
      if (evt.data?.from_user_id !== peerId) return
      if (evt.event === 'call.answer' && pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(evt.data.sdp))
        await flushPendingIce(pcRef.current)
        setStatus('Connected')
      } else if (evt.event === 'call.ice') {
        if (pcRef.current?.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(evt.data.candidate))
          } catch {
            // ignore
          }
        } else {
          pendingIceRef.current.push(evt.data.candidate)
        }
      } else if (evt.event === 'call.end' || evt.event === 'call.reject') {
        endCall(false)
      }
    })
    return () => unsub()
  }, [peerId, subscribe])

  useEffect(() => {
    if (direction !== 'outgoing') return
    let active = true
    ;(async () => {
      try {
        const pc = setupPeerConnection()
        const stream = await startLocalMedia(mode === 'video')
        if (!active) return
        stream.getTracks().forEach((t) => pc.addTrack(t, stream))
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        sendEvent('call.offer', {
          target_user_id: peerId,
          sdp: offer,
          mode,
        })
      } catch {
        setStatus('Camera/Mic permission denied')
      }
    })()
    return () => {
      active = false
      cleanup()
    }
  }, [direction, mode, peerId])

  const acceptIncoming = async () => {
    try {
      setAccepted(true)
      setStatus('Connecting...')
      const pc = setupPeerConnection()
      const stream = await startLocalMedia(mode === 'video')
      stream.getTracks().forEach((t) => pc.addTrack(t, stream))
      await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer))
      await flushPendingIce(pc)
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      sendEvent('call.answer', { target_user_id: peerId, sdp: answer })
    } catch {
      setStatus('Camera/Mic permission denied')
    }
  }

  const toggleMute = () => {
    const tracks = localStreamRef.current?.getAudioTracks() || []
    tracks.forEach((t) => {
      t.enabled = !t.enabled
    })
    setMuted((m) => !m)
  }

  const toggleCamera = () => {
    const tracks = localStreamRef.current?.getVideoTracks() || []
    tracks.forEach((t) => {
      t.enabled = !t.enabled
    })
    setCamOff((c) => !c)
  }

  const toggleScreenShare = async () => {
    const pc = pcRef.current
    if (!pc) return
    if (sharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop())
      const camTrack = localStreamRef.current?.getVideoTracks()[0]
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video')
      if (sender && camTrack) await sender.replaceTrack(camTrack)
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current
      }
      setSharing(false)
      return
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true })
      screenStreamRef.current = display
      const screenTrack = display.getVideoTracks()[0]
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video')
      if (sender) {
        await sender.replaceTrack(screenTrack)
      } else {
        pc.addTrack(screenTrack, display)
      }
      if (localVideoRef.current) localVideoRef.current.srcObject = display
      screenTrack.onended = () => setSharing(false)
      setSharing(true)
    } catch {
      // cancelled
    }
  }

  return (
    <div className="modal-overlay" style={{ zIndex: 2100 }}>
      <div
        className="modal-card"
        style={{ maxWidth: mode === 'video' ? 680 : 400, background: '#0B1020', color: '#F8FAFC' }}
      >
        <div className="modal-header" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Avatar userId={peerId} name={peerName} size="sm" status="online" />
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 600 }}>{peerName}</div>
              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>
                {status === 'Connected' ? `Connected • ${formatCallTime(seconds)}` : status}
              </div>
            </div>
          </div>
          <button type="button" className="icon-btn" style={{ color: '#fff' }} onClick={() => endCall(true)}>
            <XIcon size={16} />
          </button>
        </div>

        <div
          style={{
            position: 'relative',
            minHeight: mode === 'video' ? 320 : 180,
            background: '#050814',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            style={{
              width: '100%',
              maxHeight: 380,
              objectFit: 'cover',
              display: mode === 'video' || sharing ? 'block' : 'none',
            }}
          />
          {mode !== 'video' && !sharing && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <Avatar userId={peerId} name={peerName} size="xl" status="online" />
              <div style={{ fontSize: 13, color: '#94A3B8' }}>{status}</div>
            </div>
          )}
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            style={{
              position: 'absolute',
              right: 12,
              bottom: 12,
              width: 120,
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.25)',
              display: (mode === 'video' || sharing) && accepted ? 'block' : 'none',
            }}
          />
        </div>

        <div
          className="modal-footer"
          style={{
            justifyContent: 'center',
            gap: 12,
            background: '#0F172A',
            borderColor: 'rgba(255,255,255,0.1)',
          }}
        >
          {direction === 'incoming' && !accepted ? (
            <>
              <button
                type="button"
                className="btn"
                style={{ background: '#22C55E', color: '#fff' }}
                onClick={acceptIncoming}
              >
                <PhoneIcon size={15} />
                <span>Accept</span>
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#EF4444', color: '#fff' }}
                onClick={() => {
                  sendEvent('call.reject', { target_user_id: peerId })
                  endCall(false)
                }}
              >
                Decline
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`btn ${muted ? 'btn-primary' : 'btn-secondary'}`}
                onClick={toggleMute}
              >
                <MicIcon size={15} />
                <span>{muted ? 'Unmute' : 'Mute'}</span>
              </button>
              {mode === 'video' && (
                <button
                  type="button"
                  className={`btn ${camOff ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={toggleCamera}
                >
                  {camOff ? 'Cam On' : 'Cam Off'}
                </button>
              )}
              <button
                type="button"
                className={`btn ${sharing ? 'btn-primary' : 'btn-secondary'}`}
                onClick={toggleScreenShare}
              >
                {sharing ? 'Stop Share' : 'Share Screen'}
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#EF4444', color: '#fff' }}
                onClick={() => endCall(true)}
              >
                End Call
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
