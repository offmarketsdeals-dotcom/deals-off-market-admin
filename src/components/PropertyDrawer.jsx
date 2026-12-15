import { useEffect, useMemo, useState } from 'react'
import { openEmailApp, openSmsApp } from '../utils/contact'
import { Select } from './ui'
import { useQueryClient } from '@tanstack/react-query'
import {
  useAdminPropertyInsights,
  useAdminPropertyViewers,
  useAdminPropertyQuestions,
  useAdminPropertyOffers,
  useSendAdminChatMessage,
} from '../hooks/useAdminQueries'
import { useDrawerAnalytics, useDrawerActivity, useAdminOutreach } from '../hooks/usePropertyDrawer'
import { formatMoney, formatDate, listingTypeLabel } from '../utils/propertyAdmin'
import './PropertyDrawer.css'

const ICONS = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /><path d="M9 20v-6h6v6" /></>,
  analytics: <><path d="M3 3v18h18" /><path d="M18 17V9" /><path d="M13 17V5" /><path d="M8 17v-3" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  dollar: <><line x1="12" x2="12" y1="2" y2="22" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>,
  pulse: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  user: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="10" r="3" /><path d="M7 20.66V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.66" /></>,
  arrowLeft: <><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></>,
  arrowRight: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  chevL: <path d="m15 18-6-6 6-6" />,
  chevR: <path d="m9 18 6-6-6-6" />,
  chevD: <path d="m6 9 6 6 6-6" />,
  x: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  pin: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  eye: <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  heart: <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />,
  bed: <><path d="M2 4v16" /><path d="M2 8h18a2 2 0 0 1 2 2v10" /><path d="M2 17h20" /><path d="M6 8v9" /></>,
  bath: <><path d="M9 6 6.5 3.5a1.5 1.5 0 0 0-1-.5C4.68 3 4 3.68 4 4.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" /><line x1="10" x2="8" y1="5" y2="7" /><line x1="2" x2="22" y1="12" y2="12" /><line x1="7" x2="7" y1="19" y2="21" /><line x1="17" x2="17" y1="19" y2="21" /></>,
  expand: <><path d="M15 3h6v6" /><path d="m21 3-7 7" /><path d="m3 21 7-7" /><path d="M9 21H3v-6" /></>,
  mail: <><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
  check: <><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></>,
  pause: <><circle cx="12" cy="12" r="10" /><line x1="10" x2="10" y1="15" y2="9" /><line x1="14" x2="14" y1="15" y2="9" /></>,
  star: <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />,
  link: <><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></>,
  external: <><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="m15 3 6 0 0 6" /><path d="M10 14 21 3" /></>,
  tag: <><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" /><circle cx="7.5" cy="7.5" r=".5" /></>,
  send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></>,
  filter: <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />,
  plus: <><path d="M5 12h14" /><path d="M12 5v14" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  calendar: <><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  dots: <><circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" /></>,
  building: <><rect width="16" height="20" x="4" y="2" rx="2" /><path d="M9 22v-4h6v4" /><path d="M8 6h.01" /><path d="M16 6h.01" /><path d="M12 6h.01" /><path d="M12 10h.01" /><path d="M12 14h.01" /><path d="M16 10h.01" /><path d="M16 14h.01" /><path d="M8 10h.01" /><path d="M8 14h.01" /></>,
  pencil: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
  file: <><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /></>,
  externalArrow: <><path d="M7 17 17 7" /><path d="M7 7h10v10" /></>,
  info: <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></>,
  tagSold: <><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6" /><path d="m12 3 9 5-9 5-9-5z" /></>,
  save: <><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></>,
}

const Icon = ({ name, size = 16, sw = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
)

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'analytics', label: 'Analytics', icon: 'analytics' },
  { id: 'viewers', label: 'Viewers', icon: 'users' },
  { id: 'messages', label: 'Messages', icon: 'message' },
  { id: 'offers', label: 'Offers', icon: 'dollar' },
  { id: 'activity', label: 'Activity', icon: 'pulse' },
  { id: 'seller', label: 'Seller', icon: 'user' },
]

const AVATAR_TONES = [
  ['#F3E3B5', '#8A6A1F'], ['#D8E8DC', '#1F6B4A'], ['#E3D4EE', '#6B3F8C'],
  ['#D6E4F5', '#2A5C9A'], ['#F5D6DC', '#9A2A47'], ['#F8DDC6', '#9A5A1F'],
]
const toneFor = (s) => {
  let h = 0
  const str = String(s || '?')
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0
  return AVATAR_TONES[h % AVATAR_TONES.length]
}
const initials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

const Avatar = ({ name, src, size = 40, tone, className = '' }) => {
  const [bg, fg] = tone || toneFor(name)
  return src ? (
    <img className={`pdr-avatar ${className}`} style={{ width: size, height: size }} src={src} alt="" />
  ) : (
    <span className={`pdr-avatar ${className}`} style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.round(size * 0.38) }}>
      {initials(name)}
    </span>
  )
}

const STATUS_LABEL = {
  active: 'Active', under_contract: 'Under Contract', sold: 'Sold', pending: 'Pending', paused: 'Paused', rejected: 'Rejected',
}
const StatusPill = ({ status, solid }) => (
  <span className={`pdr-status ${status}${solid ? ' solid' : ''}`}>{STATUS_LABEL[status] || String(status || 'Active').replace(/_/g, ' ')}</span>
)

const SOURCE_LABELS = {
  direct: 'Direct', email: 'Email', buybox: 'Buy Box', google: 'Search', facebook: 'Facebook', shared: 'Shared Link', other: 'Other',
}
const SOURCE_COLORS = ['#3BA99C', '#5B7BE6', '#F08A5D', '#B8923F', '#9B6BC9', '#64748B', '#D9667D']

const fmtDay = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—')
const fmtClock = (d) => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const fmtListTime = (d) => {
  if (!d) return ''
  const dt = new Date(d)
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (dt >= startToday) return fmtClock(dt)
  if (dt >= new Date(startToday.getTime() - 86400000)) return 'Yesterday'
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
const fmtDuration = (sec) => {
  if (sec == null) return '—'
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`
}
const n0 = (v) => Number(v || 0).toLocaleString()

/* ---------- small charts ---------- */
const ViewsChart = ({ series }) => {
  const W = 360
  const H = 170
  const padL = 30
  const padR = 12
  const padT = 12
  const padB = 26
  const max = Math.max(4, ...series.map((s) => s.views))
  const top = Math.ceil(max / 2) * 2
  const innerW = W - padL - padR
  const innerH = H - padT - padB
  const x = (i) => padL + (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW)
  const y = (v) => padT + innerH - (v / top) * innerH
  const pts = series.map((s, i) => [x(i), y(s.views)])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L${x(series.length - 1).toFixed(1)},${padT + innerH} L${x(0).toFixed(1)},${padT + innerH} Z`
  const ticks = [0, top / 2, top]
  const step = Math.max(1, Math.ceil(series.length / 7))
  return (
    <svg className="pdr-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Views over time">
      <defs>
        <linearGradient id="pdrArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B8923F" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#B8923F" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#ECE8DC" strokeWidth="1" />
          <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#7A776C">{t}</text>
        </g>
      ))}
      <path d={area} fill="url(#pdrArea)" />
      <path d={line} fill="none" stroke="#B8923F" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {series.length <= 14 && pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="4" fill="#C9A24F" stroke="#fff" strokeWidth="1.5" />)}
      {series.map((s, i) => (i % step === 0 || i === series.length - 1) && (
        <text key={s.date} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#7A776C">{fmtDay(s.date)}</text>
      ))}
    </svg>
  )
}

const Donut = ({ parts }) => {
  const R = 38
  const C = 2 * Math.PI * R
  let acc = 0
  return (
    <svg className="pdr-donut" viewBox="0 0 100 100" role="img" aria-label="Traffic source">
      <circle cx="50" cy="50" r={R} fill="none" stroke="#F0EDE4" strokeWidth="16" />
      {parts.map((p, i) => {
        const len = (p.percent / 100) * C
        const el = (
          <circle
            key={p.source}
            cx="50" cy="50" r={R} fill="none"
            stroke={SOURCE_COLORS[i % SOURCE_COLORS.length]} strokeWidth="16"
            strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc}
            transform="rotate(-90 50 50)"
          />
        )
        acc += len
        return el
      })}
    </svg>
  )
}

/* ---------- outreach modal ---------- */
const OutreachModal = ({ channel, recipients, defaultSubject, defaultMessage, onClose, onDone }) => {
  const outreach = useAdminOutreach()
  const [subject, setSubject] = useState(defaultSubject || '')
  const [message, setMessage] = useState(defaultMessage || '')
  const [err, setErr] = useState('')
  const isSms = channel === 'sms'
  const usable = recipients.filter((r) => (isSms ? r.phone : r.email))

  const send = async () => {
    setErr('')
    if (!usable.length) { setErr(isSms ? 'No recipient has a phone number on file.' : 'No recipient has an email address on file.'); return }
    if (!isSms && !subject.trim()) { setErr('Add a subject.'); return }
    if (!message.trim()) { setErr('Write a message.'); return }
    try {
      const res = await outreach.mutateAsync({ channel, userIds: usable.map((r) => r._id), subject: subject.trim(), message: message.trim() })
      const sent = res?.data?.sent ?? 0
      if (!sent) {
        const reason = res?.data?.failed?.[0]?.reason
        setErr(reason ? `Not sent: ${reason}` : 'Nothing was sent. The recipient may be suspended or paused.')
        return
      }
      onDone(`${isSms ? 'SMS' : 'Email'} sent to ${sent} recipient${sent === 1 ? '' : 's'}`)
    } catch (e) {
      setErr(e?.message || 'Could not send')
    }
  }

  return (
    <div className="pdr-modal-wrap" role="dialog" aria-modal="true" aria-label={isSms ? 'Send SMS' : 'Send email'}>
      <div className="pdr-modal-backdrop" onClick={onClose} />
      <div className="pdr-modal">
        <div className="pdr-modal-head">
          <h4>{isSms ? 'Send SMS' : 'Send Email'}</h4>
          <button type="button" className="pdr-iconbtn" onClick={onClose} aria-label="Close"><Icon name="x" size={16} /></button>
        </div>
        <div className="pdr-modal-to">
          To: {recipients.length ? recipients.map((r) => r.name || r.email || r.phone).slice(0, 3).join(', ') : '—'}
          {recipients.length > 3 ? ` +${recipients.length - 3} more` : ''}
        </div>
        {!isSms && (
          <input className="pdr-input" placeholder="Subject" aria-label="Subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
        )}
        <textarea
          className="pdr-input pdr-textarea" rows={6} placeholder={isSms ? 'Write your text message…' : 'Write your message…'}
          value={message} maxLength={isSms ? 480 : 5000} onChange={(e) => setMessage(e.target.value)}
        />
        {err && <div className="pdr-error" role="alert">{err}</div>}
        <div className="pdr-modal-foot">
          <button type="button" className="pdr-btn" onClick={onClose}>Cancel</button>
          <button type="button" className="pdr-btn primary" onClick={send} disabled={outreach.isPending}>
            <Icon name={isSms ? 'message' : 'mail'} size={15} /> {outreach.isPending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}

const ACTIVITY_FILTERS = [
  { id: 'all', label: 'All Activity' },
  { id: 'listing', label: 'Listing changes', types: ['listed', 'price', 'sold', 'outreach'] },
  { id: 'views', label: 'Views', types: ['views'] },
  { id: 'inquiries', label: 'Inquiries', types: ['inquiry'] },
  { id: 'offers', label: 'Offers', types: ['offer'] },
  { id: 'saves', label: 'Saves', types: ['save'] },
]
const ACTIVITY_ICON = { listed: 'building', price: 'pencil', sold: 'tagSold', outreach: 'send', views: 'eye', inquiry: 'mail', offer: 'dollar', save: 'heart' }

/* ---------- the drawer ---------- */
const PropertyDrawer = ({
  property,
  index,
  total,
  soldView,
  tab,
  onTab,
  onPrev,
  onNext,
  onClose,
  allProperties,
  onSelectProperty,
  onAction,
  onSale,
  onOpenInsights,
  onOpenProfile,
  onToast,
}) => {
  const queryClient = useQueryClient()
  const id = property._id
  const [photo, setPhoto] = useState(0)
  const [days, setDays] = useState(7)
  const [viewerFilter, setViewerFilter] = useState('all')
  const [viewerRange, setViewerRange] = useState('all')
  const [menuKey, setMenuKey] = useState(null)
  const [chatId, setChatId] = useState(null)
  const [chatSearchOpen, setChatSearchOpen] = useState(false)
  const [chatSearch, setChatSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [outreach, setOutreach] = useState(null)
  const [actFilter, setActFilter] = useState('all')
  const [actFilterOpen, setActFilterOpen] = useState(false)

  useEffect(() => {
    setPhoto(0); setChatId(null); setDraft(''); setMenuKey(null); setActFilter('all'); setViewerFilter('all'); setChatSearch('')
  }, [id])

  const insights = useAdminPropertyInsights(id)
  const viewers = useAdminPropertyViewers(id, tab === 'viewers')
  const questions = useAdminPropertyQuestions(id, tab === 'messages' || tab === 'offers')
  const offers = useAdminPropertyOffers(id, tab === 'offers')
  const analytics = useDrawerAnalytics(id, days, tab === 'analytics')
  const activity = useDrawerActivity(id, tab === 'activity')
  const sendChat = useSendAdminChatMessage()

  const stats = insights.data?.data?.stats
  const eng = property.engagement || {}
  const num = {
    views: stats?.totalViews ?? eng.views,
    unique: stats?.uniqueViewers ?? eng.unique,
    saves: stats?.saves ?? eng.saves,
    inquiries: stats?.questions ?? eng.leads,
    offers: stats?.offers ?? eng.offers,
    matches: stats?.matches ?? null,
  }
  const loadingNums = insights.isLoading && !stats
  const val = (v) => (loadingNums ? '…' : n0(v))

  const owner = property.owner
  const ownerId = String(property.ownerId || owner?._id || '')
  const images = Array.isArray(property.images) ? property.images.filter(Boolean) : []
  const locationLine = property.cityState && property.cityState !== '—' ? property.cityState : property.address
  const typeName = property.propertyTypeName && property.propertyTypeName !== '—' ? property.propertyTypeName : null
  const displayStatus = property.displayStatus

  const sellerOthers = useMemo(
    () => (allProperties || []).filter((p) => ownerId && String(p.ownerId) === ownerId && p._id !== id),
    [allProperties, ownerId, id]
  )

  const showToast = (m) => onToast?.(m)

  /* --- shared mini header --- */
  const MiniHeader = () => (
    <div className="pdr-card pdr-mini">
      <div className="pdr-mini-thumb">
        {property.image ? <img src={property.image} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : <Icon name="home" size={22} />}
      </div>
      <div className="pdr-mini-copy">
        <strong>{property.title || 'Untitled listing'}<span className="pdr-dot">•</span><b className="pdr-price-sm">{formatMoney(property.price)}</b></strong>
        <span>{locationLine}</span>
      </div>
      <StatusPill status={displayStatus} />
    </div>
  )

  /* --- messages data --- */
  const chats = useMemo(() => {
    const list = Array.isArray(questions.data?.data) ? questions.data.data : []
    return list.map((c) => {
      const parts = Array.isArray(c.participants) ? c.participants : []
      const counterpart = parts.find((p) => String(p._id) !== ownerId) || parts[0] || null
      const last = (c.messages || [])[(c.messages || []).length - 1]
      return {
        ...c,
        counterpart,
        preview: c.lastMessage || last?.content || '',
        lastAt: last?.createdAt || c.updatedAt,
      }
    })
  }, [questions.data, ownerId])

  const visibleChats = useMemo(() => {
    const q = chatSearch.trim().toLowerCase()
    if (!q) return chats
    return chats.filter((c) => `${c.counterpart?.name || ''} ${c.counterpart?.email || ''} ${c.preview}`.toLowerCase().includes(q))
  }, [chats, chatSearch])

  const activeChat = chats.find((c) => c._id === chatId) || (visibleChats[0] && !chatId ? visibleChats[0] : null)

  const submitReply = async () => {
    const text = draft.trim()
    if (!text || !activeChat) return
    try {
      await sendChat.mutateAsync({ chatId: activeChat._id, message: text })
      setDraft('')
      queryClient.invalidateQueries({ queryKey: ['admin', 'propertyQuestions', id] })
    } catch (e) {
      showToast(e?.message || 'Could not send message')
    }
  }

  /* --- viewers --- */
  const viewerRows = useMemo(() => {
    const list = Array.isArray(viewers.data?.data?.viewers) ? viewers.data.data.viewers : []
    const cutoff = viewerRange === 'all' ? 0 : Date.now() - Number(viewerRange) * 86400000
    return list.filter((v) => (v.viewCount || 0) > 0 && (!cutoff || (v.lastViewedAt && new Date(v.lastViewedAt).getTime() >= cutoff)))
  }, [viewers.data, viewerRange])
  const regCount = viewerRows.filter((v) => v.isRegistered).length
  const anonCount = viewerRows.length - regCount
  const shownViewers = viewerRows.filter((v) => (viewerFilter === 'all' ? true : viewerFilter === 'registered' ? v.isRegistered : !v.isRegistered))
  const matchingViewers = useMemo(
    () => viewerRows.filter((v) => v.isRegistered && v.buyBoxMatch && String(v.user?._id) !== ownerId && !v.user?.isAdmin),
    [viewerRows, ownerId]
  )

  /* --- offers --- */
  const offerRows = Array.isArray(offers.data?.data) ? offers.data.data : []
  const parseAmount = (content) => {
    const m = String(content || '').match(/\$\s?([\d,]+(?:\.\d+)?)/)
    return m ? Number(m[1].replace(/,/g, '')) : null
  }

  /* --- activity --- */
  const events = Array.isArray(activity.data?.data) ? activity.data.data : []
  const activeFilter = ACTIVITY_FILTERS.find((f) => f.id === actFilter) || ACTIVITY_FILTERS[0]
  const shownEvents = events.filter((e) => !activeFilter.types || activeFilter.types.includes(e.type))
  const exportActivity = () => {
    const rows = [['Date', 'Event', 'Details'], ...shownEvents.map((e) => [fmtDateTime(e.at), e.title, e.detail])]
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `property-activity-${id}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${shownEvents.length} events`)
  }

  const openOutreach = (channel, recipients, opts = {}) => {
    const list = recipients.filter(Boolean)
    if (!list.length) { showToast('No recipient available'); return }
    // One person: hand over to the computer's own mail / messaging app.
    if (list.length === 1) {
      const r = list[0]
      const ok = channel === 'sms' ? openSmsApp(r.phone) : openEmailApp(r.email, { subject: opts.defaultSubject, body: opts.defaultMessage })
      if (!ok) showToast(channel === 'sms' ? 'No phone number on file' : 'No email on file')
      return
    }
    setOutreach({ channel, recipients: list, ...opts })
  }
  const ownerRecipient = owner ? [{ _id: owner._id, name: owner.name, email: owner.email, phone: owner.phone }] : []

  const daysOnMarket = property.createdAt
    ? Math.max(0, Math.floor(((property.displayStatus === 'sold' && property.soldAt ? new Date(property.soldAt).getTime() : Date.now()) - new Date(property.createdAt).getTime()) / 86400000))
    : null

  const views7 = eng.views7d
  const viewsPrev7 = eng.viewsPrev7d
  const viewsSub = views7 > 0 || viewsPrev7 > 0
    ? (viewsPrev7 > 0
        ? `${views7 >= viewsPrev7 ? '+' : ''}${Math.round(((views7 - viewsPrev7) / viewsPrev7) * 100)}% this week`
        : `${n0(views7)} this week`)
    : 'No views this week'

  const sellerStatus = owner?.accountStatus || 'active'

  return (
    <>
      <div className="pdr-backdrop" onClick={onClose} />
      <aside className="pdr" role="dialog" aria-label="Property details">
        <div className="pdr-nav">
          <button type="button" className="pdr-navbtn" disabled={index <= 0} onClick={onPrev}>
            <Icon name="chevL" size={16} /> Prev
          </button>
          <span className="pdr-index">
            {index >= 0 ? `${soldView ? 'Sold Listing' : 'Listing'} ${index + 1} of ${total}` : 'Listing'}
          </span>
          <button type="button" className="pdr-navbtn" disabled={index < 0 || index >= total - 1} onClick={onNext}>
            Next <Icon name="chevR" size={16} />
          </button>
        </div>

        <div className="pdr-head">
          <div className="pdr-head-copy">
            <h3>Property Details</h3>
            <p>{locationLine}</p>
          </div>
          <button type="button" className="pdr-closebtn" onClick={onClose} aria-label="Close property details">
            <Icon name="x" size={20} />
          </button>
        </div>

        <div className="pdr-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => onTab(t.id)}>
              <Icon name={t.icon} size={20} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="pdr-body">
          {/* ================= OVERVIEW ================= */}
          {tab === 'overview' && (
            <>
              <div className="pdr-card pdr-overview">
                <div className="pdr-pills">
                  <StatusPill status={displayStatus} solid />
                  <span className="pdr-pill-type">{listingTypeLabel(property.listingType)} Listing</span>
                </div>
                <h2 className="pdr-title">{property.title || 'Untitled listing'}</h2>
                <div className="pdr-loc"><Icon name="pin" size={15} /> {property.address || locationLine}</div>
                <div className="pdr-price">{formatMoney(property.price)}</div>

                <div className="pdr-carousel">
                  {images.length ? (
                    <img src={images[photo] || images[0]} alt={`${property.title || 'Listing'} photo ${photo + 1}`} />
                  ) : (
                    <div className="pdr-carousel-empty"><Icon name="home" size={40} /><span>No photos uploaded</span></div>
                  )}
                  {images.length > 1 && (
                    <>
                      <button type="button" className="pdr-car-btn prev" aria-label="Previous photo" onClick={() => setPhoto((p) => (p === 0 ? images.length - 1 : p - 1))}><Icon name="chevL" size={18} /></button>
                      <button type="button" className="pdr-car-btn next" aria-label="Next photo" onClick={() => setPhoto((p) => (p === images.length - 1 ? 0 : p + 1))}><Icon name="chevR" size={18} /></button>
                      <div className="pdr-car-dots">
                        {images.slice(0, 8).map((_, i) => <button key={i} type="button" aria-label={`Photo ${i + 1}`} className={i === photo ? 'on' : ''} onClick={() => setPhoto(i)} />)}
                      </div>
                      <span className="pdr-car-count">{photo + 1} / {images.length}</span>
                    </>
                  )}
                </div>

                <div className="pdr-chips">
                  <span className="pdr-chip"><Icon name="bed" size={16} /> {property.bedrooms != null ? `${property.bedrooms} Beds` : '— Beds'}</span>
                  <span className="pdr-chip"><Icon name="bath" size={16} /> {property.bathrooms != null ? `${property.bathrooms} Bath${Number(property.bathrooms) === 1 ? '' : 's'}` : '— Baths'}</span>
                  <span className="pdr-chip"><Icon name="expand" size={16} /> {property.area >= 300 ? `${Number(property.area).toLocaleString()} Sqft` : '— Sqft'}</span>
                  <span className="pdr-chip"><Icon name="home" size={16} /> {typeName || '—'}</span>
                </div>
              </div>

              <div className="pdr-card">
                <h4 className="pdr-card-title">Property Performance Overview</h4>
                <div className="pdr-perf">
                  <button type="button" className="pdr-tile" onClick={() => onTab('analytics')}>
                    <span className="pdr-tile-icon green"><Icon name="eye" size={20} /></span>
                    <span className="pdr-tile-copy"><strong>{val(num.views)} Views</strong><em className={views7 > 0 ? 'up' : ''}>{viewsSub}</em></span>
                  </button>
                  <button type="button" className="pdr-tile" onClick={() => onTab('viewers')}>
                    <span className="pdr-tile-icon green"><Icon name="users" size={20} /></span>
                    <span className="pdr-tile-copy"><strong>{val(num.unique)}</strong><em>Unique Visitors</em></span>
                  </button>
                  <div className="pdr-tile static">
                    <span className="pdr-tile-icon rose"><Icon name="heart" size={20} /></span>
                    <span className="pdr-tile-copy"><strong>{val(num.saves)}</strong><em>Saves</em></span>
                  </div>
                  <button type="button" className="pdr-tile" onClick={() => onTab('messages')}>
                    <span className="pdr-tile-icon amber"><Icon name="message" size={20} /></span>
                    <span className="pdr-tile-copy"><strong>{val(num.inquiries)}</strong><em>Inquiries</em></span>
                  </button>
                  <button type="button" className="pdr-tile" onClick={() => onTab('offers')}>
                    <span className="pdr-tile-icon amber"><Icon name="dollar" size={20} /></span>
                    <span className="pdr-tile-copy"><strong>{val(num.offers)}</strong><em>Offers</em></span>
                  </button>
                  <div className="pdr-tile static">
                    {num.matches ? (
                      <>
                        <span className="pdr-tile-icon green"><Icon name="users" size={20} /></span>
                        <span className="pdr-tile-copy"><strong>{num.matches}</strong><em>Buy Box Matches</em></span>
                      </>
                    ) : (
                      <>
                        <span className="pdr-tile-icon grey na">N/A</span>
                        <span className="pdr-tile-copy"><strong>Buy Box Matches</strong><em>{num.matches === 0 ? 'No matching criteria' : 'Not measured yet'}</em></span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="pdr-card">
                <h4 className="pdr-card-title">Seller Information</h4>
                {owner ? (
                  <>
                    <div className="pdr-seller-row">
                      <Avatar name={owner.name || owner.email} src={owner.imgUrl} size={44} tone={['#E8CE8A', '#7A5A12']} />
                      <div className="pdr-seller-copy">
                        <strong>{owner.name || 'Unknown'}</strong>
                        <span>{owner.email}</span>
                      </div>
                    </div>
                    <div className="pdr-btn-row">
                      <button type="button" className="pdr-btn" onClick={() => onOpenProfile(owner._id)}>View Profile</button>
                      <button type="button" className="pdr-btn primary" onClick={() => openOutreach('email', ownerRecipient, { defaultSubject: `About your listing: ${property.title || ''}`.trim() })}>
                        <Icon name="mail" size={16} /> Contact Seller
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="pdr-empty-sm">No seller is linked to this listing.</div>
                )}
              </div>

              <div className="pdr-card">
                <h4 className="pdr-card-title">Admin Quick Actions</h4>
                <div className="pdr-actions">
                  <button type="button" className="pdr-action ok" onClick={() => onAction('approve', property)}>
                    <Icon name="check" size={22} /><span>Approve</span>
                  </button>
                  <button type="button" className="pdr-action pause" onClick={() => onAction('pause', property)}>
                    <Icon name="pause" size={22} /><span>{displayStatus === 'paused' ? 'Resume' : 'Pause'}</span>
                  </button>
                  <button type="button" className="pdr-action feat" onClick={() => onAction('feature', property)}>
                    <Icon name="star" size={22} /><span>{property.featured ? 'Unfeature' : 'Feature'}</span>
                  </button>
                  <button type="button" className="pdr-action ana" onClick={() => onAction('insights', property)}>
                    <Icon name="analytics" size={22} /><span>Full Analytics</span>
                  </button>
                  <button type="button" className="pdr-action ok" onClick={() => onSale(property)}>
                    <Icon name="tagSold" size={22} /><span>{displayStatus === 'sold' ? 'Edit Sale' : 'Mark Sold'}</span>
                  </button>
                  <button type="button" className="pdr-action neutral" onClick={() => onAction('link', property)}>
                    <Icon name="link" size={22} /><span>Copy Link</span>
                  </button>
                  <button type="button" className="pdr-action neutral" onClick={() => onAction('view', property)}>
                    <Icon name="external" size={22} /><span>View Public</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ================= ANALYTICS ================= */}
          {tab === 'analytics' && (
            <>
              <MiniHeader />
              <div className="pdr-kpi5">
                {[
                  ['eye', 'Total Views', num.views],
                  ['users', 'Unique Visitors', num.unique],
                  ['heart', 'Saves', num.saves],
                  ['message', 'Inquiries', num.inquiries],
                  ['file', 'Offers', num.offers],
                ].map(([icon, label, v]) => (
                  <div key={label} className="pdr-kpi">
                    <Icon name={icon} size={20} />
                    <span>{label}</span>
                    <strong>{val(v)}</strong>
                  </div>
                ))}
              </div>

              <div className="pdr-card">
                <div className="pdr-card-head">
                  <h4 className="pdr-card-title">Views Over Time</h4>
                  <Select className="ui-select-fit" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Date range">
                      <option value={7}>Last 7 Days</option>
                      <option value={30}>Last 30 Days</option>
                      <option value={90}>Last 90 Days</option>
                    </Select>
                </div>
                {analytics.isLoading ? <div className="pdr-empty-sm">Loading…</div>
                  : analytics.isError ? <div className="pdr-empty-sm">Could not load analytics.</div>
                  : analytics.data?.data?.series?.some((s) => s.views > 0) ? <ViewsChart series={analytics.data.data.series} />
                  : <div className="pdr-empty-sm">No views recorded in this period.</div>}
              </div>

              <div className="pdr-card">
                <h4 className="pdr-card-title">Traffic Source</h4>
                {analytics.isLoading ? <div className="pdr-empty-sm">Loading…</div>
                  : (analytics.data?.data?.sources || []).length ? (
                    <div className="pdr-traffic">
                      <Donut parts={analytics.data.data.sources} />
                      <ul>
                        {analytics.data.data.sources.map((s, i) => (
                          <li key={s.source}>
                            <i style={{ background: SOURCE_COLORS[i % SOURCE_COLORS.length] }} />
                            <span>{SOURCE_LABELS[s.source] || s.source}</span>
                            <b>{Math.round(s.percent)}%</b>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : <div className="pdr-empty-sm">No tracked traffic sources yet.</div>}
              </div>

              <div className="pdr-card">
                <h4 className="pdr-card-title">Engagement</h4>
                <div className="pdr-eng">
                  <div><Icon name="clock" size={18} /><span>Avg. time on listing</span><b>{analytics.data?.data?.avgTimeSec != null ? fmtDuration(analytics.data.data.avgTimeSec) : '—'}</b></div>
                  <div><Icon name="eye" size={18} /><span>Views per visitor</span><b>{analytics.data?.data?.viewsPerVisitor ?? '—'}</b></div>
                  <div><Icon name="calendar" size={18} /><span>Days on market</span><b>{analytics.data?.data?.daysOnMarket ?? daysOnMarket ?? '—'}</b></div>
                </div>
              </div>

              <button type="button" className="pdr-wide-btn" onClick={() => onOpenInsights(property)}>
                <Icon name="plus" size={16} /> Open Full Analytics Report
              </button>
            </>
          )}

          {/* ================= VIEWERS ================= */}
          {tab === 'viewers' && (
            <>
              <MiniHeader />
              <div className="pdr-filter-row">
                <div className="pdr-seg">
                  <button type="button" className={viewerFilter === 'all' ? 'on' : ''} onClick={() => setViewerFilter('all')}>All Viewers ({viewerRows.length})</button>
                  <button type="button" className={viewerFilter === 'registered' ? 'on' : ''} onClick={() => setViewerFilter('registered')}>Registered ({regCount})</button>
                  <button type="button" className={viewerFilter === 'anonymous' ? 'on' : ''} onClick={() => setViewerFilter('anonymous')}>Anonymous ({anonCount})</button>
                </div>
                <Select className="ui-select-fit" value={viewerRange} onChange={(e) => setViewerRange(e.target.value)} aria-label="Date range">
                    <option value="all">All time</option>
                    <option value="7">Last 7 Days</option>
                    <option value="30">Last 30 Days</option>
                    <option value="90">Last 90 Days</option>
                  </Select>
              </div>

              {viewerRange === 'all' && viewerRows.length > 0 && Number(num.views) > viewerRows.reduce((n, v) => n + (v.viewCount || 0), 0) ? (
                <p className="pdr-view-gap">{viewerRows.reduce((n, v) => n + (v.viewCount || 0), 0).toLocaleString()} of {Number(num.views).toLocaleString()} total views have visitor details. The rest have no saved visitor.</p>
              ) : null}

              {viewers.isLoading ? <div className="pdr-empty">Loading viewers…</div>
                : shownViewers.length === 0 ? (
                  <div className="pdr-empty">
                    No viewers recorded{viewerRange !== 'all' ? ' in this period' : ' yet'}.
                    {viewerRange === 'all' && Number(num.views) > 0 ? (
                      <span className="pdr-empty-note">This listing has {Number(num.views).toLocaleString()} total views, but none of them has visitor details (who viewed) saved, so there is nobody to list.</span>
                    ) : null}
                  </div>
                )
                : (
                  <div className="pdr-viewlist">
                    {shownViewers.map((v) => {
                      const u = v.user || null
                      const key = v._id
                      const isOwner = u && String(u._id) === ownerId
                      const role = isOwner ? 'Seller (Owner)' : u?.isAdmin ? 'Admin' : 'Buyer'
                      return (
                        <div key={key} className="pdr-card pdr-viewer">
                          {u ? <Avatar name={u.name || u.email} src={u.imgUrl} size={44} /> : <span className="pdr-avatar anon" style={{ width: 44, height: 44 }}><Icon name="user" size={22} /></span>}
                          <div className="pdr-viewer-main">
                            <strong>{u ? (u.name || 'Registered user') : 'Anonymous Visitor'}</strong>
                            <span>{u ? u.email : `Guest${v.location ? ` • ${v.location}` : ''}`}</span>
                          </div>
                          <div className="pdr-viewer-badge">
                            <span className={`pdr-reg ${u ? 'yes' : ''}`}>{u ? 'Registered' : 'Anonymous'}</span>
                            {u && <em>{role}</em>}
                          </div>
                          <div className="pdr-viewer-stat">
                            <b>{v.viewCount} view{v.viewCount === 1 ? '' : 's'}</b>
                            <span>Last viewed: {formatDate(v.lastViewedAt)}</span>
                          </div>
                          <div className="pdr-viewer-actions">
                            {u && <button type="button" className="pdr-btn sm" onClick={() => onOpenProfile(u._id)}>Profile</button>}
                            {u && (
                              <div className="pdr-menu-wrap">
                                <button type="button" className="pdr-iconbtn" aria-label="More actions" onClick={() => setMenuKey(menuKey === key ? null : key)}><Icon name="dots" size={18} /></button>
                                {menuKey === key && (
                                  <div className="pdr-menu" onMouseLeave={() => setMenuKey(null)}>
                                    <button type="button" disabled={!u.email} onClick={() => { setMenuKey(null); openOutreach('email', [u], { defaultSubject: `About ${property.title || 'the listing you viewed'}` }) }}>Send Email</button>
                                    <button type="button" disabled={!u.phone} onClick={() => { setMenuKey(null); openOutreach('sms', [u]) }}>Send SMS</button>
                                    <button type="button" onClick={() => { setMenuKey(null); onOpenProfile(u._id) }}>View Profile</button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

              {matchingViewers.length > 0 && (
                <div className="pdr-outreach">
                  <h4>Targeted Outreach</h4>
                  <p>{matchingViewers.length} registered buyer{matchingViewers.length === 1 ? '' : 's'} who viewed this listing {matchingViewers.length === 1 ? 'has a' : 'have'} Buy Box matching it. Send matching deal alert?</p>
                  <button
                    type="button"
                    className="pdr-btn gold"
                    onClick={() => openOutreach('email', matchingViewers.map((v) => v.user), {
                      defaultSubject: `New deal that matches your Buy Box: ${property.title || ''}`.trim(),
                      defaultMessage: `A listing that matches your Buy Box is available: ${property.title || ''}${property.cityState && property.cityState !== '—' ? ` in ${property.cityState}` : ''} at ${formatMoney(property.price)}.`,
                    })}
                  >
                    Send Deal Notification
                  </button>
                </div>
              )}
            </>
          )}

          {/* ================= MESSAGES ================= */}
          {tab === 'messages' && (
            <>
              <MiniHeader />
              <div className="pdr-card pdr-chat-card">
                <div className="pdr-chat-head">
                  <h4 className="pdr-card-title">Conversations ({chats.length})</h4>
                  <button type="button" className="pdr-iconbtn" aria-label="Search conversations" onClick={() => setChatSearchOpen((v) => !v)}><Icon name="search" size={18} /></button>
                </div>
                {chatSearchOpen && (
                  <input className="pdr-input pdr-chat-search" autoFocus placeholder="Search conversations…" aria-label="Search conversations" value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} />
                )}
                {questions.isLoading ? <div className="pdr-empty-sm">Loading conversations…</div>
                  : chats.length === 0 ? <div className="pdr-empty-sm">No messages for this property yet.</div>
                  : (
                    <div className="pdr-chat">
                      <div className="pdr-chat-list">
                        {visibleChats.length === 0 && <div className="pdr-empty-sm">No matches.</div>}
                        {visibleChats.map((c) => (
                          <button key={c._id} type="button" className={`pdr-conv${activeChat?._id === c._id ? ' on' : ''}`} onClick={() => setChatId(c._id)}>
                            <Avatar name={c.counterpart?.name || c.counterpart?.email} src={c.counterpart?.imgUrl} size={40} />
                            <span className="pdr-conv-copy">
                              <span className="pdr-conv-top"><strong>{c.counterpart?.name || 'Conversation'}</strong><em>{fmtListTime(c.lastAt)}</em></span>
                              <span className="pdr-conv-prev">{c.preview || `${c.messageCount || 0} messages`}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                      <div className="pdr-thread">
                        {activeChat ? (
                          <>
                            <div className="pdr-thread-head">
                              <Avatar name={activeChat.counterpart?.name} src={activeChat.counterpart?.imgUrl} size={36} />
                              <strong>{activeChat.counterpart?.name || 'Conversation'}</strong>
                              <span className="pdr-thread-tools">
                                {activeChat.counterpart?.phone && (
                                  <a className="pdr-iconbtn" href={`tel:${activeChat.counterpart.phone}`} aria-label="Call"><Icon name="phone" size={18} /></a>
                                )}
                                {activeChat.counterpart?._id && (
                                  <button type="button" className="pdr-iconbtn" aria-label="View profile" onClick={() => onOpenProfile(activeChat.counterpart._id)}><Icon name="info" size={18} /></button>
                                )}
                              </span>
                            </div>
                            <div className="pdr-msgs">
                              {(activeChat.messages || []).length === 0 && <div className="pdr-empty-sm">No messages in this conversation.</div>}
                              {(activeChat.messages || []).map((m) => {
                                const mine = String(m.user?._id) !== String(activeChat.counterpart?._id)
                                return (
                                  <div key={m._id} className={`pdr-msg ${mine ? 'mine' : 'theirs'}`}>
                                    <div className="pdr-bubble">{m.content}</div>
                                    <span className="pdr-msg-time">{fmtClock(m.createdAt)}{mine && m.isRead ? ' ✓✓' : ''}{m.fromAdmin ? ' · Admin' : ''}</span>
                                  </div>
                                )
                              })}
                            </div>
                            <div className="pdr-composer">
                              <input
                                className="pdr-input" placeholder="Type a message…" aria-label="Type a message" value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitReply() } }}
                              />
                              <button type="button" className="pdr-send" aria-label="Send message" onClick={submitReply} disabled={!draft.trim() || sendChat.isPending}>
                                <Icon name="send" size={20} />
                              </button>
                            </div>
                            <div className="pdr-btn-row">
                              <button type="button" className="pdr-btn" onClick={() => openOutreach('email', [activeChat.counterpart], { defaultSubject: `About ${property.title || 'the listing'}` })} disabled={!activeChat.counterpart?.email}>
                                <Icon name="mail" size={16} /> Send Email
                              </button>
                              <button type="button" className="pdr-btn" onClick={() => openOutreach('sms', [activeChat.counterpart])} disabled={!activeChat.counterpart?.phone}>
                                <Icon name="message" size={16} /> Send SMS
                              </button>
                            </div>
                          </>
                        ) : <div className="pdr-empty-sm">Select a conversation.</div>}
                      </div>
                    </div>
                  )}
              </div>
            </>
          )}

          {/* ================= OFFERS ================= */}
          {tab === 'offers' && (
            <>
              <MiniHeader />
              <div className="pdr-card-head pdr-offers-head">
                <h4 className="pdr-section-title">Offers ({offerRows.length})</h4>
              </div>
              {offers.isLoading ? <div className="pdr-empty">Loading offers…</div>
                : offerRows.length === 0 ? <div className="pdr-empty">No offers or offer inquiries have been recorded for this listing.</div>
                : offerRows.map((o, i) => {
                    const u = o.user
                    const amount = o.kind === 'inquiry' ? parseAmount(o.content) : null
                    return (
                      <div key={`${o.kind}-${o.at}-${i}`} className="pdr-card pdr-offer">
                        <div className="pdr-offer-head">
                          {u ? <Avatar name={u.name || u.email} src={u.imgUrl} size={44} /> : <span className="pdr-avatar anon" style={{ width: 44, height: 44 }}><Icon name="user" size={22} /></span>}
                          <div className="pdr-offer-who">
                            <strong>{u?.name || 'Anonymous visitor'}</strong>
                            <span>{u?.email || [o.city, o.region].filter(Boolean).join(', ') || 'Guest'}</span>
                          </div>
                          <span className={`pdr-offer-pill ${o.kind}`}>{o.kind === 'inquiry' ? 'Inquiry' : 'Interest'}</span>
                        </div>
                        <div className="pdr-offer-body">
                          {amount != null && <div className="pdr-offer-amount">{formatMoney(amount)}</div>}
                          <div className="pdr-offer-meta">
                            <span><Icon name="calendar" size={16} /> {formatDate(o.at)}</span>
                            <span><Icon name="clock" size={16} /> {fmtClock(o.at)}</span>
                          </div>
                          <div className="pdr-offer-src">
                            <Icon name="file" size={16} />
                            {o.kind === 'inquiry'
                              ? <span className="pdr-offer-text">{String(o.content || '').replace(/^Offer Inquiry[:\s-]*/i, '') || 'Submitted via property inquiry'}</span>
                              : <span>Clicked the offer button{o.source ? ` (via ${SOURCE_LABELS[o.source] || o.source})` : ''}</span>}
                          </div>
                          <div className="pdr-btn-row">
                            {o.kind === 'inquiry' && o.chatId && (
                              <button type="button" className="pdr-btn primary" onClick={() => { setChatId(String(o.chatId)); onTab('messages') }}>Open Conversation</button>
                            )}
                            {u?._id && <button type="button" className="pdr-btn" onClick={() => onOpenProfile(u._id)}>View Profile</button>}
                          </div>
                        </div>
                      </div>
                    )
                  })}

              <div className="pdr-card">
                <h4 className="pdr-card-title">Offer Context &amp; Valuation</h4>
                <div className="pdr-ctx">
                  <div><span>Listing price</span><b>{formatMoney(property.price)}</b></div>
                  <div><span>Price / Sqft</span><b>{property.area >= 300 && property.price ? formatMoney(Math.round(property.price / property.area)) : '—'}</b></div>
                  <div><span>Days on market</span><b>{daysOnMarket ?? '—'}</b></div>
                  {property.previousPrice != null && property.priceDroppedAt && (
                    <div><span>Previous price</span><b>{formatMoney(property.previousPrice)}</b></div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ================= ACTIVITY ================= */}
          {tab === 'activity' && (
            <>
              <MiniHeader />
              <div className="pdr-card pdr-activity">
                <div className="pdr-card-head">
                  <h4 className="pdr-section-title">Activity</h4>
                  <Select className="ui-select-fit" value={actFilter} onChange={(e) => setActFilter(e.target.value)} aria-label="Filter activity">
                      {ACTIVITY_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </Select>
                </div>
                {activity.isLoading ? <div className="pdr-empty-sm">Loading activity…</div>
                  : activity.isError ? <div className="pdr-empty-sm">Could not load activity.</div>
                  : shownEvents.length === 0 ? <div className="pdr-empty-sm">No activity to show.</div>
                  : (
                    <ul className="pdr-events">
                      {shownEvents.map((e, i) => (
                        <li key={`${e.type}-${e.at}-${i}`}>
                          <span className="pdr-ev-icon"><Icon name={ACTIVITY_ICON[e.type] || 'pulse'} size={20} /></span>
                          <div className="pdr-ev-main">
                            <div className="pdr-ev-top"><strong>{e.title}</strong><time>{fmtDateTime(e.at)}</time></div>
                            <p>{e.detail}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                <div className="pdr-act-foot">
                  <button type="button" className="pdr-btn" onClick={exportActivity} disabled={!shownEvents.length}><Icon name="download" size={16} /> Export Activity Log (CSV)</button>
                  <button type="button" className="pdr-btn" onClick={() => setActFilterOpen((v) => !v)} aria-expanded={actFilterOpen}><Icon name="filter" size={16} /> Filter by Event Type</button>
                </div>
                {actFilterOpen && (
                  <div className="pdr-filter-chips">
                    {ACTIVITY_FILTERS.map((f) => (
                      <button key={f.id} type="button" className={actFilter === f.id ? 'on' : ''} onClick={() => setActFilter(f.id)}>{f.label}</button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ================= SELLER ================= */}
          {tab === 'seller' && (
            <>
              <MiniHeader />
              {owner ? (
                <>
                  <div className="pdr-card">
                    <h4 className="pdr-card-title">Seller Information</h4>
                    <div className="pdr-seller-big">
                      <Avatar name={owner.name || owner.email} src={owner.imgUrl} size={72} tone={['#EBD48F', '#7A5A12']} />
                      <div className="pdr-seller-lines">
                        <strong>{owner.name || 'Unknown'}</strong>
                        <span>{owner.email}</span>
                        <div className="pdr-seller-meta">
                          <p><Icon name="phone" size={18} /><span>{owner.phone || '—'}</span></p>
                          <p><Icon name="calendar" size={18} /><span>Joined: {owner.createdAt ? formatDate(owner.createdAt) : '—'}</span></p>
                          <p><Icon name="check" size={18} /><span>Status: <b className={`pdr-acct ${sellerStatus}`}>{String(sellerStatus).replace(/^./, (c) => c.toUpperCase())}</b></span></p>
                        </div>
                      </div>
                    </div>
                    <div className="pdr-center">
                      <button type="button" className="pdr-btn" onClick={() => onOpenProfile(owner._id)}><Icon name="externalArrow" size={15} /> View Full Profile</button>
                    </div>
                  </div>

                  <div className="pdr-card">
                    <div className="pdr-card-head">
                      <h4 className="pdr-section-title sm">Seller&apos;s Other Listings ({sellerOthers.length})</h4>
                      <button type="button" className="pdr-link" onClick={() => onOpenProfile(owner._id)}>View All <Icon name="arrowRight" size={14} /></button>
                    </div>
                    {sellerOthers.length === 0 ? <div className="pdr-empty-sm">This seller has no other listings.</div> : (
                      <ul className="pdr-others">
                        {sellerOthers.slice(0, 6).map((p) => (
                          <li key={p._id}>
                            <button type="button" onClick={() => onSelectProperty(p)}>
                              <span className="pdr-other-thumb">{p.image ? <img src={p.image} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : <Icon name="home" size={20} />}</span>
                              <span className="pdr-other-copy"><strong>{p.title || 'Untitled listing'}</strong><em>{p.cityState}</em></span>
                              <StatusPill status={p.displayStatus} />
                              <b className="pdr-other-price">{formatMoney(p.price)}</b>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pdr-btn-row">
                    <button type="button" className="pdr-btn gold" onClick={() => openOutreach('sms', ownerRecipient)} disabled={!owner.phone} title={owner.phone ? '' : 'No phone number on file'}>
                      <Icon name="message" size={16} /> Send Message
                    </button>
                    <button type="button" className="pdr-btn" onClick={() => openOutreach('email', ownerRecipient, { defaultSubject: `About your listing: ${property.title || ''}`.trim() })} disabled={!owner.email}>
                      <Icon name="mail" size={16} /> Send Email
                    </button>
                  </div>
                </>
              ) : <div className="pdr-empty">No seller info available.</div>}
            </>
          )}
        </div>

        <div className="pdr-foot">
          <button type="button" className="pdr-btn" onClick={onClose}>Close</button>
          <button type="button" className="pdr-btn gold" onClick={() => onOpenInsights(property)}>
            <Icon name="analytics" size={16} /> Open Insights
          </button>
        </div>
      </aside>

      {outreach && (
        <OutreachModal
          channel={outreach.channel}
          recipients={outreach.recipients}
          defaultSubject={outreach.defaultSubject}
          defaultMessage={outreach.defaultMessage}
          onClose={() => setOutreach(null)}
          onDone={(msg) => { setOutreach(null); showToast(msg) }}
        />
      )}
    </>
  )
}

export default PropertyDrawer
