import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { KpiGrid, KpiCard, Select, Modal, TableScroll } from '../components/ui'
import {
  Icon, StatusPill, Pager, SyncBadge, phoneFmt,
  apiFetch, downloadCsv, qs, fmtNum, fmtPct, fmtDateTime, useDebounced, useToast,
} from './smsShared'

const LIMIT = 8
const STATUS = [['all', 'All Campaigns'], ['draft', 'Drafts'], ['scheduled', 'Scheduled'], ['sending', 'Sending'], ['sent', 'Sent'], ['failed', 'Failed'], ['cancelled', 'Cancelled']]
const EMPTY = { states: [], cities: [], zips: '', propertyTypes: [], minPrice: '', maxPrice: '' }
const segments = (n) => (n <= 160 ? 1 : Math.ceil(n / 153))
const when = (c) => (c.status === 'scheduled' ? c.scheduledAt : c.startedAt || c.createdAt)

const toCriteria = (c) => ({
  states: c.states, cities: c.cities, propertyTypes: c.propertyTypes,
  zips: String(c.zips || '').split(/[,\s]+/).map((z) => z.trim()).filter(Boolean),
  minPrice: c.minPrice === '' ? null : Number(c.minPrice), maxPrice: c.maxPrice === '' ? null : Number(c.maxPrice),
})
const fromCriteria = (k = {}) => ({ states: k.states || [], cities: k.cities || [], propertyTypes: k.propertyTypes || [], zips: (k.zips || []).join(', '), minPrice: k.minPrice ?? '', maxPrice: k.maxPrice ?? '' })

const PickSet = ({ label, options, value, onChange, empty }) => (
  <div className="ea-field full">
    <span>{label} <em>(leave empty for any)</em></span>
    {options.length === 0 ? <span className="ea-hint">{empty}</span> : (
      <div className="sms-pickset">
        {options.map((o) => (
          <button key={o} type="button" className={`sms-pick${value.includes(o) ? ' is-on' : ''}`} aria-pressed={value.includes(o)}
            onClick={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])}>{o}</button>
        ))}
      </div>
    )}
  </div>
)

// ---- 3-step wizard --------------------------------------------------------------------------
function Wizard({ open, initial, onClose, onDone, showToast }) {
  const qc = useQueryClient()
  const qc_set = (list) => qc.setQueryData(['admin', 'smsTestNumbers'], { data: list })
  const [step, setStep] = useState(1)
  const [id, setId] = useState(null)
  const [name, setName] = useState('')
  const [crit, setCrit] = useState(EMPTY)
  const [message, setMessage] = useState('')
  const [mode, setMode] = useState('now')
  const [at, setAt] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [prog, setProg] = useState(null)
  const [testTo, setTestTo] = useState('')
  const [newNum, setNewNum] = useState('')
  const [preview, setPreview] = useState(null)
  const [loadingPrev, setLoadingPrev] = useState(false)

  const opts = useQuery({ queryKey: ['admin', 'smsFilterOptions'], queryFn: () => apiFetch('/admin/sms/campaigns/filter-options'), enabled: open, staleTime: 60000 })
  const tests = useQuery({ queryKey: ['admin', 'smsTestNumbers'], queryFn: () => apiFetch('/admin/sms/test-numbers'), enabled: open })
  const o = opts.data?.data || { states: [], cities: [], propertyTypes: [] }
  const testList = tests.data?.data || []

  useEffect(() => {
    if (!open) return
    setStep(1); setConfirming(false); setBusy(''); setErr(''); setProg(null); setPreview(null); setMode('now'); setAt(''); setTestTo(''); setNewNum('')
    setId(initial?.id || null); setName(initial?.name || ''); setCrit(initial ? fromCriteria(initial.criteria) : EMPTY); setMessage(initial?.message || '')
  }, [open, initial])
  useEffect(() => { if (!testTo && testList[0]) setTestTo(testList[0].phone) }, [testList, testTo])

  const runPreview = async () => {
    setLoadingPrev(true); setErr('')
    try { setPreview((await apiFetch('/admin/sms/campaigns/audience', { method: 'POST', body: { campaignId: id || undefined, criteria: toCriteria(crit) } })).data) }
    catch (e) { setErr(e.message) } finally { setLoadingPrev(false) }
  }
  useEffect(() => { if (open && step === 2) runPreview() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open, step])

  const save = async () => {
    const body = { name: name.trim(), message, criteria: toCriteria(crit) }
    if (id) { await apiFetch(`/admin/sms/campaigns/${id}`, { method: 'PATCH', body }); return id }
    const r = await apiFetch('/admin/sms/campaigns', { method: 'POST', body })
    setId(r.data.id)
    return r.data.id
  }
  const next = () => {
    setErr('')
    if (step === 1 && !name.trim()) return setErr('Give the campaign a name')
    if (step === 1 && crit.minPrice !== '' && crit.maxPrice !== '' && Number(crit.minPrice) > Number(crit.maxPrice)) return setErr('Minimum price is higher than the maximum')
    setStep((s) => s + 1)
  }
  const saveDraft = async () => {
    setErr(''); if (!name.trim()) return setErr('Give the campaign a name')
    setBusy('draft')
    try { await save(); showToast('Saved as a draft'); onDone(); onClose() } catch (e) { setErr(e.message) } finally { setBusy('') }
  }
  const approve = async () => {
    setErr(''); setBusy('approve')
    try { const r = await apiFetch('/admin/sms/test-numbers', { method: 'POST', body: { phone: newNum } }); qc_set(r.data); setNewNum(''); setTestTo(r.data[r.data.length - 1].phone); showToast('Test number approved') }
    catch (e) { setErr(e.message) } finally { setBusy('') }
  }
  const sendTest = async () => {
    setErr(''); if (!message.trim()) return setErr('Write a message first')
    setBusy('test')
    try { const cid = id || (name.trim() ? await save() : null); const r = await apiFetch('/admin/sms/campaigns/test', { method: 'POST', body: { phone: testTo, message, campaignId: cid || undefined } }); showToast(r.message) }
    catch (e) { setErr(e.message) } finally { setBusy('') }
  }
  const launch = async () => {
    setErr(''); setBusy('send'); setConfirming(false)
    try {
      const cid = await save()
      if (mode === 'schedule') {
        await apiFetch(`/admin/sms/campaigns/${cid}/schedule`, { method: 'POST', body: { scheduledAt: new Date(at).toISOString() } })
        showToast('Campaign scheduled'); onDone(); onClose(); return
      }
      let r = null
      for (let i = 0; i < 60; i += 1) {
        r = (await apiFetch(`/admin/sms/campaigns/${cid}/send`, { method: 'POST' })).data
        setProg({ ...r.stats, remaining: r.remaining, deferred: r.deferred })
        if (r.status !== 'sending' || r.remaining === 0 || r.remaining === r.deferred) break
      }
      if (r.status === 'sending' && r.deferred) showToast(`${r.deferred} people are outside their 8 am to 9 pm window. They will be texted when it opens.`)
      else showToast(r.status === 'failed' ? 'Every text was rejected. Open the campaign to see why.' : 'Campaign sent')
      onDone(); onClose()
    } catch (e) { setErr(e.message); onDone() } finally { setBusy('') }
  }

  const eligible = preview?.eligible ?? 0
  const sample = (message || '').replace(/\{\{\s*first_?name\s*\}\}/gi, 'Alex')
  const scheduleOk = mode === 'now' || (at && new Date(at).getTime() > Date.now() + 60000)
  const steps = ['Select Buyers', 'Review Audience', 'Compose & Send']

  return (
    <Modal open={open} onClose={busy ? undefined : onClose} width={1240} title={id ? 'Edit SMS Campaign' : 'Create SMS Campaign'} subtitle="Pick buyers by Buy Box, review who can really be texted, then write and send."
      footer={(
        <>
          {err && <span className="ea-foot-err">{err}</span>}
          {confirming && <span className="ea-confirm">Send to {fmtNum(eligible)} {eligible === 1 ? 'person' : 'people'} now? Everyone is checked again right before sending.</span>}
          <button type="button" className="um-btn" onClick={onClose} disabled={!!busy}>Cancel</button>
          <button type="button" className="um-btn" onClick={saveDraft} disabled={!!busy}>{busy === 'draft' ? 'Saving…' : 'Save draft'}</button>
          {step > 1 && <button type="button" className="um-btn" onClick={() => { setStep(step - 1); setConfirming(false) }} disabled={!!busy}>Back</button>}
          {step < 3 && <button type="button" className="um-btn primary" onClick={next} disabled={!!busy || (step === 2 && loadingPrev)}>Next</button>}
          {step === 3 && !confirming && (
            <button type="button" className="um-btn primary" disabled={!!busy || !message.trim() || !eligible || !scheduleOk} onClick={() => (mode === 'now' ? setConfirming(true) : launch())}>
              <Icon name={mode === 'now' ? 'send' : 'calendar'} size={14} /> {busy === 'send' ? 'Working…' : mode === 'now' ? 'Send now' : 'Schedule campaign'}
            </button>
          )}
          {step === 3 && confirming && <button type="button" className="um-btn primary" onClick={launch} disabled={!!busy}><Icon name="send" size={14} /> {busy === 'send' ? 'Sending…' : 'Confirm and send'}</button>}
        </>
      )}>
      <div className="sms-steps">
        {steps.map((s, i) => <div key={s} className={`sms-step${step === i + 1 ? ' is-on' : ''}${step > i + 1 ? ' is-done' : ''}`}><b>{step > i + 1 ? '✓' : i + 1}</b>{s}</div>)}
      </div>

      {step === 1 && (
        <div className="sms-wiz">
          <label className="ea-field full"><span>Campaign name</span><input type="text" maxLength={140} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ohio SFR cash buyers" /></label>
          <PickSet label="State" options={o.states} value={crit.states} onChange={(v) => setCrit({ ...crit, states: v })} empty="No buyer has set a state in a Buy Box yet." />
          <PickSet label="City" options={o.cities} value={crit.cities} onChange={(v) => setCrit({ ...crit, cities: v })} empty="No buyer has set a city in a Buy Box yet." />
          <label className="ea-field"><span>ZIP codes <em>(comma separated)</em></span><input type="text" value={crit.zips} onChange={(e) => setCrit({ ...crit, zips: e.target.value })} placeholder="44112, 44113" /></label>
          <PickSet label="Property type" options={o.propertyTypes} value={crit.propertyTypes} onChange={(v) => setCrit({ ...crit, propertyTypes: v })} empty="No property types in any Buy Box yet." />
          <label className="ea-field"><span>Minimum price</span><input type="text" inputMode="numeric" value={crit.minPrice} onChange={(e) => setCrit({ ...crit, minPrice: e.target.value.replace(/[^\d]/g, '') })} placeholder="Any" /></label>
          <label className="ea-field"><span>Maximum price</span><input type="text" inputMode="numeric" value={crit.maxPrice} onChange={(e) => setCrit({ ...crit, maxPrice: e.target.value.replace(/[^\d]/g, '') })} placeholder="Any" /></label>
          <p className="sms-note full">Buyers are matched on the Buy Box they saved. A match only decides who is relevant. Whether they can be texted is checked in the next step.</p>
        </div>
      )}

      {step === 2 && (
        <div>
          {loadingPrev && !preview && <p className="ea-note">Checking who can be texted…</p>}
          {preview && (
            <>
              <div className="sms-stats4">
                <div className="sms-stat"><span>Matching buyers</span><strong>{fmtNum(preview.matched)}</strong></div>
                <div className="sms-stat"><span>Unique phone numbers</span><strong>{fmtNum(preview.uniquePhones)}</strong></div>
                <div className="sms-stat"><span>Duplicates removed</span><strong>{fmtNum(preview.duplicatesRemoved)}</strong></div>
                <div className="sms-stat good"><span>SMS-eligible recipients</span><strong>{fmtNum(preview.eligible)}</strong></div>
              </div>
              {Object.keys(preview.excluded).length > 0 && (
                <div className="sms-reasons" style={{ marginBottom: 12 }}>
                  <strong>Left out:</strong>
                  {Object.entries(preview.excluded).map(([r, n]) => <span key={r} className="ea-chip">{r} · {n}</span>)}
                </div>
              )}
              <p className="sms-note" style={{ marginBottom: 12 }}>{preview.note} Eligibility is checked again at the moment of sending, including for scheduled campaigns. Sending is limited to 8 am to 9 pm in each buyer&apos;s time zone.</p>
              <TableScroll>
                <table className="ea-table ea-table-sm">
                  <thead><tr><th>Buyer</th><th>Phone</th><th>Location</th><th>Can be texted?</th></tr></thead>
                  <tbody>
                    {preview.sample.map((r) => (
                      <tr key={r.id}><td>{r.name}</td><td>{phoneFmt(r.phone)}</td><td>{[r.city, r.state].filter(Boolean).join(', ') || <span className="ea-dash">N/A</span>}</td>
                        <td>{r.eligible ? <span className="ea-pill ea-ok">Eligible</span> : <><span className="ea-pill ea-bad">Not eligible</span><span className="sms-why">{r.reasons.join(' · ')}</span></>}</td></tr>
                    ))}
                    {!preview.sample.length && <tr><td colSpan={4} className="ea-emptyrow">No buyers match these Buy Box criteria. Go back and widen them.</td></tr>}
                  </tbody>
                </table>
              </TableScroll>
              {preview.matched > preview.sample.length && <p className="ea-hint" style={{ marginTop: 8 }}>Showing the first {preview.sample.length} of {fmtNum(preview.matched)} matching buyers.</p>}
            </>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="sms-compose-grid">
          <div className="ea-form">
            <label className="ea-field"><span>Message <em>(use {'{{first_name}}'} to personalise)</em></span>
              <textarea rows={6} maxLength={480} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hi {{first_name}}, a new off-market deal matches your Buy Box…" />
              <span className="ea-hint">{message.length}/480 characters · {segments(message.length)} SMS segment{segments(message.length) === 1 ? '' : 's'} per person. Recipients can reply STOP to opt out.</span>
            </label>
            <div className="ea-field">
              <span>Send a test first</span>
              <div className="sms-test">
                <Select className="um-select" aria-label="Approved test number" value={testTo} onChange={(e) => setTestTo(e.target.value)}>
                  {testList.length === 0 && <option value="">No approved test number yet</option>}
                  {testList.map((t) => <option key={t.phone} value={t.phone}>{phoneFmt(t.phone)} · {t.label}</option>)}
                </Select>
                <button type="button" className="um-btn" onClick={sendTest} disabled={!!busy || !testTo || !message.trim()}>{busy === 'test' ? 'Sending…' : 'Send test SMS'}</button>
              </div>
              <div className="sms-test">
                <input type="text" inputMode="tel" aria-label="New test number" value={newNum} onChange={(e) => setNewNum(e.target.value)} placeholder="Approve a new US test number" style={{ flex: 1, minWidth: 180, padding: '9px 12px', border: '1px solid #E1E4EA', borderRadius: 10, font: 'inherit' }} />
                <button type="button" className="um-btn" onClick={approve} disabled={!!busy || !newNum.trim()}>Approve number</button>
              </div>
              <span className="ea-hint">Only approved numbers can receive tests. A test is never counted in campaign results.</span>
            </div>
            <div className="ea-field">
              <span>When to send</span>
              <div className="sms-seg" role="group" aria-label="When to send" style={{ alignSelf: 'flex-start' }}>
                <button type="button" className={mode === 'now' ? 'is-on' : ''} onClick={() => setMode('now')}>Send immediately</button>
                <button type="button" className={mode === 'schedule' ? 'is-on' : ''} onClick={() => setMode('schedule')}>Schedule</button>
              </div>
              {mode === 'schedule' && <input type="datetime-local" value={at} min={new Date(Date.now() + 120000).toISOString().slice(0, 16)} onChange={(e) => setAt(e.target.value)} aria-label="Send time" style={{ maxWidth: 260, padding: '9px 12px', border: '1px solid #E1E4EA', borderRadius: 10, font: 'inherit' }} />}
            </div>
            {busy === 'send' && prog && <div className="ea-progress"><div className="ea-bar"><span style={{ width: `${prog.recipients ? Math.round((prog.sent / prog.recipients) * 100) : 0}%` }} /></div><p className="ea-hint">Sent {prog.sent} of {prog.recipients}…</p></div>}
          </div>
          <div>
            <div className="sms-phone">
              <div className="sms-phone-head">Preview · {fmtNum(eligible)} {eligible === 1 ? 'recipient' : 'recipients'}</div>
              <div className="sms-bubble"><span className="sms-text">{sample || 'Your message will appear here.'}</span></div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ---- campaign details ----------------------------------------------------------------------
function CampaignDetail({ id, onClose, showToast, onChanged, onEdit }) {
  const qc = useQueryClient()
  const [dpage, setDpage] = useState(1)
  const [dstatus, setDstatus] = useState('all')
  const [follow, setFollow] = useState(false)
  const [fmsg, setFmsg] = useState('')
  const [ok, setOk] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setDpage(1); setDstatus('all'); setFollow(false); setFmsg(''); setOk(false); setErr('') }, [id])
  const key = ['admin', 'smsCampaign', id, dpage, dstatus]
  const { data, isLoading, error, isFetching } = useQuery({ queryKey: key, queryFn: () => apiFetch(`/admin/sms/campaigns/${id}${qs({ dpage, dstatus, refresh: 1 })}`), enabled: !!id, placeholderData: keepPreviousData })
  const c = data?.data
  const meta = data?.meta || {}
  const fu = useQuery({ queryKey: ['admin', 'smsFollowUp', id], queryFn: () => apiFetch(`/admin/sms/campaigns/${id}/follow-up`), enabled: !!id && follow })
  const crit = c?.criteria || {}
  const chips = c ? [...(crit.states || []), ...(crit.cities || []), ...(crit.zips || []).map((z) => `ZIP ${z}`), ...(crit.propertyTypes || [])] : []
  const money = (n) => (n == null ? null : `$${Number(n).toLocaleString('en-US')}`)

  const sendFollow = async () => {
    setErr(''); setBusy(true)
    try {
      const r = await apiFetch(`/admin/sms/campaigns/${id}/follow-up`, { method: 'POST', body: { message: fmsg, confirm: true } })
      const nid = r.data.id
      let res = null
      for (let i = 0; i < 60; i += 1) {
        res = (await apiFetch(`/admin/sms/campaigns/${nid}/send`, { method: 'POST' })).data
        if (res.status !== 'sending' || res.remaining === 0 || res.remaining === res.deferred) break
      }
      showToast(r.message); setFollow(false); setFmsg(''); setOk(false)
      qc.invalidateQueries({ queryKey: ['admin', 'smsCampaign'] }); onChanged()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={!!id} onClose={onClose} width={1180} title={c ? c.name : 'Campaign'} subtitle={c ? `${c.audience} · ${c.status === 'scheduled' ? `scheduled ${fmtDateTime(c.scheduledAt)}` : c.startedAt ? `started ${fmtDateTime(c.startedAt)}` : 'not sent yet'}` : undefined}
      footer={c && ['draft', 'scheduled'].includes(c.status) ? <button type="button" className="um-btn primary" onClick={() => onEdit(c)}><Icon name="edit" size={14} /> Edit campaign</button> : undefined}>
      {isLoading && <p className="ea-note">Loading campaign…</p>}
      {error && <p className="ea-note ea-err">{error.message}</p>}
      {c && (
        <div className="ea-cdetail">
          <div className="ea-cstats">
            <div><span>Status</span><strong className="ea-sm"><StatusPill status={c.status} /></strong></div>
            <div><span>Recipients</span><strong>{fmtNum(c.recipients)}</strong></div>
            <div><span>Delivered</span><strong>{fmtNum(c.delivered)}</strong><span>{c.deliveryRate != null ? fmtPct(c.deliveryRate) : 'N/A'}</span></div>
            <div><span>Failed</span><strong>{fmtNum(c.failed)}</strong></div>
            <div><span>Pending</span><strong>{fmtNum(c.pending)}</strong></div>
            <div><span>Replies</span><strong>{fmtNum(c.replies)}</strong><span>{c.replyRate != null ? fmtPct(c.replyRate) : 'N/A'}</span></div>
            <div><span>Opt-outs</span><strong>{fmtNum(c.optOuts)}</strong></div>
          </div>
          {c.lastError && <div className="ea-fail"><strong>Problem</strong><p>{c.lastError}</p></div>}
          <div className="ea-cbody">
            <div className="ea-csec">
              <h4>Message preview</h4>
              <p className="sms-msg-bubble">{c.message || 'No message written yet.'}</p>
              <h4>Buy Box targeting</h4>
              <div className="ea-chips">
                {chips.map((x) => <span key={x} className="ea-chip" style={{ cursor: 'default' }}>{x}</span>)}
                {(crit.minPrice != null || crit.maxPrice != null) && <span className="ea-chip" style={{ cursor: 'default' }}>{money(crit.minPrice) || 'Any'} – {money(crit.maxPrice) || 'Any'}</span>}
                {!chips.length && crit.minPrice == null && crit.maxPrice == null && <span className="ea-hint">{c.followUpOf ? 'Buyers who did not reply to the first text.' : 'No criteria: all buyers.'}</span>}
              </div>
              {c.snapshot && c.snapshot.matched > 0 && (
                <>
                  <h4>Audience when sent</h4>
                  <dl className="ea-dl"><dt>Matched</dt><dd>{fmtNum(c.snapshot.matched)}</dd><dt>Eligible</dt><dd>{fmtNum(c.snapshot.eligible)}</dd></dl>
                </>
              )}
              {c.status === 'sent' && (
                <button type="button" className="um-btn" onClick={() => setFollow((v) => !v)}><Icon name="reply" size={14} /> Follow up non-responders</button>
              )}
              {c.followUps?.length > 0 && <p className="ea-hint">Follow-ups: {c.followUps.map((x) => x.name).join(', ')}</p>}
            </div>
            <div className="ea-csec">
              {follow && (
                <div className="sms-card" style={{ background: '#FFFBF1' }}>
                  <h3>Follow up non-responders</h3>
                  {fu.isLoading && <p className="ea-note">Checking who is eligible…</p>}
                  {fu.data && (
                    <>
                      <dl className="ea-dl"><dt>Did not reply</dt><dd>{fmtNum(fu.data.data.nonResponders)}</dd><dt>Eligible now</dt><dd>{fmtNum(fu.data.data.eligible)}</dd></dl>
                      {Object.keys(fu.data.data.excluded).length > 0 && <div className="sms-reasons" style={{ margin: '8px 0' }}>{Object.entries(fu.data.data.excluded).map(([r, n]) => <span key={r} className="ea-chip">{r} · {n}</span>)}</div>}
                      {fu.data.data.eligible > 0 ? (
                        <>
                          <textarea rows={4} maxLength={480} value={fmsg} onChange={(e) => setFmsg(e.target.value)} placeholder="Write the follow-up message…" style={{ width: '100%', padding: '10px 12px', border: '1px solid #E1E4EA', borderRadius: 10, font: 'inherit', margin: '8px 0' }} />
                          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 8 }}><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Send this to {fmtNum(fu.data.data.eligible)} people. Everyone is checked again before sending, and nobody is texted twice.</label>
                          {err && <p className="ea-err" style={{ margin: '0 0 8px', fontSize: 13 }}>{err}</p>}
                          <button type="button" className="um-btn primary" disabled={busy || !ok || !fmsg.trim()} onClick={sendFollow}><Icon name="send" size={14} /> {busy ? 'Sending…' : 'Send follow-up'}</button>
                        </>
                      ) : <p className="ea-note">Nobody is eligible for a follow-up yet. People can be followed up 24 hours after the first text.</p>}
                    </>
                  )}
                </div>
              )}
              <div className="ea-rec-head">
                <h4>Delivery results {isFetching && <span className="ea-hint">updating…</span>}</h4>
                <div className="ea-rec-filters">
                  <Select className="um-select" aria-label="Result status" value={dstatus} onChange={(e) => { setDstatus(e.target.value); setDpage(1) }}>
                    {[['all', 'All'], ['delivered', 'Delivered'], ['sent', 'Sent (awaiting carrier)'], ['failed', 'Failed'], ['queued', 'Waiting']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </Select>
                </div>
              </div>
              <TableScroll>
                <table className="ea-table ea-table-sm">
                  <thead><tr><th>Buyer</th><th>Phone</th><th>Status</th><th>Sent</th></tr></thead>
                  <tbody>
                    {c.deliveries.map((r) => (
                      <tr key={r.id}><td>{r.name}</td><td>{phoneFmt(r.phone)}</td>
                        <td><StatusPill status={r.status} />{r.error && <span className="ea-reason" title={r.error}>{r.error}</span>}</td>
                        <td>{r.sentAt ? fmtDateTime(r.sentAt) : <span className="ea-dash">N/A</span>}</td></tr>
                    ))}
                    {!c.deliveries.length && <tr><td colSpan={4} className="ea-emptyrow">{c.status === 'draft' || c.status === 'scheduled' ? 'Nothing sent yet.' : 'No results match this filter.'}</td></tr>}
                  </tbody>
                </table>
              </TableScroll>
              {meta.count > 10 && <Pager page={dpage} pages={meta.pages} count={meta.count} limit={10} onPage={setDpage} noun="results" />}
              {c.excluded.length > 0 && (
                <details className="ea-csec">
                  <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>Excluded recipients ({c.excluded.length}{c.excluded.length >= 300 ? '+' : ''})</summary>
                  <div className="sms-reasons" style={{ margin: '8px 0' }}>{Object.entries(c.excludedReasons).map(([r, n]) => <span key={r} className="ea-chip">{r} · {n}</span>)}</div>
                  <TableScroll>
                    <table className="ea-table ea-table-sm"><thead><tr><th>Buyer</th><th>Phone</th><th>Why left out</th></tr></thead>
                      <tbody>{c.excluded.map((r) => <tr key={r.id}><td>{r.name}</td><td>{phoneFmt(r.phone)}</td><td>{r.reason}</td></tr>)}</tbody></table>
                  </TableScroll>
                </details>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ---- page -----------------------------------------------------------------------------------
export default function AdminSmsCampaigns() {
  const qc = useQueryClient()
  const [sp, setSp] = useSearchParams()
  const [toast, showToast] = useToast()
  const [search, setSearch] = useState('')
  const q = useDebounced(search)
  const [status, setStatus] = useState('all')
  const [state, setState] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [sel, setSel] = useState(null)
  const [viewId, setViewId] = useState(sp.get('open'))
  const [wiz, setWiz] = useState(sp.get('new') === '1')
  const [edit, setEdit] = useState(null)
  const [menu, setMenu] = useState(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => { setPage(1) }, [q, status, state, from, to])
  useEffect(() => { if (sp.get('new') || sp.get('open')) setSp({}, { replace: true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const params = { search: q, status, state, from, to }
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'smsCampaigns', params, page],
    queryFn: () => apiFetch(`/admin/sms/campaigns${qs({ ...params, page, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
    refetchInterval: (qq) => (qq.state.data?.data?.campaigns?.some((c) => c.status === 'sending') ? 8000 : false),
  })
  const opts = useQuery({ queryKey: ['admin', 'smsFilterOptions'], queryFn: () => apiFetch('/admin/sms/campaigns/filter-options'), staleTime: 60000 })
  const d = data?.data
  const k = d?.kpis || {}
  const rows = d?.campaigns || []
  const meta = data?.meta || {}
  const quick = useMemo(() => rows.find((r) => r.id === sel) || d?.latest || null, [rows, sel, d])
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin', 'smsCampaigns'] }); qc.invalidateQueries({ queryKey: ['admin', 'smsOverview'] }) }
  const filtersOn = q || status !== 'all' || state !== 'all' || from || to
  const v = (x) => (isLoading ? '…' : x)

  const sync = useMutation({
    mutationFn: () => apiFetch('/admin/sms/sync-all', { method: 'POST' }),
    onSuccess: (r) => { showToast(r.message); refresh() }, onError: (e) => showToast(e.message),
  })
  const act = async (c, what) => {
    setMenu(null)
    try {
      if (what === 'delete' && !window.confirm(`Delete "${c.name}"? This cannot be undone.`)) return
      if (what === 'cancel' && !window.confirm(`Cancel "${c.name}"? Texts already sent are not affected.`)) return
      const r = await apiFetch(`/admin/sms/campaigns/${c.id}${what === 'delete' ? '' : `/${what}`}`, { method: what === 'delete' ? 'DELETE' : 'POST' })
      showToast(r.message); refresh()
    } catch (e) { showToast(e.message) }
  }
  const exportCsv = async () => {
    setExporting(true)
    try { await downloadCsv(`/admin/sms/campaigns${qs({ ...params, csv: 1 })}`, 'sms-campaigns.csv'); showToast('Exported the current results') }
    catch (e) { showToast(e.message) } finally { setExporting(false) }
  }

  return (
    <div className="um ea">
      <header className="um-head">
        <div>
          <h2>SMS Campaigns</h2>
          <p>Create, send and track SMS marketing campaigns to your buyers.</p>
        </div>
        <div className="um-head-actions">
          <SyncBadge sync={d?.sync} onSync={() => sync.mutate()} busy={sync.isPending} />
          <button type="button" className="um-btn" onClick={() => sync.mutate()} disabled={sync.isPending}><Icon name="refresh" size={14} /> {sync.isPending ? 'Syncing…' : 'Sync from GHL'}</button>
          <button type="button" className="um-btn" onClick={exportCsv} disabled={exporting}><Icon name="download" size={14} /> {exporting ? 'Exporting…' : 'Export CSV'}</button>
          <button type="button" className="um-btn primary" onClick={() => { setEdit(null); setWiz(true) }}><Icon name="plus" size={14} /> Create SMS Campaign</button>
        </div>
      </header>

      <KpiGrid cols={6}>
        <KpiCard tone="blue" icon={<Icon name="megaphone" size={15} />} label="Total Campaigns" value={v(fmtNum(k.total))} sub={`${k.sent || 0} sent · ${k.scheduled || 0} scheduled`} onClick={() => setStatus('all')} />
        <KpiCard tone="green" icon={<Icon name="send" size={15} />} label="Messages Sent" value={v(fmtNum(k.messagesSent))} sub="From campaigns" />
        <KpiCard tone="green" icon={<Icon name="check" size={15} />} label="Delivery Rate" value={v(k.deliveryRate == null ? 'N/A' : fmtPct(k.deliveryRate))} sub={k.messagesSent ? `${fmtNum(k.delivered)} delivered` : 'No campaign texts yet'} />
        <KpiCard tone="red" icon={<Icon name="alert" size={15} />} label="Failed" value={v(fmtNum(k.failed))} sub={k.messagesSent ? `${fmtPct(k.failRate)} bounce rate` : undefined} onClick={() => setStatus('failed')} />
        <KpiCard tone="purple" icon={<Icon name="sms" size={15} />} label="Replies" value={v(fmtNum(k.replies))} sub={k.replyRate != null ? `${fmtPct(k.replyRate)} response rate` : 'Response rate N/A'} />
        <KpiCard tone="gold" icon={<Icon name="ban" size={15} />} label="Opt-Outs" value={v(fmtNum(k.optOuts))} sub={k.messagesSent ? `${fmtPct(k.optOutRate)} unsubscribe rate` : undefined} />
      </KpiGrid>

      {!quick ? (
        <section className="sms-card"><div className="sms-quick"><div className="sms-quick-id"><span className="ic"><Icon name="target" size={22} /></span><div><h3>Quick Campaign Overview</h3><p>{isLoading ? 'Loading…' : 'Once a campaign is sent, its results appear here.'}</p></div></div></div></section>
      ) : (
        <section className="sms-card">
          <div className="sms-quick">
            <div className="sms-quick-id">
              <span className="ic"><Icon name="target" size={22} /></span>
              <div>
                <h3>{sel ? 'Selected campaign' : 'Latest campaign'}: {quick.name} <StatusPill status={quick.status} /></h3>
                <p>{quick.audience} · {fmtDateTime(when(quick))}</p>
              </div>
            </div>
            <div className="sms-quick-stats">
              <div><span>Recipients</span><strong>{fmtNum(quick.recipients)}</strong></div>
              <div><span>Delivered</span><strong>{fmtNum(quick.delivered)}</strong><small>{quick.deliveryRate != null ? fmtPct(quick.deliveryRate) : 'N/A'}</small></div>
              <div><span>Failed</span><strong>{fmtNum(quick.failed)}</strong></div>
              <div><span>Replies</span><strong>{fmtNum(quick.replies)}</strong><small>{quick.replyRate != null ? fmtPct(quick.replyRate) : 'N/A'}</small></div>
              <div><span>Opt-Outs</span><strong>{fmtNum(quick.optOuts)}</strong></div>
            </div>
            <button type="button" className="um-btn" onClick={() => setViewId(quick.id)}>View Details <Icon name="chevR" size={13} /></button>
          </div>
        </section>
      )}

      <div className="um-toolbar ea-toolbar">
        <div className="um-search"><Icon name="search" size={15} /><input type="search" placeholder="Search campaign name, audience or message…" aria-label="Search campaigns" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Select className="um-select" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>{STATUS.map(([val, l]) => <option key={val} value={val}>{l}</option>)}</Select>
        <Select className="um-select" aria-label="Target audience state" value={state} onChange={(e) => setState(e.target.value)}><option value="all">All Target Markets</option>{(opts.data?.data.states || []).map((s) => <option key={s} value={s}>{s}</option>)}</Select>
        <label className="ea-date"><span>From</span><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From date" /></label>
        <label className="ea-date"><span>To</span><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To date" /></label>
        {filtersOn && <button type="button" className="um-btn ghost sm" onClick={() => { setSearch(''); setStatus('all'); setState('all'); setFrom(''); setTo('') }}>Reset</button>}
      </div>

      <div className="um-table-card ea-card">
        <TableScroll>
          <table className="ea-table">
            <thead>
              <tr>
                <th style={{ width: '19%' }}>Campaign Name</th><th style={{ width: '17%' }}>Target Audience</th><th style={{ width: '8%' }}>Recipients</th><th style={{ width: '8%' }}>Delivered</th>
                <th style={{ width: '8%' }}>Delivery Rate</th><th style={{ width: '7%' }}>Replies</th><th style={{ width: '7%' }}>Opt-Outs</th><th style={{ width: '9%' }}>Status</th>
                <th style={{ width: '12%' }}>Sent / Scheduled</th><th className="c-act" style={{ width: 120 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className={`sms-row-click${quick?.id === c.id && sel ? ' sms-row-sel' : ''}`} onClick={() => setSel(c.id)}>
                  <td><span className="sms-dot" /><span className="sms-name">{c.name}</span></td>
                  <td><span className="sms-prev" title={c.audience}>{c.audience}</span></td>
                  <td>{c.status === 'draft' ? <span className="ea-dash">N/A</span> : fmtNum(c.recipients)}</td>
                  <td>{c.status === 'draft' ? <span className="ea-dash">N/A</span> : fmtNum(c.delivered)}</td>
                  <td>{c.deliveryRate == null ? <span className="ea-dash">N/A</span> : fmtPct(c.deliveryRate)}</td>
                  <td>{c.sent ? fmtNum(c.replies) : <span className="ea-dash">N/A</span>}</td>
                  <td>{c.sent ? fmtNum(c.optOuts) : <span className="ea-dash">N/A</span>}</td>
                  <td><StatusPill status={c.status} /></td>
                  <td>{fmtDateTime(when(c))}</td>
                  <td className="c-act" onClick={(e) => e.stopPropagation()}>
                    <span className="ea-actions">
                      <button type="button" className="um-btn sm" onClick={() => setViewId(c.id)}><Icon name="eye" size={13} /> View</button>
                      <button type="button" className="ea-icon" aria-label="More actions" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ c, x: Math.min(r.right - 210, window.innerWidth - 226), y: r.bottom + 4 }) }}><Icon name="more" size={16} /></button>
                    </span>
                  </td>
                </tr>
              ))}
              {!rows.length && !isLoading && <tr><td colSpan={10} className="ea-emptyrow">{error ? error.message : filtersOn ? 'No campaigns match these filters.' : 'No SMS campaigns yet. Create one to text buyers who match a Buy Box.'}</td></tr>}
              {isLoading && <tr><td colSpan={10} className="ea-emptyrow">Loading campaigns…</td></tr>}
            </tbody>
          </table>
        </TableScroll>
        {meta.count > 0 && <Pager page={page} pages={meta.pages || 1} count={meta.count} limit={LIMIT} onPage={setPage} noun="campaigns" />}
      </div>

      {menu && (
        <>
          <div className="ea-menu-shield" onClick={() => setMenu(null)} />
          <div className="um-menu ea-menu" style={{ left: menu.x, top: menu.y }} role="menu">
            <button type="button" role="menuitem" onClick={() => { setViewId(menu.c.id); setMenu(null) }}>View details</button>
            {['draft', 'scheduled'].includes(menu.c.status) && <button type="button" role="menuitem" onClick={() => { setEdit(menu.c); setWiz(true); setMenu(null) }}>Edit campaign</button>}
            <button type="button" role="menuitem" onClick={() => act(menu.c, 'duplicate')}>Duplicate as draft</button>
            {['scheduled', 'sending'].includes(menu.c.status) && <button type="button" role="menuitem" onClick={() => act(menu.c, 'cancel')}>Cancel campaign</button>}
            {!['sending', 'sent'].includes(menu.c.status) && <button type="button" role="menuitem" className="danger" onClick={() => act(menu.c, 'delete')}>Delete</button>}
          </div>
        </>
      )}

      <Wizard open={wiz} initial={edit} onClose={() => { setWiz(false); setEdit(null) }} onDone={refresh} showToast={showToast} />
      <CampaignDetail id={viewId} onClose={() => setViewId(null)} showToast={showToast} onChanged={refresh} onEdit={(c) => { setViewId(null); setEdit(c); setWiz(true) }} />
      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}
