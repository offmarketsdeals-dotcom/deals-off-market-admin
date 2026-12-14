import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { KpiGrid, KpiCard, Select, Modal, TableScroll } from '../components/ui'
import {
  Icon, StatusPill, Pager, EmailFrame, apiFetch, downloadCsv, qs, fmtNum, fmtPct, fmtDateTime,
  useDebounced, useToast,
} from './emailShared'
import './AdminEmailPages.css'

const LIMIT = 12
const STATUS_OPTIONS = [
  ['all', 'All Statuses'], ['delivered', 'Delivered'], ['opened', 'Opened'], ['clicked', 'Clicked'], ['failed', 'Failed / Bounced'], ['queued', 'Queued'],
]

const TimelineRow = ({ label, at, tone }) => (
  <li className={`ea-tl-row${at ? ' is-done' : ''} ${tone || ''}`}>
    <span className="ea-tl-dot" />
    <span className="ea-tl-label">{label}</span>
    <span className="ea-tl-at">{at ? fmtDateTime(at) : 'Not recorded'}</span>
  </li>
)

function EmailDetailModal({ id, onClose, onOpenUser }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'emailActivity', id],
    queryFn: () => apiFetch(`/admin/email-activity/${id}`),
    enabled: !!id,
  })
  const e = data?.data
  return (
    <Modal open={!!id} onClose={onClose} width={1180} title={e ? e.subject : 'Email details'} subtitle={e ? `${e.typeLabel} · sent ${fmtDateTime(e.sentAt)}` : undefined}>
      {isLoading && <p className="ea-note">Loading email…</p>}
      {error && <p className="ea-note ea-err">{error.message}</p>}
      {e && (
        <div className="ea-detail">
          <aside className="ea-detail-side">
            <section>
              <h4>Recipient</h4>
              <p className="ea-d-name">{e.recipientName || e.recipientEmail}</p>
              {e.recipientName && <p className="ea-d-sub">{e.recipientEmail}</p>}
              {e.recipientPhone && <p className="ea-d-sub">{e.recipientPhone}</p>}
              {e.userId && (
                <button type="button" className="um-btn sm" onClick={() => onOpenUser(e.userId)}>
                  <Icon name="users" size={13} /> Open user profile
                </button>
              )}
            </section>
            <section>
              <h4>Delivery &amp; tracking</h4>
              <ul className="ea-tl">
                <TimelineRow label="Sent" at={e.sentAt} />
                <TimelineRow label="Delivered" at={e.deliveredAt} />
                <TimelineRow label={e.tracked ? 'Opened' : 'Opened (not tracked for this email)'} at={e.openedAt} />
                <TimelineRow label={e.tracked ? 'Clicked a link' : 'Clicked (not tracked for this email)'} at={e.clickedAt} />
                {e.unsubscribedAt && <TimelineRow label="Unsubscribed" at={e.unsubscribedAt} tone="warn" />}
                {e.bouncedAt && <TimelineRow label="Bounced" at={e.bouncedAt} tone="bad" />}
                {e.failedAt && <TimelineRow label="Send failed" at={e.failedAt} tone="bad" />}
              </ul>
              {e.failureReason && (
                <div className="ea-fail">
                  <strong>Failure reason</strong>
                  <p>{e.failureReason}{e.failureCode ? ` (code ${e.failureCode})` : ''}</p>
                </div>
              )}
            </section>
            <section>
              <h4>Details</h4>
              <dl className="ea-dl">
                <dt>Status</dt><dd><StatusPill status={e.status} /></dd>
                <dt>Type</dt><dd>{e.typeLabel}</dd>
                <dt>Sent through</dt><dd>{e.transport === 'activetrail' ? 'ActiveTrail' : e.transport === 'smtp' ? 'SMTP' : 'Not recorded'}</dd>
                {e.property && (<><dt>Property</dt><dd>{e.property.title}</dd></>)}
                {e.campaign && (<><dt>Campaign</dt><dd>{e.campaign.name}</dd></>)}
              </dl>
            </section>
          </aside>
          <div className="ea-detail-main">
            <h4>Email content</h4>
            {e.html ? <EmailFrame html={e.html} title={e.subject} />
              : (
                <div className="ea-empty-body">
                  <Icon name="mail" size={26} />
                  <p>{e.bodyHidden
                    ? 'The content of this email is not shown because it contains a private security detail (such as a password or reset code).'
                    : 'The content of this email was not stored. Emails sent before content logging was added only keep their delivery details.'}</p>
                </div>
              )}
          </div>
        </div>
      )}
    </Modal>
  )
}

function ComposeModal({ open, onClose, onSent }) {
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const [picked, setPicked] = useState([])
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const { data } = useQuery({
    queryKey: ['admin', 'audienceUsers', q],
    queryFn: () => apiFetch(`/admin/email-campaigns/audience-users${qs({ search: q })}`),
    enabled: open,
    placeholderData: keepPreviousData,
  })
  useEffect(() => { if (!open) { setPicked([]); setSubject(''); setMessage(''); setErr(''); setSearch('') } }, [open])
  const users = data?.data || []
  const toggle = (u) => setPicked((p) => (p.some((x) => x.id === u.id) ? p.filter((x) => x.id !== u.id) : [...p, u]))
  const send = async () => {
    setErr('')
    if (!picked.length) return setErr('Pick at least one recipient')
    if (!subject.trim()) return setErr('Add a subject')
    if (!message.trim()) return setErr('Write a message')
    setBusy(true)
    try {
      const r = await apiFetch('/admin/buyboxes/email', { method: 'POST', body: { userIds: picked.map((p) => p.id), subject, message, anyUser: true } })
      onSent(r.message || 'Email sent')
      onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} width={760} title="Send New Email" subtitle="Write a message to one or more users. It is recorded in Email Activity."
      footer={(
        <>
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="um-btn primary" onClick={send} disabled={busy}><Icon name="send" size={14} /> {busy ? 'Sending…' : `Send to ${picked.length || ''} ${picked.length === 1 ? 'user' : 'users'}`}</button>
        </>
      )}>
      <div className="ea-form">
        <label className="ea-field">
          <span>Recipients</span>
          <div className="um-search"><Icon name="search" size={14} /><input type="search" placeholder="Search users by name or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" /></div>
        </label>
        {picked.length > 0 && (
          <div className="ea-chips">
            {picked.map((u) => (
              <button type="button" key={u.id} className="ea-chip" onClick={() => toggle(u)} title="Remove">{u.name || u.email} <Icon name="x" size={11} /></button>
            ))}
          </div>
        )}
        <ul className="ea-userlist">
          {users.map((u) => (
            <li key={u.id}>
              <label>
                <input type="checkbox" checked={picked.some((x) => x.id === u.id)} onChange={() => toggle(u)} />
                <span className="ea-u-name">{u.name || '—'}</span>
                <span className="ea-u-mail">{u.email}</span>
              </label>
            </li>
          ))}
          {!users.length && <li className="ea-note">No users match.</li>}
        </ul>
        <label className="ea-field"><span>Subject</span>
          <input type="text" maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject line" />
        </label>
        <label className="ea-field"><span>Message</span>
          <textarea rows={6} maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write your message…" />
        </label>
        {err && <p className="ea-note ea-err">{err}</p>}
      </div>
    </Modal>
  )
}

export default function AdminEmailActivity() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [toast, showToast] = useToast()
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const [type, setType] = useState('all')
  const [status, setStatus] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [viewId, setViewId] = useState(null)
  const [compose, setCompose] = useState(false)
  const [exporting, setExporting] = useState(false)

  useEffect(() => { setPage(1) }, [q, type, status, from, to])

  const params = { search: q, type, status, from, to }
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin', 'emailActivity', 'list', params, page],
    queryFn: () => apiFetch(`/admin/email-activity${qs({ ...params, page, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
  })
  const rows = data?.data || []
  const meta = data?.meta || {}
  const stats = meta.stats || {}
  const types = meta.types || []
  const filtersOn = q || type !== 'all' || status !== 'all' || from || to

  const exportCsv = async () => {
    setExporting(true)
    try { await downloadCsv(`/admin/email-activity${qs({ ...params, csv: 1 })}`, 'email-activity.csv'); showToast('Exported the current results') }
    catch (e) { showToast(e.message) } finally { setExporting(false) }
  }
  const reset = () => { setSearch(''); setType('all'); setStatus('all'); setFrom(''); setTo('') }
  const pick = (s) => setStatus((cur) => (cur === s ? 'all' : s))

  return (
    <div className="um ea">
      <header className="um-head">
        <div>
          <h2>Email Activity</h2>
          <p>Every email the platform has sent: notifications, welcome emails, property alerts, individual messages and campaigns.</p>
        </div>
        <div className="um-head-actions">
          <button type="button" className={`um-btn${isFetching ? ' spinning' : ''}`} onClick={() => { refetch(); qc.invalidateQueries({ queryKey: ['admin', 'emailActivity'] }) }} disabled={isFetching}><Icon name="refresh" size={14} /> Refresh</button>
          <button type="button" className="um-btn" onClick={exportCsv} disabled={exporting}><Icon name="download" size={14} /> {exporting ? 'Exporting…' : 'Export CSV'}</button>
          <button type="button" className="um-btn primary" onClick={() => setCompose(true)}><Icon name="send" size={14} /> Send New Email</button>
        </div>
      </header>

      <KpiGrid cols={4}>
        <KpiCard tone="blue" icon={<Icon name="send" size={15} />} label="Sent" value={isLoading ? '…' : stats.sent} sub="All emails handed to the mail provider" onClick={() => setStatus('all')} />
        <KpiCard tone="green" icon={<Icon name="check" size={15} />} label="Delivered" value={isLoading ? '…' : stats.delivered}
          sub={stats.sent ? `${Math.round(((stats.delivered || 0) / stats.sent) * 1000) / 10}% of sent` : undefined} onClick={() => pick('delivered')} active={status === 'delivered'} />
        <KpiCard tone="purple" icon={<Icon name="mailopen" size={15} />} label="Opened" value={isLoading ? '…' : stats.opened}
          sub={stats.openRate != null ? `${fmtPct(stats.openRate)} open rate (tracked emails)` : 'Open rate N/A: no tracked emails yet'} onClick={() => pick('opened')} active={status === 'opened'} />
        <KpiCard tone="red" icon={<Icon name="alert" size={15} />} label="Failed / Bounced" value={isLoading ? '…' : stats.failed}
          sub={stats.sent ? `${Math.round(((stats.failed || 0) / stats.sent) * 1000) / 10}% of sent` : undefined} onClick={() => pick('failed')} active={status === 'failed'} />
      </KpiGrid>

      <div className="um-toolbar ea-toolbar">
        <div className="um-search">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Search recipient, email or subject…" aria-label="Search emails" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select className="um-select" aria-label="Email type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All Types</option>
          {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <Select className="um-select" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <label className="ea-date"><span>From</span><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From date" /></label>
        <label className="ea-date"><span>To</span><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To date" /></label>
        {filtersOn && <button type="button" className="um-btn ghost sm" onClick={reset}>Reset</button>}
      </div>

      <div className="um-table-card ea-card">
        <TableScroll>
          <table className="ea-table">
            <thead>
              <tr>
                <th className="c-rec">Recipient</th>
                <th className="c-sub">Subject / Email Type</th>
                <th className="c-type">Type</th>
                <th className="c-date">Sent At</th>
                <th className="c-stat">Status</th>
                <th className="c-act">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="c-rec">
                    <div className="ea-two"><strong>{r.recipientName || r.recipientEmail}</strong>{r.recipientName && <span>{r.recipientEmail}</span>}</div>
                  </td>
                  <td className="c-sub">
                    <div className="ea-two"><strong title={r.subject}>{r.subject}</strong>{r.campaign ? <span>Campaign: {r.campaign.name}</span> : <span>{r.typeLabel}</span>}</div>
                  </td>
                  <td className="c-type"><span className="ea-type">{r.typeLabel}</span></td>
                  <td className="c-date">{fmtDateTime(r.sentAt)}</td>
                  <td className="c-stat">
                    <StatusPill status={r.status} />
                    {r.status === 'failed' && r.failureReason && <span className="ea-reason" title={r.failureReason}>{r.failureReason}</span>}
                  </td>
                  <td className="c-act"><button type="button" className="um-btn sm" onClick={() => setViewId(r.id)}><Icon name="eye" size={13} /> View</button></td>
                </tr>
              ))}
              {!rows.length && !isLoading && (
                <tr><td colSpan={6} className="ea-emptyrow">
                  {error ? error.message : filtersOn ? 'No emails match these filters.' : 'No emails have been sent yet.'}
                </td></tr>
              )}
              {isLoading && <tr><td colSpan={6} className="ea-emptyrow">Loading emails…</td></tr>}
            </tbody>
          </table>
        </TableScroll>
        {meta.count > 0 && <Pager page={page} pages={meta.pages || 1} count={meta.count} limit={LIMIT} onPage={setPage} noun="emails" />}
      </div>

      <EmailDetailModal id={viewId} onClose={() => setViewId(null)} onOpenUser={(id) => navigate(`/admin/users/${id}`)} />
      <ComposeModal open={compose} onClose={() => setCompose(false)} onSent={(m) => { showToast(m); qc.invalidateQueries({ queryKey: ['admin', 'emailActivity'] }) }} />
      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}
