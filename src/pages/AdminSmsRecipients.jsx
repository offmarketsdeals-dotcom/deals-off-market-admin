import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { KpiGrid, KpiCard, Select, TableScroll } from '../components/ui'
import {
  Icon, Pager, SyncBadge, ConversationModal, phoneFmt,
  apiFetch, downloadCsv, qs, fmtNum, fmtPct, fmtDate, useDebounced, useToast,
} from './smsShared'

const LIMIT = 10
const BUYBOX = [['all', 'All'], ['match', 'Match'], ['partial', 'Partial'], ['none', 'None']]
const CONSENT = [['all', 'All'], ['marketing_yes', 'Marketing: opted in'], ['marketing_no', 'Marketing: no consent'], ['operational_yes', 'Operational: yes'], ['operational_no', 'Operational: no'], ['stop', 'STOP / DND']]
const ELIG = [['all', 'All'], ['eligible', 'Eligible'], ['not_eligible', 'Not eligible']]

const Yn = ({ on }) => <span className={on ? 'sms-yes' : 'sms-no'}>{on ? 'Yes' : 'No'}</span>
const Pill = ({ cls, children }) => <span className={`ea-pill ea-${cls}`}>{children}</span>

export default function AdminSmsRecipients() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [toast, showToast] = useToast()
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const [f, setF] = useState({ state: 'all', city: 'all', propertyType: 'all', buyBox: 'all', consent: 'all', eligibility: 'all' })
  const [page, setPage] = useState(1)
  const [chat, setChat] = useState(null)
  const [exporting, setExporting] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  useEffect(() => { setPage(1) }, [q, f])

  const params = { search: q, ...f }
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'smsRecipients', params, page],
    queryFn: () => apiFetch(`/admin/sms/recipients${qs({ ...params, page, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
  })
  const d = data?.data
  const k = d?.kpis || {}
  const rows = d?.recipients || []
  const meta = data?.meta || {}
  const filtersOn = q || Object.values(f).some((x) => x !== 'all')
  const pctOf = (n) => (k.total ? fmtPct(Math.round((n / k.total) * 1000) / 10) : undefined)
  const v = (x) => (isLoading ? '…' : x)

  const sync = useMutation({
    mutationFn: () => apiFetch('/admin/sms/sync-all', { method: 'POST' }),
    onSuccess: (r) => { showToast(r.message); qc.invalidateQueries({ queryKey: ['admin', 'smsRecipients'] }) },
    onError: (e) => showToast(e.message),
  })
  const exportCsv = async () => {
    setExporting(true)
    try { await downloadCsv(`/admin/sms/recipients${qs({ ...params, csv: 1 })}`, 'sms-recipients.csv'); showToast('Exported the current results') }
    catch (e) { showToast(e.message) } finally { setExporting(false) }
  }
  const reset = () => { setSearch(''); setF({ state: 'all', city: 'all', propertyType: 'all', buyBox: 'all', consent: 'all', eligibility: 'all' }) }
  const exclusion = Object.entries(d?.exclusion || {}).sort((a, b) => b[1] - a[1])

  return (
    <div className="um ea">
      <header className="um-head">
        <div>
          <h2>SMS Recipients</h2>
          <p>Buyer list, consent status and eligibility for SMS campaigns.</p>
        </div>
        <div className="um-head-actions">
          <SyncBadge sync={d?.sync} onSync={() => sync.mutate()} busy={sync.isPending} />
          <button type="button" className="um-btn" onClick={() => sync.mutate()} disabled={sync.isPending}><Icon name="refresh" size={14} /> Sync from GHL</button>
          <button type="button" className="um-btn" onClick={exportCsv} disabled={exporting}><Icon name="download" size={14} /> {exporting ? 'Exporting…' : 'Export CSV'}</button>
        </div>
      </header>

      <KpiGrid cols={6}>
        <KpiCard tone="blue" icon={<Icon name="users" size={15} />} label="Total Recipients" value={v(fmtNum(k.total))} sub="Buyers with a phone number" onClick={reset} />
        <KpiCard tone="green" icon={<Icon name="check" size={15} />} label="Marketing Consent" value={v(fmtNum(k.marketing))} sub={pctOf(k.marketing) && `${pctOf(k.marketing)} of recipients`} onClick={() => setF((s) => ({ ...s, consent: 'marketing_yes' }))} active={f.consent === 'marketing_yes'} />
        <KpiCard tone="green" icon={<Icon name="shield" size={15} />} label="Operational Consent" value={v(fmtNum(k.operational))} sub={pctOf(k.operational) && `${pctOf(k.operational)} of recipients`} onClick={() => setF((s) => ({ ...s, consent: 'operational_yes' }))} active={f.consent === 'operational_yes'} />
        <KpiCard tone="red" icon={<Icon name="ban" size={15} />} label="STOP / DND" value={v(fmtNum(k.stopDnd))} sub={pctOf(k.stopDnd) && `${pctOf(k.stopDnd)} of recipients`} onClick={() => setF((s) => ({ ...s, consent: 'stop' }))} active={f.consent === 'stop'} />
        <KpiCard tone="purple" icon={<Icon name="phone" size={15} />} label="Invalid Phone Numbers" value={v(fmtNum(k.invalid))} sub={pctOf(k.invalid) && `${pctOf(k.invalid)} of recipients`} />
        <KpiCard tone="gold" icon={<Icon name="send" size={15} />} label="Eligible to Send" value={v(fmtNum(k.eligible))} sub={pctOf(k.eligible) && `${pctOf(k.eligible)} of recipients`} onClick={() => setF((s) => ({ ...s, eligibility: 'eligible' }))} active={f.eligibility === 'eligible'} />
      </KpiGrid>

      {exclusion.length > 0 && (
        <section className="sms-card">
          <div className="sms-reasons">
            <strong>Why people are left out of marketing campaigns:</strong>
            {exclusion.map(([r, n]) => <span key={r} className="ea-chip">{r} · {n}</span>)}
          </div>
          <p className="ea-hint" style={{ margin: '8px 0 0' }}>Matching a Buy Box is not permission to text. Only buyers who opted in to SMS, with a valid US number and no STOP, can receive marketing texts.</p>
        </section>
      )}

      <div className="um-toolbar ea-toolbar sms-filters">
        <div className="um-search"><Icon name="search" size={15} /><input type="search" placeholder="Search by name, phone or email…" aria-label="Search recipients" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <label>State<Select className="um-select" aria-label="State" value={f.state} onChange={set('state')}><option value="all">All States</option>{(d?.options.states || []).map((s) => <option key={s} value={s}>{s}</option>)}</Select></label>
        <label>City<Select className="um-select" aria-label="City" value={f.city} onChange={set('city')}><option value="all">All Cities</option>{(d?.options.cities || []).map((s) => <option key={s} value={s}>{s}</option>)}</Select></label>
        <label>Property Type<Select className="um-select" aria-label="Property type" value={f.propertyType} onChange={set('propertyType')}><option value="all">All Property Types</option>{(d?.options.propertyTypes || []).map((s) => <option key={s} value={s}>{s}</option>)}</Select></label>
        <label>Buy Box Match<Select className="um-select" aria-label="Buy Box" value={f.buyBox} onChange={set('buyBox')}>{BUYBOX.map(([val, l]) => <option key={val} value={val}>{l}</option>)}</Select></label>
        <label>Consent<Select className="um-select" aria-label="Consent" value={f.consent} onChange={set('consent')}>{CONSENT.map(([val, l]) => <option key={val} value={val}>{l}</option>)}</Select></label>
        <label>SMS Eligibility<Select className="um-select" aria-label="SMS eligibility" value={f.eligibility} onChange={set('eligibility')}>{ELIG.map(([val, l]) => <option key={val} value={val}>{l}</option>)}</Select></label>
        <button type="button" className="um-btn sm" onClick={reset} disabled={!filtersOn}><Icon name="refresh" size={13} /> Clear Filters</button>
      </div>

      <div className="um-table-card ea-card">
        <TableScroll>
          <table className="ea-table">
            <thead>
              <tr>
                <th style={{ width: '16%' }}>Name</th><th style={{ width: '13%' }}>Phone</th><th style={{ width: '12%' }}>City / State</th>
                <th style={{ width: '8%' }}>Buy Box</th><th style={{ width: '9%' }}>Marketing Consent</th><th style={{ width: '9%' }}>Operational Consent</th>
                <th style={{ width: '7%' }}>STOP / DND</th><th style={{ width: '8%' }}>Phone Valid</th><th style={{ width: '13%' }}>SMS Eligibility</th>
                <th style={{ width: '9%' }}>Last SMS</th><th className="c-act" style={{ width: 96 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><div className="ea-two"><strong>{r.name}</strong><span>Buyer</span></div></td>
                  <td className="sms-nowrap">{phoneFmt(r.phone)}</td>
                  <td>{[r.city, r.state].filter(Boolean).join(', ') || <span className="ea-dash">N/A</span>}</td>
                  <td><Pill cls={r.buyBox === 'Match' ? 'ok' : r.buyBox === 'Partial' ? 'amber' : 'gray'}>{r.buyBox}</Pill></td>
                  <td><Yn on={r.marketingConsent} /></td>
                  <td><Yn on={r.operationalConsent} /></td>
                  <td>{r.stopDnd ? <Pill cls="bad">{r.stopDnd}</Pill> : <span className="sms-yes">No</span>}</td>
                  <td>{r.phoneValid ? <Pill cls="ok">Valid</Pill> : <Pill cls="bad">Invalid</Pill>}</td>
                  <td>
                    {r.eligible ? <Pill cls="ok">Eligible</Pill> : <Pill cls="bad">Not Eligible</Pill>}
                    {!r.eligible && <span className="sms-why">{r.reasons.join(' · ')}</span>}
                  </td>
                  <td>{r.lastSms ? <div className="ea-two"><strong>{fmtDate(r.lastSms.at)}</strong><span>{r.lastSms.count} texts</span></div> : <span className="ea-dash">None</span>}</td>
                  <td className="c-act">
                    <span className="ea-actions">
                      <button type="button" className="ea-icon" title="View buyer profile" aria-label={`View ${r.name}'s profile`} onClick={() => navigate(`/admin/users/${r.id}`)}><Icon name="user" size={15} /></button>
                      <button type="button" className="ea-icon" title="View SMS history" aria-label={`View ${r.name}'s SMS history`} onClick={() => setChat(r.phone)} disabled={!r.phoneValid}><Icon name="sms" size={15} /></button>
                    </span>
                  </td>
                </tr>
              ))}
              {!rows.length && !isLoading && <tr><td colSpan={11} className="ea-emptyrow">{error ? error.message : filtersOn ? 'No recipients match these filters.' : 'No buyers with a phone number yet.'}</td></tr>}
              {isLoading && <tr><td colSpan={11} className="ea-emptyrow">Loading recipients…</td></tr>}
            </tbody>
          </table>
        </TableScroll>
        {meta.count > 0 && <Pager page={page} pages={meta.pages || 1} count={meta.count} limit={LIMIT} onPage={setPage} noun="recipients" />}
      </div>

      <ConversationModal phone={chat} onClose={() => setChat(null)} onToast={showToast} />
      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}
