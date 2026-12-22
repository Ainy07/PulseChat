import { useEffect, useRef, useState } from 'react'
import { MicIcon, XIcon } from '../common/Icons'

function formatDuration(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0')
  const s = String(seconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

export default function VoiceRecorderButton({ onRecorded }) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const cancelledRef = useRef(false)

  const cleanup = () => {
    clearInterval(timerRef.current)
    timerRef.current = null
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    mediaRecorderRef.current = null
    setRecording(false)
    setSeconds(0)
  }

  useEffect(() => () => cleanup(), [])

  const startRecording = async () => {
    setError('')
    cancelledRef.current = false
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      const recorder = new MediaRecorder(stream)
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = () => {
        const shouldSend = !cancelledRef.current && chunksRef.current.length > 0
        const blob = shouldSend
          ? new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
          : null
        cleanup()
        if (blob) {
          const ext = blob.type.includes('ogg') ? 'ogg' : 'webm'
          const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: blob.type })
          onRecorded(file)
        }
      }

      recorder.start()
      setRecording(true)
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000)
    } catch {
      setError('Microphone permission denied.')
      cleanup()
    }
  }

  const stopRecording = () => {
    cancelledRef.current = false
    mediaRecorderRef.current?.stop()
  }

  const cancelRecording = () => {
    cancelledRef.current = true
    mediaRecorderRef.current?.stop()
  }

  if (recording) {
    return (
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          borderRadius: 'var(--radius-full)',
          background: 'rgba(239, 68, 68, 0.14)',
          border: '1px solid rgba(239, 68, 68, 0.35)',
          fontSize: 12,
          color: '#FCA5A5',
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '9999px',
            background: 'var(--danger)',
            animation: 'pulseDot 1.2s infinite ease-in-out',
          }}
        />
        <span>{formatDuration(seconds)}</span>
        <button
          type="button"
          className="btn btn-primary"
          style={{ padding: '3px 8px', fontSize: 11 }}
          onClick={stopRecording}
        >
          Stop
        </button>
        <button
          type="button"
          className="icon-btn"
          style={{ width: 22, height: 22 }}
          onClick={cancelRecording}
          title="Cancel recording"
          aria-label="Cancel recording"
        >
          <XIcon size={13} />
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      className="icon-btn"
      onClick={startRecording}
      title={error || 'Record voice message'}
      aria-label="Record voice message"
      style={error ? { color: 'var(--danger)' } : undefined}
    >
      <MicIcon size={18} />
    </button>
  )
}
