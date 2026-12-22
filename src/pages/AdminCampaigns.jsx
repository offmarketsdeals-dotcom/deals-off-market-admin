import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { KpiGrid, KpiCard, Select, Modal, TableScroll } from '../components/ui'
import {
  Icon, StatusPill, Pager, EmailFrame, apiFetch, downloadCsv, qs, fmtNum, fmtPct, fmtDate, fmtDateTime,
  useDebounced, useToast,
} from './emailShared'
import './AdminEmailPages.css'

const LIMIT = 10
const STATUS_FILTERS = [['all', 'All Statuses'], ['draft', 'Draft'], ['scheduled', 'Scheduled'], ['sending', 'Sending'], ['sent', 'Sent'], ['failed', 'Failed']]
const REC_STATUS = [['all', 'All recipients'], ['delivered', 'Delivered'], ['opened', 'Opened'], ['clicked', 'Clicked'], ['failed', 'Failed / Bounced'], ['queued', 'Queued']]

const Dash = ({ why = 'Not sent yet' }) => <span className="ea-dash" title={why}>—</span>

// ---- Campaign details ---------------------------------------------------------------------
function CampaignDetail({ id, onClose, onEdit, onDuplicate, onSend, toast }) {
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  useEffect(() => { setPage(1) }, [q, status, id])
  useEffect(() => { if (!id) { setSearch(''); setStatus('all') } }, [id])
  const params = { search: q, status }
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'campaign', id, params, page],
    queryFn: () => apiFetch(`/admin/email-campaigns/${id}${qs({ ...params, page, limit: 8 })}`),
    enabled: !!id,
    placeholderData: keepPreviousData,
  })
  const c = data?.data?.campaign
  const recips = data?.data?.recipients || []
  const meta = data?.meta || {}
  const started = c && ['sending', 'sent'].includes(c.status)
  const editable = c && ['draft', 'scheduled'].includes(c.status)
  const [exp, setExp] = useState(false)
  const exportRecipients = async () => {
    setExp(true)
    try { await downloadCsv(`/admin/email-campaigns/${id}${qs({ ...params, csv: 1 })}`, 'campaign-recipients.csv'); toast('Exported recipients') }
    catch (e) { toast(e.message) } finally { setExp(false) }
  }
  return (
    <Modal open={!!id} onClose={onClose} width={1180} title={c ? c.name : 'Campaign'} subtitle={c ? `${c.audienceLabel} · ${c.subject}` : undefined}
      footer={c && (
        <>
          <button type="button" className="um-btn" onClick={() => onDuplicate(c)}><Icon name="copy" size={14} /> Duplicate</button>
          {editable && <button type="button" className="um-btn" onClick={() => onEdit(c)}><Icon name="edit" size={14} /> Edit</button>}
          {editable && <button type="button" className="um-btn primary" onClick={() => onSend(c)}><Icon name="send" size={14} /> Send now</button>}
          {c.status === 'sending' && <button type="button" className="um-btn primary" onClick={() => onSend(c)}><Icon name="send" size={14} /> Continue sending</button>}
        </>
      )}>
      {isLoading && <p className="ea-note">Loading campaign…</p>}
      {error && <p className="ea-note ea-err">{error.message}</p>}
      {c && (
        <div className="ea-cdetail">
          <div className="ea-cstats">
            <div><span>Status</span><StatusPill status={c.status} /></div>
            <div><span>Recipients</span><strong>{c.recipientCount ? fmtNum(c.recipientCount) : <Dash why="Recipients are fixed when the campaign is sent" />}</strong></div>
            <div><span>Delivered</span><strong>{started ? fmtNum(c.delivered) : <Dash />}</strong></div>
            <div><span>Open rate</span><strong>{started ? fmtPct(c.openRate) : <Dash />}</strong></div>
            <div><span>Click rate</span><strong>{started ? fmtPct(c.clickRate) : <Dash />}</strong></div>
            <div><span>Failed</span><strong>{started ? fmtNum(c.failed) : <Dash />}</strong></div>
            <div><span>{c.status === 'scheduled' ? 'Scheduled for' : 'Sent'}</span><strong className="ea-sm">{c.status === 'scheduled' ? fmtDateTime(c.scheduledAt) : c.sentAt ? fmtDateTime(c.sentAt) : <Dash />}</strong></div>
          </div>
          {c.lastError && <p className="ea-note ea-err">{c.lastError}</p>}
          {c.status === 'sending' && <p className="ea-note">{fmtNum(c.queued)} emails are still waiting to be sent. Use “Continue sending” to finish them.</p>}

          <div className="ea-cbody">
            <section className="ea-csec">
              <h4>Message</h4>
              <p className="ea-subject">{c.subject}</p>
              <p className="ea-msg">{c.message}</p>
              {c.ctaLabel && c.ctaUrl && <p className="ea-cta-line">Button: <strong>{c.ctaLabel}</strong> → {c.ctaUrl}</p>}
            </section>
            <section className="ea-csec ea-recipients">
              <div className="ea-rec-head">
                <h4>Recipients</h4>
                <div className="ea-rec-filters">
                  <div className="um-search"><Icon name="search" size={14} /><input type="search" placeholder="Search recipients" aria-label="Search recipients" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                  <Select className="um-select" aria-label="Recipient status" value={status} onChange={(e) => setStatus(e.target.value)}>
                    {REC_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </Select>
                  <button type="button" className="um-btn sm" onClick={exportRecipients} disabled={exp || !meta.count}><Icon name="download" size={13} /> Export</button>
                </div>
              </div>
              {c.recipientCount === 0 ? (
                <p className="ea-note">Recipients are chosen when the campaign is sent, so there are none to show yet.</p>
              ) : (
                <>
                  <TableScroll>
                    <table className="ea-table ea-table-sm">
                      <thead><tr><th>Recipient</th><th>Status</th><th>Sent</th><th>Opened</th><th>Clicked</th></tr></thead>
                      <tbody>
                        {recips.map((r) => (
                          <tr key={r.id}>
                            <td><div className="ea-two"><strong>{r.name || r.email}</strong>{r.name && <span>{r.email}</span>}</div></td>
                            <td><StatusPill status={r.status} />{r.failureReason && <span className="ea-reason" title={r.failureReason}>{r.failureReason}</span>}</td>
                            <td>{r.sentAt ? fmtDateTime(r.sentAt) : <Dash why="Waiting to be sent" />}</td>
                            <td>{r.openedAt ? fmtDateTime(r.openedAt) : <Dash why="Not opened" />}</td>
                            <td>{r.clickedAt ? fmtDateTime(r.clickedAt) : <Dash why="No link clicked" />}</td>
                          </tr>
                        ))}
                        {!recips.length && <tr><td colSpan={5} className="ea-emptyrow">No recipients match.</td></tr>}
                      </tbody>
                    </table>
                  </TableScroll>
                  {meta.count > 0 && <Pager page={page} pages={meta.pages || 1} count={meta.count} limit={8} onPage={setPage} noun="recipients" />}
                </>
              )}
            </section>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ---- Create / edit --------------------------------------------------------------------------
const toLocalInput = (d) => {
  if (!d) return ''
  const x = new Date(d)
  const p = (n) => String(n).padStart(2, '0')
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`
}
const EMPTY = { name: '', subject: '', preheader: '', message: '', ctaLabel: '', ctaUrl: '', audience: { type: 'all', userIds: [] }, scheduledAt: '' }

function CampaignEditor({ campaign, audiences, onClose, onSaved, onSendNow }) {
  const open = campaign !== undefined
  const editing = campaign && campaign.id
  const [f, setF] = useState(EMPTY)
  const [picked, setPicked] = useState([])
  const [userSearch, setUserSearch] = useState('')
  const uq = useDebounced(userSearch)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [confirmSend, setConfirmSend] = useState(false)

  useEffect(() => {
    if (!open) return
    setErr(''); setConfirmSend(false); setUserSearch(''); setPicked([])
    setF(campaign ? {
      name: campaign.name || '', subject: campaign.subject || '', preheader: campaign.preheader || '', message: campaign.message || '',
      ctaLabel: campaign.ctaLabel || '', ctaUrl: campaign.ctaUrl || '', audience: { type: campaign.audience?.type || 'all', userIds: (campaign.audience?.userIds || []).map(String) },
      scheduledAt: campaign.status === 'scheduled' ? toLocalInput(campaign.scheduledAt) : '',
    } : EMPTY)
  }, [open, campaign])

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const audienceType = f.audience.type
  const selectedCount = f.audience.userIds.length
  const debouncedF = useDebounced(f, 500)

  const count = useQuery({
    queryKey: ['admin', 'audienceCount', audienceType, f.audience.userIds.join(',')],
    queryFn: () => apiFetch('/admin/email-campaigns/audience-count', { method: 'POST', body: { audience: f.audience } }),
    enabled: open && (audienceType !== 'selected' || selectedCount > 0),
    retry: 0,
  })
  const found = useQuery({
    queryKey: ['admin', 'audienceUsers', uq],
    queryFn: () => apiFetch(`/admin/email-campaigns/audience-users${qs({ search: uq })}`),
    enabled: open && audienceType === 'selected',
    placeholderData: keepPreviousData,
  })
  const preview = useQuery({
    queryKey: ['admin', 'campaignPreview', debouncedF.subject, debouncedF.message, debouncedF.preheader, debouncedF.ctaLabel, debouncedF.ctaUrl],
    queryFn: () => apiFetch('/admin/email-campaigns/preview', { method: 'POST', body: debouncedF }),
    enabled: open,
    retry: 0,
    placeholderData: keepPreviousData,
  })

  const toggleUser = (u) => {
    const has = f.audience.userIds.includes(u.id)
    set('audience', { ...f.audience, userIds: has ? f.audience.userIds.filter((x) => x !== u.id) : [...f.audience.userIds, u.id] })
    setPicked((p) => (has ? p.filter((x) => x.id !== u.id) : [...p, u]))
  }

  const payload = () => ({
    name: f.name, subject: f.subject, preheader: f.preheader, message: f.message, ctaLabel: f.ctaLabel, ctaUrl: f.ctaUrl,
    audience: f.audience.type === 'selected' ? f.audience : { type: f.audience.type },
    scheduledAt: f.scheduledAt ? new Date(f.scheduledAt).toISOString() : '',
  })
  const save = async (then) => {
    setErr('')
    if (!f.name.trim()) return setErr('Give the campaign a name')
    if (!f.subject.trim()) return setErr('Add a subject line')
    if (!f.message.trim()) return setErr('Write the message')
    if ((f.ctaLabel && !f.ctaUrl) || (!f.ctaLabel && f.ctaUrl)) return setErr('A button needs both a label and a link')
    if (audienceType === 'selected' && !selectedCount) return setErr('Pick at least one user')
    setBusy(true)
    try {
      const r = editing
        ? await apiFetch(`/admin/email-campaigns/${campaign.id}`, { method: 'PATCH', body: payload() })
        : await apiFetch('/admin/email-campaigns', { method: 'POST', body: payload() })
      onSaved(r.data, r.message)
      if (then === 'send') onSendNow(r.data)
      else onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const n = count.data?.data?.count
  return (
    <Modal open={open} onClose={onClose} width={1240} title={editing ? 'Edit Campaign' : 'Create Campaign'}
      subtitle="Compose the email, choose who receives it, then save a draft, schedule it or send it now."
      footer={(
        <>
          {err && <span className="ea-foot-err">{err}</span>}
          <button type="button" className="um-btn" onClick={onClose} disabled={busy}>Cancel</button>
          {!confirmSend ? (
            <>
              <button type="button" className="um-btn" onClick={() => save()} disabled={busy}>{f.scheduledAt ? 'Save & schedule' : 'Save draft'}</button>
              <button type="button" className="um-btn primary" onClick={() => setConfirmSend(true)} disabled={busy}><Icon name="send" size={14} /> Send now</button>
            </>
          ) : (
            <>
              <span className="ea-confirm">Send to {n != null ? fmtNum(n) : 'this audience'} {n === 1 ? 'person' : 'people'} now? This cannot be undone.</span>
              <button type="button" className="um-btn" onClick={() => setConfirmSend(false)} disabled={busy}>Back</button>
              <button type="button" className="um-btn primary" onClick={() => save('send')} disabled={busy}>{busy ? 'Working…' : 'Yes, send'}</button>
            </>
          )}
        </>
      )}>
      <div className="ea-editor">
        <div className="ea-form">
          <label className="ea-field"><span>Campaign name</span>
            <input type="text" maxLength={140} value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. December Market Update" />
          </label>
          <label className="ea-field"><span>Subject line</span>
            <input type="text" maxLength={200} value={f.subject} onChange={(e) => set('subject', e.target.value)} placeholder="What recipients see in their inbox" />
          </label>
          <label className="ea-field"><span>Preview text <em>(optional)</em></span>
            <input type="text" maxLength={200} value={f.preheader} onChange={(e) => set('preheader', e.target.value)} placeholder="Short line shown next to the subject" />
          </label>
          <div className="ea-field"><span>Target audience</span>
            <Select className="um-select ea-wide" aria-label="Target audience" value={audienceType} onChange={(e) => { set('audience', { type: e.target.value, userIds: e.target.value === 'selected' ? f.audience.userIds : [] }) }}>
              {audiences.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </Select>
            <small className="ea-hint">
              {audienceType === 'selected' && !selectedCount ? 'Search and tick the users below.'
                : count.isLoading ? 'Counting recipients…'
                  : n != null ? `${fmtNum(n)} eligible ${n === 1 ? 'recipient' : 'recipients'} right now. People who unsubscribed or have a suspended account are left out.`
                    : count.error ? count.error.message : ''}
            </small>
          </div>
          {audienceType === 'selected' && (
            <div className="ea-field">
              <div className="um-search"><Icon name="search" size={14} /><input type="search" placeholder="Search users by name or email" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} aria-label="Search users" /></div>
              {selectedCount > 0 && (
                <div className="ea-chips">
                  {f.audience.userIds.map((uid) => {
                    const u = picked.find((x) => x.id === uid)
                    return <button type="button" key={uid} className="ea-chip" onClick={() => toggleUser({ id: uid })} title="Remove">{u ? (u.name || u.email) : `User ${uid.slice(-4)}`} <Icon name="x" size={11} /></button>
                  })}
                </div>
              )}
              <ul className="ea-userlist">
                {(found.data?.data || []).map((u) => (
                  <li key={u.id}><label>
                    <input type="checkbox" checked={f.audience.userIds.includes(u.id)} onChange={() => toggleUser(u)} />
                    <span className="ea-u-name">{u.name || '—'}</span><span className="ea-u-mail">{u.email}</span>
                  </label></li>
                ))}
              </ul>
            </div>
          )}
          <label className="ea-field"><span>Message</span>
            <textarea rows={8} maxLength={10000} value={f.message} onChange={(e) => set('message', e.target.value)} placeholder="Write the email. Each recipient is greeted by first name." />
          </label>
          <div className="ea-row2">
            <label className="ea-field"><span>Button label <em>(optional)</em></span>
              <input type="text" maxLength={60} value={f.ctaLabel} onChange={(e) => set('ctaLabel', e.target.value)} placeholder="View deals" />
            </label>
            <label className="ea-field"><span>Button link</span>
              <input type="url" maxLength={600} value={f.ctaUrl} onChange={(e) => set('ctaUrl', e.target.value)} placeholder="https://dealsoffmarket.com/…" />
            </label>
          </div>
          <label className="ea-field"><span>Schedule <em>(optional, leave empty to save as a draft or send now)</em></span>
            <input type="datetime-local" value={f.scheduledAt} onChange={(e) => set('scheduledAt', e.target.value)} />
          </label>
        </div>
        <div className="ea-preview">
          <h4>Live preview</h4>
          {preview.data?.data?.html ? <EmailFrame html={preview.data.data.html} title="Campaign preview" /> : <p className="ea-note">{preview.isLoading ? 'Building preview…' : 'Preview unavailable.'}</p>}
        </div>
      </div>
    </Modal>
  )
}

// ---- Page -------------------------------------------------------------------------------------
export default function AdminCampaigns() {
  const qc = useQueryClient()
  const [toast, showToast] = useToast()
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const [audience, setAudience] = useState('all')
  const [status, setStatus] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [detailId, setDetailId] = useState(null)
  const [editor, setEditor] = useState(undefined) // undefined = closed, null = new, object = edit
  const [menu, setMenu] = useState(null) // { id, top, right }
  const [sendState, setSendState] = useState(null) // { name, sent, total, error }
  const [exporting, setExporting] = useState(false)

  useEffect(() => { setPage(1) }, [q, audience, status, from, to])
  useEffect(() => {
    if (!menu) return undefined
    const close = () => setMenu(null)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close) }
  }, [menu])

  const params = { search: q, audience, status, from, to }
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin', 'campaigns', params, page],
    queryFn: () => apiFetch(`/admin/email-campaigns${qs({ ...params, page, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
  })
  const rows = data?.data || []
  const meta = data?.meta || {}
  const kpis = meta.kpis || {}
  const audiences = meta.audiences || []
  const filtersOn = q || audience !== 'all' || status !== 'all' || from || to
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'campaigns'] })

  const exportCsv = async () => {
    setExporting(true)
    try { await downloadCsv(`/admin/email-campaigns${qs({ ...params, csv: 1 })}`, 'campaigns.csv'); showToast('Exported the current results') }
    catch (e) { showToast(e.message) } finally { setExporting(false) }
  }
  const duplicate = async (c) => {
    try { await apiFetch(`/admin/email-campaigns/${c.id}/duplicate`, { method: 'POST' }); showToast('Campaign duplicated as a draft'); setDetailId(null); refresh() }
    catch (e) { showToast(e.message) }
  }
  const remove = async (c) => {
    if (!window.confirm(`Delete the draft “${c.name}”? This cannot be undone.`)) return
    try { await apiFetch(`/admin/email-campaigns/${c.id}`, { method: 'DELETE' }); showToast('Campaign deleted'); refresh() }
    catch (e) { showToast(e.message) }
  }
  const sendNow = async (c) => {
    setDetailId(null)
    setSendState({ name: c.name, sent: 0, total: c.recipientCount || 0, error: '' })
    try {
      for (let i = 0; i < 60; i += 1) {
        const r = await apiFetch(`/admin/email-campaigns/${c.id}/send`, { method: 'POST' })
        const cc = r.data.campaign
        setSendState({ name: c.name, sent: (cc.recipientCount || 0) - (cc.queued || 0), total: cc.recipientCount || 0, error: '' })
        if (!r.data.remaining) break
      }
      showToast('Campaign sent')
    } catch (e) { setSendState((s) => ({ ...(s || {}), error: e.message })); refresh(); return }
    setSendState(null)
    refresh()
  }
  // Sending from the row menu or the detail view asks first, with the live audience size.
  const confirmAndSend = async (c) => {
    let n = null
    try {
      const r = await apiFetch('/admin/email-campaigns/audience-count', { method: 'POST', body: { audience: c.audience } })
      n = r.data?.count
    } catch (e) { showToast(e.message); return }
    const who = n == null ? 'its audience' : `${fmtNum(n)} ${n === 1 ? 'person' : 'people'}`
    if (!window.confirm(`Send “${c.name}” to ${who} now? This cannot be undone.`)) return
    sendNow(c)
  }
  const openMenu = (e, c) => {
    const r = e.currentTarget.getBoundingClientRect()
    const h = 190
    const up = window.innerHeight - r.bottom < h
    setMenu(menu && menu.id === c.id ? null : { id: c.id, c, top: up ? Math.max(8, r.top - h - 4) : r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) })
  }
  const reset = () => { setSearch(''); setAudience('all'); setStatus('all'); setFrom(''); setTo('') }

  const dateCell = (c) => {
    if (c.status === 'scheduled') return <span title="Scheduled send time">{fmtDate(c.scheduledAt)}<small className="ea-sub"> scheduled</small></span>
    if (c.sentAt) return fmtDate(c.sentAt)
    if (c.status === 'sending') return fmtDate(c.startedAt)
    return <Dash why="Not sent yet" />
  }

  return (
    <div className="um ea">
      <header className="um-head">
        <div>
          <h2>Campaigns</h2>
          <p>Create, schedule and review email campaigns with real delivery, open and click results.</p>
        </div>
        <div className="um-head-actions">
          <button type="button" className={`um-btn${isFetching ? ' spinning' : ''}`} onClick={() => refetch()} disabled={isFetching}><Icon name="refresh" size={14} /> Refresh</button>
          <button type="button" className="um-btn" onClick={exportCsv} disabled={exporting}><Icon name="download" size={14} /> {exporting ? 'Exporting…' : 'Export'}</button>
          <button type="button" className="um-btn primary" onClick={() => setEditor(null)}><Icon name="plus" size={14} /> Create Campaign</button>
        </div>
      </header>

      <KpiGrid cols={4}>
        <KpiCard tone="blue" icon={<Icon name="megaphone" size={15} />} label="Total Campaigns" value={isLoading ? '…' : kpis.totalCampaigns} sub={kpis.totalCampaigns != null ? `${fmtNum(kpis.sentCampaigns)} sent so far` : undefined} />
        <KpiCard tone="purple" icon={<Icon name="send" size={15} />} label="Emails Sent" value={isLoading ? '…' : kpis.emailsSent} sub="Across all campaigns" />
        <KpiCard tone="green" icon={<Icon name="mailopen" size={15} />} label="Avg Open Rate" value={isLoading ? '…' : fmtPct(kpis.avgOpenRate)} sub={kpis.avgOpenRate == null ? 'N/A until a campaign is sent' : 'Of delivered campaign emails'} />
        <KpiCard tone="orange" icon={<Icon name="click" size={15} />} label="Avg Click Rate" value={isLoading ? '…' : fmtPct(kpis.avgClickRate)} sub={kpis.avgClickRate == null ? 'N/A until a campaign is sent' : 'Of delivered campaign emails'} />
      </KpiGrid>

      <div className="um-toolbar ea-toolbar">
        <div className="um-search">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Search campaigns…" aria-label="Search campaigns" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select className="um-select" aria-label="Target audience" value={audience} onChange={(e) => setAudience(e.target.value)}>
          <option value="all">All Audiences</option>
          {audiences.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
        </Select>
        <Select className="um-select" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUS_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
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
                <th className="c-name">Campaign Name</th>
                <th className="c-aud">Target Audience</th>
                <th className="c-num">Sent</th>
                <th className="c-num">Open Rate</th>
                <th className="c-num">Click Rate</th>
                <th className="c-date">Date</th>
                <th className="c-stat">Status</th>
                <th className="c-act">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="c-name"><div className="ea-two"><strong title={c.name}>{c.name}</strong><span title={c.subject}>{c.subject}</span></div></td>
                  <td className="c-aud">{c.audienceLabel}</td>
                  <td className="c-num">{c.sent != null ? fmtNum(c.sent) : <Dash />}</td>
                  <td className="c-num">{c.sent != null ? fmtPct(c.openRate) : <Dash />}</td>
                  <td className="c-num">{c.sent != null ? fmtPct(c.clickRate) : <Dash />}</td>
                  <td className="c-date">{dateCell(c)}</td>
                  <td className="c-stat"><StatusPill status={c.status} /></td>
                  <td className="c-act">
                    <div className="ea-actions">
                      <button type="button" className="ea-icon" title="View campaign" aria-label="View campaign" onClick={() => setDetailId(c.id)}><Icon name="eye" size={15} /></button>
                      <button type="button" className="ea-icon" title="Duplicate" aria-label="Duplicate campaign" onClick={() => duplicate(c)}><Icon name="copy" size={15} /></button>
                      <button type="button" className="ea-icon" title="More actions" aria-label="More actions" aria-haspopup="menu" aria-expanded={menu?.id === c.id} onClick={(e) => openMenu(e, c)}><Icon name="more" size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && !isLoading && (
                <tr><td colSpan={8} className="ea-emptyrow">
                  {error ? error.message : filtersOn ? 'No campaigns match these filters.' : 'No campaigns yet. Create your first campaign to email a group of users.'}
                </td></tr>
              )}
              {isLoading && <tr><td colSpan={8} className="ea-emptyrow">Loading campaigns…</td></tr>}
            </tbody>
          </table>
        </TableScroll>
        {meta.count > 0 && <Pager page={page} pages={meta.pages || 1} count={meta.count} limit={LIMIT} onPage={setPage} noun="campaigns" />}
      </div>

      {menu && (
        <>
          <div className="ea-menu-shield" onClick={() => setMenu(null)} />
          <div className="um-menu um-menu-fixed ea-menu" role="menu" style={{ top: menu.top, right: menu.right }}>
            <button type="button" role="menuitem" onClick={() => { setDetailId(menu.id); setMenu(null) }}>View details &amp; recipients</button>
            {['draft', 'scheduled'].includes(menu.c.status) && <button type="button" role="menuitem" onClick={() => { setEditor(menu.c); setMenu(null) }}>Edit campaign</button>}
            {['draft', 'scheduled'].includes(menu.c.status) && <button type="button" role="menuitem" onClick={() => { confirmAndSend(menu.c); setMenu(null) }}>Send now</button>}
            {menu.c.status === 'sending' && <button type="button" role="menuitem" onClick={() => { sendNow(menu.c); setMenu(null) }}>Continue sending</button>}
            <button type="button" role="menuitem" onClick={() => { duplicate(menu.c); setMenu(null) }}>Duplicate</button>
            {['draft', 'scheduled'].includes(menu.c.status) && <><div className="um-menu-sep" /><button type="button" role="menuitem" className="danger" onClick={() => { remove(menu.c); setMenu(null) }}>Delete</button></>}
          </div>
        </>
      )}

      <CampaignDetail id={detailId} onClose={() => setDetailId(null)} toast={showToast}
        onEdit={(c) => { setDetailId(null); setEditor(c) }} onDuplicate={duplicate} onSend={(c) => (c.status === 'sending' ? sendNow(c) : confirmAndSend(c))} />
      <CampaignEditor campaign={editor} audiences={audiences} onClose={() => setEditor(undefined)}
        onSaved={(c, msg) => { showToast(msg || 'Campaign saved'); refresh() }}
        onSendNow={(c) => { setEditor(undefined); sendNow(c) }} />
      <Modal open={!!sendState} onClose={() => { if (sendState?.error) setSendState(null) }} width={480} title={sendState?.error ? 'Sending stopped' : 'Sending campaign…'}>
        {sendState && (
          <div className="ea-progress">
            <p><strong>{sendState.name}</strong></p>
            {sendState.error
              ? <p className="ea-note ea-err">{sendState.error}. Nothing is lost: open the campaign and choose “Continue sending”.</p>
              : (
                <>
                  <div className="ea-bar"><span style={{ width: `${sendState.total ? Math.round((sendState.sent / sendState.total) * 100) : 5}%` }} /></div>
                  <p className="ea-note">{sendState.total ? `${fmtNum(sendState.sent)} of ${fmtNum(sendState.total)} emails sent` : 'Preparing recipients…'} Keep this window open until it finishes.</p>
                </>
              )}
          </div>
        )}
      </Modal>
      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}
