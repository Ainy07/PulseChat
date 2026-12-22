import { useEffect, useRef, useState } from 'react'

const STICKER_PACKS = [
  {
    name: 'Reactions',
    items: [
      { id: 'wave', emoji: '👋', label: 'Hey!' },
      { id: 'party', emoji: '🎉', label: 'Awesome!' },
      { id: 'fire', emoji: '🔥', label: 'Lit!' },
      { id: 'heart', emoji: '❤️', label: 'Love it' },
      { id: 'clap', emoji: '👏', label: 'Well done' },
      { id: 'rocket', emoji: '🚀', label: 'Ship it!' },
      { id: 'thumbs', emoji: '👍', label: 'Sounds good' },
      { id: 'thumbsdown', emoji: '👎', label: 'Nope' },
      { id: 'hundred', emoji: '💯', label: '100%' },
      { id: 'salute', emoji: '🫡', label: 'Respect' },
      { id: 'pray', emoji: '🙏', label: 'Please' },
    ],
  },
  {
    name: 'Moods',
    items: [
      { id: 'laugh', emoji: '😂', label: 'LOL' },
      { id: 'cool', emoji: '😎', label: 'Cool' },
      { id: 'mindblown', emoji: '🤯', label: 'Whoa!' },
      { id: 'think', emoji: '🤔', label: 'Thinking' },
      { id: 'sleep', emoji: '😴', label: 'Tired' },
      { id: 'star', emoji: '🤩', label: 'Amazing!' },
      { id: 'ok', emoji: '👌', label: 'Perfect' },
      { id: 'angry', emoji: '😡', label: 'Angry' },
      { id: 'sad', emoji: '😢', label: 'Sad' },
      { id: 'shock', emoji: '😱', label: 'Shocked' },
      { id: 'wink', emoji: '😉', label: 'Wink' },
    ],
  },
  {
    name: 'Memes',
    items: [
      { id: 'rofl', emoji: '🤣', label: 'Ded haha' },
      { id: 'clown', emoji: '🤡', label: 'Oops me' },
      { id: 'sus', emoji: '🤨', label: 'Sus...' },
      { id: 'drama', emoji: '🍿', label: 'Drama' },
      { id: 'cry', emoji: '😭', label: 'Why me' },
      { id: 'eyes', emoji: '👀', label: 'Spill tea' },
      { id: 'skull', emoji: '💀', label: 'Dead' },
      { id: 'shrug', emoji: '🤷', label: 'Idk man' },
      { id: 'facepalm', emoji: '🤦', label: 'Facepalm' },
      { id: 'nerd', emoji: '🤓', label: 'Actually...' },
      { id: 'cap', emoji: '🧢', label: 'No cap' },
    ],
  },
  {
    name: 'Love',
    items: [
      { id: 'love2', emoji: '🥰', label: 'So sweet' },
      { id: 'kiss', emoji: '😘', label: 'Kiss' },
      { id: 'sparkleheart', emoji: '💖', label: 'Sparkle' },
      { id: 'hearteyes', emoji: '😍', label: 'Adore' },
      { id: 'hug', emoji: '🤗', label: 'Big hug' },
      { id: 'rose', emoji: '🌹', label: 'For you' },
      { id: 'ring', emoji: '💍', label: 'Forever' },
      { id: 'blush', emoji: '😊', label: 'Shy' },
      { id: 'plead', emoji: '🥺', label: 'Pls?' },
      { id: 'heartbeat', emoji: '💓', label: 'Dhak dhak' },
      { id: 'couple', emoji: '💕', label: 'Besties' },
    ],
  },
  {
    name: 'Animals',
    items: [
      { id: 'doge', emoji: '🐶', label: 'Such wow' },
      { id: 'cat', emoji: '🐱', label: 'Meow' },
      { id: 'fox', emoji: '🦊', label: 'Clever' },
      { id: 'panda', emoji: '🐼', label: 'Cute' },
      { id: 'lion', emoji: '🦁', label: 'Boss' },
      { id: 'monkey', emoji: '🙈', label: 'Oops' },
      { id: 'unicorn', emoji: '🦄', label: 'Magic' },
      { id: 'butterfly', emoji: '🦋', label: 'Pretty' },
      { id: 'owl', emoji: '🦉', label: 'Night owl' },
      { id: 'frog', emoji: '🐸', label: 'Chilling' },
      { id: 'penguin', emoji: '🐧', label: 'Cool dude' },
    ],
  },
  {
    name: 'Food',
    items: [
      { id: 'chai', emoji: '🍵', label: 'Chai time' },
      { id: 'coffee', emoji: '☕', label: 'Coffee' },
      { id: 'pizza', emoji: '🍕', label: 'Pizza?' },
      { id: 'burger', emoji: '🍔', label: 'Hungry' },
      { id: 'fries', emoji: '🍟', label: 'Snacks' },
      { id: 'icecream', emoji: '🍦', label: 'Treat!' },
      { id: 'cake', emoji: '🎂', label: 'Birthday' },
      { id: 'chocolate', emoji: '🍫', label: 'Sweet' },
      { id: 'biryani', emoji: '🍛', label: 'Biryani' },
      { id: 'donut', emoji: '🍩', label: 'Yummy' },
      { id: 'mango', emoji: '🥭', label: 'Fresh' },
    ],
  },
  {
    name: 'Work',
    items: [
      { id: 'laptop', emoji: '💻', label: 'Coding...' },
      { id: 'bug', emoji: '🐛', label: 'Bug found' },
      { id: 'fix', emoji: '🔧', label: 'Fixed it!' },
      { id: 'meeting', emoji: '📅', label: 'In meeting' },
      { id: 'deploy', emoji: '🚢', label: 'Deployed!' },
      { id: 'brb', emoji: '⏳', label: 'BRB' },
      { id: 'done', emoji: '✅', label: 'All done' },
      { id: 'stress', emoji: '😵', label: 'Too much' },
      { id: 'idea', emoji: '💡', label: 'Idea!' },
      { id: 'chart', emoji: '📈', label: 'Growing' },
      { id: 'trophy', emoji: '🏆', label: 'Winner' },
    ],
  },
  {
    name: 'Party',
    items: [
      { id: 'music', emoji: '🎧', label: 'Vibing' },
      { id: 'gaming', emoji: '🎮', label: 'Game on' },
      { id: 'gift', emoji: '🎁', label: 'Surprise!' },
      { id: 'balloon', emoji: '🎈', label: 'Celebrate' },
      { id: 'crown', emoji: '👑', label: 'King/Queen' },
      { id: 'sparkle', emoji: '✨', label: 'Magic' },
      { id: 'guitar', emoji: '🎸', label: 'Rock on' },
      { id: 'camera', emoji: '📸', label: 'Click!' },
      { id: 'movie', emoji: '🎬', label: 'Movie time' },
      { id: 'diya', emoji: '🪔', label: 'Festive' },
      { id: 'confetti', emoji: '🎊', label: 'Hurray!' },
    ],
  },
  {
    name: 'Sports',
    items: [
      { id: 'cricket', emoji: '🏏', label: 'Cricket!' },
      { id: 'football', emoji: '⚽', label: 'Goal!' },
      { id: 'bball', emoji: '🏀', label: 'Slam dunk' },
      { id: 'medal', emoji: '🥇', label: 'First!' },
      { id: 'muscle', emoji: '💪', label: 'Strong' },
      { id: 'run', emoji: '🏃', label: 'On my way' },
      { id: 'bike', emoji: '🏍️', label: 'Ride' },
      { id: 'target', emoji: '🎯', label: 'Bullseye' },
      { id: 'chess', emoji: '♟️', label: 'Checkmate' },
      { id: 'swim', emoji: '🏊', label: 'Chill' },
      { id: 'yoga', emoji: '🧘', label: 'Peace' },
    ],
  },
  {
    name: 'Greetings',
    items: [
      { id: 'sun', emoji: '☀️', label: 'Good morning' },
      { id: 'moon', emoji: '🌙', label: 'Good night' },
      { id: 'rainbow', emoji: '🌈', label: 'Nice day' },
      { id: 'plane', emoji: '✈️', label: 'Travelling' },
      { id: 'car', emoji: '🚗', label: 'Coming' },
      { id: 'home', emoji: '🏠', label: 'Home safe' },
      { id: 'umbrella', emoji: '☔', label: 'Rainy' },
      { id: 'snow', emoji: '❄️', label: 'Cold!' },
      { id: 'clock', emoji: '⏰', label: 'Wake up' },
      { id: 'call', emoji: '📞', label: 'Call me' },
      { id: 'bye', emoji: '🫶', label: 'Take care' },
    ],
  },
]

const TOTAL_STICKERS = STICKER_PACKS.reduce((sum, p) => sum + p.items.length, 0)

export default function StickerPickerButton({ onSelect }) {
  const [open, setOpen] = useState(false)
  const [activePack, setActivePack] = useState(0)
  const [query, setQuery] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open])

  const q = query.trim().toLowerCase()
  const currentItems = q
    ? STICKER_PACKS.flatMap((p) => p.items).filter((item) =>
        item.label.toLowerCase().includes(q)
      )
    : STICKER_PACKS[activePack].items

  return (
    <div className="emoji-picker-anchor" ref={ref}>
      {open && (
        <div className="sticker-popover" role="dialog" aria-label="Sticker picker" style={{ width: 350 }}>
          <div className="sticker-header">
            <input
              type="text"
              className="form-input"
              style={{ padding: '6px 10px', fontSize: 12.5 }}
              placeholder={`Search ${TOTAL_STICKERS} stickers...`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {!q && (
              <div className="sticker-tabs" style={{ overflowX: 'auto' }}>
                {STICKER_PACKS.map((pack, idx) => (
                  <button
                    key={pack.name}
                    type="button"
                    className={`notif-tab ${activePack === idx ? 'active' : ''}`}
                    style={{ padding: '4px 8px', fontSize: 11, whiteSpace: 'nowrap' }}
                    onClick={() => setActivePack(idx)}
                  >
                    {pack.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="sticker-grid">
            {currentItems.map((s) => (
              <button
                key={s.id}
                type="button"
                className="sticker-tile"
                onClick={() => {
                  onSelect(`__STK__:${JSON.stringify({ emoji: s.emoji, label: s.label })}`)
                  setOpen(false)
                }}
                title={s.label}
              >
                <span className="sticker-emoji">{s.emoji}</span>
                <span className="sticker-label">{s.label}</span>
              </button>
            ))}
          </div>
          <div className="sticker-footer">
            {TOTAL_STICKERS} animated stickers across {STICKER_PACKS.length} packs
          </div>
        </div>
      )}
      <button
        type="button"
        className={`icon-btn ${open ? 'active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        title={`Send animated sticker (${TOTAL_STICKERS})`}
        aria-label="Send sticker"
      >
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.02em' }}>STK</span>
      </button>
    </div>
  )
}
