import { useState } from 'react'
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { KpiGrid, KpiCard, Select, TableScroll } from '../components/ui'
import {
  Icon, SyncBadge, Segmented, ScopeToggle, PerfChart, Donut,
  apiFetch, qs, fmtNum, fmtPct, useToast,
} from './smsShared'

const DAYS = [[7, 'Last 7 Days'], [30, 'Last 30 Days'], [90, 'Last 90 Days']]

export default function AdminSmsOverview() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [toast, showToast] = useToast()
  const [days, setDays] = useState(30)
  const [scope, setScope] = useState('ghl')

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'smsOverview', days, scope],
    queryFn: () => apiFetch(`/admin/sms/overview${qs({ days, scope })}`),
    placeholderData: keepPreviousData,
  })
  const sync = useMutation({
    mutationFn: () => apiFetch('/admin/sms/sync-all', { method: 'POST' }),
    onSuccess: (r) => { showToast(r.message); qc.invalidateQueries({ queryKey: ['admin', 'smsOverview'] }) },
    onError: (e) => showToast(e.message),
  })

  const o = data?.data
  const k = o?.kpis || {}
  const d = o?.deltas || {}
  const v = (x) => (isLoading ? '…' : x)
  const delta = (n, unit = '%') => (n == null ? 'No earlier period to compare' : `${n > 0 ? '↑ +' : n < 0 ? '↓ ' : ''}${n}${unit === 'pp' ? ' pp' : '%'} vs previous ${days} days`)
  const hasData = (k.sent || 0) + (k.replies || 0) > 0

  return (
    <div className="um ea">
      <header className="um-head">
        <div>
          <h2>SMS Overview</h2>
          <p>Track SMS performance, engagement and campaign results.</p>
        </div>
        <div className="um-head-actions">
          <SyncBadge sync={o?.sync} onSync={() => sync.mutate()} busy={sync.isPending} />
          <label className="sms-datesel"><Icon name="calendar" size={14} /><Select className="um-select" aria-label="Date range" value={days} onChange={(e) => setDays(Number(e.target.value))}>{DAYS.map(([n, l]) => <option key={n} value={n}>{l}</option>)}</Select></label>
          <button type="button" className="um-btn primary" onClick={() => navigate('/admin/sms/campaigns?new=1')}><Icon name="plus" size={14} /> Create SMS Campaign</button>
        </div>
      </header>

      <div className="sms-bar">
        <ScopeToggle value={scope} onChange={setScope} />
        <span className="ea-hint">{scope === 'ghl' ? 'Every text in your GoHighLevel account, including ones not sent from this platform.' : 'Only texts sent from the DealsOffMarket admin.'}</span>
      </div>
      {error && <p className="ea-note ea-err">{error.message}</p>}

      <KpiGrid cols={6}>
        <KpiCard tone="blue" icon={<Icon name="megaphone" size={15} />} label="Total Campaigns" value={v(fmtNum(o?.campaignTotals?.total))} sub={o ? `${o.campaignTotals.active} active / ${o.campaignTotals.scheduled} scheduled` : undefined} onClick={() => navigate('/admin/sms/campaigns')} />
        <KpiCard tone="green" icon={<Icon name="send" size={15} />} label="Messages Sent" value={v(fmtNum(k.sent))} sub={delta(d.sent)} onClick={() => navigate('/admin/sms/logs?direction=outbound')} />
        <KpiCard tone="green" icon={<Icon name="check" size={15} />} label="Delivery Rate" value={v(k.deliveryRate == null ? 'N/A' : fmtPct(k.deliveryRate))} sub={k.sent ? delta(d.deliveryRatePp, 'pp') : 'No texts sent in this period'} />
        <KpiCard tone="red" icon={<Icon name="alert" size={15} />} label="Failed" value={v(fmtNum(k.failed))} sub={k.sent ? `${fmtPct(k.failRate)} bounce rate` : undefined} onClick={() => navigate('/admin/sms/logs?status=failed')} />
        <KpiCard tone="purple" icon={<Icon name="sms" size={15} />} label="Replies" value={v(fmtNum(k.replies))} sub={k.replyRate != null ? `${fmtPct(k.replyRate)} response rate` : 'Response rate N/A'} onClick={() => navigate('/admin/sms/logs?direction=inbound')} />
        <KpiCard tone="gold" icon={<Icon name="ban" size={15} />} label="Opt-Outs" value={v(fmtNum(k.optOuts))} sub={k.sent ? `${fmtPct(k.optOutRate)} unsubscribe rate` : undefined} />
      </KpiGrid>

      <div className="sms-grid-2">
        <section className="sms-card">
          <div className="sms-card-head"><h3>SMS Performance Over Time</h3><Segmented label="Chart range" value={days} onChange={setDays} options={[[7, '7D'], [30, '30D'], [90, '90D']]} /></div>
          {o && hasData ? <PerfChart series={o.series.slice(-days)} height={270} /> : (
            <div className="sms-empty"><Icon name="sms" size={26} /><strong>No SMS activity yet</strong><span>{isLoading ? 'Loading…' : 'Texts sent in this period will appear here.'}</span></div>
          )}
        </section>
        <section className="sms-card">
          <h3>Delivery Breakdown</h3>
          {o && o.breakdown.total > 0
            ? <Donut delivered={o.breakdown.delivered} failed={o.breakdown.failed} pending={o.breakdown.pending} />
            : <div className="sms-empty"><Icon name="check" size={26} /><strong>Nothing to break down</strong><span>No outgoing texts in this period.</span></div>}
        </section>
      </div>

      <div className="sms-grid-3">
        <section className="sms-card">
          <div className="sms-card-head"><h3>Campaign Performance</h3><button type="button" className="sms-link" onClick={() => navigate('/admin/sms/campaigns')}>View all campaigns →</button></div>
          <TableScroll>
            <table className="ea-table ea-table-sm">
              <thead><tr><th>Campaign Name</th><th>Sent</th><th>Delivered</th><th>Delivery Rate</th><th>Replies</th><th>Opt-Outs</th></tr></thead>
              <tbody>
                {(o?.campaignPerformance || []).map((c) => (
                  <tr key={c.id} className="sms-row-click" onClick={() => navigate(`/admin/sms/campaigns?open=${c.id}`)}>
                    <td><span className="sms-dot" /><span className="sms-name">{c.name}</span></td>
                    <td>{fmtNum(c.sent)}</td><td>{fmtNum(c.delivered)}</td>
                    <td>{c.deliveryRate == null ? <span className="ea-dash">N/A</span> : fmtPct(c.deliveryRate)}</td>
                    <td>{fmtNum(c.replies)}</td><td>{fmtNum(c.optOuts)}</td>
                  </tr>
                ))}
                {!o?.campaignPerformance?.length && <tr><td colSpan={6} className="ea-emptyrow">{isLoading ? 'Loading…' : 'No campaigns have been sent yet. Create one to see results here.'}</td></tr>}
              </tbody>
            </table>
          </TableScroll>
        </section>
        <section className="sms-card">
          <h3>SMS Activity Summary</h3>
          <div className="sms-summary">
            <div><span className="ic"><Icon name="send" size={16} /></span><span className="tx">Campaigns Sent</span><span className="nm">{fmtNum(o?.activity.campaignsSent)}<small>in last {days} days</small></span></div>
            <div><span className="ic"><Icon name="sms" size={16} /></span><span className="tx">New Replies</span><span className="nm">{fmtNum(o?.activity.replies)}<small>{d.replies != null ? `${d.replies > 0 ? '+' : ''}${d.replies}% vs previous period` : 'No earlier period'}</small></span></div>
            <div><span className="ic"><Icon name="ban" size={16} /></span><span className="tx">New Opt-Outs</span><span className="nm">{fmtNum(o?.activity.optOuts)}<small>in last {days} days</small></span></div>
            <div><span className="ic"><Icon name="users" size={16} /></span><span className="tx">Unique Recipients</span><span className="nm">{fmtNum(o?.activity.uniqueRecipients)}<small>people texted</small></span></div>
          </div>
        </section>
      </div>
      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}
