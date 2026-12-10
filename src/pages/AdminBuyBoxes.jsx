import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useApiCall } from '../hooks/useApiCall'
import { ImageWithPlaceholder } from '../components/ui'
import './AdminPages.css'
import './AdminBuyBoxes.css'

const money = (n) => (n == null ? null : `$${Number(n).toLocaleString('en-US')}`)

/* Inline equivalents of the lucide icons used by the design reference. */
const Ico = ({ size = 16, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const IcoSearch = (p) => <Ico {...p}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></Ico>
const IcoPin = (p) => <Ico {...p}><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></Ico>
const IcoBox = (p) => <Ico {...p}><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></Ico>
const IcoSliders = (p) => <Ico {...p}><path d="M21 4h-7" /><path d="M10 4H3" /><path d="M21 12h-9" /><path d="M8 12H3" /><path d="M21 20h-5" /><path d="M12 20H3" /><path d="M14 2v4" /><path d="M8 10v4" /><path d="M16 18v4" /></Ico>
const IcoHome = (p) => <Ico {...p}><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></Ico>
const IcoRefresh = (p) => <Ico {...p}><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></Ico>
const IcoSend = (p) => <Ico {...p}><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" /><path d="m21.854 2.147-10.94 10.939" /></Ico>
const IcoMail = (p) => <Ico {...p}><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></Ico>
const IcoMsg = (p) => <Ico {...p}><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" /></Ico>
const IcoX = (p) => <Ico {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Ico>
const IcoUser = (p) => <Ico {...p}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></Ico>

const priceLabel = (min, max) => {
  if (min == null && max == null) return 'Any price'
  if (min != null && max != null) return `${money(min)} – ${money(max)}`
  if (min != null) return `${money(min)}+`
  return `Up to ${money(max)}`
}

const rangeLabel = (min, max, unit = '') => {
  if (min == null && max == null) return null
  if (min != null && max != null) return `${min}–${max}${unit}`
  if (min != null) return `${min}+${unit}`
  return `≤${max}${unit}`
}

const dateLabel = (d) => {
  if (!d) return '—'
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? '—' : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const marketsOf = (row) => {
  const chips = row.locations
    .filter((l) => l.city || l.state)
    .map((l) => [l.city, l.state].filter(Boolean).join(', '))
  return [...new Set(chips)]
}

const otherCriteria = (row) => {
  const out = []
  if (row.beds) out.push(`${row.beds}+ bd`)
  if (row.bath) out.push(`${row.bath}+ ba`)
  const sq = rangeLabel(row.minSqFeet, row.maxSqFeet, ' sqft')
  if (sq) out.push(sq)
  const yr = rangeLabel(row.minYear, row.maxYear)
  if (yr) out.push(`Built ${yr}`)
  if (row.status && row.status !== 'Either') out.push(row.status)
  return out
}

const typeTone = (t) => {
  const k = String(t || '').toLowerCase()
  if (k.includes('multi')) return 'purple'
  if (k.includes('single')) return 'blue'
  if (k.includes('condo')) return 'cyan'
  if (k.includes('land')) return 'green'
  return 'slate'
}

const AVATAR_TONES = ['indigo', 'purple', 'sky', 'green', 'amber', 'rose', 'teal', 'violet']
const initialsOf = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
const BuyerAvatar = ({ name, size = 36 }) => {
  const s = String(name || '')
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return (
    <span className={`bb-avatar t-${AVATAR_TONES[h % AVATAR_TONES.length]}`} style={{ width: size, height: size, fontSize: size >= 44 ? 16 : 12 }}>
      {initialsOf(name)}
    </span>
  )
}

function ComposeModal({ kind, count, capabilities, onClose, onSend, busy }) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const isEmail = kind === 'email'
  const max = isEmail ? 5000 : 480
  const canSend = !busy && message.trim() && (!isEmail || subject.trim())
  return (
    <div className="bb-modal-backdrop bb-modal-top" onClick={onClose}>
      <div className="bb-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={isEmail ? 'Send email' : 'Send SMS'}>
        <h3>{isEmail ? 'Send email' : 'Send SMS'} to {count} buyer{count === 1 ? '' : 's'}</h3>
        {isEmail && (
          <label>
            Subject
            <input value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" autoFocus />
          </label>
        )}
        <label>
          Message
          <textarea value={message} maxLength={max} rows={7} onChange={(e) => setMessage(e.target.value)} placeholder={isEmail ? 'Write your email…' : 'Write your text message…'} />
          <span className="bb-hint">{message.length}/{max}{isEmail ? '' : ' · plain text only'}</span>
        </label>
        {!isEmail && !capabilities.sms && (
          <p className="bb-warn">SMS is not connected (GoHighLevel is not configured), so this cannot be sent yet.</p>
        )}
        <p className="bb-hint">
          Only buyers with an active account and a Buy Box are contacted
          {isEmail ? '' : ', and only those with a phone number'}. Limit {isEmail ? capabilities.maxEmail : capabilities.maxSms} per send.
        </p>
        <div className="bb-modal-actions">
          <button type="button" className="bb-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button
            type="button"
            className="bb-btn-gold"
            disabled={!canSend || (!isEmail && !capabilities.sms)}
            onClick={() => onSend({ subject: subject.trim(), message: message.trim() })}
          >
            {busy ? 'Sending…' : `Send to ${count}`}
          </button>
        </div>
      </div>
    </div>
  )
}

function DetailPanel({ userId, caps, onClose, onCompose }) {
  const { apiCall } = useApiCall()
  const navigate = useNavigate()
  const [shown, setShown] = useState(false)
  const closeTimer = useRef(null)
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'buyboxDetail', userId],
    queryFn: () => apiCall(`/admin/buyboxes/${userId}`),
    staleTime: 60 * 1000,
  })
  const d = data?.data

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true))
    return () => { cancelAnimationFrame(raf); clearTimeout(closeTimer.current) }
  }, [])

  const close = () => {
    setShown(false)
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(onClose, 250)
  }

  const markets = d ? marketsOf(d) : []
  const specs = d ? [
    d.beds ? `${d.beds}+ bd` : '',
    d.bath ? `${d.bath}+ ba` : '',
    rangeLabel(d.minSqFeet, d.maxSqFeet, ' sqft') || '',
    rangeLabel(d.minYear, d.maxYear) ? `Built ${rangeLabel(d.minYear, d.maxYear)}` : '',
    d.status && d.status !== 'Either' ? d.status : '',
  ].filter(Boolean) : []
  const hasPrice = d && (d.minPrice != null || d.maxPrice != null)
  const alerts = d ? `Email ${d.notificationPrefs?.email === false ? 'off' : 'on'} · SMS ${d.notificationPrefs?.sms ? 'on' : 'off'} · ${d.notificationPrefs?.frequency || 'instant'}` : ''

  return (
    <>
      <div className={`bb-drawer-backdrop${shown ? ' open' : ''}`} onClick={close} />
      <aside className={`bb-drawer${shown ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label="Buy Box details">
        <header className="bb-drawer-head">
          <div className="bb-drawer-who">
            <BuyerAvatar name={d?.name || d?.email} size={44} />
            <div className="bb-drawer-who-copy">
              <h2>{d?.name || 'Buy Box'}</h2>
              {d && <div className="bb-drawer-contact">{d.email}{d.phone ? ` • ${d.phone}` : ''}</div>}
            </div>
          </div>
          <button type="button" className="bb-icon-btn" onClick={close} aria-label="Close"><IcoX size={20} /></button>
        </header>

        {d && (
          <div className="bb-quick">
            <button type="button" className="bb-quick-btn email" disabled={!caps.email} onClick={() => onCompose('email', [d.userId])}>
              <IcoMail size={14} /> Send Email
            </button>
            <button type="button" className="bb-quick-btn sms" disabled={!caps.sms} title={caps.sms ? '' : 'SMS is not connected (GoHighLevel is not configured)'} onClick={() => onCompose('sms', [d.userId])}>
              <IcoMsg size={14} /> Send SMS
            </button>
            <button type="button" className="bb-quick-btn plain" title="Open user profile" aria-label="Open user profile" onClick={() => navigate(`/admin/users/${d.userId}`)}>
              <IcoUser size={14} />
            </button>
          </div>
        )}

        <div className="bb-drawer-body">
          {isLoading && <p className="bb-hint">Loading…</p>}
          {error && <p className="bb-warn">{error.message}</p>}
          {d && (
            <>
              <div className="bb-crit-card">
                <div className="bb-crit-top">
                  <span className="bb-crit-title">Saved Buy Box Criteria</span>
                  <span className="bb-crit-updated">Updated {dateLabel(d.updatedAt)}</span>
                </div>
                <div className="bb-crit-grid">
                  {markets.length > 0 && (
                    <div className="bb-tile">
                      <div className="bb-tile-label">Target Markets</div>
                      <div className="bb-tile-chips">{markets.map((m) => <span key={m} className="bb-mchip sm"><IcoPin size={11} />{m}</span>)}</div>
                    </div>
                  )}
                  {d.zipCodes.length > 0 && (
                    <div className="bb-tile">
                      <div className="bb-tile-label">ZIP Codes</div>
                      <div className="bb-tile-chips">{d.zipCodes.map((z) => <span key={z} className="bb-tchip sm t-green">{z}</span>)}</div>
                    </div>
                  )}
                  {hasPrice && (
                    <div className="bb-tile">
                      <div className="bb-tile-label">Budget / Price Range</div>
                      <div className="bb-tile-price">{priceLabel(d.minPrice, d.maxPrice)}</div>
                    </div>
                  )}
                  {d.propertyType.length > 0 && (
                    <div className="bb-tile">
                      <div className="bb-tile-label">Property Types</div>
                      <div className="bb-tile-chips">{d.propertyType.map((t) => <span key={t} className={`bb-tchip sm t-${typeTone(t)}`}>{t}</span>)}</div>
                    </div>
                  )}
                  {specs.length > 0 && (
                    <div className="bb-tile">
                      <div className="bb-tile-label">Specs &amp; Criteria</div>
                      <div className="bb-tile-chips">{specs.map((c) => <span key={c} className="bb-spec sm">{c}</span>)}</div>
                    </div>
                  )}
                  <div className="bb-tile">
                    <div className="bb-tile-label">Alerts</div>
                    <div className="bb-tile-text">{alerts}</div>
                  </div>
                </div>
                {!markets.length && !d.zipCodes.length && !d.propertyType.length && (
                  <p className="bb-crit-note">No markets or property types set, so this buyer matches any location and type.</p>
                )}
              </div>

              <div>
                <div className="bb-match-head">
                  <h3>
                    Matching Off-Market Properties
                    <span className="bb-count-badge">{d.matchCount}</span>
                  </h3>
                </div>
                {d.matches.length === 0 && (
                  <div className="bb-match-empty">
                    <div>No exact matches in pool right now</div>
                    <p>No active listings match this Buy Box right now.</p>
                  </div>
                )}
                <ul className="bb-matches">
                  {d.matches.map((p) => (
                    <li key={p._id}>
                      <ImageWithPlaceholder src={p.image} width={80} height={64} radius="12px" />
                      <div className="bb-match-copy">
                        <span className="bb-match-price">{money(p.price)}</span>
                        <strong>{p.title || 'Untitled'}</strong>
                        <span className="bb-match-addr">{[p.city, p.state, p.zipCode].filter(Boolean).join(', ')}</span>
                        <span className="bb-match-specs">
                          {p.bedrooms ?? '–'} Bd • {p.bathrooms ?? '–'} Ba{p.propertyType ? ` • ${p.propertyType}` : ''}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                {d.matchCount > d.matches.length && <p className="bb-hint bb-more">Showing the first {d.matches.length} of {d.matchCount}.</p>}
              </div>
            </>
          )}
        </div>

        <div className="bb-drawer-foot">
          <button type="button" className="bb-btn" onClick={close}>Close</button>
          {d && (
            <button type="button" className="bb-btn-gold grow" onClick={() => navigate(`/admin/users/${d.userId}`)}>
              <IcoUser size={16} /> Open user profile
            </button>
          )}
        </div>
      </aside>
    </>
  )
}

export default function AdminBuyBoxes() {
  const { apiCall } = useApiCall()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [state, setState] = useState('')
  const [city, setCity] = useState('')
  const [zip, setZip] = useState('')
  const [propertyType, setPropertyType] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(() => new Set())
  const [compose, setCompose] = useState(null) // { kind, ids }
  const [detail, setDetail] = useState(null)
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  const filters = useMemo(
    () => ({ search: debounced, state, city: city.trim(), zip: zip.trim(), propertyType, minPrice, maxPrice, status }),
    [debounced, state, city, zip, propertyType, minPrice, maxPrice, status]
  )
  const filterKey = JSON.stringify(filters)

  // A new filter set starts on page 1 with nothing selected.
  useEffect(() => {
    setPage(1)
    setSelected(new Set())
  }, [filterKey])

  const qs = useMemo(() => {
    const p = new URLSearchParams()
    Object.entries(filters).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v) })
    p.set('page', String(page))
    p.set('limit', '25')
    return p.toString()
  }, [filters, page])

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin', 'buyboxes', qs],
    queryFn: () => apiCall(`/admin/buyboxes?${qs}`),
    placeholderData: (prev) => prev,
    staleTime: 30 * 1000,
  })
  const d = data?.data
  const rows = d?.rows || []
  const total = d?.total || 0
  const limit = d?.limit || 25
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const allIds = d?.filteredUserIds || []
  const caps = d?.capabilities || { email: true, sms: false, maxEmail: 500, maxSms: 200 }

  const showToast = (msg) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 5000)
  }

  const pageIds = rows.map((r) => r.userId)
  const pageAllSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id))
  const toggleOne = (id) => setSelected((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  })
  const togglePage = () => setSelected((prev) => {
    const next = new Set(prev)
    if (pageAllSelected) pageIds.forEach((id) => next.delete(id)); else pageIds.forEach((id) => next.add(id))
    return next
  })
  const selectAllFiltered = () => setSelected(new Set(allIds))

  const sendMutation = useMutation({
    mutationFn: ({ kind, payload, ids }) =>
      apiCall(`/admin/buyboxes/${kind}`, { method: 'POST', body: JSON.stringify({ ...payload, userIds: ids }) }),
    onSuccess: (res, { kind }) => {
      const r = res.data || {}
      const failedN = (r.failed || []).length
      showToast(`${kind === 'email' ? 'Email' : 'SMS'}: sent to ${r.sent} of ${r.requested} selected${failedN ? ` (${failedN} could not be sent: ${r.failed[0].reason}${failedN > 1 ? ', …' : ''})` : ''}`)
      setCompose(null)
      queryClient.invalidateQueries({ queryKey: ['admin', 'buyboxes'] })
    },
    onError: (e) => showToast(e.message || 'Send failed'),
  })

  const resetFilters = () => {
    setSearch(''); setState(''); setCity(''); setZip(''); setPropertyType(''); setMinPrice(''); setMaxPrice(''); setStatus('')
  }
  const hasFilters = Object.values(filters).some((v) => v !== '')

  const from = total === 0 ? 0 : (page - 1) * limit + 1
  const to = Math.min(page * limit, total)

  return (
    <div className="admin-page bb-page">
      <div className="bb-header">
        <div>
          <div className="bb-title-row">
            <h1>Buy Boxes</h1>
            <span className="bb-live"><i aria-hidden="true" />Auto-Matching Active</span>
          </div>
          <p>Find buyers by where and what they actually buy, then contact the group. Uses each buyer’s saved Buy Box, the same data the automatic matching uses.</p>
        </div>
        <div className="bb-header-actions">
          <button type="button" className="bb-btn bb-btn-icon" onClick={() => refetch()} disabled={isFetching}>
            <IcoRefresh size={14} />{isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="bb-kpis">
        <div className="bb-kpi blue">
          <div>
            <div className="bb-kpi-label">Total Buy Boxes</div>
            <div className="bb-kpi-value"><span>{d?.totalAll ?? '—'}</span></div>
            <div className="bb-kpi-sub">Saved by buyers</div>
          </div>
          <div className="bb-kpi-icon"><IcoBox size={24} /></div>
        </div>
        <div className="bb-kpi purple">
          <div>
            <div className="bb-kpi-label">Matching Filters</div>
            <div className="bb-kpi-value">
              <span>{d ? total : '—'}</span>
              {d && d.totalAll != null && <em>of {d.totalAll}</em>}
            </div>
            <div className="bb-kpi-sub">Buyers shown below</div>
          </div>
          <div className="bb-kpi-icon"><IcoSliders size={24} /></div>
        </div>
        <div className="bb-kpi green">
          <div>
            <div className="bb-kpi-label">Active Listings in Pool</div>
            <div className="bb-kpi-value"><span>{d?.poolSize ?? '—'}</span></div>
            <div className="bb-kpi-sub">Available to match</div>
          </div>
          <div className="bb-kpi-icon"><IcoHome size={24} /></div>
        </div>
      </div>

      <div className="bb-filters">
        <div className="bb-search-wrap">
          <IcoSearch size={16} />
          <input className="bb-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search city, state, ZIP, property type, name or email" aria-label="Search buy boxes" />
        </div>
        <div className="bb-filter-row">
          <select className="bb-field" value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
            <option value="">All states</option>
            {(d?.facets?.states || []).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input className="bb-field w-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" aria-label="City" list="bb-cities" />
          <datalist id="bb-cities">{(d?.facets?.cities || []).map((c) => <option key={c} value={c} />)}</datalist>
          <input className="bb-field w-zip" value={zip} onChange={(e) => setZip(e.target.value)} placeholder="ZIP code" aria-label="ZIP code" inputMode="numeric" />
          <select className="bb-field" value={propertyType} onChange={(e) => setPropertyType(e.target.value)} aria-label="Property type">
            <option value="">All property types</option>
            {(d?.facets?.propertyTypes || []).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input className="bb-field w-price" type="number" min="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="Min $" aria-label="Minimum price" />
          <input className="bb-field w-price" type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Max $" aria-label="Maximum price" />
          <select className="bb-field" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Occupancy">
            <option value="">Any occupancy</option>
            <option value="vacant">Vacant</option>
            <option value="occupied">Occupied</option>
            <option value="either">Either</option>
          </select>
          <button type="button" className="bb-reset" onClick={resetFilters} disabled={!hasFilters}>Reset Filters</button>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="bb-bulk" role="region" aria-label="Bulk actions">
          <div className="bb-bulk-left">
            <span className="bb-bulk-badge">{selected.size}</span>
            <span className="bb-bulk-text">Buyers selected</span>
            {selected.size < allIds.length && (
              <button type="button" className="bb-bulk-link" onClick={selectAllFiltered}>Select all {allIds.length} filtered buyers</button>
            )}
          </div>
          <div className="bb-bulk-right">
            <button type="button" className="bb-bulk-btn emerald" disabled={!caps.email} onClick={() => setCompose({ kind: 'email', ids: [...selected] })}>
              <IcoMail size={14} /> Send Email
            </button>
            <button type="button" className="bb-bulk-btn slate" disabled={!caps.sms} title={caps.sms ? '' : 'SMS is not connected (GoHighLevel is not configured)'} onClick={() => setCompose({ kind: 'sms', ids: [...selected] })}>
              <IcoMsg size={14} /> Send SMS
            </button>
            <button type="button" className="bb-bulk-cancel" onClick={() => setSelected(new Set())}>Cancel</button>
          </div>
        </div>
      )}

      <div className="bb-card">
        {error && <p className="bb-warn bb-card-warn">Could not load buy boxes: {error.message}</p>}
        <div className="bb-scroll">
          <div className="bb-list" role="table" aria-label="Buy boxes">
            <div className="bb-row bb-head" role="row">
              <span role="columnheader"><input type="checkbox" checked={pageAllSelected} onChange={togglePage} aria-label="Select all on this page" /></span>
              <span role="columnheader">Buyer</span>
              <span role="columnheader">Target Markets</span>
              <span role="columnheader">Property Types</span>
              <span role="columnheader">Price Range</span>
              <span role="columnheader">Other Criteria</span>
              <span role="columnheader">Updated</span>
              <span role="columnheader">Matches</span>
              <span role="columnheader" className="end">Actions</span>
            </div>
            {isLoading && <div className="bb-empty">Loading…</div>}
            {!isLoading && rows.length === 0 && (
              <div className="bb-empty">
                <IcoSearch size={32} />
                <p>{hasFilters ? 'No Buy Boxes match your current filters' : 'No buy boxes have been created yet.'}</p>
                {hasFilters && <button type="button" onClick={resetFilters}>Clear all filters</button>}
              </div>
            )}
            {rows.map((r) => {
              const markets = marketsOf(r)
              const other = otherCriteria(r)
              const isSel = selected.has(r.userId)
              const anyPrice = r.minPrice == null && r.maxPrice == null
              return (
                <div key={r.userId} role="row" className={`bb-row bb-item${isSel ? ' selected' : ''}${detail === r.userId ? ' active' : ''}`} onClick={() => setDetail(r.userId)}>
                  <span onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={isSel} onChange={() => toggleOne(r.userId)} aria-label={`Select ${r.name}`} /></span>
                  <div className="bb-buyer">
                    <BuyerAvatar name={r.name || r.email} size={36} />
                    <div className="bb-buyer-copy">
                      <strong>{r.name || '—'}</strong>
                      <span className="bb-buyer-email">{r.email}</span>
                      {r.phone && <span className="bb-buyer-phone">{r.phone}</span>}
                    </div>
                  </div>
                  <div className="bb-chips bb-c-markets">
                    {markets.length === 0 && r.zipCodes.length === 0 && <span className="bb-mchip">Anywhere</span>}
                    {markets.map((m) => <span key={m} className="bb-mchip"><IcoPin size={12} />{m}</span>)}
                    {r.zipCodes.map((z) => <span key={z} className="bb-tchip t-green">ZIP {z}</span>)}
                  </div>
                  <div className="bb-chips bb-c-types">
                    {r.propertyType.length
                      ? r.propertyType.map((t) => <span key={t} className={`bb-tchip t-${typeTone(t)}`}>{t}</span>)
                      : <span className="bb-tchip t-slate">Any</span>}
                  </div>
                  <div className="bb-nowrap">
                    <span className={anyPrice ? 'bb-price any' : 'bb-price'}>{priceLabel(r.minPrice, r.maxPrice)}</span>
                  </div>
                  <div className="bb-chips bb-c-other">
                    {other.length
                      ? other.map((c) => <span key={c} className="bb-spec">{c}</span>)
                      : <span className="bb-open">Open criteria</span>}
                  </div>
                  <div className="bb-nowrap bb-date">{dateLabel(r.updatedAt)}</div>
                  <div className="bb-nowrap">
                    {r.matchCount > 0 ? (
                      <button type="button" className="bb-matchpill has" onClick={(e) => { e.stopPropagation(); setDetail(r.userId) }} title="View matching listings">
                        <span>{r.matchCount >= 10 ? '🔥' : '✓'}</span>
                        {r.matchCount} {r.matchCount === 1 ? 'listing' : 'listings'}
                      </button>
                    ) : (
                      <span className="bb-matchpill zero">0 listings</span>
                    )}
                  </div>
                  <div className="bb-nowrap end" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="bb-view" onClick={() => setDetail(r.userId)}>View</button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="bb-pager">
          <div>
            {total === 0
              ? '0 results'
              : <>Showing <b>{from}–{to}</b> of <b>{total}</b> active Buy Boxes</>}
          </div>
          <div className="bb-pager-nav">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span className="bb-page-pill">Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </div>

      {compose && (
        <ComposeModal
          kind={compose.kind}
          count={compose.ids.length}
          capabilities={caps}
          busy={sendMutation.isPending}
          onClose={() => !sendMutation.isPending && setCompose(null)}
          onSend={(payload) => sendMutation.mutate({ kind: compose.kind, payload, ids: compose.ids })}
        />
      )}
      {detail && <DetailPanel userId={detail} caps={caps} onClose={() => setDetail(null)} onCompose={(kind, ids) => setCompose({ kind, ids })} />}
      {toast && <div className="bb-toast" role="status"><i aria-hidden="true" /><span>{toast}</span></div>}
    </div>
  )
}
