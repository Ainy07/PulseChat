import { useEffect, useRef, useState } from 'react'
import data from '@emoji-mart/data'
import Picker from '@emoji-mart/react'
import { SmileIcon } from '../common/Icons'

export default function EmojiPickerButton({ onSelect }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const handleEmojiSelect = (emoji) => {
    if (emoji?.native) {
      onSelect(emoji.native)
    }
  }

  return (
    <div className="emoji-picker-anchor" ref={containerRef}>
      {open && (
        <div className="emoji-picker-popover" role="dialog" aria-label="Emoji picker">
          <Picker
            data={data}
            theme="dark"
            previewPosition="none"
            skinTonePosition="none"
            searchPosition="sticky"
            perLine={8}
            maxFrequentRows={2}
            onEmojiSelect={handleEmojiSelect}
          />
        </div>
      )}
      <button
        type="button"
        className={`icon-btn ${open ? 'active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        title="Add emoji"
        aria-label="Add emoji"
        aria-expanded={open}
      >
        <SmileIcon size={18} />
      </button>
    </div>
  )
}
