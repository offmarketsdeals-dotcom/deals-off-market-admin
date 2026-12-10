import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useApiCall } from '../hooks/useApiCall'
import { KpiGrid, KpiCard, Chip, Avatar, ImageWithPlaceholder, Select } from '../components/ui'
import './AdminPages.css'
import './AdminBuyBoxes.css'

const money = (n) => (n == null ? null : `$${Number(n).toLocaleString('en-US')}`)

const Ico = ({ children }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const icoBox = <Ico><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /></Ico>
const icoFilter = <Ico><path d="M4 6h16M7 12h10M10 18h4" /></Ico>
const icoHome = <Ico><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></Ico>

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

function ComposeModal({ kind, count, capabilities, onClose, onSend, busy }) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const isEmail = kind === 'email'
  const max = isEmail ? 5000 : 480
  const canSend = !busy && message.trim() && (!isEmail || subject.trim())
  return (
    <div className="bb-modal-backdrop" onClick={onClose}>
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
            className="bb-btn primary"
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

function DetailPanel({ userId, onClose }) {
  const { apiCall } = useApiCall()
  const navigate = useNavigate()
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'buyboxDetail', userId],
    queryFn: () => apiCall(`/admin/buyboxes/${userId}`),
    staleTime: 60 * 1000,
  })
  const d = data?.data
  return (
    <div className="bb-modal-backdrop" onClick={onClose}>
      <aside className="bb-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Buy Box details">
        <header>
          <div className="bb-buyer">
            <Avatar name={d?.name || d?.email} size={44} />
            <div className="bb-buyer-copy">
              <h3>{d?.name || 'Buy Box'}</h3>
              {d && <span className="bb-hint">{d.email}{d.phone ? ` · ${d.phone}` : ''}</span>}
            </div>
          </div>
          <button type="button" className="bb-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        {isLoading && <p className="bb-hint">Loading…</p>}
        {error && <p className="bb-warn">{error.message}</p>}
        {d && (
          <>
            <section>
              <h4>Saved criteria</h4>
              <div className="bb-crit-list">
                {(() => {
                  const rows = [
                    ['Markets', marketsOf(d).join(' · ')],
                    ['ZIP codes', d.zipCodes.length ? d.zipCodes.join(', ') : ''],
                    ['Property types', d.propertyType.length ? d.propertyType.join(', ') : ''],
                    ['Price range', d.minPrice != null || d.maxPrice != null ? priceLabel(d.minPrice, d.maxPrice) : ''],
                    ['Bedrooms', d.beds ? `${d.beds}+` : ''],
                    ['Bathrooms', d.bath ? `${d.bath}+` : ''],
                    ['Square feet', rangeLabel(d.minSqFeet, d.maxSqFeet) || ''],
                    ['Year built', rangeLabel(d.minYear, d.maxYear) || ''],
                    ['Occupancy', d.status && d.status !== 'Either' ? d.status : ''],
                    ['Alerts', `Email ${d.notificationPrefs?.email === false ? 'off' : 'on'} · SMS ${d.notificationPrefs?.sms ? 'on' : 'off'} · ${d.notificationPrefs?.frequency || 'instant'}`],
                    ['Updated', dateLabel(d.updatedAt)],
                  ].filter(([, v]) => v)
                  const open = !marketsOf(d).length && !d.zipCodes.length && !d.propertyType.length
                  return (
                    <>
                      {rows.map(([k, v]) => (
                        <div key={k} className="bb-crit"><dt>{k}</dt><dd>{v}</dd></div>
                      ))}
                      {open && <p className="bb-hint bb-crit-note">No markets or property types set, so this buyer matches any location and type.</p>}
                    </>
                  )
                })()}
              </div>
              <button type="button" className="bb-btn" onClick={() => navigate(`/admin/users/${d.userId}`)}>Open user profile</button>
            </section>
            <section>
              <h4>Matching listings ({d.matchCount})</h4>
              {d.matches.length === 0 && <p className="bb-hint">No active listings match this Buy Box right now.</p>}
              <ul className="bb-matches">
                {d.matches.map((p) => (
                  <li key={p._id}>
                    <ImageWithPlaceholder src={p.image} width={64} height={52} radius="10px" />
                    <div>
                      <strong>{p.title || 'Untitled'}</strong>
                      <span className="bb-hint">
                        {[p.city, p.state, p.zipCode].filter(Boolean).join(', ')} · {money(p.price)} · {p.bedrooms ?? '–'} bd / {p.bathrooms ?? '–'} ba
                        {p.propertyType ? ` · ${p.propertyType}` : ''}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              {d.matchCount > d.matches.length && <p className="bb-hint">Showing the first {d.matches.length} of {d.matchCount}.</p>}
            </section>
          </>
        )}
      </aside>
    </div>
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
  const [compose, setCompose] = useState(null)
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
  const totalPages = Math.max(1, Math.ceil(total / (d?.limit || 25)))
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
    mutationFn: ({ kind, payload }) =>
      apiCall(`/admin/buyboxes/${kind}`, { method: 'POST', body: JSON.stringify({ ...payload, userIds: [...selected] }) }),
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

  return (
    <div className="admin-page bb-page">
      <div className="admin-page-header">
        <div>
          <h1>Buy Boxes <span className="bb-live"><i aria-hidden="true" />Auto-matching active</span></h1>
          <p>Find buyers by where and what they buy, then contact the group. Uses each buyer’s saved Buy Box, the same data as automatic matching.</p>
        </div>
        <div className="admin-page-header-actions">
          <button type="button" className="bb-btn" onClick={() => refetch()} disabled={isFetching}>{isFetching ? 'Refreshing…' : 'Refresh'}</button>
        </div>
      </div>

      <KpiGrid cols={3}>
        <KpiCard tone="indigo" icon={icoBox} label="Total Buy Boxes" value={d?.totalAll ?? '—'} sub="Saved by buyers" />
        <KpiCard tone="gold" icon={icoFilter} label="Matching filters" value={d ? total : '—'} sub="Buyers shown below" />
        <KpiCard tone="green" icon={icoHome} label="Active listings in pool" value={d?.poolSize ?? '—'} sub="Available to match" />
      </KpiGrid>

      <div className="bb-filters">
        <input className="bb-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email, city, state, ZIP or property type" aria-label="Search buy boxes" />
        <div className="bb-filter-row">
          <Select value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
            <option value="">All states</option>
            {(d?.facets?.states || []).map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" aria-label="City" list="bb-cities" />
          <datalist id="bb-cities">{(d?.facets?.cities || []).map((c) => <option key={c} value={c} />)}</datalist>
          <input value={zip} onChange={(e) => setZip(e.target.value)} placeholder="ZIP code" aria-label="ZIP code" inputMode="numeric" />
          <Select value={propertyType} onChange={(e) => setPropertyType(e.target.value)} aria-label="Property type">
            <option value="">All property types</option>
            {(d?.facets?.propertyTypes || []).map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
          <input type="number" min="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="Min price" aria-label="Minimum price" />
          <input type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Max price" aria-label="Maximum price" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Occupancy">
            <option value="">Any occupancy</option>
            <option value="vacant">Vacant</option>
            <option value="occupied">Occupied</option>
            <option value="either">Either</option>
          </Select>
          <button type="button" className="bb-btn bb-reset" onClick={resetFilters} disabled={!hasFilters}>Reset filters</button>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="bb-bulk" role="region" aria-label="Bulk actions">
          <strong>{selected.size} selected</strong>
          {selected.size < allIds.length && (
            <button type="button" className="bb-link" onClick={selectAllFiltered}>Select all {allIds.length} filtered buyers</button>
          )}
          <button type="button" className="bb-link" onClick={() => setSelected(new Set())}>Clear</button>
          <span className="bb-spacer" />
          <button type="button" className="bb-btn primary" disabled={!caps.email} onClick={() => setCompose('email')}>Send Email</button>
          <button type="button" className="bb-btn primary" disabled={!caps.sms} title={caps.sms ? '' : 'SMS is not connected (GoHighLevel is not configured)'} onClick={() => setCompose('sms')}>Send SMS</button>
        </div>
      )}

      <div className="bb-card">
        {error && <p className="bb-warn">Could not load buy boxes: {error.message}</p>}
        <div className="bb-list" role="table" aria-label="Buy boxes">
          <div className="bb-row bb-head" role="row">
            <span role="columnheader"><input type="checkbox" checked={pageAllSelected} onChange={togglePage} aria-label="Select all on this page" /></span>
            <span role="columnheader">Buyer</span>
            <span role="columnheader">Target markets</span>
            <span role="columnheader">Property types</span>
            <span role="columnheader">Price range</span>
            <span role="columnheader">Matches</span>
            <span role="columnheader" />
          </div>
          {isLoading && <div className="bb-empty">Loading…</div>}
          {!isLoading && rows.length === 0 && (
            <div className="bb-empty">{hasFilters ? 'No buyers match these filters.' : 'No buy boxes have been created yet.'}</div>
          )}
          {rows.map((r) => {
            const markets = marketsOf(r)
            const other = otherCriteria(r)
            const isSel = selected.has(r.userId)
            return (
              <div key={r.userId} role="row" className={`bb-row${isSel ? ' selected' : ''}${detail === r.userId ? ' active' : ''}`}>
                <span><input type="checkbox" checked={isSel} onChange={() => toggleOne(r.userId)} aria-label={`Select ${r.name}`} /></span>
                <div className="bb-buyer">
                  <Avatar name={r.name || r.email} size={38} />
                  <div className="bb-buyer-copy">
                    <strong>{r.name || '—'}</strong>
                    <span className="bb-hint">{r.email}</span>
                    {r.phone && <span className="bb-hint">{r.phone}</span>}
                  </div>
                </div>
                <div className="bb-cell">
                  <div className="bb-chips">
                    {markets.length === 0 && r.zipCodes.length === 0 && <span className="bb-muted">Anywhere</span>}
                    {markets.map((m) => <Chip key={m} tone="blue">{m}</Chip>)}
                    {r.zipCodes.map((z) => <Chip key={z} tone="green">ZIP {z}</Chip>)}
                  </div>
                </div>
                <div className="bb-cell">
                  <div className="bb-chips">
                    {r.propertyType.length ? r.propertyType.map((t) => <Chip key={t} tone="purple">{t}</Chip>) : <span className="bb-muted">Any type</span>}
                  </div>
                  {other.length > 0 && <div className="bb-other">{other.join(' · ')}</div>}
                </div>
                <div className="bb-cell">
                  <span className="bb-price">{priceLabel(r.minPrice, r.maxPrice)}</span>
                  <span className="bb-updated">Updated {dateLabel(r.updatedAt)}</span>
                </div>
                <div className="bb-cell">
                  <button type="button" className={`bb-matchpill${r.matchCount ? ' has' : ''}`} onClick={() => setDetail(r.userId)} title="View matching listings">
                    <b>{r.matchCount}</b> {r.matchCount === 1 ? 'match' : 'matches'}
                  </button>
                </div>
                <div className="bb-cell end"><button type="button" className="bb-btn small bb-view" onClick={() => setDetail(r.userId)}>View</button></div>
              </div>
            )
          })}
        </div>

        <div className="bb-pager">
          <span className="bb-hint">{total === 0 ? '0 results' : `Showing ${(page - 1) * (d?.limit || 25) + 1}–${Math.min(page * (d?.limit || 25), total)} of ${total}`}</span>
          <div>
            <button type="button" className="bb-btn small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span className="bb-hint"> Page {page} of {totalPages} </span>
            <button type="button" className="bb-btn small" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </div>

      {compose && (
        <ComposeModal
          kind={compose}
          count={selected.size}
          capabilities={caps}
          busy={sendMutation.isPending}
          onClose={() => !sendMutation.isPending && setCompose(null)}
          onSend={(payload) => sendMutation.mutate({ kind: compose, payload })}
        />
      )}
      {detail && <DetailPanel userId={detail} onClose={() => setDetail(null)} />}
      {toast && <div className="bb-toast" role="status">{toast}</div>}
    </div>
  )
}
