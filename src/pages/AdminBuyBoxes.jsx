import { useEffect, useMemo, useRef, useState } from 'react'
import { openEmailApp } from '../utils/contact'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useApiCall } from '../hooks/useApiCall'
import { useImpersonateAdminUser } from '../hooks/useAdminQueries'
import { ImageWithPlaceholder, Select, TableScroll } from '../components/ui'
import config from '../api/config'
import './AdminPages.css'
import './AdminBuyBoxes.css'
import { formatPhone } from '../utils/phone'

const money = (n) => (n == null ? null : `$${Number(n).toLocaleString('en-US')}`)
const moneyCompact = (n) => {
  if (n == null || n === '') return null
  const v = Number(n)
  if (!Number.isFinite(v)) return null
  const abs = Math.abs(v)
  if (abs >= 1_000_000) {
    const m = v / 1_000_000
    const rounded = Math.abs(m) >= 10 ? Math.round(m) : Math.round(m * 10) / 10
    return `$${rounded}M`
  }
  if (abs >= 1_000) {
    const k = v / 1_000
    const rounded = Math.abs(k) >= 10 ? Math.round(k) : Math.round(k * 10) / 10
    return `$${rounded}K`
  }
  return `$${v.toLocaleString('en-US')}`
}
const fmtCount = (n) => Number(n).toLocaleString('en-US')

/* Inline equivalents of the lucide icons used by the design reference. */
const Ico = ({ size = 16, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const IcoSearch = (p) => <Ico {...p}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></Ico>
const IcoPin = (p) => <Ico {...p}><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></Ico>
const IcoBox = (p) => <Ico {...p}><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></Ico>
const IcoSliders = (p) => <Ico {...p}><path d="M21 4h-7" /><path d="M10 4H3" /><path d="M21 12h-9" /><path d="M8 12H3" /><path d="M21 20h-5" /><path d="M12 20H3" /><path d="M14 2v4" /><path d="M8 10v4" /><path d="M16 18v4" /></Ico>
const IcoHome = (p) => <Ico {...p}><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></Ico>
const IcoSparkles = (p) => <Ico {...p}><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /><path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" /></Ico>
const IcoRefresh = (p) => <Ico {...p}><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></Ico>
const IcoDownload = (p) => <Ico {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></Ico>
const IcoPlus = (p) => <Ico {...p}><path d="M5 12h14" /><path d="M12 5v14" /></Ico>
const IcoSend = (p) => <Ico {...p}><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" /><path d="m21.854 2.147-10.94 10.939" /></Ico>
const IcoMail = (p) => <Ico {...p}><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></Ico>
const IcoMsg = (p) => <Ico {...p}><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" /></Ico>
const IcoX = (p) => <Ico {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Ico>
const IcoUser = (p) => <Ico {...p}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></Ico>
const IcoKey = (p) => <Ico {...p}><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4" /><path d="m21 2-9.6 9.6" /><circle cx="7.5" cy="15.5" r="5.5" /></Ico>
const IcoMore = (p) => <Ico {...p}><circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" /></Ico>
const IcoEye = (p) => <Ico {...p}><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></Ico>

const priceLabel = (min, max, { compact = false } = {}) => {
  const fmt = compact ? moneyCompact : money
  if (min == null && max == null) return 'Any price'
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`
  if (min != null) return `${fmt(min)}+`
  return `Up to ${fmt(max)}`
}

const rangeLabel = (min, max, unit = '', { locale = false } = {}) => {
  if (min == null && max == null) return null
  const f = (n) => (locale ? fmtCount(n) : String(n))
  if (min != null && max != null) return `${f(min)}–${f(max)}${unit}`
  if (min != null) return `${f(min)}+${unit}`
  return `≤${f(max)}${unit}`
}

const dateLabel = (d) => {
  if (!d) return '—'
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? '—' : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const marketsOf = (row) => {
  const chips = (row.locations || [])
    .filter((l) => l.city || l.state)
    .map((l) => [l.city, l.state].filter(Boolean).join(', '))
  return [...new Set(chips)]
}

const otherCriteria = (row) => {
  const out = []
  if (row.beds) out.push(`${row.beds}+ bd`)
  if (row.bath) out.push(`${row.bath}+ ba`)
  const sq = rangeLabel(row.minSqFeet, row.maxSqFeet, ' sqft', { locale: true })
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

const waHref = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  return digits ? `https://wa.me/${digits}` : null
}

const csvEscape = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const PROPERTY_TYPE_OPTIONS = [
  'Single Family',
  'Multi Family',
  'Condo',
  'Townhouse',
  'Land',
  'Commercial',
]

const emptyCriteria = () => ({
  city: '',
  state: '',
  country: 'USA',
  zipCodes: '',
  minPrice: '',
  maxPrice: '',
  beds: '',
  bath: '',
  minSqFeet: '',
  maxSqFeet: '',
  minYear: '',
  maxYear: '',
  propertyType: [],
  status: 'Either',
  emailAlerts: true,
  smsAlerts: false,
  frequency: 'instant',
})

export function CreateBuyBoxModal({ onClose, onToast, initialUser = null, onSaved }) {
  const { apiCall } = useApiCall()
  const queryClient = useQueryClient()
  const [step, setStep] = useState(initialUser ? 2 : 1)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState(initialUser)
  const [form, setForm] = useState(emptyCriteria)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // Editing an existing Buy Box: load the buyer's saved criteria into the form.
  const { data: existing } = useQuery({
    queryKey: ['admin', 'users', 'buybox-prefill', initialUser?._id],
    queryFn: () => apiCall(`/admin/users/${initialUser._id}`),
    enabled: Boolean(initialUser?._id),
    staleTime: 0,
  })
  const prefilled = useRef(false)
  useEffect(() => {
    const b = existing?.data?.buybox
    if (!b || prefilled.current) return
    prefilled.current = true
    const loc = (b.locations || [])[0]?.address || {}
    const s = (v) => (v == null ? '' : String(v))
    setForm((f) => ({
      ...f,
      city: loc.city || '',
      state: loc.state || '',
      country: loc.country || f.country,
      zipCodes: (b.zipCodes || []).join(', '),
      minPrice: s(b.minPrice), maxPrice: s(b.maxPrice),
      beds: s(b.beds), bath: s(b.bath),
      minSqFeet: s(b.minSqFeet), maxSqFeet: s(b.maxSqFeet),
      minYear: s(b.minYear), maxYear: s(b.maxYear),
      propertyType: Array.isArray(b.propertyType) ? b.propertyType : [],
      status: b.status || f.status,
      emailAlerts: b.notificationPrefs?.email ?? f.emailAlerts,
      smsAlerts: b.notificationPrefs?.sms ?? f.smsAlerts,
      frequency: b.notificationPrefs?.frequency || f.frequency,
    }))
  }, [existing])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users', 'create-buybox'],
    queryFn: () => apiCall('/admin/users?page=1&limit=200'),
    staleTime: 60 * 1000,
  })
  const { data: boxesMeta } = useQuery({
    queryKey: ['admin', 'buyboxes', 'ids-for-create'],
    queryFn: () => apiCall('/admin/buyboxes?limit=1'),
    staleTime: 60 * 1000,
  })
  const existingUserIds = useMemo(
    () => new Set((boxesMeta?.data?.filteredUserIds || []).map(String)),
    [boxesMeta]
  )
  const users = useMemo(() => {
    const list = data?.data || []
    const needle = q.trim().toLowerCase()
    return list
      .filter((u) => !u.isAdmin)
      .filter((u) => {
        if (!needle) return true
        return `${u.name || ''} ${u.email || ''}`.toLowerCase().includes(needle)
      })
      .slice(0, 40)
  }, [data, q])
  const hasBox = (id) => {
    if (existingUserIds.has(String(id))) return true
    const u = (data?.data || []).find((x) => String(x._id) === String(id))
    return Boolean(u?.buyBoxCompleted)
  }

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  const toggleType = (type) => {
    setForm((f) => ({
      ...f,
      propertyType: f.propertyType.includes(type)
        ? f.propertyType.filter((t) => t !== type)
        : [...f.propertyType, type],
    }))
  }

  const goCriteria = () => {
    if (!picked) return
    setFormError('')
    setStep(2)
  }

  const buildPayload = () => {
    const city = form.city.trim()
    const state = form.state.trim()
    const country = form.country.trim() || 'USA'
    const zips = form.zipCodes.split(/[\s,]+/).map((z) => z.trim()).filter(Boolean)
    const locations = (city || state)
      ? [{ type: 'Point', coordinates: [0, 0], address: { city, state, country } }]
      : []
    const num = (v) => (v === '' || v == null ? undefined : Number(v))
    return {
      locations,
      zipCodes: zips,
      minPrice: num(form.minPrice),
      maxPrice: num(form.maxPrice),
      beds: num(form.beds),
      bath: num(form.bath),
      minSqFeet: num(form.minSqFeet),
      maxSqFeet: num(form.maxSqFeet),
      minYear: num(form.minYear),
      maxYear: num(form.maxYear),
      propertyType: form.propertyType,
      status: form.status || 'Either',
      notificationPrefs: {
        email: form.emailAlerts,
        sms: form.smsAlerts,
        frequency: form.frequency,
      },
    }
  }

  const save = async () => {
    if (!picked) return
    setFormError('')
    const payload = buildPayload()
    if (!(payload.locations || []).length && !(payload.zipCodes || []).length) {
      setFormError('Add a city/state or at least one ZIP code')
      return
    }
    setSaving(true)
    try {
      const res = await apiCall(`/admin/buyboxes/${picked._id}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const matches = res?.data?.matchCount
      await queryClient.invalidateQueries({ queryKey: ['admin', 'buyboxes'] })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      if (onSaved) onSaved()
      onToast(
        matches == null
          ? `Buy Box saved for ${picked.name || picked.email}`
          : `Buy Box saved for ${picked.name || picked.email} · ${matches} matching listing${matches === 1 ? '' : 's'}`
      )
      onClose()
    } catch (e) {
      setFormError(e?.message || 'Could not save Buy Box')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bb-modal-backdrop bb-modal-top" onClick={onClose}>
      <div
        className={`bb-modal bb-create-modal${step === 2 ? ' wide' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Create Buy Box"
      >
        <h3>{step === 1 ? 'Create Buy Box for a buyer' : `Criteria for ${picked?.name || picked?.email || 'buyer'}`}</h3>
        <p className="bb-hint">
          {step === 1
            ? 'Pick a buyer, then set their criteria here. Saved directly to their account via the admin API — no impersonation.'
            : 'These fields write to the same Buy Box document the buyer app uses.'}
        </p>

        {step === 1 && (
          <>
            <label>
              Search buyers
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" aria-label="Name or email" autoFocus />
            </label>
            <div className="bb-create-list" role="listbox" aria-label="Buyers">
              {isLoading && <p className="bb-hint">Loading buyers…</p>}
              {!isLoading && users.length === 0 && <p className="bb-hint">No buyers match that search.</p>}
              {users.map((u) => {
                const selected = picked && String(picked._id) === String(u._id)
                return (
                  <button
                    key={u._id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`bb-create-row${selected ? ' selected' : ''}`}
                    onClick={() => setPicked(u)}
                  >
                    <BuyerAvatar name={u.name || u.email} size={32} />
                    <span className="bb-create-copy">
                      <strong>{u.name || '—'}</strong>
                      <em>{u.email}</em>
                    </span>
                    <span className={`bb-create-flag${hasBox(u._id) ? ' has' : ''}`}>
                      {hasBox(u._id) ? 'Has Buy Box' : 'No Buy Box'}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="bb-modal-actions">
              <button type="button" className="bb-btn" onClick={onClose}>Cancel</button>
              <button type="button" className="bb-btn-gold" disabled={!picked} onClick={goCriteria}>
                {picked && hasBox(picked._id) ? 'Edit criteria →' : 'Set criteria →'}
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="bb-create-grid">
              <label>
                City
                <input value={form.city} onChange={(e) => setField('city', e.target.value)} placeholder="e.g. Cleveland" aria-label="e.g. Cleveland" />
              </label>
              <label>
                State
                <input value={form.state} onChange={(e) => setField('state', e.target.value)} placeholder="e.g. OH" aria-label="e.g. OH" />
              </label>
              <label>
                Country
                <input value={form.country} onChange={(e) => setField('country', e.target.value)} placeholder="USA" aria-label="USA" />
              </label>
              <label className="span-2">
                ZIP codes
                <input value={form.zipCodes} onChange={(e) => setField('zipCodes', e.target.value)} placeholder="44101, 44102" aria-label="44101, 44102" />
              </label>
              <label>
                Min price
                <input type="number" min="0" value={form.minPrice} onChange={(e) => setField('minPrice', e.target.value)} />
              </label>
              <label>
                Max price
                <input type="number" min="0" value={form.maxPrice} onChange={(e) => setField('maxPrice', e.target.value)} />
              </label>
              <label>
                Beds (min)
                <input type="number" min="0" step="1" value={form.beds} onChange={(e) => setField('beds', e.target.value)} />
              </label>
              <label>
                Baths (min)
                <input type="number" min="0" step="0.5" value={form.bath} onChange={(e) => setField('bath', e.target.value)} />
              </label>
              <label>
                Min sq ft
                <input type="number" min="0" value={form.minSqFeet} onChange={(e) => setField('minSqFeet', e.target.value)} />
              </label>
              <label>
                Max sq ft
                <input type="number" min="0" value={form.maxSqFeet} onChange={(e) => setField('maxSqFeet', e.target.value)} />
              </label>
              <label>
                Min year
                <input type="number" min="1800" value={form.minYear} onChange={(e) => setField('minYear', e.target.value)} />
              </label>
              <label>
                Max year
                <input type="number" min="1800" value={form.maxYear} onChange={(e) => setField('maxYear', e.target.value)} />
              </label>
              <label>
                Occupancy
                <Select value={form.status} onChange={(e) => setField('status', e.target.value)}>
                  <option value="Either">Either</option>
                  <option value="Vacant">Vacant</option>
                  <option value="Occupied">Occupied</option>
                </Select>
              </label>
              <label>
                Alert frequency
                <Select value={form.frequency} onChange={(e) => setField('frequency', e.target.value)}>
                  <option value="instant">Instant</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </Select>
              </label>
            </div>

            <div className="bb-create-types" role="group" aria-label="Property types">
              <span className="bb-create-types-label">Property types</span>
              <div className="bb-create-type-row">
                {PROPERTY_TYPE_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`bb-type-chip${form.propertyType.includes(t) ? ' on' : ''}`}
                    onClick={() => toggleType(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="bb-create-checks">
              <label className="bb-check">
                <input type="checkbox" checked={form.emailAlerts} onChange={(e) => setField('emailAlerts', e.target.checked)} />
                Email alerts
              </label>
              <label className="bb-check">
                <input type="checkbox" checked={form.smsAlerts} onChange={(e) => setField('smsAlerts', e.target.checked)} />
                SMS alerts
              </label>
            </div>

            {formError && <p className="bb-form-error" role="alert">{formError}</p>}

            <div className="bb-modal-actions">
              <button type="button" className="bb-btn" onClick={() => setStep(1)} disabled={saving}>← Back</button>
              <button type="button" className="bb-btn" onClick={onClose} disabled={saving}>Cancel</button>
              <button type="button" className="bb-btn-gold" onClick={save} disabled={saving}>
                {saving ? 'Saving…' : hasBox(picked._id) ? 'Update Buy Box' : 'Save Buy Box'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function ComposeModal({ kind, count, capabilities, onClose, onSend, busy, defaultSubject = '', defaultMessage = '' }) {
  const [subject, setSubject] = useState(defaultSubject)
  const [message, setMessage] = useState(defaultMessage)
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
            <input value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" aria-label="Subject" autoFocus />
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

function DetailPanel({ userId, caps, onClose, onCompose, onToast }) {
  const { apiCall } = useApiCall()
  const navigate = useNavigate()
  const impersonate = useImpersonateAdminUser()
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
  const wa = d ? waHref(d.phone) : null

  const sendMatches = () => {
    if (!d) return
    const lines = (d.matches || []).slice(0, 10).map((p) => {
      const where = [p.city, p.state].filter(Boolean).join(', ')
      return `• ${p.title || 'Listing'} — ${money(p.price) || 'Price TBA'}${where ? ` (${where})` : ''}`
    })
    const more = d.matchCount > lines.length ? `\n…and ${d.matchCount - lines.length} more in your Buy Box matches.` : ''
    if (!openEmailApp(d.email, {
      subject: 'Off-market deals matching your Buy Box',
      body: `Hi ${d.name || 'there'},\n\nHere are off-market listings that match your Buy Box right now:\n\n${lines.join('\n') || 'We will send matching deals as soon as new inventory lands.'}${more}\n\n— DealsOffMarket`,
    })) onToast?.('No email on file')
  }

  const doImpersonate = async () => {
    try {
      const res = await impersonate.mutateAsync(userId)
      const token = res?.data?.token || res?.token
      if (!token) throw new Error('No impersonation token returned')
      window.open(`${config.weburl}/?impersonate=${encodeURIComponent(token)}`, '_blank', 'noopener,noreferrer')
    } catch (e) {
      onToast(e?.message || 'Could not impersonate user')
    }
  }

  return (
    <>
      <div className={`bb-drawer-backdrop${shown ? ' open' : ''}`} onClick={close} />
      <aside className={`bb-drawer${shown ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label="Buy Box details">
        <header className="bb-drawer-head">
          <div className="bb-drawer-who">
            <BuyerAvatar name={d?.name || d?.email} size={44} />
            <div className="bb-drawer-who-copy">
              <div className="bb-drawer-name-row">
                <h2>{d?.name || 'Buy Box'}</h2>
                {d && <span className="bb-verified">Verified Buyer</span>}
              </div>
              {d && <div className="bb-drawer-contact">{d.email}{d.phone ? ` • ${formatPhone(d.phone)}` : ''}</div>}
            </div>
          </div>
          <button type="button" className="bb-icon-btn" onClick={close} aria-label="Close"><IcoX size={20} /></button>
        </header>

        {d && (
          <div className="bb-quick">
            {wa ? (
              <a className="bb-quick-btn whatsapp" href={wa} target="_blank" rel="noopener noreferrer">
                <IcoMsg size={14} /> WhatsApp
              </a>
            ) : (
              <button type="button" className="bb-quick-btn whatsapp" disabled title="No phone number on file">
                <IcoMsg size={14} /> WhatsApp
              </button>
            )}
            <button type="button" className="bb-quick-btn email" disabled={!d.email} title={d.email ? 'Open your email app' : 'No email on file'} onClick={() => openEmailApp(d.email)}>
              <IcoMail size={14} /> Send Email
            </button>
            <button
              type="button"
              className="bb-quick-btn sms"
              disabled={!caps.sms}
              title={caps.sms ? 'Send SMS' : 'SMS is not connected (GoHighLevel is not configured)'}
              onClick={() => onCompose('sms', [d.userId])}
            >
              <IcoMsg size={14} /> Send SMS
            </button>
            <button
              type="button"
              className="bb-quick-btn plain"
              title="Login as buyer"
              aria-label="Login as buyer"
              disabled={impersonate.isPending}
              onClick={doImpersonate}
            >
              <IcoKey size={14} />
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
                  <div className="bb-tile">
                    <div className="bb-tile-label">Target Markets</div>
                    <div className="bb-tile-chips">
                      {markets.length
                        ? markets.map((m) => <span key={m} className="bb-mchip sm"><IcoPin size={11} />{m}</span>)
                        : <span className="bb-mchip sm">Anywhere</span>}
                      {(d.zipCodes || []).map((z) => <span key={z} className="bb-tchip sm t-green">ZIP {z}</span>)}
                    </div>
                  </div>
                  <div className="bb-tile">
                    <div className="bb-tile-label">Budget / Price Range</div>
                    <div className="bb-tile-price">{priceLabel(d.minPrice, d.maxPrice)}</div>
                  </div>
                  <div className="bb-tile">
                    <div className="bb-tile-label">Property Types</div>
                    <div className="bb-tile-chips">
                      {(d.propertyType || []).length
                        ? d.propertyType.map((t) => <span key={t} className={`bb-tchip sm t-${typeTone(t)}`}>{t}</span>)
                        : <span className="bb-tchip sm t-slate">Any</span>}
                    </div>
                  </div>
                  <div className="bb-tile">
                    <div className="bb-tile-label">Specs &amp; Criteria</div>
                    <div className="bb-tile-chips">
                      {specs.length
                        ? specs.map((c) => <span key={c} className="bb-spec sm">{c}</span>)
                        : <span className="bb-open">Any specs</span>}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="bb-match-head">
                  <h3>
                    Matching Off-Market Properties
                    <span className="bb-count-badge">{d.matchCount}{d.matchCount === 1 ? ' listing' : ' listings'}</span>
                  </h3>
                  <span className="bb-match-sort">Newest in pool first</span>
                </div>
                {d.matches.length === 0 && (
                  <div className="bb-match-empty">
                    <div>No exact matches in pool right now</div>
                    <p>Try widening the price range or expanding target neighborhoods to unlock matches.</p>
                  </div>
                )}
                <ul className="bb-matches">
                  {d.matches.map((p) => (
                    <li key={p._id}>
                      <ImageWithPlaceholder src={p.image} width={80} height={64} radius="12px" />
                      <div className="bb-match-copy">
                        <div className="bb-match-top">
                          <span className="bb-match-price">{money(p.price)}</span>
                        </div>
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
            <button type="button" className="bb-btn-gold grow" disabled={!caps.email || d.matchCount === 0} onClick={sendMatches}>
              <IcoSend size={16} /> Send Matching Deals to Buyer
            </button>
          )}
        </div>
      </aside>
    </>
  )
}

function RowMenu({ row, onView, onSend, onProfile, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose() }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [onClose])
  return (
    <div className="bb-row-menu" ref={ref} role="menu">
      <button type="button" role="menuitem" onClick={() => { onView(); onClose() }}><IcoEye size={14} /> View Matching Deals</button>
      <button type="button" role="menuitem" className="emerald" onClick={() => { onSend(); onClose() }}><IcoSend size={14} /> Send Matches Now</button>
      <button type="button" role="menuitem" onClick={() => { onProfile(); onClose() }}><IcoUser size={14} /> View Buyer Profile</button>
    </div>
  )
}

export default function AdminBuyBoxes() {
  const { apiCall } = useApiCall()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [state, setState] = useState('')
  const [propertyType, setPropertyType] = useState('')
  const [matches, setMatches] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(() => new Set())
  const [compose, setCompose] = useState(null) // { kind, ids, subject?, message? }
  const [detail, setDetail] = useState(null)
  const [menuFor, setMenuFor] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  const filters = useMemo(
    () => ({ search: debounced, state, propertyType, matches, minPrice, maxPrice, status }),
    [debounced, state, propertyType, matches, minPrice, maxPrice, status]
  )
  const filterKey = JSON.stringify(filters)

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
  const totalMatches = d?.totalMatches ?? rows.reduce((n, r) => n + (r.matchCount || 0), 0)
  const buyersWithMatches = d?.buyersWithMatches ?? rows.filter((r) => r.matchCount > 0).length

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
    setSearch(''); setState(''); setPropertyType(''); setMatches(''); setMinPrice(''); setMaxPrice(''); setStatus('')
  }
  const hasFilters = Object.values(filters).some((v) => v !== '')

  const exportCsv = () => {
    if (!rows.length) { showToast('Nothing to export'); return }
    const header = ['Name', 'Email', 'Phone', 'Markets', 'Property Types', 'Price Range', 'Criteria', 'Updated', 'Matches']
    const lines = rows.map((r) => [
      r.name, r.email, r.phone,
      marketsOf(r).join('; '),
      (r.propertyType || []).join('; ') || 'Any',
      priceLabel(r.minPrice, r.maxPrice),
      otherCriteria(r).join('; '),
      dateLabel(r.updatedAt),
      r.matchCount,
    ].map(csvEscape).join(','))
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `buy-boxes-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    showToast(`Exported ${rows.length} Buy Box${rows.length === 1 ? '' : 'es'} to CSV`)
  }

  const openCompose = (kind, ids, defaults = {}) => setCompose({ kind, ids, ...defaults })

  const from = total === 0 ? 0 : (page - 1) * limit + 1
  const to = Math.min(page * limit, total)
  const matchPct = d?.totalAll ? Math.round((total / d.totalAll) * 100) : null

  return (
    <div className="admin-page bb-page">
      <div className="bb-header">
        <div>
          <div className="bb-title-row">
            <h1>Buy Boxes</h1>
            <span className="bb-live"><i aria-hidden="true" />Matching uses live Buy Boxes</span>
          </div>
          <p>Find buyers by where and what they actually buy, then contact the group. Uses each buyer’s saved Buy Box, the same data the automatic matching uses.</p>
        </div>
        <div className="bb-header-actions">
          <button type="button" className="bb-btn bb-btn-icon" onClick={() => refetch()} disabled={isFetching}>
            <IcoRefresh size={14} />{isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
          <button type="button" className="bb-btn bb-btn-icon" onClick={exportCsv}>
            <IcoDownload size={14} /> Export
          </button>
          <button type="button" className="bb-btn-gold" onClick={() => setCreateOpen(true)}>
            <IcoPlus size={16} /> Create Buy Box
          </button>
        </div>
      </div>

      <div className="bb-kpis">
        <div className="bb-kpi blue">
          <div>
            <div className="bb-kpi-label">Total Buy Boxes</div>
            <div className="bb-kpi-value"><span>{d?.totalAll ?? '—'}</span></div>
            <div className="bb-kpi-sub">Active investor profiles</div>
          </div>
          <div className="bb-kpi-icon"><IcoBox size={24} /></div>
        </div>
        <div className="bb-kpi purple">
          <div>
            <div className="bb-kpi-label">Matching Filters</div>
            <div className="bb-kpi-value">
              <span>{d ? total : '—'}</span>
              {matchPct != null && <em>{matchPct}% of view</em>}
            </div>
            <div className="bb-kpi-sub">Criteria sets ready to ping</div>
          </div>
          <div className="bb-kpi-icon"><IcoSliders size={24} /></div>
        </div>
        <div className="bb-kpi green">
          <div>
            <div className="bb-kpi-label">Active Listings in Pool</div>
            <div className="bb-kpi-value">
              <span>{d?.poolSize ?? '—'}</span>
              <em>Off-Market</em>
            </div>
            <div className="bb-kpi-sub">Available inventory for match</div>
          </div>
          <div className="bb-kpi-icon"><IcoHome size={24} /></div>
        </div>
        <div className="bb-kpi amber">
          <div>
            <div className="bb-kpi-label">Total Matches Found</div>
            <div className="bb-kpi-value">
              <span>{d ? totalMatches : '—'}</span>
            </div>
            <div className="bb-kpi-sub">Across {buyersWithMatches} buyer{buyersWithMatches === 1 ? '' : 's'} with matches</div>
          </div>
          <div className="bb-kpi-icon"><IcoSparkles size={24} /></div>
        </div>
      </div>

      <div className="bb-filters">
        <div className="bb-search-wrap">
          <IcoSearch size={16} />
          <input
            className="bb-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search city, state, ZIP, property type, name or email (e.g. New York, Cleveland, Houston, Multi Family)..."
            aria-label="Search buy boxes"
          />
        </div>
        <div className="bb-filter-row">
          <Select className="bb-select" value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
            <option value="">All states</option>
            {(d?.facets?.states || []).map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select className="bb-select" value={propertyType} onChange={(e) => setPropertyType(e.target.value)} aria-label="Property type">
            <option value="">All property types</option>
            {(d?.facets?.propertyTypes || []).map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
          <Select className="bb-select" value={matches} onChange={(e) => setMatches(e.target.value)} aria-label="Matches">
            <option value="">Matches: All</option>
            <option value="has">🔥 Has Matches (&gt;0)</option>
            <option value="zero">0 Matches</option>
          </Select>
          <input className="bb-field w-price" type="number" min="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="Min $" aria-label="Minimum price" />
          <input className="bb-field w-price" type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Max $" aria-label="Maximum price" />
          <Select className="bb-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Occupancy">
            <option value="">Any occupancy</option>
            <option value="vacant">Vacant</option>
            <option value="occupied">Occupied</option>
            <option value="either">Either</option>
          </Select>
          <button type="button" className="bb-reset" onClick={resetFilters} disabled={!hasFilters}>Reset Filters</button>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="bb-select-actions" role="region" aria-label="Contact selected buyers">
          <div className="bb-select-actions-left">
            <span className="bb-select-count">{selected.size} selected</span>
            {selected.size < allIds.length && (
              <button type="button" className="bb-select-link" onClick={selectAllFiltered}>
                Select all {allIds.length} filtered
              </button>
            )}
          </div>
          <div className="bb-select-actions-right">
            <button
              type="button"
              className="bb-select-btn email"
              disabled={!caps.email}
              onClick={() => openCompose('email', [...selected])}
            >
              <IcoMail size={14} /> Send Email
            </button>
            <button
              type="button"
              className="bb-select-btn sms"
              disabled={!caps.sms}
              title={caps.sms ? 'Send SMS' : 'SMS is not connected (GoHighLevel is not configured)'}
              onClick={() => openCompose('sms', [...selected])}
            >
              <IcoMsg size={14} /> Send SMS
            </button>
            <button
              type="button"
              className="bb-select-btn matches"
              disabled={!caps.email}
              onClick={() => openCompose('email', [...selected], {
                subject: 'Off-market deals matching your Buy Box',
                message: 'Hi,\n\nWe found off-market listings that match your Buy Box. Reply to this email if you want details on any of them.\n\n— DealsOffMarket',
              })}
            >
              <IcoSend size={14} /> Send Matching Deals
            </button>
          </div>
        </div>
      )}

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
            <button
              type="button"
              className="bb-bulk-btn blue"
              disabled={!caps.email}
              onClick={() => openCompose('email', [...selected])}
            >
              <IcoMail size={14} /> Send Email
            </button>
            <button
              type="button"
              className="bb-bulk-btn amber"
              disabled={!caps.sms}
              title={caps.sms ? 'Send SMS' : 'SMS is not connected (GoHighLevel is not configured)'}
              onClick={() => openCompose('sms', [...selected])}
            >
              <IcoMsg size={14} /> Send SMS
            </button>
            <button type="button" className="bb-bulk-btn emerald" disabled={!caps.email} onClick={() => openCompose('email', [...selected], {
              subject: 'Off-market deals matching your Buy Box',
              message: 'Hi,\n\nWe found off-market listings that match your Buy Box. Reply to this email if you want details on any of them.\n\n— DealsOffMarket',
            })}>
              <IcoSend size={14} /> Send Matching Deals
            </button>
            <button type="button" className="bb-bulk-btn slate" onClick={exportCsv}>
              <IcoDownload size={14} /> Export Selected
            </button>
            <button type="button" className="bb-bulk-cancel" onClick={() => setSelected(new Set())}>Cancel</button>
          </div>
        </div>
      )}

      <div className="bb-card">
        {error && <p className="bb-warn bb-card-warn">Could not load buy boxes: {error.message}</p>}
        <TableScroll className="bb-scroll">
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
                      {r.phone && <span className="bb-buyer-phone">{formatPhone(r.phone)}</span>}
                    </div>
                  </div>
                  <div className="bb-chips bb-c-markets" data-label="Target Markets">
                    {markets.length === 0 && !(r.zipCodes || []).length && <span className="bb-mchip">Anywhere</span>}
                    {markets.map((m) => <span key={m} className="bb-mchip"><IcoPin size={12} />{m}</span>)}
                    {(r.zipCodes || []).map((z) => <span key={z} className="bb-tchip t-green">ZIP {z}</span>)}
                  </div>
                  <div className="bb-chips bb-c-types" data-label="Property Types">
                    {(r.propertyType || []).length
                      ? r.propertyType.map((t) => <span key={t} className={`bb-tchip t-${typeTone(t)}`}>{t}</span>)
                      : <span className="bb-tchip t-slate">Any</span>}
                  </div>
                  <div className="bb-price-cell" data-label="Price Range" title={anyPrice ? 'Any price' : priceLabel(r.minPrice, r.maxPrice)}>
                    <span className={anyPrice ? 'bb-price any' : 'bb-price'}>{priceLabel(r.minPrice, r.maxPrice, { compact: true })}</span>
                  </div>
                  <div className="bb-chips bb-c-other" data-label="Other Criteria">
                    {other.length
                      ? other.map((c) => <span key={c} className="bb-spec">{c}</span>)
                      : <span className="bb-open">Open criteria</span>}
                  </div>
                  <div className="bb-nowrap bb-date" data-label="Updated">{dateLabel(r.updatedAt)}</div>
                  <div className="bb-nowrap bb-match-cell" data-label="Matches">
                    {r.matchCount > 0 ? (
                      <button type="button" className="bb-matchpill has" onClick={(e) => { e.stopPropagation(); setDetail(r.userId) }} title="View matching listings">
                        <span>{r.matchCount >= 10 ? '🔥' : '✓'}</span>
                        {r.matchCount} {r.matchCount === 1 ? 'listing' : 'listings'}
                      </button>
                    ) : (
                      <span className="bb-matchpill zero">0 listings</span>
                    )}
                  </div>
                  <div className="bb-actions end" data-label="Actions" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="bb-view" onClick={() => setDetail(r.userId)}>View</button>
                    <button
                      type="button"
                      className="bb-more-btn"
                      aria-label="More actions"
                      aria-expanded={menuFor === r.userId}
                      onClick={() => setMenuFor((id) => (id === r.userId ? null : r.userId))}
                    >
                      <IcoMore size={16} />
                    </button>
                    {menuFor === r.userId && (
                      <RowMenu
                        row={r}
                        onView={() => setDetail(r.userId)}
                        onSend={() => openCompose('email', [r.userId], {
                          subject: 'Off-market deals matching your Buy Box',
                          message: `Hi ${r.name || 'there'},\n\nWe found off-market listings that match your Buy Box. Reply if you want details on any of them.\n\n— DealsOffMarket`,
                        })}
                        onProfile={() => navigate(`/admin/users/${r.userId}`)}
                        onClose={() => setMenuFor(null)}
                      />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </TableScroll>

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
          defaultSubject={compose.subject || ''}
          defaultMessage={compose.message || ''}
          onClose={() => !sendMutation.isPending && setCompose(null)}
          onSend={(payload) => sendMutation.mutate({ kind: compose.kind, payload, ids: compose.ids })}
        />
      )}
      {createOpen && (
        <CreateBuyBoxModal
          onClose={() => setCreateOpen(false)}
          onToast={showToast}
        />
      )}
      {detail && (
        <DetailPanel
          userId={detail}
          caps={caps}
          onClose={() => setDetail(null)}
          onCompose={openCompose}
          onToast={showToast}
        />
      )}
      {toast && <div className="bb-toast" role="status"><i aria-hidden="true" /><span>{toast}</span></div>}
    </div>
  )
}
