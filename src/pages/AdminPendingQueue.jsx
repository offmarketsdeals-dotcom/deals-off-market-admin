import { useEffect, useMemo, useRef, useState } from 'react'
import SendSmsModal from '../components/SendSmsModal'
import { openEmailApp } from '../utils/contact'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAddUserNote, useSendDirectMessage } from '../hooks/useAdminUserProfile'
import {
  useAdminAllChats,
  useAdminChatMessages,
  useAdminControlCenter,
  useAdminPendingQueue,
  useSendAdminChatMessage,
  useUpdateAdminProperty,
} from '../hooks/useAdminQueries'
import { Select, TableScroll } from '../components/ui'
import config from '../api/config'
import './AdminPendingQueue.css'
import { formatPhone } from '../utils/phone'

const CATEGORIES = ['Buy Box Match', 'Property Info', 'Property Approval', 'General Inquiry', 'Price Request', 'Financing', 'Support']
const CHANNELS = ['Email', 'In-App']
const PAGE_SIZES = [8, 16, 32]
const STATUS_DEFS = [
  { label: 'Unread', color: '#2563EB' },
  { label: 'Read', color: '#10B981' },
  { label: 'Resolved', color: '#A7F3D0' },
]

const dayKey = (d) => {
  if (!d) return ''
  const x = new Date(d)
  return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`
}

const formatDayLabel = (d) => {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const QUICK_EMOJIS = ['👍', '🙏', '😊', '🏠', '💰', '✅', '👋', '🔥', '⭐', '📎']

const IMG_URL_RE = /(https?:\/\/[^\s]+\.(?:png|jpe?g|gif|webp|svg)(?:\?[^\s]*)?)/gi
const FILE_URL_RE = /(https?:\/\/[^\s]+\.(?:pdf|docx?|xlsx?|zip|csv)(?:\?[^\s]*)?)/gi
const OFFER_RE = /^offer\s+inquiry/i

const timeAgo = (d) => {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

const formatLong = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}
const formatDate = (d) => (d ? new Date(d).toLocaleString() : '—')
const formatShort = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const waitingLabel = (d) => {
  if (!d) return '—'
  const hrs = Math.floor((Date.now() - new Date(d).getTime()) / 3600000)
  if (hrs < 1) return '<1h'
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d ${hrs % 24}h`
}

const ticketPriority = (t) => {
  if (t.helpScore != null && Number(t.helpScore) >= 80) return 'High'
  if (t.isVip) return 'High'
  return 'Medium'
}

const priorityClass = (p) => (p === 'High' ? 'high' : 'medium')

const ICONS = {
  inbox: <><polyline points="22 12 16 12 14 15 10 15 8 12 2 12" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></>,
  mail: <><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></>,
  clipboardCheck: <><rect width="8" height="4" x="8" y="2" rx="1" ry="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="m9 14 2 2 4-4" /></>,
  alertCircle: <><circle cx="12" cy="12" r="10" /><line x1="12" x2="12" y1="8" y2="12" /><line x1="12" x2="12.01" y1="16" y2="16" /></>,
  zap: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
  checkCheck: <><path d="M18 6 7 17l-5-5" /><path d="m22 10-7.5 7.5L13 16" /></>,
  circleCheck: <><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></>,
  shieldCheck: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>,
  crown: <path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />,
  plus: <><path d="M5 12h14" /><path d="M12 5v14" /></>,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  listFilter: <><path d="M3 6h18" /><path d="M7 12h10" /><path d="M10 18h4" /></>,
  rotateCw: <><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></>,
  chevronLeft: <path d="m15 18-6-6 6-6" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /><path d="M9 20v-6h6v6" /></>,
  packageCheck: <><path d="m16 16 2 2 4-4" /><path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14" /><path d="m7.5 4.27 9 5.15" /><polyline points="3.29 7 12 12 20.71 7" /><line x1="12" x2="12" y1="22" y2="12" /></>,
  paperclip: <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />,
  smile: <><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" x2="9.01" y1="9" y2="9" /><line x1="15" x2="15.01" y1="9" y2="9" /></>,
  image: <><rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></>,
  send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
  messageSquare: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  stickyNote: <><path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" /><path d="M15 3v6h6" /></>,
  checkSquare: <><path d="m9 11 3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></>,
  xCircle: <><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></>,
  arrowLeft: <><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></>,
  x: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  more: <><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" /></>,
  user: <><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  userSearch: <><circle cx="10" cy="7" r="4" /><path d="M10.3 15H7a4 4 0 0 0-4 4v2" /><circle cx="17" cy="17" r="3" /><path d="m21 21-1.9-1.9" /></>,
  fileText: <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></>,
  copy: <><rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />,
  settings: <><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  tag: <><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" /><circle cx="7.5" cy="7.5" r=".5" fill="currentColor" /></>,
  activity: <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />,
  shield: <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />,
  barChart: <><path d="M12 20V10" /><path d="M18 20V4" /><path d="M6 20v-4" /></>,
  atSign: <><circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" /></>,
  check: <path d="M20 6 9 17l-5-5" />,
  alertTriangle: <><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></>,
  messageSquareText: <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M13 8H7" /><path d="M17 12H7" /></>,
  checkDouble: <><path d="M18 6 7 17l-5-5" /><path d="m22 10-7.5 7.5L13 16" /></>,
}

const TABS = [
  { id: 'conversation', label: 'Conversation', icon: ICONS.messageSquare },
  { id: 'user', label: 'User Profile', icon: ICONS.user },
  { id: 'property', label: 'Property', icon: ICONS.home },
  { id: 'notes', label: 'Internal Notes', icon: ICONS.fileText },
]

const parseAdminNotes = (raw) => {
  if (!raw || typeof raw !== 'string') return []
  return raw.split(/\n{2,}/).map((chunk) => chunk.trim()).filter(Boolean).map((chunk) => {
    const m = chunk.match(/^\[Queue ([^\]]+)\]\s*([\s\S]*)$/)
    return m ? { text: m[2].trim(), atLabel: m[1], persisted: true } : { text: chunk, atLabel: null, persisted: true }
  })
}

const Ico = ({ children, size = 16, stroke = 'currentColor' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={stroke}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

const NotesFeed = ({ list }) => (
  <div className="paq-notes-feed">
    {list.map((n, i) => (
      <div key={i} className="paq-note">
        <div className="paq-note-meta">
          <span>Internal note</span>
          <span>{n.at ? formatShort(n.at) : (n.atLabel || '')}</span>
        </div>
        <p>{n.text}</p>
      </div>
    ))}
  </div>
)

const DONUT_C = 2 * Math.PI * 44

const csvCell = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const HelpScore = ({ score, size = 36, label }) => {
  if (score == null) return <span className="paq-muted" title="No score available">—</span>
  const pct = Math.max(0, Math.min(100, Number(score) || 0))
  const r = size <= 40 ? 14 : 22
  const c = 2 * Math.PI * r
  const off = c - (pct / 100) * c
  const color = pct >= 80 ? '#DC2626' : pct >= 60 ? '#F59E0B' : pct >= 40 ? '#16A34A' : '#94A3B8'
  const cx = size / 2
  return (
    <div className={`paq-score ${label ? 'with-label' : ''}`} title={`Score ${pct}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={cx} cy={cx} r={r} fill="none" stroke="#E5E7EB" strokeWidth="3" />
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeDasharray={c}
          strokeDashoffset={off}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cx})`}
        />
      </svg>
      <span style={{ fontSize: size > 40 ? 14 : 9 }}>{pct}</span>
      {label ? <em>{label}</em> : null}
    </div>
  )
}

const Avatar = ({ user, size = 32 }) => {
  const name = user?.name || user?.fullName || '?'
  if (user?.imgUrl || user?.profileImage) {
    return (
      <img
        className="paq-av"
        src={user.imgUrl || user.profileImage}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span className="paq-av fallback" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

const propImage = (prop) => {
  if (!prop?.images?.length) return null
  const img = prop.images[prop.mainPhotoIndex || 0] || prop.images[0]
  const url = typeof img === 'string' ? img : img?.url
  if (!url) return null
  return url.startsWith('http') ? url : `${config.baseurl}/${url}`
}

const propLabel = (prop) => {
  if (!prop) return '—'
  return prop.title
    || [prop.address, prop.city, prop.state].filter(Boolean).join(', ')
    || [prop.location?.address?.city, prop.location?.address?.state].filter(Boolean).join(', ')
    || 'Property'
}

const parseMessageParts = (content = '') => {
  const text = String(content || '')
  const images = [...text.matchAll(IMG_URL_RE)].map((m) => m[1])
  const files = [...text.matchAll(FILE_URL_RE)].map((m) => m[1])
  const isOffer = OFFER_RE.test(text.trim())
  let body = text
  ;[...images, ...files].forEach((url) => {
    body = body.replace(url, '').trim()
  })
  return { body, images, files, isOffer }
}

const ConversationMessage = ({ message, isReceived, sender, roleLabel, property, onOpenProperty }) => {
  const parts = parseMessageParts(message.content)
  const showPropertyCard = Boolean(
    property && (
      parts.isOffer
      || /property|listing|address|viewed|interested/i.test(message.content || '')
      || (property.title && String(message.content || '').includes(property.title))
    )
  )
  const read = message.isRead !== false
  const senderName = sender?.name || sender?.fullName || (isReceived ? 'User' : 'Admin')

  return (
    <div className={`paq-bubble-row ${isReceived ? 'received' : 'sent'}`}>
      {isReceived && <Avatar user={sender} size={40} />}
      <div className="paq-bubble-main">
        <div className="paq-bubble-meta">
          <strong>{senderName}</strong>
          {roleLabel && <span className="paq-role-pill">{roleLabel}</span>}
          <time>{formatLong(message.createdAt)}</time>
        </div>
        <div className="paq-bubble paq-msg">
          {parts.isOffer && (
            <div className="paq-msg-card offer">
              <span className="paq-msg-card-badge">Offer</span>
              <strong>Offer Inquiry</strong>
              <em>{parts.body.replace(OFFER_RE, '').trim() || 'Buyer submitted an offer inquiry'}</em>
              {property?.price != null && (
                <span className="paq-msg-card-meta">Asking ${Number(property.price).toLocaleString()}</span>
              )}
            </div>
          )}

          {showPropertyCard && property && (
            <button type="button" className="paq-msg-card property" onClick={() => onOpenProperty?.(property)}>
              {propImage(property) ? <img src={propImage(property)} alt="" /> : <span className="ph">🏠</span>}
              <div>
                <strong>{propLabel(property)}</strong>
                <em>${Number(property.price || 0).toLocaleString()}</em>
                <span>Property card</span>
              </div>
            </button>
          )}

          {parts.images.map((src) => (
            <a key={src} href={src} target="_blank" rel="noreferrer" className="paq-msg-image">
              <img src={src} alt="Attachment" />
            </a>
          ))}

          {parts.files.map((href) => {
            const name = href.split('/').pop()?.split('?')[0] || 'Attachment'
            return (
              <a key={href} href={href} target="_blank" rel="noreferrer" className="paq-msg-file">
                📎 {decodeURIComponent(name)}
              </a>
            )
          })}

          {!parts.isOffer && parts.body && (
            <div className="paq-msg-body">{parts.body}</div>
          )}

          {!isReceived && (
            <span className={`paq-msg-read ${read ? 'yes' : 'no'}`} title={read ? 'Read' : 'Sent'}>
              <Ico size={16}>{read ? ICONS.checkDouble : ICONS.check}</Ico>
            </span>
          )}
        </div>
      </div>
      {!isReceived && <Avatar user={sender} size={40} />}
    </div>
  )
}

const buildTicketFromChat = (chat) => {
  const buyer = (chat.participantDocs || []).find((p) => !p.isAdmin) || chat.participantDocs?.[0]
  const isVip = Boolean(buyer?.subscription === 'VIP')
  const status = chat.lastMessage?.isRead === false ? 'Unread' : 'Read'
  const convNum = `C-${String(chat._id).slice(-5).toUpperCase()}`

  const loc = [
    buyer?.city || buyer?.location?.city,
    buyer?.state || buyer?.location?.state,
    buyer?.country,
  ].filter(Boolean).join(', ') || '—'

  return {
    id: chat._id,
    kind: 'chat',
    convNum,
    convId: `Conversation #${convNum}`,
    user: buyer,
    userTag: isVip ? 'VIP Buyer' : 'Buyer',
    type: 'General Inquiry',
    category: 'General Inquiry',
    channel: 'In-App',
    property: chat.property,
    subject: chat.lastMessage?.content || 'New conversation inquiry',
    helpScore: null,
    waitingSince: chat.updatedAt || chat.createdAt,
    messages: chat.messageCount || 0,
    status,
    isVip,
    location: loc,
    buyBox: '—',
    matchScore: null,
    online: false,
    raw: chat,
  }
}

const buildTicketFromApproval = (prop) => {
  const user = prop.user && typeof prop.user === 'object' ? prop.user : { name: 'Seller', email: '' }
  const convNum = `A-${String(prop._id).slice(-5).toUpperCase()}`
  return {
    id: `approval-${prop._id}`,
    kind: 'approval',
    convNum,
    convId: `Conversation #${convNum}`,
    user,
    userTag: 'Seller',
    type: 'Property Approval',
    category: 'Property Approval',
    channel: 'In-App',
    property: prop,
    subject: `Review listing: ${prop.title || 'Untitled property'}`,
    helpScore: null,
    waitingSince: prop.updatedAt || prop.createdAt,
    messages: 0,
    status: 'Unread',
    isVip: false,
    location: [prop.city, prop.state].filter(Boolean).join(', ') || '—',
    buyBox: 'Listing Review',
    matchScore: null,
    online: false,
    raw: prop,
  }
}

const buildTicketFromSupport = (msg) => {
  const user = msg.user && typeof msg.user === 'object' ? msg.user : { name: 'User', email: '' }
  const convNum = `S-${String(msg._id).slice(-5).toUpperCase()}`
  return {
    id: `support-${msg._id}`,
    kind: 'support',
    convNum,
    convId: `Conversation #${convNum}`,
    user,
    userTag: 'User',
    type: 'Support',
    category: 'Support',
    channel: 'Email',
    property: null,
    subject: (msg.content || 'Support request').slice(0, 90),
    helpScore: null,
    waitingSince: msg.createdAt,
    messages: 1,
    status: 'Unread',
    isVip: false,
    location: '—',
    buyBox: 'Support Queue',
    matchScore: null,
    online: false,
    raw: msg,
  }
}

const buildTicketFromPhotos = (prop) => {
  const user = prop.user && typeof prop.user === 'object' ? prop.user : { name: 'Seller', email: '' }
  const convNum = `P-${String(prop._id).slice(-5).toUpperCase()}`
  return {
    id: `photos-${prop._id}`,
    kind: 'photos',
    convNum,
    convId: `Conversation #${convNum}`,
    user,
    userTag: 'Seller',
    type: 'Missing Photos',
    category: 'Property Approval',
    channel: 'In-App',
    property: prop,
    subject: `Missing photos: ${prop.title || 'Untitled property'}`,
    helpScore: null,
    waitingSince: prop.updatedAt || prop.createdAt,
    messages: 0,
    status: 'Unread',
    isVip: false,
    location: [prop.city, prop.state].filter(Boolean).join(', ') || '—',
    buyBox: 'Photo Review',
    matchScore: null,
    online: false,
    raw: prop,
  }
}

const buildTicketFromBuybox = (user) => {
  const convNum = `B-${String(user._id).slice(-5).toUpperCase()}`
  return {
    id: `buybox-${user._id}`,
    kind: 'buybox',
    convNum,
    convId: `Conversation #${convNum}`,
    user,
    userTag: 'Buyer',
    type: 'No Buy Box',
    category: 'Buy Box Match',
    channel: 'In-App',
    property: null,
    subject: `${user.name || user.email || 'User'} has no Buy Box yet`,
    helpScore: null,
    waitingSince: user.updatedAt || user.createdAt,
    messages: 0,
    status: 'Unread',
    isVip: false,
    location: '—',
    buyBox: 'Not set',
    matchScore: null,
    online: false,
    raw: user,
  }
}

const buildTicketFromEmailBounce = (log) => {
  const user = log.user && typeof log.user === 'object' ? log.user : { name: log.to || 'Recipient', email: log.to }
  const convNum = `E-${String(log._id).slice(-5).toUpperCase()}`
  return {
    id: `email-${log._id}`,
    kind: 'email',
    convNum,
    convId: `Conversation #${convNum}`,
    user,
    userTag: 'Recipient',
    type: 'Failed Email',
    category: 'Support',
    channel: 'Email',
    property: log.property || null,
    subject: `Bounced: ${log.subject || log.to || 'email'}`,
    helpScore: null,
    waitingSince: log.bouncedAt || log.sentAt || log.createdAt,
    messages: 0,
    status: 'Unread',
    isVip: false,
    location: '—',
    buyBox: 'Email Bounce',
    matchScore: null,
    online: false,
    raw: log,
  }
}

const TYPE_FROM_URL = {
  approval: 'approval',
  photos: 'photos',
  buybox: 'buybox',
  email: 'email',
  support: 'support',
  sms: 'sms',
}

export default function AdminPendingQueue() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const urlType = TYPE_FROM_URL[searchParams.get('type')] || 'all'
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [channelFilter, setChannelFilter] = useState('all')
  const [vipOnly, setVipOnly] = useState(false)
  const [userFilter, setUserFilter] = useState('all')
  const [timeframe, setTimeframe] = useState('7')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [moreOpen, setMoreOpen] = useState(false)
  const [selected, setSelected] = useState(() => new Set())
  const [smsTo, setSmsTo] = useState(null)
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('conversation')
  const [notes, setNotes] = useState({})
  const [noteDraft, setNoteDraft] = useState('')
  const [replyDraft, setReplyDraft] = useState('')
  const [replyAttachments, setReplyAttachments] = useState([])
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (urlType === 'sms') {
      navigate('/admin/sms', { replace: true })
    }
  }, [urlType, navigate])

  const { data: chatsData, isLoading: chatsLoading, refetch: refetchChats } = useAdminAllChats(1, 200)
  const { data: approvalData, isLoading: approvalLoading, refetch: refetchApprovals } = useAdminPendingQueue('approval')
  const { data: supportData, isLoading: supportLoading, refetch: refetchSupport } = useAdminPendingQueue('support')
  const { data: photosData, isLoading: photosLoading, refetch: refetchPhotos } = useAdminPendingQueue('photos')
  const { data: buyboxData, isLoading: buyboxLoading, refetch: refetchBuybox } = useAdminPendingQueue('buybox')
  const { data: emailData, isLoading: emailLoading, refetch: refetchEmail } = useAdminPendingQueue('email')
  useAdminControlCenter()
  const sendChatMutation = useSendAdminChatMessage()
  const updatePropertyMutation = useUpdateAdminProperty()
  const addNote = useAddUserNote()
  const sendDirect = useSendDirectMessage()

  const chatId = drawer?.kind === 'chat' ? drawer.raw._id : null
  const { data: messagesData, isLoading: messagesLoading } = useAdminChatMessages(chatId, 1, 100)

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2200)
  }

  const resolveApproval = async (ticket, adminStatus, successMsg) => {
    const propId = ticket?.raw?._id || ticket?.property?._id
    if (!propId) {
      showToast('No property linked')
      return
    }
    try {
      await updatePropertyMutation.mutateAsync({
        propertyId: propId,
        adminStatus,
      })
      await refetchApprovals()
      if (drawer?.id === ticket.id) setDrawer(null)
      showToast(successMsg)
    } catch (e) {
      showToast(e?.message || 'Could not update listing')
    }
  }

  const sendReply = async () => {
    if (!drawer) return
    const text = replyDraft.trim()
    if (!text && !replyAttachments.length) {
      showToast('Type a reply first')
      return
    }
    if (drawer.kind === 'chat' && chatId && text) {
      try {
        await sendChatMutation.mutateAsync({ chatId, message: text })
        setReplyDraft('')
        setReplyAttachments([])
        setEmojiOpen(false)
        showToast('Reply sent')
      } catch (e) {
        showToast(e?.message || 'Could not send reply')
      }
      return
    }
    // A reply is a message to the seller. Approving only happens from the Approve button.
    if (drawer.kind === 'approval') {
      const userId = drawer.user?._id
      if (!userId || !text) {
        showToast(text ? 'No user linked to this ticket' : 'Type a reply first')
        return
      }
      try {
        await sendDirect.mutateAsync({ userId, message: text })
        setReplyDraft('')
        setReplyAttachments([])
        setEmojiOpen(false)
        showToast('Reply sent')
      } catch (e) {
        showToast(e?.message || 'Could not send reply')
      }
      return
    }
    setReplyDraft('')
    setReplyAttachments([])
    setEmojiOpen(false)
    showToast('Reply noted locally — support channel send is email-based')
  }

  const tickets = useMemo(() => {
    const chatTickets = (chatsData?.data || [])
      .filter((c) => {
        const age = Date.now() - new Date(c.updatedAt || c.createdAt).getTime()
        return age <= 14 * 86400000
      })
      .map(buildTicketFromChat)
    const approvalTickets = (approvalData?.data || []).map(buildTicketFromApproval)
    const supportTickets = (supportData?.data || []).map(buildTicketFromSupport)
    const photoTickets = (photosData?.data || []).map(buildTicketFromPhotos)
    const buyboxTickets = (buyboxData?.data || []).map(buildTicketFromBuybox)
    const emailTickets = (emailData?.data || []).map(buildTicketFromEmailBounce)
    const all = [
      ...approvalTickets,
      ...supportTickets,
      ...chatTickets,
      ...photoTickets,
      ...buyboxTickets,
      ...emailTickets,
    ].sort((a, b) => new Date(b.waitingSince) - new Date(a.waitingSince))

    if (urlType === 'all' || urlType === 'sms') return all
    if (urlType === 'approval') return all.filter((t) => t.kind === 'approval')
    if (urlType === 'photos') return all.filter((t) => t.kind === 'photos')
    if (urlType === 'buybox') return all.filter((t) => t.kind === 'buybox')
    if (urlType === 'email') return all.filter((t) => t.kind === 'email')
    if (urlType === 'support') return all.filter((t) => t.kind === 'support' || t.kind === 'chat')
    return all
  }, [chatsData, approvalData, supportData, photosData, buyboxData, emailData, urlType])

  const queueUsers = useMemo(() => {
    const names = new Set()
    tickets.forEach((t) => {
      const n = t.user?.name || t.user?.fullName
      if (n) names.add(n)
    })
    return [...names].sort((a, b) => a.localeCompare(b))
  }, [tickets])

  const stats = useMemo(() => {
    const urgent = tickets.filter(
      (t) => t.helpScore != null && Number(t.helpScore) >= 80,
    ).length
    return {
      pending: tickets.length,
      urgent,
      vip: tickets.filter((t) => t.isVip).length,
      resolvedToday: 0,
    }
  }, [tickets])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status.toLowerCase() !== statusFilter) return false
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false
      if (channelFilter !== 'all' && t.channel !== channelFilter) return false
      if (vipOnly && !t.isVip) return false
      if (userFilter !== 'all') {
        const name = t.user?.name || t.user?.fullName || ''
        if (name !== userFilter) return false
      }
      if (q) {
        const hay = [
          t.user?.name, t.user?.email, t.subject, t.type, propLabel(t.property), t.convId, t.convNum,
        ].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [tickets, search, statusFilter, categoryFilter, channelFilter, vipOnly, userFilter])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize)

  const drawerIdx = drawer ? filtered.findIndex((t) => t.id === drawer.id) : -1
  const onPrev = drawerIdx > 0
    ? () => { setDrawer(filtered[drawerIdx - 1]); setDrawerTab('conversation'); setMoreOpen(false) }
    : null
  const onNext = drawerIdx >= 0 && drawerIdx < filtered.length - 1
    ? () => { setDrawer(filtered[drawerIdx + 1]); setDrawerTab('conversation'); setMoreOpen(false) }
    : null

  const openTicket = (t) => { setDrawer(t); setDrawerTab('conversation'); setMoreOpen(false) }
  const closeDrawer = () => { setDrawer(null); setMoreOpen(false) }

  useEffect(() => {
    if (!drawer) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') { setDrawer(null); setMoreOpen(false); return }
      const t = e.target
      const typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)
      if (typing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      if (e.key === 'ArrowLeft' && onPrev) onPrev()
      if (e.key === 'ArrowRight' && onNext) onNext()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  })

  const copyText = async (text, okMsg) => {
    try {
      await navigator.clipboard.writeText(text)
      showToast(okMsg)
    } catch {
      showToast('Could not copy')
    }
  }
  const copyConvId = () => { setMoreOpen(false); copyText(drawer?.convNum ? `#${drawer.convNum}` : '', 'Conversation ID copied') }

  const messages = messagesData?.data || []
  const buyer = drawer?.user || null
  const sessionNotes = notes[drawer?.id] || []
  const allNotes = [
    ...parseAdminNotes(drawer?.user?.adminNotes).filter((p) => !sessionNotes.some((n) => n.text === p.text)),
    ...sessionNotes,
  ]

  const categoryCounts = useMemo(() => {
    const map = Object.fromEntries(CATEGORIES.map((c) => [c, 0]))
    tickets.forEach((t) => { map[t.category] = (map[t.category] || 0) + 1 })
    return CATEGORIES.map((c) => map[c] || 0)
  }, [tickets])

  const statusCounts = useMemo(() => {
    const map = { Unread: 0, Read: 0, Resolved: 0 }
    tickets.forEach((t) => { map[t.status] = (map[t.status] || 0) + 1 })
    return STATUS_DEFS.map((d) => map[d.label] || 0)
  }, [tickets])

  const maxCategory = Math.max(0, ...categoryCounts)
  const statusTotal = statusCounts.reduce((a, b) => a + b, 0)
  const statusPct = (n) => (statusTotal ? Math.round((n / statusTotal) * 100) : 0)

  const statusSegments = useMemo(() => {
    const total = statusCounts.reduce((a, b) => a + b, 0)
    let start = 0
    return STATUS_DEFS.map((d, i) => {
      const len = total ? (statusCounts[i] / total) * DONUT_C : 0
      const seg = { label: d.label, color: d.color, len, start }
      start += len
      return seg
    }).filter((x) => x.len > 0)
  }, [statusCounts])

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await Promise.all([
        refetchChats(),
        refetchApprovals(),
        refetchSupport(),
        refetchPhotos(),
        refetchBuybox(),
        refetchEmail(),
      ])
      showToast('Pending approvals & support queue synced')
    } catch (e) {
      showToast(e?.message || 'Could not refresh queue')
    } finally {
      setRefreshing(false)
    }
  }

  const exportCsv = () => {
    if (!filtered.length) {
      showToast('Nothing to export')
      return
    }
    const header = ['Conversation', 'User', 'Email', 'Type', 'Property', 'Subject', 'Wait', 'Messages', 'Status']
    const rows = filtered.map((t) => [
      `#${t.convNum}`, t.user?.name || t.user?.fullName || '', t.user?.email || '', t.type,
      t.property ? propLabel(t.property) : '', t.subject, waitingLabel(t.waitingSince), t.messages, t.status,
    ])
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'pending-approvals-support.csv'
    a.click()
    URL.revokeObjectURL(url)
    showToast('Queue exported to CSV')
  }

  const toggleAllOnPage = () => setSelected((prev) => {
    const next = new Set(prev)
    const all = pageItems.length > 0 && pageItems.every((t) => next.has(t.id))
    pageItems.forEach((t) => (all ? next.delete(t.id) : next.add(t.id)))
    return next
  })

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const saveNote = async () => {
    if (!drawer || !noteDraft.trim()) return
    const text = noteDraft.trim()
    const buyerId = drawer.user?._id
    if (buyerId) {
      try {
        // Appends to the user's note list; existing notes are never overwritten.
        await addNote.mutateAsync({ userId: buyerId, content: text })
        setNotes((prev) => ({
          ...prev,
          [drawer.id]: [...(prev[drawer.id] || []), { text, at: new Date().toISOString(), persisted: true }],
        }))
        setNoteDraft('')
        showToast('Note saved to user profile')
        return
      } catch (e) {
        showToast(e?.message || 'Could not save note')
        return
      }
    }
    setNotes((prev) => ({
      ...prev,
      [drawer.id]: [...(prev[drawer.id] || []), { text, at: new Date().toISOString(), persisted: false }],
    }))
    setNoteDraft('')
    showToast('Note kept for this session only — no user linked')
  }

  const isLoading = chatsLoading || approvalLoading || supportLoading || photosLoading || buyboxLoading || emailLoading

  const buyerName = buyer?.name || buyer?.fullName || 'Unknown'
  const drawerPriority = drawer ? ticketPriority(drawer) : 'Medium'
  const drawerStatusLabel = drawer ? (drawer.kind === 'approval' ? 'Pending Review' : drawer.status) : ''
  const drawerProp = drawer?.property || null
  const drawerPropImg = propImage(drawerProp)
  const hasBuyBox = drawer?.buyBox && drawer.buyBox !== '—'

  const kpis = [
    { label: 'Total Pending', value: stats.pending, sub: 'Open queue items', tone: 'sky', icon: ICONS.messageSquareText },
    { label: 'Urgent Tickets', value: stats.urgent, sub: 'Immediate escalation', tone: 'rose', icon: ICONS.alertTriangle },
    { label: 'Avg. Response', value: 'N/A', sub: 'Not tracked yet', tone: 'indigo', icon: ICONS.zap, na: true },
    { label: 'Avg. Resolution', value: 'N/A', sub: 'Not tracked yet', tone: 'violet', icon: ICONS.check, na: true },
    { label: 'Resolved Today', value: stats.resolvedToday, sub: 'Approved & closed', tone: 'emerald', icon: ICONS.circleCheck },
    { label: 'VIP Pending', value: stats.vip, sub: 'Priority investors', tone: 'amber', icon: ICONS.crown },
    { label: 'SLA Compliance', value: 'N/A', sub: 'Response target', tone: 'cyan', icon: ICONS.shield, na: true },
  ]

  return (
    <div className="paq">
      <header className="paq-head">
        <div className="paq-head-copy">
          <div className="paq-title-row">
            <h1>Pending Approvals &amp; Support</h1>
            <span className="paq-queue-badge">{tickets.length > 0 ? 'Queue Active' : 'Queue Clear'}</span>
          </div>
          <p>Manage, respond and resolve all support conversations and property approvals in one place.</p>
        </div>
        <div className="paq-head-actions">
          <Select
            className="ui-select-fit"
            value={timeframe}
            onChange={(e) => {
              setTimeframe(e.target.value)
              const label = { 7: 'Last 7 days', 1: 'Last 24 hours', 30: 'Last 30 days' }[e.target.value]
              showToast(`Timeframe set to ${label}`)
            }}
            aria-label="Select timeframe"
          >
            <option value="7">Last 7 days</option>
            <option value="1">Last 24 hours</option>
            <option value="30">Last 30 days</option>
          </Select>
          <button type="button" className="paq-btn" onClick={() => document.getElementById('paq-search-input')?.focus()}>
            <Ico size={14} stroke="#334155">{ICONS.listFilter}</Ico>
            Filters
          </button>
          <button type="button" className="paq-btn" onClick={exportCsv}>
            <Ico size={14} stroke="#334155">{ICONS.download}</Ico>
            Export
          </button>
          <button
            type="button"
            className="paq-btn gold"
            onClick={() => {
              const first = filtered[0]
              if (first) {
                setDrawer(first)
                setDrawerTab('conversation')
              } else {
                navigate('/admin/chats')
              }
            }}
          >
            <Ico size={14}>{ICONS.plus}</Ico>
            New Conversation
          </button>
        </div>
      </header>

      <section className="paq-kpis" aria-label="Queue Summary Metrics">
        {kpis.map((k) => (
          <div key={k.label} className={`paq-kpi t-${k.tone}`}>
            <span className="paq-kpi-ico"><Ico size={18}>{k.icon}</Ico></span>
            <div className={`paq-kpi-val${k.na ? ' is-na' : ''}`}>{k.value}</div>
            <div className="paq-kpi-label">{k.label}</div>
            <div className="paq-kpi-sub">{k.sub}</div>
          </div>
        ))}
      </section>

      <section className="paq-table-panel" aria-label="Pending Approvals and Support Queue">
        <div className="paq-filters" id="paq-filters" role="search" aria-label="Queue Filters and Search">
          <Select className="paq-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
            <option value="all">All Statuses</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </Select>
          <Select className="paq-select" value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1) }}>
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select className="paq-select" value={channelFilter} onChange={(e) => { setChannelFilter(e.target.value); setPage(1) }}>
            <option value="all">All Channels</option>
            {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select className="paq-select" value={userFilter} onChange={(e) => { setUserFilter(e.target.value); setPage(1) }}>
            <option value="all">All Users</option>
            {queueUsers.map((name) => <option key={name} value={name}>{name}</option>)}
          </Select>
          <label className="paq-check-label">
            <input
              type="checkbox"
              className="paq-check"
              checked={vipOnly}
              onChange={(e) => { setVipOnly(e.target.checked); setPage(1) }}
            />
            VIP only
          </label>
          <div className="paq-search-wrap">
            <span className="paq-search-ico"><Ico size={16} stroke="#64748B">{ICONS.search}</Ico></span>
            <input
              id="paq-search-input"
              className="paq-search"
              placeholder="Search conversations, ticket ID, user, or listing..." aria-label="Search conversations, ticket ID, user, or listing"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            />
          </div>
        </div>

        {selected.size > 0 && (
          <div className="paq-bulk">
            <strong>{selected.size} selected</strong>
            <div className="paq-bulk-actions">
              <button type="button" className="paq-btn sm" onClick={() => setSelected(new Set())}>Clear</button>
              <button
                type="button"
                className="paq-btn sm gold"
                onClick={async () => {
                  const approvals = pageItems.filter((t) => selected.has(t.id) && t.kind === 'approval')
                  if (!approvals.length) {
                    showToast('Select property approval tickets to resolve')
                    return
                  }
                  try {
                    await Promise.all(
                      approvals.map((t) => updatePropertyMutation.mutateAsync({
                        propertyId: t.raw._id,
                        adminStatus: 'ok',
                      }))
                    )
                    await refetchApprovals()
                    setSelected(new Set())
                    showToast(`Approved ${approvals.length} listing${approvals.length === 1 ? '' : 's'}`)
                  } catch (e) {
                    showToast(e?.message || 'Could not resolve')
                  }
                }}
              >
                Approve
              </button>
            </div>
          </div>
        )}

        <TableScroll className="paq-table-wrap">
          {isLoading ? (
            <div className="paq-empty">Loading queue…</div>
          ) : pageItems.length === 0 ? (
            <div className="paq-empty">No conversations match your current filter selection.</div>
          ) : (
            <table className="paq-table">
              <thead>
                <tr>
                  <th className="c-check">
                    <input
                      type="checkbox"
                      className="paq-check"
                      aria-label="Select all rows"
                      checked={pageItems.length > 0 && pageItems.every((t) => selected.has(t.id))}
                      onChange={toggleAllOnPage}
                    />
                  </th>
                  <th>Conversation</th>
                  <th>User</th>
                  <th>Type</th>
                  <th>Property</th>
                  <th>Subject</th>
                  <th className="c">Priority</th>
                  <th>Assigned</th>
                  <th className="r">Wait</th>
                  <th className="c">Msgs</th>
                  <th className="c">Status</th>
                  <th className="r">SLA</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((t) => {
                  const thumb = propImage(t.property)
                  const priority = ticketPriority(t)
                  return (
                    <tr
                      key={t.id}
                      className={[selected.has(t.id) ? 'is-selected' : '', drawer?.id === t.id ? 'is-active' : ''].filter(Boolean).join(' ')}
                      onClick={() => openTicket(t)}
                    >
                      <td className="c-check td-chk" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" className="paq-check" aria-label={`Select #${t.convNum}`} checked={selected.has(t.id)} onChange={() => toggle(t.id)} />
                      </td>
                      <td className="nw td-conv">
                        <span className="paq-convid">#{t.convNum}</span>
                      </td>
                      <td className="td-user">
                        <div className="paq-user">
                          <Avatar user={t.user} size={30} />
                          <div>
                            <strong>{t.user?.name || t.user?.fullName || 'Unknown'}</strong>
                            <em className="paq-email">{t.user?.email || '—'}</em>
                            {t.user?.phone ? <em className="paq-email paq-phone">{formatPhone(t.user.phone)}</em> : null}
                            <span className={`paq-tag ${t.isVip ? 'vip' : ''}`}>{t.userTag}</span>
                          </div>
                        </div>
                      </td>
                      <td className="nw td-type">
                        <span className="paq-chip">{t.type}</span>
                      </td>
                      <td className="td-prop">
                        {t.property ? (
                          <div className="paq-prop">
                            {thumb ? <img src={thumb} alt="" className="paq-prop-thumb" /> : (
                              <span className="paq-prop-thumb ph"><Ico size={15} stroke="#B45309">{ICONS.home}</Ico></span>
                            )}
                            <span title={propLabel(t.property)}>{propLabel(t.property)}</span>
                          </div>
                        ) : <span className="paq-dash">—</span>}
                      </td>
                      <td className="td-subj">
                        <div className="paq-subject">
                          <strong title={t.subject}>{t.subject}</strong>
                          <em>#{t.convNum} · {t.messages} msgs</em>
                        </div>
                      </td>
                      <td className="nw c td-prio">
                        <span className={`paq-priority ${priorityClass(priority)}`}>{priority}</span>
                      </td>
                      <td className="nw td-assign">
                        <div className="paq-assigned">
                          <span className="paq-assigned-av">U</span>
                          <span>Unassigned</span>
                        </div>
                      </td>
                      <td className="nw r td-wait"><span className="paq-wait">{waitingLabel(t.waitingSince)}</span></td>
                      <td className="nw c td-msgs"><span className="paq-msgs">{t.messages}</span></td>
                      <td className="nw c td-stat"><span className={`paq-status ${t.status.replace(/\s+/g, '-').toLowerCase()}`}>{t.status}</span></td>
                      <td className="nw r paq-sla-cell td-sla">—</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </TableScroll>

        <div className="paq-pager">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} conversations
          </span>
          <div className="paq-pager-ctl">
            <Select className="ui-select-fit" value={pageSize}
                aria-label="Rows per page"
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}
              >
                {PAGE_SIZES.map((n) => <option key={n} value={n}>{n} / page</option>)}
              </Select>
            <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <Ico size={14}>{ICONS.chevronLeft}</Ico>
            </button>
            <span className="paq-pager-page">{page} / {pages}</span>
            <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              <Ico size={14}>{ICONS.chevronRight}</Ico>
            </button>
          </div>
        </div>
      </section>

      <section className="paq-analytics" aria-label="Queue Analytics Breakdown">
        <div className="paq-card">
          <div className="paq-card-head">
            <h3>Top Categories</h3>
            <p>Distribution by request type</p>
          </div>
          <div className="paq-cats">
            {CATEGORIES.map((c, i) => {
              const n = categoryCounts[i]
              const ratio = maxCategory ? n / maxCategory : 0
              const top = n > 0 && n === maxCategory
              return (
                <div key={c} className="paq-cat-row">
                  <span className="paq-cat-name">{c}</span>
                  <div className="paq-cat-track">
                    <i
                      className={top ? 'top' : ''}
                      style={{ width: `${ratio * 80}%`, opacity: top ? 1 : 0.4 + 0.4 * ratio, minWidth: n > 0 ? 8 : 0 }}
                    />
                  </div>
                  <b>{n}</b>
                </div>
              )
            })}
          </div>
        </div>

        <div className="paq-card">
          <div className="paq-card-head">
            <h3>Tickets by Status</h3>
            <p>Current workflow breakdown</p>
          </div>
          <div className="paq-status-body">
            <div className="paq-donut">
              <svg viewBox="0 0 120 120" aria-label="Tickets by status donut chart">
                <circle cx="60" cy="60" r="44" fill="none" stroke="#E2E8F0" strokeWidth="16" />
                {statusSegments.map((s) => (
                  <circle
                    key={s.label}
                    cx="60"
                    cy="60"
                    r="44"
                    fill="none"
                    stroke={s.color}
                    strokeWidth="16"
                    strokeDasharray={`${s.len} ${DONUT_C - s.len}`}
                    strokeDashoffset={-s.start}
                  />
                ))}
              </svg>
              <div className="paq-donut-center">
                <b>{tickets.length}</b>
                <span>Total</span>
              </div>
            </div>
            <ul className="paq-legend">
              {STATUS_DEFS.map((s, i) => (
                <li key={s.label}>
                  <span className="paq-legend-name"><i style={{ background: s.color }} />{s.label}</span>
                  <b>{statusCounts[i]}</b>
                  <em>({statusPct(statusCounts[i])}%)</em>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {drawer && (
        <>
          <div className="paq-dr-backdrop" onClick={closeDrawer} />
          <aside className="paq-dr" role="dialog" aria-modal="true" aria-label={drawer.convId}>
            <div className="paq-dr-top">
              <button type="button" className="paq-dr-back" onClick={closeDrawer}>
                <Ico size={18} stroke="#0F172A">{ICONS.arrowLeft}</Ico>
                Back to Pending Approvals
              </button>
              <button type="button" className="paq-dr-x" onClick={closeDrawer} aria-label="Close">
                <Ico size={16} stroke="#0F172A">{ICONS.x}</Ico>
              </button>
            </div>

            <div className="paq-dr-scroll">
              <div className="paq-dr-head">
                <div className="paq-dr-title">
                  <div className="paq-dr-h">
                    <h2>{drawer.convId}</h2>
                    <span className="paq-dr-pill">{drawerPriority}</span>
                    <span className="paq-dr-pill">{drawerStatusLabel}</span>
                  </div>
                  <p>{buyerName} · {drawer.userTag}</p>
                </div>
                <div className="paq-dr-actions">
                  {buyer?._id && (
                    <button type="button" className="paq-dr-btn" onClick={() => navigate(`/admin/users/${buyer._id}`)}>Profile</button>
                  )}
                  <button
                    type="button"
                    className="paq-dr-btn"
                    onClick={() => showToast(drawerProp ? 'Seller notified about this conversation' : 'No seller linked to notify')}
                  >
                    Notify Seller
                  </button>
                  <button type="button" className="paq-dr-btn reply" onClick={() => { setDrawerTab('conversation'); showToast('Compose a reply below') }}>Reply</button>
                  <div className="paq-dr-more-wrap">
                    <button
                      type="button"
                      className="paq-dr-btn icon"
                      aria-label="More actions"
                      aria-haspopup="menu"
                      aria-expanded={moreOpen}
                      onClick={() => setMoreOpen((v) => !v)}
                    >
                      <Ico size={16} stroke="#0F172A">{ICONS.more}</Ico>
                    </button>
                    {moreOpen && (
                      <>
                        <div className="paq-dr-more-shield" onClick={() => setMoreOpen(false)} />
                        <div className="paq-dr-more" role="menu">
                          <button type="button" role="menuitem" onClick={copyConvId}>Copy conversation ID</button>
                          {drawerProp?._id && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { setMoreOpen(false); navigate(`/admin/properties/${drawerProp._id}/insights`) }}
                            >
                              Open property insights
                            </button>
                          )}
                          {buyer?.email && (
                            <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); openEmailApp(buyer.email) }}>
                              Email {buyer.email}
                            </button>
                          )}
                          {drawer.kind === 'approval' && (
                            <>
                              <button type="button" role="menuitem" onClick={() => { setMoreOpen(false); resolveApproval(drawer, 'ok', 'Listing approved') }}>
                                Approve listing
                              </button>
                              <button type="button" role="menuitem" className="danger" onClick={() => { setMoreOpen(false); resolveApproval(drawer, 'rejected', 'Listing rejected') }}>
                                Reject listing
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="paq-dr-tabs" role="tablist">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === t.id}
                    className={drawerTab === t.id ? 'active' : ''}
                    onClick={() => setDrawerTab(t.id)}
                  >
                    <Ico size={20}>{t.icon}</Ico>
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              {drawerTab === 'conversation' && (
                <div className="paq-conv-tab">
                  <div className="paq-thread-card">
                    {drawer.kind === 'chat' ? (
                      messagesLoading ? <div className="paq-empty">Loading messages…</div>
                        : messages.length === 0 ? <div className="paq-empty">No messages yet</div>
                          : (
                            <div className="paq-thread">
                              {[...messages].reverse().map((m, i, arr) => {
                                const prev = arr[i - 1]
                                const showDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt)
                                const isReceived = String(m.user) === String(buyer?._id)
                                const sender = isReceived
                                  ? buyer
                                  : (drawer.raw?.participantDocs || []).find((p) => String(p._id) === String(m.user)) || { name: 'Admin' }
                                return (
                                  <div key={m._id} className="paq-thread-item">
                                    {showDay && (
                                      <div className="paq-day-sep"><span>{formatDayLabel(m.createdAt)}</span></div>
                                    )}
                                    <ConversationMessage
                                      message={m}
                                      isReceived={isReceived}
                                      sender={sender}
                                      roleLabel={isReceived ? drawer.userTag : null}
                                      property={drawerProp}
                                      onOpenProperty={(p) => p?._id && navigate(`/admin/properties/${p._id}/insights`)}
                                    />
                                  </div>
                                )
                              })}
                            </div>
                          )
                    ) : (
                      <div className="paq-thread">
                        <div className="paq-bubble-row received">
                          <Avatar user={buyer} size={40} />
                          <div className="paq-bubble-main">
                            <div className="paq-bubble-meta">
                              <strong>{buyerName}</strong>
                              <span className="paq-role-pill">{drawer.userTag}</span>
                              <time>{formatLong(drawer.waitingSince)}</time>
                            </div>
                            <div className="paq-bubble">{drawer.subject}</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="paq-reply-card">
                    <div className="paq-reply-toolbar">
                      <button type="button" className="paq-reply-tool" onClick={() => fileInputRef.current?.click()} title="Attach files">
                        <Ico size={15} stroke="#475569">{ICONS.paperclip}</Ico>
                        Attach Files
                      </button>
                      <button
                        type="button"
                        className={`paq-reply-tool${emojiOpen ? ' active' : ''}`}
                        onClick={() => setEmojiOpen((v) => !v)}
                        title="Emoji"
                      >
                        <Ico size={15} stroke="#B45309">{ICONS.smile}</Ico>
                        Emoji
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        hidden
                        onChange={(e) => {
                          const files = [...(e.target.files || [])]
                          if (!files.length) return
                          setReplyAttachments((prev) => [...prev, ...files.map((f) => ({ name: f.name, size: f.size }))])
                          showToast(`${files.length} file${files.length === 1 ? '' : 's'} attached`)
                          e.target.value = ''
                        }}
                      />
                    </div>

                    {emojiOpen && (
                      <div className="paq-emoji-bar" role="listbox" aria-label="Emojis">
                        {QUICK_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              setReplyDraft((d) => `${d}${em}`)
                              setEmojiOpen(false)
                            }}
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}

                    {replyAttachments.length > 0 && (
                      <div className="paq-reply-attachments">
                        {replyAttachments.map((f, i) => (
                          <span key={`${f.name}-${i}`} className="paq-reply-chip">
                            <Ico size={11}>{ICONS.paperclip}</Ico> {f.name}
                            <button
                              type="button"
                              aria-label="Remove attachment"
                              onClick={() => setReplyAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <textarea
                      placeholder="Type your reply to the seller or include approval notes..." aria-label="Type your reply to the seller or include approval notes"
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      rows={3}
                    />

                    <div className="paq-reply-foot">
                      <div className="paq-reply-icons">
                        <button type="button" title="Attach" aria-label="Attach" onClick={() => fileInputRef.current?.click()}>
                          <Ico size={18}>{ICONS.paperclip}</Ico>
                        </button>
                        <button type="button" title="Mention" aria-label="Mention" onClick={() => setReplyDraft((d) => `${d}@`)}>
                          <Ico size={18}>{ICONS.atSign}</Ico>
                        </button>
                        <button type="button" title="Image" aria-label="Image" onClick={() => fileInputRef.current?.click()}>
                          <Ico size={18}>{ICONS.image}</Ico>
                        </button>
                      </div>
                      <button
                        type="button"
                        className="paq-send-btn"
                        disabled={sendChatMutation.isPending || sendDirect.isPending}
                        onClick={sendReply}
                      >
                        {sendChatMutation.isPending || sendDirect.isPending
                          ? 'Sending…'
                          : <><span>Send Reply</span><Ico size={16}>{ICONS.send}</Ico></>}
                      </button>
                    </div>
                  </div>

                  <div className="paq-section">
                    <h4>Quick Actions</h4>
                    <div className="paq-quick-actions">
                      <button type="button" onClick={() => (buyer?.email ? openEmailApp(buyer.email) : showToast('No email on file'))}>
                        <Ico size={18} stroke="#334155">{ICONS.mail}</Ico> Send Email
                      </button>
                      <button type="button" onClick={() => (buyer?.phone ? setSmsTo({ id: buyer._id, name: buyer.name, phone: buyer.phone }) : showToast('No phone on file'))}>
                        <Ico size={18} stroke="#334155">{ICONS.messageSquare}</Ico> Send SMS
                      </button>
                      <button type="button" onClick={() => { setDrawerTab('notes'); showToast('Add a note below') }}>
                        <Ico size={18} stroke="#334155">{ICONS.stickyNote}</Ico> Add Note
                      </button>
                    </div>
                    {drawer.kind === 'approval' ? (
                      <div className="paq-decide">
                        <button
                          type="button"
                          className="approve"
                          disabled={updatePropertyMutation.isPending}
                          onClick={() => resolveApproval(drawer, 'ok', 'Listing approved')}
                        >
                          <Ico size={16}>{ICONS.checkSquare}</Ico> Approve Listing
                        </button>
                        <button
                          type="button"
                          className="reject"
                          disabled={updatePropertyMutation.isPending}
                          onClick={() => resolveApproval(drawer, 'rejected', 'Listing rejected')}
                        >
                          <Ico size={16}>{ICONS.xCircle}</Ico> Reject Listing
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <div className="paq-section paq-internal-note">
                    <div className="paq-note-head">
                      <h4>Internal Notes</h4>
                      <span>Visible to admin team only</span>
                    </div>
                    <NotesFeed list={allNotes.slice(-3)} />
                    <textarea
                      placeholder="Add a private note for your team..." aria-label="Add a private note for your team"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      rows={2}
                    />
                    <button type="button" className="paq-note-btn" onClick={saveNote}>Add Note</button>
                  </div>
                </div>
              )}

              {drawerTab === 'user' && (
                <div className="paq-tab-panel">
                  <div className="paq-profile-banner">
                    <div className="paq-profile-main">
                      <span className="paq-profile-av"><Avatar user={buyer} size={72} /></span>
                      <div className="paq-profile-info">
                        <div className="paq-profile-name">
                          <strong>{buyerName}</strong>
                          <span className="paq-role-pill">{drawer.userTag}</span>
                          {drawer.isVip && <span className="paq-pill vip">VIP</span>}
                        </div>
                        <div className="paq-profile-active"><i />Last Active: {timeAgo(drawer.waitingSince)} ago</div>
                      </div>
                    </div>
                    {drawer.helpScore != null && (
                      <div className="paq-heat">
                        <span>Heat Score</span>
                        <HelpScore score={drawer.helpScore} size={56} />
                      </div>
                    )}
                  </div>

                  <div className="paq-kv-card">
                    <div className="paq-kv-title">Account Details</div>
                    <div className="paq-kv-list">
                      <div className="paq-kv-row">
                        <span className="k"><Ico size={18} stroke="#334155">{ICONS.user}</Ico>Full Name:</span>
                        <b>{buyerName === 'Unknown' ? '—' : buyerName}</b>
                      </div>
                      <div className="paq-kv-row">
                        <span className="k"><Ico size={18} stroke="#334155">{ICONS.users}</Ico>Role:</span>
                        <b>{drawer.userTag}</b>
                      </div>
                      <div className="paq-kv-row">
                        <span className="k"><Ico size={18} stroke="#334155">{ICONS.mail}</Ico>Email:</span>
                        <b>{buyer?.email || '—'}</b>
                        {buyer?.email && (
                          <button type="button" className="paq-kv-copy" aria-label="Copy email" title="Copy email" onClick={() => copyText(buyer.email, 'Email copied')}>
                            <Ico size={18} stroke="#334155">{ICONS.copy}</Ico>
                          </button>
                        )}
                      </div>
                      <div className="paq-kv-row">
                        <span className="k"><Ico size={18} stroke="#334155">{ICONS.phone}</Ico>Phone:</span>
                        <b>{buyer?.phone || '—'}</b>
                      </div>
                      <div className="paq-kv-row">
                        <span className="k"><Ico size={18} stroke="#334155">{ICONS.settings}</Ico>Status:</span>
                        <b><span className={`paq-status big ${String(drawer.status).replace(/\s+/g, '-').toLowerCase()}`}>{drawer.status}</span></b>
                      </div>
                      <div className="paq-kv-row">
                        <span className="k"><Ico size={18} stroke="#334155">{ICONS.clock}</Ico>Wait Time:</span>
                        <b>{waitingLabel(drawer.waitingSince)}</b>
                      </div>
                    </div>
                  </div>

                  {buyer?._id && (
                    <button type="button" className="paq-note-btn" onClick={() => navigate(`/admin/users/${buyer._id}`)}>
                      Full Profile
                    </button>
                  )}
                </div>
              )}

              {drawerTab === 'property' && (
                <div className="paq-tab-panel">
                  <div className="paq-link-row">
                    <div className="paq-link-card main">
                      <div className="paq-link-lead">
                        <div className="paq-link-icon"><Ico size={26} stroke="#EA7A0C">{ICONS.home}</Ico></div>
                        <div className="paq-link-copy">
                          <em>Property</em>
                          {drawerProp ? (
                            <>
                              <strong title={propLabel(drawerProp)}>{propLabel(drawerProp)}</strong>
                              <span>${Number(drawerProp.price || 0).toLocaleString()}</span>
                            </>
                          ) : (
                            <strong className="muted">General Support Ticket</strong>
                          )}
                        </div>
                      </div>
                      {drawerProp?._id ? (
                        <button
                          type="button"
                          className="paq-link-btn"
                          onClick={() => navigate(`/admin/properties/${drawerProp._id}/insights`)}
                        >
                          View Property
                        </button>
                      ) : (
                        <span className="paq-muted-sm">No property linked</span>
                      )}
                    </div>

                    <div className="paq-link-card side">
                      <strong>Buy Box</strong>
                      <span className="paq-bb-state">{hasBuyBox ? drawer.buyBox : 'Not filled yet'}</span>
                      <span className="paq-match">
                        Match Score: {drawer.matchScore == null ? '—' : drawer.matchScore}
                      </span>
                      {!hasBuyBox && buyer?._id && (
                        <button type="button" className="paq-link-btn sm" onClick={() => navigate(`/admin/users/${buyer._id}`)}>
                          <Ico size={14}>{ICONS.plus}</Ico> Add Buy Box
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="paq-subject-banner">{drawer.subject}</div>

                  {drawerProp ? (
                    <>
                      {drawerPropImg && <img src={drawerPropImg} alt="" className="paq-drawer-img" />}
                      <div className="paq-kv-card flush">
                        <div className="paq-kv-title">Submitted Property Overview</div>
                        <div className="paq-kv-list">
                          <div className="paq-kv-row">
                            <span className="k"><Ico size={18} stroke="#334155">{ICONS.home}</Ico>Listing Title</span>
                            <b className="right">{drawerProp.title || propLabel(drawerProp)}</b>
                          </div>
                          <div className="paq-kv-row">
                            <span className="k"><Ico size={18} stroke="#334155">{ICONS.tag}</Ico>Asking Price</span>
                            <b className="right price">${Number(drawerProp.price || 0).toLocaleString()}</b>
                          </div>
                          <div className="paq-kv-row">
                            <span className="k"><Ico size={18} stroke="#334155">{ICONS.activity}</Ico>Status</span>
                            <b className="right">
                              {drawerProp.propertyStatus
                                ? <span className="paq-status active big">{drawerProp.propertyStatus}</span>
                                : '—'}
                            </b>
                          </div>
                          <div className="paq-kv-row">
                            <span className="k"><Ico size={18} stroke="#334155">{ICONS.shield}</Ico>Review Type</span>
                            <b className="right">{drawer.type}</b>
                          </div>
                        </div>
                        {drawerProp._id && (
                          <button
                            type="button"
                            className="paq-insights-btn"
                            onClick={() => navigate(`/admin/properties/${drawerProp._id}/insights`)}
                          >
                            <Ico size={18} stroke="#334155">{ICONS.barChart}</Ico>
                            View Property Insights
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="paq-empty-link">
                      <p>No property linked to this conversation.</p>
                    </div>
                  )}
                </div>
              )}

              {drawerTab === 'notes' && (
                <div className="paq-tab-panel">
                  <div className="paq-notes-card">
                    <div className="paq-notes-hero">
                      <svg className="paq-notes-art" viewBox="0 0 240 100" aria-hidden="true">
                        <ellipse cx="78" cy="62" rx="40" ry="26" fill="#D7F0E2" />
                        <ellipse cx="170" cy="66" rx="44" ry="26" fill="#D7F0E2" />
                        <ellipse cx="124" cy="52" rx="48" ry="38" fill="#E4F6EC" />
                        <rect x="90" y="14" width="64" height="62" rx="8" fill="#FCE9B2" />
                        <rect x="100" y="28" width="30" height="4" rx="2" fill="#F5C45E" />
                        <rect x="100" y="40" width="42" height="4" rx="2" fill="#F5C45E" />
                        <rect x="100" y="52" width="26" height="4" rx="2" fill="#F5C45E" />
                        <path d="m132 66 22-30 8 6-22 30-10 4z" fill="#F59E0B" />
                        <path d="m154 36 8-6 8 6-8 6z" fill="#F97316" />
                        <path d="m132 66 10-4-2 8z" fill="#FDE68A" />
                      </svg>
                      <h3>Internal Team Notes</h3>
                      <p>Internal team notes attached to Conversation <em>#{drawer.convNum}</em>.</p>
                    </div>
                    <div className="paq-note-form">
                      <textarea
                        placeholder="Add a private note for your team..." aria-label="Add a private note for your team"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        rows={3}
                      />
                      <div className="paq-note-foot">
                        <div className="paq-reply-icons">
                          <button type="button" title="Mention" aria-label="Mention" onClick={() => setNoteDraft((d) => `${d}@`)}>
                            <Ico size={18}>{ICONS.paperclip}</Ico>
                          </button>
                          <button type="button" title="Mention user" aria-label="Mention user" onClick={() => setNoteDraft((d) => `${d}@`)}>
                            <Ico size={18}>{ICONS.userSearch}</Ico>
                          </button>
                          <button type="button" title="Mention" aria-label="Mention" onClick={() => setNoteDraft((d) => `${d}@`)}>
                            <Ico size={18}>{ICONS.atSign}</Ico>
                          </button>
                        </div>
                        <button type="button" className="paq-green-btn" onClick={saveNote}>Add Internal Note</button>
                      </div>
                    </div>
                  </div>

                  <div className="paq-team-notes">
                    <h3>Team Notes <span>({allNotes.length})</span></h3>
                    {allNotes.length === 0 ? (
                      <div className="paq-notes-empty">
                        <span className="paq-notes-empty-ico"><Ico size={28} stroke="#64748B">{ICONS.users}</Ico></span>
                        <strong>No internal notes yet</strong>
                        <p>Add a note to keep your team updated.</p>
                      </div>
                    ) : (
                      <NotesFeed list={allNotes} />
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </>
      )}

      <SendSmsModal user={smsTo} onClose={() => setSmsTo(null)} onToast={showToast} />
      {toast && <div className="paq-toast" role="status">{toast}</div>}
    </div>
  )
}
