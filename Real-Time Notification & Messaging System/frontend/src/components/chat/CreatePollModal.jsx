import { useState } from 'react'
import { PlusIcon, XIcon } from '../common/Icons'

export default function CreatePollModal({ onClose, onCreate }) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [error, setError] = useState('')

  const updateOption = (idx, value) => {
    setOptions((prev) => prev.map((o, i) => (i === idx ? value : o)))
  }

  const addOption = () => {
    if (options.length >= 6) return
    setOptions((prev) => [...prev, ''])
  }

  const removeOption = (idx) => {
    if (options.length <= 2) return
    setOptions((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const cleanQ = question.trim()
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean)
    if (!cleanQ) {
      setError('Please enter a poll question.')
      return
    }
    if (cleanOpts.length < 2) {
      setError('Please enter at least 2 options.')
      return
    }
    onCreate({ question: cleanQ, options: cleanOpts })
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Create Poll</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="error-banner" style={{ marginBottom: 0 }}>{error}</div>}
            <div>
              <label className="form-label">Question</label>
              <input
                className="form-input"
                placeholder="Ask a question..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                autoFocus
                required
              />
            </div>
            <div>
              <label className="form-label">Options</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {options.map((opt, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="form-input"
                      placeholder={`Option ${idx + 1}`}
                      value={opt}
                      onChange={(e) => updateOption(idx, e.target.value)}
                    />
                    {options.length > 2 && (
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => removeOption(idx)}
                        aria-label="Remove option"
                      >
                        <XIcon size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {options.length < 6 && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ marginTop: 8, padding: '6px 10px', fontSize: 12.5 }}
                  onClick={addOption}
                >
                  <PlusIcon size={14} />
                  <span>Add Option</span>
                </button>
              )}
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Send Poll
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
