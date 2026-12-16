import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { KpiGrid, KpiCard, Select, Modal, TableScroll } from '../components/ui'
import {
  Icon, StatusPill, Pager, SyncBadge, ScopeToggle, PerfChart, ConversationModal, phoneFmt,
  apiFetch, downloadCsv, qs, fmtNum, fmtPct, fmtDateTime, useDebounced, useToast,
} from './smsShared'

const LIMIT = 10
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const periodDates = (preset, cFrom, cTo) => {
  if (preset === 'custom') return { from: cFrom, to: cTo }
  if (preset === 'all') return { from: '', to: '' }
  const t = new Date(); const f = new Date(); f.setDate(t.getDate() - (Number(preset) - 1))
  return { from: ymd(f), to: ymd(t) }
}
const PERIODS = [['7', 'Last 7 Days'], ['30', 'Last 30 Days'], ['90', 'Last 90 Days'], ['all', 'All time'], ['custom', 'Custom range']]
const STATUS = [['all', 'All Statuses'], ['delivered', 'Delivered'], ['failed', 'Failed'], ['pending', 'Pending'], ['received', 'Replied (inbound)']]

export default function AdminSmsLogs() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  const [toast, showToast] = useToast()
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const [direction, setDirection] = useState(sp.get('direction') || 'all')
  const [campaign, setCampaign] = useState('all')
  const [status, setStatus] = useState(sp.get('status') || 'all')
  const [scope, setScope] = useState('ghl')
  const [preset, setPreset] = useState('30')
  const [cFrom, setCFrom] = useState('')
  const [cTo, setCTo] = useState('')
  const { from, to } = periodDates(preset, cFrom, cTo)
  const [page, setPage] = useState(1)
  const [chat, setChat] = useState(null)
  const [resend, setResend] = useState(null)
  const [menu, setMenu] = useState(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => { setPage(1) }, [q, direction, campaign, status, scope, from, to])

  const params = { search: q, direction, campaign, status, scope, from, to }
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['admin', 'smsMessages', params, page],
    queryFn: () => apiFetch(`/admin/sms/messages${qs({ ...params, page, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
  })
  const d = data?.data
  const rows = d?.messages || []
  const meta = data?.meta || {}
  const k = d?.kpis || {}
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'smsMessages'] })
  const filtersOn = q || direction !== 'all' || campaign !== 'all' || status !== 'all' || preset !== '30'

  const sync = useMutation({
    mutationFn: () => apiFetch('/admin/sms/sync-all', { method: 'POST' }),
    onSuccess: (r) => { showToast(r.message); refresh() },
    onError: (e) => showToast(e.message),
  })
  const doResend = useMutation({
    mutationFn: (id) => apiFetch(`/admin/sms/messages/${id}/resend`, { method: 'POST', body: { confirm: true } }),
    onSuccess: (r) => { showToast(r.message); setResend(null); refresh() },
    onError: (e) => { showToast(e.message); setResend(null); refresh() },
  })
  const exportCsv = async () => {
    setExporting(true)
    try { await downloadCsv(`/admin/sms/messages${qs({ ...params, csv: 1 })}`, 'sms-logs.csv'); showToast('Exported the current results') }
    catch (e) { showToast(e.message) } finally { setExporting(false) }
  }
  const reset = () => { setSearch(''); setDirection('all'); setCampaign('all'); setStatus('all'); setPreset('30'); setCFrom(''); setCTo('') }
  const v = (x) => (isLoading ? '…' : x)

  return (
    <div className="um ea">
      <header className="um-head">
        <div>
          <h2>SMS Logs</h2>
          <p>Track all SMS conversations, messages and delivery status.</p>
        </div>
        <div className="um-head-actions">
          <SyncBadge sync={d?.sync} onSync={() => sync.mutate()} busy={sync.isPending} />
          <button type="button" className="um-btn" onClick={() => sync.mutate()} disabled={sync.isPending}><Icon name="refresh" size={14} /> Sync from GHL</button>
          <button type="button" className="um-btn" onClick={exportCsv} disabled={exporting}><Icon name="download" size={14} /> {exporting ? 'Exporting…' : 'Export CSV'}</button>
          <button type="button" className="um-btn primary" onClick={() => navigate('/admin/sms/campaigns?new=1')}><Icon name="plus" size={14} /> Create SMS Campaign</button>
        </div>
      </header>

      <KpiGrid cols={6}>
        <KpiCard tone="blue" icon={<Icon name="sms" size={15} />} label="Total Sent" value={v(fmtNum(k.sent))} sub="Outgoing texts" onClick={() => setDirection('outbound')} active={direction === 'outbound'} />
        <KpiCard tone="green" icon={<Icon name="check" size={15} />} label="Delivered" value={v(fmtNum(k.delivered))} sub={k.sent ? `${fmtPct(k.deliveryRate)} of sent` : undefined} onClick={() => setStatus(status === 'delivered' ? 'all' : 'delivered')} active={status === 'delivered'} />
        <KpiCard tone="green" icon={<Icon name="target" size={15} />} label="Delivery Rate" value={v(k.deliveryRate == null ? 'N/A' : fmtPct(k.deliveryRate))} sub={k.pending ? `${fmtNum(k.pending)} still pending` : undefined} />
        <KpiCard tone="red" icon={<Icon name="alert" size={15} />} label="Failed" value={v(fmtNum(k.failed))} sub={k.sent ? `${fmtPct(k.failRate)} bounce rate` : undefined} onClick={() => setStatus(status === 'failed' ? 'all' : 'failed')} active={status === 'failed'} />
        <KpiCard tone="purple" icon={<Icon name="reply" size={15} />} label="Replies" value={v(fmtNum(k.replies))} sub={k.replyRate != null ? `${fmtPct(k.replyRate)} response rate` : 'Response rate N/A'} onClick={() => setDirection('inbound')} active={direction === 'inbound'} />
        <KpiCard tone="gold" icon={<Icon name="ban" size={15} />} label="Opt-Outs" value={v(fmtNum(k.optOuts))} sub={k.sent ? `${fmtPct(k.optOutRate)} unsubscribe rate` : undefined} />
      </KpiGrid>

      <div className="sms-grid-2">
        <section className="sms-card">
          <div className="sms-card-head"><h3>SMS Activity <small className="sms-period">(Last 30 Days)</small></h3><ScopeToggle value={scope} onChange={setScope} /></div>
          {d && d.series.some((p) => p.sent + p.replies > 0) ? <PerfChart series={d.series} height={190} compact /> : <p className="ea-note">{isLoading ? 'Loading…' : 'No SMS activity in the last 30 days.'}</p>}
        </section>
        <section className="sms-card">
          <div className="sms-card-head"><h3>SMS Activity <small className="sms-period">(Selected Period)</small></h3></div>
          {d && (k.sent + k.replies > 0) ? <PerfChart series={d.periodSeries || []} height={190} compact /> : (
            <div className="sms-empty"><Icon name="sms" size={34} /><strong>{isLoading ? 'Loading…' : 'No activity'}</strong><span>{isLoading ? '' : 'No SMS messages found for the selected date range.'}</span></div>
          )}
        </section>
      </div>

      <div className="um-toolbar ea-toolbar">
        <div className="um-search"><Icon name="search" size={15} /><input type="search" placeholder="Search by name, phone or message…" aria-label="Search messages" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="sms-seg" role="group" aria-label="Direction">
          {[['all', 'All'], ['inbound', 'Inbound (Replies)'], ['outbound', 'Outbound (Sent)']].map(([val, l]) => (
            <button key={val} type="button" className={direction === val ? 'is-on' : ''} onClick={() => setDirection(val)}>{l}</button>
          ))}
        </div>
        <Select className="um-select" aria-label="Campaign" value={campaign} onChange={(e) => setCampaign(e.target.value)}>
          <option value="all">All Campaigns</option>
          {(d?.campaigns || []).map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
        </Select>
        <Select className="um-select" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUS.map(([val, l]) => <option key={val} value={val}>{l}</option>)}
        </Select>
        <label className="sms-datesel"><Icon name="calendar" size={14} /><Select className="um-select" aria-label="Date range" value={preset} onChange={(e) => setPreset(e.target.value)}>{PERIODS.map(([val, l]) => <option key={val} value={val}>{l}</option>)}</Select></label>
        {preset === 'custom' && <>
          <label className="ea-date"><span>From</span><input type="date" value={cFrom} max={cTo || undefined} onChange={(e) => setCFrom(e.target.value)} aria-label="From date" /></label>
          <label className="ea-date"><span>To</span><input type="date" value={cTo} min={cFrom || undefined} onChange={(e) => setCTo(e.target.value)} aria-label="To date" /></label>
        </>}
        {filtersOn && <button type="button" className="um-btn ghost sm" onClick={reset}>Reset</button>}
      </div>

      <div className="um-table-card ea-card">
        <TableScroll>
          <table className="ea-table">
            <thead>
              <tr>
                <th style={{ width: '17%' }}>Contact</th><th style={{ width: '13%' }}>Phone</th><th style={{ width: '10%' }}>Direction</th>
                <th style={{ width: '14%' }}>Campaign</th><th style={{ width: '22%' }}>Message Preview</th><th style={{ width: '10%' }}>Status</th>
                <th style={{ width: '13%' }}>Date &amp; Time</th><th className="c-act" style={{ width: 130 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div className="sms-contact">
                      <span className="sms-av" aria-hidden="true">{(m.contactName || '#').charAt(0).toUpperCase()}</span>
                      <div className="ea-two"><strong>{m.contactName || phoneFmt(m.phone)}</strong>{m.matched === 'none' ? <span>Unmatched contact</span> : <span>{m.matched === 'user' ? 'Buyer' : 'From GoHighLevel'}</span>}</div>
                    </div>
                  </td>
                  <td>{phoneFmt(m.phone)}</td>
                  <td><span className={`sms-dir ${m.direction === 'inbound' ? 'in' : 'out'}`}><Icon name={m.direction === 'inbound' ? 'reply' : 'send'} size={12} /> {m.direction === 'inbound' ? 'Inbound' : 'Outbound'}</span></td>
                  <td>{m.campaign ? <span className="sms-prev" title={m.campaign}>{m.campaign}</span> : <span className="ea-dash">N/A</span>}</td>
                  <td><span className="sms-prev" title={m.body}>{m.body || '(empty)'}</span></td>
                  <td>
                    <StatusPill status={m.status} />
                    {m.status === 'failed' && m.error && <span className="ea-reason" title={m.error}>{m.error}</span>}
                  </td>
                  <td>{fmtDateTime(m.sentAt)}</td>
                  <td className="c-act">
                    <span className="ea-actions">
                      <button type="button" className="um-btn sm" onClick={() => setChat(m.phone)}><Icon name="sms" size={13} /> View Chat</button>
                      <button type="button" className="ea-icon" aria-label="More actions" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ m, x: Math.min(r.right - 210, window.innerWidth - 226), y: r.bottom + 4 }) }}><Icon name="more" size={16} /></button>
                    </span>
                  </td>
                </tr>
              ))}
              {!rows.length && !isLoading && <tr><td colSpan={8} className="ea-emptyrow">{error ? error.message : filtersOn ? 'No messages match these filters.' : 'No SMS messages yet.'}</td></tr>}
              {isLoading && <tr><td colSpan={8} className="ea-emptyrow">Loading messages…</td></tr>}
            </tbody>
          </table>
        </TableScroll>
        {meta.count > 0 && <Pager page={page} pages={meta.pages || 1} count={meta.count} limit={LIMIT} onPage={setPage} noun="messages" />}
      </div>
      {isFetching && !isLoading && <span className="ea-hint">Updating…</span>}

      {menu && (
        <>
          <div className="ea-menu-shield" onClick={() => setMenu(null)} />
          <div className="um-menu ea-menu" style={{ left: menu.x, top: menu.y }} role="menu">
            <button type="button" role="menuitem" onClick={() => { setChat(menu.m.phone); setMenu(null) }}>View chat</button>
            {menu.m.userId && <button type="button" role="menuitem" onClick={() => navigate(`/admin/users/${menu.m.userId}`)}>View buyer profile</button>}
            <button type="button" role="menuitem" onClick={() => { navigator.clipboard?.writeText(menu.m.phone); showToast('Phone number copied'); setMenu(null) }}>Copy phone number</button>
            {menu.m.direction === 'outbound' && menu.m.status === 'failed' && !menu.m.resentAt && (
              <button type="button" role="menuitem" onClick={() => { setResend(menu.m); setMenu(null) }}>Resend message…</button>
            )}
          </div>
        </>
      )}

      <Modal open={!!resend} onClose={() => !doResend.isPending && setResend(null)} width={520} title="Resend this text?"
        subtitle={resend ? `To ${resend.contactName || phoneFmt(resend.phone)} · ${phoneFmt(resend.phone)}` : undefined}
        footer={(
          <>
            <button type="button" className="um-btn" onClick={() => setResend(null)} disabled={doResend.isPending}>Cancel</button>
            <button type="button" className="um-btn primary" onClick={() => doResend.mutate(resend.id)} disabled={doResend.isPending}>{doResend.isPending ? 'Resending…' : 'Resend text'}</button>
          </>
        )}>
        {resend && (
          <>
            <p className="sms-msg-bubble">{resend.body}</p>
            {resend.error && <div className="ea-fail" style={{ marginTop: 12 }}><strong>It failed because</strong><p>{resend.error}</p></div>}
            <p className="ea-hint" style={{ marginTop: 12 }}>The number is checked again first. If it opted out, nothing is sent. A message can only be resent once.</p>
          </>
        )}
      </Modal>

      <ConversationModal phone={chat} onClose={() => setChat(null)} onToast={showToast} onChanged={refresh} />
      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}
