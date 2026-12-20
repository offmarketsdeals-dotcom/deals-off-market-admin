import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Modal } from './ui'
import config from '../api/config'
import { formatPhone } from '../utils/phone'

// Send one text to one person through the system (GoHighLevel). The server waits for the
// provider's real answer, so a rejected text is shown as failed with the reason, never as sent.
export default function SendSmsModal({ user, onClose, onToast }) {
  const qc = useQueryClient()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { if (user) { setMessage(''); setErr('') } }, [user])
  if (!user) return null

  const send = async () => {
    setErr('')
    if (!user.phone) return setErr('This person has no phone number on file.')
    if (!message.trim()) return setErr('Write a message first.')
    setBusy(true)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${config.baseurl}/admin/buyboxes/sms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ userIds: [user.id], message: message.trim(), anyUser: true }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || json.success === false) throw new Error(json.message || 'Could not send the text')
      const d = json.data || {}
      if (!d.sent) {
        const why = d.failed && d.failed[0] && d.failed[0].reason
        throw new Error(why || (d.eligible === 0 ? 'This account is suspended or paused, so it cannot be texted.' : 'The text was not sent.'))
      }
      qc.invalidateQueries({ queryKey: ['admin', 'smsLogs'] })
      qc.invalidateQueries({ queryKey: ['admin', 'smsStats'] })
      onToast?.(`Text sent to ${user.name || formatPhone(user.phone)}`)
      onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} width={520} title="Send SMS"
      subtitle={`To ${user.name || 'this user'} · ${formatPhone(user.phone) || 'no phone on file'}`}
      footer={(
        <>
          {err && <span style={{ marginRight: 'auto', color: '#B91C1C', fontSize: 13, fontWeight: 600, maxWidth: 300 }}>{err}</span>}
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="um-btn primary" onClick={send} disabled={busy || !user.phone}>{busy ? 'Sending…' : 'Send text'}</button>
        </>
      )}>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 700 }}>
        Message
        <textarea rows={5} maxLength={480} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus
          placeholder="Type your text message…"
          style={{ padding: '10px 12px', border: '1px solid #E1E4EA', borderRadius: 10, font: 'inherit', fontSize: 14, fontWeight: 400, resize: 'vertical' }} />
        <span style={{ fontWeight: 500, fontSize: 12, color: '#6B7280' }}>{message.length}/480 · Sent through GoHighLevel. The result is checked before this closes.</span>
      </label>
    </Modal>
  )
}
