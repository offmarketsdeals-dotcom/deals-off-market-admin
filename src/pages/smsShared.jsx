import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Line, Doughnut } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import { Modal } from '../components/ui'
import { Icon, StatusPill as BaseStatusPill, apiFetch, qs, fmtDateTime } from './emailShared'
import './AdminEmailPages.css'
import './AdminSmsPages.css'

export * from './emailShared'

// In the SMS pages a sent message is green; every other status keeps the shared colours.
export const StatusPill = ({ status }) => (status === 'sent' ? <span className="ea-pill ea-ok">Sent</span> : <BaseStatusPill status={status} />)

export const phoneFmt = (p) => {
  const d = String(p || '').replace(/\D/g, '')
  if (d.length === 11 && d.startsWith('1')) return `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
  return p || 'N/A'
}

export const timeAgo = (d) => {
  if (!d) return null
  const s = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`
  return `${Math.floor(s / 86400)} d ago`
}

// "GHL Synced · Last sync: 2 min ago". Never claims a sync that did not happen.
export const SyncBadge = ({ sync, onSync, busy }) => {
  if (!sync) return null
  const last = sync.lastSyncAt || sync.lastMessageUpdate
  let tone = 'ok'; let text
  if (!sync.connected) { tone = 'bad'; text = 'GoHighLevel not connected' }
  else if (sync.lastSyncOk === false) { tone = 'bad'; text = `Last sync failed${last ? ` · ${timeAgo(sync.lastSyncAt)}` : ''}` }
  else if (sync.lastSyncAt) text = `GHL synced · Last sync ${timeAgo(sync.lastSyncAt)}`
  else { tone = 'warn'; text = `GHL connected · Not synced yet${sync.lastMessageUpdate ? ` (last message ${timeAgo(sync.lastMessageUpdate)})` : ''}` }
  return (
    <button type="button" className={`sms-sync is-${tone}`} onClick={onSync} disabled={busy || !onSync} title={sync.lastSyncError || 'Click to sync with GoHighLevel now'}>
      <i aria-hidden="true" /> {busy ? 'Syncing…' : text}
    </button>
  )
}

export const Segmented = ({ value, onChange, options, label }) => (
  <div className="sms-seg" role="group" aria-label={label}>
    {options.map(([v, l]) => (
      <button key={v} type="button" className={value === v ? 'is-on' : ''} onClick={() => onChange(v)} aria-pressed={value === v}>{l}</button>
    ))}
  </div>
)

export const ScopeToggle = ({ value, onChange }) => (
  <Segmented label="Data scope" value={value} onChange={onChange} options={[['ghl', 'All GHL activity'], ['app', 'Sent from DealsOffMarket']]} />
)

const GOLD = '#B8862F'
const GREEN = '#16A34A'
const RED = '#DC2626'
// Soft gold wash that fades to white towards the axis, as in the reference.
const fadeFill = (color) => (ctx) => {
  const { chart } = ctx
  const area = chart.chartArea
  if (!area) return `${color}33`
  const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom)
  g.addColorStop(0, `${color}59`)
  g.addColorStop(0.55, `${color}1F`)
  g.addColorStop(1, 'rgba(255,255,255,0)')
  return g
}
export const PerfChart = ({ series, height = 260, compact }) => {
  const labels = series.map((s) => new Date(`${s.date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
  const ds = (label, key, color, fill) => ({ label, data: series.map((s) => s[key]), borderColor: color, backgroundColor: fill ? fadeFill(color) : color, pointRadius: series.length > 40 ? 0 : 2, tension: 0.3, borderWidth: 2, fill: !!fill })
  const data = { labels, datasets: [ds('Sent', 'sent', GOLD, true), ds('Delivered', 'delivered', GREEN), ds('Failed', 'failed', RED)] }
  const options = {
    responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true, font: { size: 12 } } } },
    scales: { y: { beginAtZero: true, ticks: { precision: 0, font: { size: 11 } }, grid: { color: '#EEF0F4' } }, x: { ticks: { maxTicksLimit: compact ? 8 : 10, font: { size: 11 } }, grid: { display: false } } },
  }
  return <div style={{ height }}><Line data={data} options={options} /></div>
}

export const Donut = ({ delivered, failed, pending }) => {
  const total = delivered + failed + pending
  const data = { labels: ['Delivered', 'Failed', 'Pending'], datasets: [{ data: [delivered, failed, pending], backgroundColor: [GREEN, RED, '#CBD5E1'], borderWidth: 0 }] }
  return (
    <div className="sms-donut">
      <div className="sms-donut-chart">
        <Doughnut data={data} options={{ cutout: '72%', plugins: { legend: { display: false } }, maintainAspectRatio: false }} />
        <div className="sms-donut-mid"><strong>{total.toLocaleString('en-US')}</strong><span>Messages</span></div>
      </div>
      <ul className="sms-legend">
        {[['Delivered', delivered, GREEN], ['Failed', failed, RED], ['Pending', pending, '#CBD5E1']].map(([l, n, c]) => (
          <li key={l}><i style={{ background: c }} /><span>{l}</span><strong>{n.toLocaleString('en-US')}</strong><em>{total ? `${Math.round((n / total) * 1000) / 10}%` : '0%'}</em></li>
        ))}
      </ul>
    </div>
  )
}

export const Dash = () => <span className="ea-dash">N/A</span>

// ---- WhatsApp-style conversation -------------------------------------------------------------
const Timeline = ({ m }) => {
  const rows = [
    ['Sent', m.sentAt, true],
    ['Delivered', m.deliveredAt, !!m.deliveredAt],
    ['Failed', m.failedAt, !!m.failedAt, 'bad'],
  ].filter((r) => r[0] !== 'Failed' || r[2])
  return (
    <ul className="ea-tl">
      {rows.map(([l, at, done, tone]) => (
        <li key={l} className={`ea-tl-row${done ? ' is-done' : ''} ${tone || ''}`}>
          <span className="ea-tl-dot" /><span className="ea-tl-label">{l}</span><span className="ea-tl-at">{at ? fmtDateTime(at) : 'Not recorded'}</span>
        </li>
      ))}
    </ul>
  )
}

export function ConversationModal({ phone, onClose, onToast, onChanged }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const key = ['admin', 'smsConversation', phone]
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => apiFetch(`/admin/sms/conversation${qs({ phone })}`), enabled: !!phone })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [pick, setPick] = useState(null)
  const [showTl, setShowTl] = useState(true)
  const endRef = useRef(null)
  const d = data?.data
  useEffect(() => { setText(''); setErr(''); setPick(null) }, [phone])
  useEffect(() => { if (d) endRef.current?.scrollIntoView({ block: 'end' }) }, [d])

  const send = async () => {
    setErr('')
    if (!text.trim()) return
    setBusy(true)
    try {
      const r = await apiFetch('/admin/sms/reply', { method: 'POST', body: { phone, message: text.trim() } })
      onToast?.(r.message === 'Delivered' ? 'Text delivered' : 'Text sent')
      setText('')
      await qc.invalidateQueries({ queryKey: key })
      onChanged?.()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const sel = (d?.messages || []).find((m) => m.id === pick) || [...(d?.messages || [])].reverse()[0]
  const c = d?.contact
  const blocked = !!d?.optedOut
  const day = (dt) => new Date(dt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  let lastDay = ''

  return (
    <Modal open={!!phone} onClose={onClose} width={1120}
      title={c ? (c.name || phoneFmt(c.phone)) : 'Conversation'}
      subtitle={c ? `${phoneFmt(c.phone)} · ${c.matched === 'none' ? 'Unmatched contact' : c.matched === 'user' ? 'DealsOffMarket buyer' : 'GoHighLevel contact'}` : undefined}
      footer={(
        <form className="sms-compose" onSubmit={(e) => { e.preventDefault(); send() }}>
          {err && <span className="ea-foot-err">{err}</span>}
          <textarea rows={2} maxLength={480} value={text} onChange={(e) => setText(e.target.value)} disabled={busy || blocked}
            placeholder={blocked ? 'This number opted out (STOP). You cannot text it.' : 'Type a reply…'} aria-label="Reply message"
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send() } }} />
          <span className="sms-count">{text.length}/480</span>
          <button type="submit" className="um-btn primary" disabled={busy || blocked || !text.trim()}><Icon name="send" size={14} /> {busy ? 'Sending…' : 'Send'}</button>
        </form>
      )}>
      {isLoading && <p className="ea-note">Loading conversation…</p>}
      {error && <p className="ea-note ea-err">{error.message}</p>}
      {d && (
        <div className="sms-conv">
          <div className="sms-thread" role="log" aria-label="Messages">
            {d.messages.length === 0 && <p className="ea-note">No messages with this number yet.</p>}
            {d.messages.map((m) => {
              const dd = m.sentAt ? day(m.sentAt) : ''
              const head = dd !== lastDay ? <div className="sms-day">{dd}</div> : null
              lastDay = dd
              return (
                <div key={m.id}>
                  {head}
                  <div className={`sms-row ${m.direction === 'inbound' ? 'in' : 'out'}`}>
                    <button type="button" className={`sms-bubble${pick === m.id ? ' is-sel' : ''}${m.status === 'failed' ? ' is-failed' : ''}`} onClick={() => setPick(m.id)}>
                      <span className="sms-text">{m.body}</span>
                      <span className="sms-meta">
                        {m.sentAt ? new Date(m.sentAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ''}
                        {m.direction === 'outbound' && <em className={`sms-st st-${m.status}`}>{m.status === 'delivered' ? 'Delivered' : m.status === 'failed' ? 'Failed' : 'Sent'}</em>}
                      </span>
                      {m.status === 'failed' && m.error && <span className="sms-err">{m.error}</span>}
                    </button>
                  </div>
                </div>
              )
            })}
            <div ref={endRef} />
          </div>
          <aside className="sms-side">
            <section>
              <h4>Contact</h4>
              <p className="ea-d-name">{c.name || 'Unmatched contact'}</p>
              <p className="ea-d-sub">{phoneFmt(c.phone)}</p>
              {c.email && <p className="ea-d-sub">{c.email}</p>}
              {c.userId
                ? <button type="button" className="um-btn sm" onClick={() => nav(`/admin/users/${c.userId}`)}><Icon name="user" size={13} /> View buyer profile</button>
                : <p className="ea-d-sub">Not matched to a DealsOffMarket buyer{c.ghlContactId ? '. Name comes from GoHighLevel.' : '.'}</p>}
            </section>
            <section>
              <h4>Texting status</h4>
              {blocked && <div className="ea-fail"><strong>Opted out ({d.optedOut})</strong><p>No texts can be sent to this number.</p></div>}
              {d.eligibility
                ? (
                  <dl className="ea-dl">
                    <dt>Marketing</dt><dd>{d.eligibility.marketingConsent ? 'Opted in' : 'No consent'}</dd>
                    <dt>Campaigns</dt><dd>{d.eligibility.eligible ? 'Eligible' : d.eligibility.reasons.join(', ')}</dd>
                  </dl>
                ) : <p className="ea-d-sub">No buyer account, so marketing consent is unknown.</p>}
              <dl className="ea-dl">
                <dt>Messages</dt><dd>{d.summary.sent} sent · {d.summary.received} received{d.summary.failed ? ` · ${d.summary.failed} failed` : ''}</dd>
              </dl>
            </section>
            {sel && (
              <section>
                <h4>Delivery details</h4>
                <dl className="ea-dl">
                  <dt>Status</dt><dd><StatusPill status={sel.status} /></dd>
                  <dt>Campaign</dt><dd>{sel.campaign || 'N/A'}</dd>
                  <dt>From</dt><dd>{phoneFmt(sel.from)}</dd><dt>To</dt><dd>{phoneFmt(sel.to)}</dd>
                </dl>
                {sel.error && <div className="ea-fail"><strong>Failure reason</strong><p>{sel.error}</p></div>}
                {sel.direction === 'outbound' && (
                  <>
                    <button type="button" className="sms-fold" onClick={() => setShowTl((v) => !v)} aria-expanded={showTl}>
                      Timeline <Icon name={showTl ? 'chevD' : 'chevR'} size={13} />
                    </button>
                    {showTl && <Timeline m={sel} />}
                  </>
                )}
              </section>
            )}
          </aside>
        </div>
      )}
    </Modal>
  )
}
