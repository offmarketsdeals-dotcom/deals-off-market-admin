import { useEffect, useRef, useState } from 'react'
import config from '../api/config'

// Shared helpers for the Email Activity and Campaigns pages.

export const apiFetch = async (path, { method = 'GET', body } = {}) => {
  const token = localStorage.getItem('token')
  const res = await fetch(`${config.baseurl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.success === false) throw new Error(json.message || `Request failed (${res.status})`)
  return json
}

export const qs = (obj) => {
  const p = new URLSearchParams()
  Object.entries(obj).forEach(([k, v]) => { if (v !== '' && v != null && v !== 'all') p.set(k, v) })
  const s = p.toString()
  return s ? `?${s}` : ''
}

// CSV export is a real download from the server (the same filters as the table).
export const downloadCsv = async (path, fallbackName) => {
  const token = localStorage.getItem('token')
  const res = await fetch(`${config.baseurl}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) {
    const j = await res.json().catch(() => ({}))
    throw new Error(j.message || 'Export failed')
  }
  const blob = await res.blob()
  const cd = res.headers.get('Content-Disposition') || ''
  const name = (cd.match(/filename="([^"]+)"/) || [])[1] || fallbackName
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const useDebounced = (value, ms = 350) => {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

export const useToast = () => {
  const [msg, setMsg] = useState('')
  const t = useRef(null)
  const show = (m) => {
    setMsg(m)
    clearTimeout(t.current)
    t.current = setTimeout(() => setMsg(''), 3200)
  }
  useEffect(() => () => clearTimeout(t.current), [])
  return [msg, show]
}

const ICONS = {
  search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  more: <><circle cx="12" cy="5" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="12" cy="19" r="1.4" /></>,
  refresh: <><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></>,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></>,
  send: <><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></>,
  check: <polyline points="20 6 9 17 4 12" />,
  mailopen: <><path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6z" /><path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10" /></>,
  alert: <><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  trash: <><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
  megaphone: <><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 6a9 9 0 0 1 0 12" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  click: <><path d="m9 9 5 12 1.8-5.2L21 14z" /><path d="M7.2 2.2 8 5.1M5.1 8l-2.9-.8M14 4.1 12 6M6 12l-1.9 2" /></>,
  chevL: <polyline points="15 18 9 12 15 6" />,
  chevR: <polyline points="9 18 15 12 9 6" />,
  x: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
  sms: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />,
  ban: <><circle cx="12" cy="12" r="10" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" /></>,
  target: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  filter: <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />,
  reply: <><polyline points="9 17 4 12 9 7" /><path d="M20 18v-2a4 4 0 0 0-4-4H4" /></>,
  chevD: <polyline points="6 9 12 15 18 9" />,
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
}

export const Icon = ({ name, size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
)

export const STATUS_META = {
  delivered: { label: 'Delivered', cls: 'ok' },
  opened: { label: 'Opened', cls: 'blue' },
  clicked: { label: 'Clicked', cls: 'purple' },
  failed: { label: 'Failed', cls: 'bad' },
  queued: { label: 'Queued', cls: 'gray' },
  pending: { label: 'Pending', cls: 'gray' },
  received: { label: 'Replied', cls: 'purple' },
  cancelled: { label: 'Cancelled', cls: 'gray' },
  skipped: { label: 'Skipped', cls: 'gray' },
  sent: { label: 'Sent', cls: 'gray' },
  draft: { label: 'Draft', cls: 'gray' },
  scheduled: { label: 'Scheduled', cls: 'amber' },
  sending: { label: 'Sending', cls: 'amber' },
}

export const StatusPill = ({ status }) => {
  const m = STATUS_META[status] || { label: status, cls: 'gray' }
  return <span className={`ea-pill ea-${m.cls}`}>{m.label}</span>
}

export const fmtDate = (d) => {
  if (!d) return 'N/A'
  const x = new Date(d)
  if (Number.isNaN(x.getTime())) return 'N/A'
  return x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
export const fmtDateTime = (d) => {
  if (!d) return 'N/A'
  const x = new Date(d)
  if (Number.isNaN(x.getTime())) return 'N/A'
  return x.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}
export const fmtNum = (n) => (n == null ? 'N/A' : Number(n).toLocaleString('en-US'))
export const fmtPct = (n) => (n == null ? 'N/A' : `${n}%`)

export const Pager = ({ page, pages, count, limit, onPage, noun = 'results' }) => {
  const from = count === 0 ? 0 : (page - 1) * limit + 1
  const to = Math.min(count, page * limit)
  // Compact window: first, last, current ±1
  const nums = []
  for (let i = 1; i <= pages; i += 1) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i)
    else if (nums[nums.length - 1] !== '…') nums.push('…')
  }
  return (
    <div className="ea-pager">
      <span className="ea-pager-info">Showing {from}–{to} of {count.toLocaleString('en-US')} {noun}</span>
      <div className="ea-pager-nav">
        <button type="button" className="ea-pg" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><Icon name="chevL" size={14} /></button>
        {nums.map((n, i) => (n === '…'
          ? <span key={`e${i}`} className="ea-pg-gap">…</span>
          : <button key={n} type="button" className={`ea-pg${n === page ? ' is-on' : ''}`} onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>))}
        <button type="button" className="ea-pg" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><Icon name="chevR" size={14} /></button>
      </div>
    </div>
  )
}

// Rendered email preview: sandboxed so nothing inside the email can run scripts.
export const EmailFrame = ({ html, title = 'Email preview' }) => (
  <iframe className="ea-frame" title={title} sandbox="" srcDoc={html} />
)
