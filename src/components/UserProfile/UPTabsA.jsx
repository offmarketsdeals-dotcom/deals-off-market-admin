import { useMemo, useState } from 'react'
import {
  useUserSummary,
  useUserActivity,
  useUserProperties,
  useUserSubscription,
} from '../../hooks/useAdminUserProfile'
import { UPIcon } from './UPIcons'
import { ago, fmtDate, fmtDateTime, money0, money2, LISTING_LABEL } from './upUtils'

const ACTIVITY_ICON = {
  login: ['monitor', 'green'],
  registered: ['userPlus', 'green'],
  property_created: ['home', 'gold'],
  property_updated: ['pencil', 'gold'],
  price_drop: ['pencil', 'gold'],
  property_sold: ['home', 'gold'],
  property_view: ['eye', 'green'],
  offer_click: ['handshake', 'gold'],
  offer_inquiry: ['handshake', 'gold'],
  showing_request: ['handshake', 'gold'],
  message: ['chat', 'green'],
  email: ['mail', 'green'],
  sms: ['phoneCall', 'green'],
  subscription_changed: ['card', 'green'],
}

const iconFor = (kind) => ACTIVITY_ICON[kind] || ['shield', 'green']

const Loading = ({ label = 'Loading…' }) => <div className="up-state">{label}</div>

const ErrorState = ({ error, onRetry }) => (
  <div className="up-state error">
    <span>{error?.message || 'Could not load this section.'}</span>
    {onRetry && <button type="button" className="up-link" onClick={onRetry}>Try again</button>}
  </div>
)

/* ───────────────────────── Overview ───────────────────────── */

export const OverviewTab = ({ user, act }) => {
  const { data, isLoading, error, refetch } = useUserSummary(user._id)
  const sum = data?.data
  const bb = sum?.buybox
  const paused = user.status === 'paused' || user.status === 'suspended'
  const showBuyBox = bb || ['Buyer', 'Investor'].includes(user.role)

  const quick = [
    paused
      ? { id: 'reactivate', label: 'Reactivate', icon: 'check', tone: 'green' }
      : { id: 'pause', label: 'Pause', icon: 'pause', tone: 'blue' },
    user.status === 'suspended' ? null : { id: 'suspend', label: 'Suspend', icon: 'ban', tone: 'red' },
    { id: 'email', label: 'Send Email', icon: 'mail', tone: 'green' },
    { id: 'upgrade', label: 'Upgrade', icon: 'crown', tone: 'gold' },
    { id: 'credit', label: 'Credit', icon: 'card', tone: 'blue' },
    { id: 'delete', label: 'Delete', icon: 'trash', tone: 'red', danger: true },
  ].filter(Boolean)

  return (
    <div className="up">
      <div className="up-two">
        <div className="up-card">
          <h3 className="up-h">Contact Info</h3>
          <div className="up-contact">
            <span className="up-ico green"><UPIcon name="mail" size={15} /></span>
            <span className="up-contact-v">{user.email || '—'}</span>
          </div>
          <div className="up-contact">
            <span className="up-ico gold"><UPIcon name="phoneCall" size={15} /></span>
            <span className="up-contact-v">{user.phone || 'Not available'}</span>
          </div>
        </div>
        <div className="up-card">
          <h3 className="up-h">Account Details</h3>
          <div className="up-kv"><span>Role:</span><b>{user.role || '—'}</b></div>
          <div className="up-kv"><span>Plan:</span><b>{user.subscription || '—'}</b></div>
          <div className="up-kv"><span>Member Since:</span><b>{fmtDate(user.registeredAt)}</b></div>
          <div className="up-kv"><span>Last Active:</span><b>{ago(user.lastActive)}</b></div>
          <div className="up-kv">
            <span>Verified:</span>
            <b className={user.verified ? 'ok' : ''}>
              {user.verified ? <>Yes <i className="up-tick"><UPIcon name="check" size={11} stroke={3} /></i></> : 'No'}
            </b>
          </div>
        </div>
      </div>

      {showBuyBox && (
        <div className="up-card up-bb-card">
          <span className="up-bb-ico"><UPIcon name="target" size={30} stroke={1.6} /></span>
          <div className="up-bb-main">
            <h3 className="up-h">Buy Box Status</h3>
            {bb ? (
              <>
                <span className="up-sub">{bb.complete ? 'Complete' : 'Incomplete'}</span>
                <div className="up-bar-row">
                  <div className="up-bar"><i style={{ width: `${bb.completion}%` }} /></div>
                  <b>{bb.completion}%</b>
                </div>
              </>
            ) : (
              <span className="up-sub">{isLoading ? 'Loading…' : 'No Buy Box created yet'}</span>
            )}
          </div>
          {bb && (
            <button type="button" className="up-btn gold-o" onClick={() => act('editBuyBox')}>
              Edit Buy Box
            </button>
          )}
        </div>
      )}

      <div className="up-card">
        <h3 className="up-h">Quick Actions</h3>
        <div className="up-quick">
          {quick.map((a) => (
            <button key={a.id} type="button" className={`up-qbtn${a.danger ? ' danger' : ''}`} onClick={() => act(a.id)}>
              <span className={`up-qico ${a.tone}`}><UPIcon name={a.icon} size={14} /></span>
              {a.label}
            </button>
          ))}
        </div>
      </div>

      <div className="up-card">
        <h3 className="up-h">Recent Activity</h3>
        {isLoading ? <Loading /> : error ? <ErrorState error={error} onRetry={refetch} /> : !sum?.recentActivity?.length ? (
          <div className="up-empty">No recorded activity for this user yet.</div>
        ) : (
          <ul className="up-recent">
            {sum.recentActivity.map((it, i) => {
              const [ico] = iconFor(it.kind)
              return (
                <li key={it.id}>
                  <i className={`up-rdot${i === 0 ? ' on' : ''}`} />
                  <span className="up-recent-ico"><UPIcon name={ico} size={17} /></span>
                  <div className="up-recent-t">
                    <b>{it.title}</b>
                    {it.subtitle ? <span>{it.subtitle}</span> : null}
                  </div>
                  <time>{ago(it.at)}</time>
                </li>
              )
            })}
          </ul>
        )}
        <button type="button" className="up-more-link" onClick={() => act('openActivity')}>
          View full activity
        </button>
      </div>
    </div>
  )
}

/* ───────────────────────── Activity ───────────────────────── */

const CATEGORIES = [
  ['all', 'All Activity'],
  ['login', 'Logins'],
  ['property', 'Properties'],
  ['view', 'Property views'],
  ['message', 'Messages'],
  ['offer', 'Offers'],
  ['subscription', 'Subscription'],
  ['account', 'Account'],
]
const RANGES = [
  ['', 'All time'],
  ['7', 'Last 7 days'],
  ['30', 'Last 30 days'],
  ['90', 'Last 90 days'],
]

export const ActivityTab = ({ user, go }) => {
  const [category, setCategory] = useState('all')
  const [days, setDays] = useState('')
  const [limit, setLimit] = useState(30)
  const { data, isLoading, isFetching, error, refetch } = useUserActivity(user._id, { category, days, limit })
  const items = data?.data?.items || []
  const total = data?.data?.total || 0

  return (
    <div className="up">
      <div className="up-card up-activity">
        <div className="up-head-row">
          <div>
            <h3 className="up-h xl">Activity</h3>
            <p className="up-desc">A timeline of this user's recent actions.</p>
          </div>
          <div className="up-filters">
            <label className="up-pill-select">
              <select value={category} onChange={(e) => { setCategory(e.target.value); setLimit(30) }} aria-label="Filter by type">
                {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <UPIcon name="chevDown" size={14} />
            </label>
            <label className="up-pill-select">
              <select value={days} onChange={(e) => { setDays(e.target.value); setLimit(30) }} aria-label="Filter by date">
                {RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <UPIcon name="chevDown" size={14} />
            </label>
          </div>
        </div>

        {isLoading ? <Loading /> : error ? <ErrorState error={error} onRetry={refetch} /> : !items.length ? (
          <div className="up-empty">
            {category === 'all' && !days ? 'No recorded activity for this user yet.' : 'No activity matches these filters.'}
          </div>
        ) : (
          <ol className="up-timeline">
            {items.map((it) => {
              const [ico, tone] = iconFor(it.kind)
              const clickable = it.property?._id
              return (
                <li key={it.id}>
                  <i className="up-tl-dot" />
                  <span className={`up-tl-ico ${tone}`}><UPIcon name={ico} size={18} /></span>
                  <div className="up-tl-body">
                    <b>{it.title}</b>
                    {it.subtitle ? <span>{it.subtitle}</span> : null}
                    {it.property?.image ? <small>{fmtDateTime(it.at)}</small> : null}
                    {clickable ? (
                      <button type="button" className="up-link sm" onClick={() => go.navigate(`/admin/properties/${it.property._id}/insights`)}>
                        View analytics
                      </button>
                    ) : null}
                  </div>
                  {it.property?.image ? (
                    <img className="up-tl-thumb" src={it.property.image} alt="" loading="lazy" />
                  ) : (
                    <time>{fmtDateTime(it.at)}</time>
                  )}
                </li>
              )
            })}
          </ol>
        )}

        {total > items.length && (
          <button type="button" className="up-btn outline wide" disabled={isFetching} onClick={() => setLimit((n) => n + 30)}>
            {isFetching ? 'Loading…' : `Show more (${total - items.length} more)`}
          </button>
        )}
      </div>
    </div>
  )
}

/* ───────────────────────── Properties ───────────────────────── */

const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`

const PropRow = ({ p, go, grid }) => {
  const label = LISTING_LABEL[p.listingStatus] || p.listingStatus
  const specs = [p.propertyType, p.beds != null ? `${p.beds} Beds / ${p.baths ?? '—'} Baths` : null, p.area ? `${Number(p.area).toLocaleString('en-US')} sqft` : null].filter(Boolean).join(' • ')
  return (
    <li className={`up-prop${grid ? ' grid' : ''}`}>
      <button type="button" className="up-prop-img" onClick={() => go.navigate(`/admin/properties/${p._id}/insights`)} aria-label={`Open analytics for ${p.address}`}>
        {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span><UPIcon name="home" size={22} /></span>}
      </button>
      <div className="up-prop-main">
        <span className={`up-tag ${p.listingStatus}`}>{label} · Off-Market</span>
        <button type="button" className="up-prop-addr" onClick={() => go.navigate(`/admin/properties/${p._id}/insights`)}>{p.address}</button>
        {specs ? <span className="up-prop-specs">{specs}</span> : null}
        <div className="up-prop-stats">
          <span><UPIcon name="eye" size={14} /><b>{p.views.toLocaleString('en-US')}</b> Views</span>
          <span><UPIcon name="mail" size={14} /><b>{p.inquiries}</b> Inquiries</span>
          <span><UPIcon name="handshake" size={14} /><b>{p.offers}</b> {p.offers === 1 ? 'Offer' : 'Offers'}</span>
        </div>
        <div className="up-prop-links">
          <button type="button" onClick={() => go.navigate(`/admin/properties/${p._id}/insights`)}>View Property</button>
          <i>{'•'}</i>
          <button type="button" onClick={() => go.navigate(`/admin/properties?highlight=${p._id}`)}>Edit Details</button>
        </div>
      </div>
      <div className="up-prop-side">
        <b>{money0(p.price)}</b>
        <span>{fmtDate(p.createdAt)}</span>
      </div>
    </li>
  )
}

const FILTERS = [
  ['all', 'All'],
  ['active', 'Active'],
  ['pending', 'Pending'],
  ['sold', 'Sold'],
  ['inactive', 'Inactive'],
]

export const PropertiesTab = ({ user, go, act }) => {
  const { data, isLoading, error, refetch } = useUserProperties(user._id)
  const [filter, setFilter] = useState('all')
  const [grid, setGrid] = useState(false)
  const d = data?.data
  const counts = d?.counts
  const listings = d?.listings || []
  const shown = useMemo(() => (filter === 'all' ? listings : listings.filter((l) => l.listingStatus === filter)), [listings, filter])
  const bb = d?.buybox
  const saved = d?.savedProperties || []

  const exportCsv = () => {
    const rows = [
      ['Address', 'Status', 'Price', 'Beds', 'Baths', 'Sqft', 'Views', 'Inquiries', 'Offers', 'Listed'],
      ...listings.map((l) => [l.address, LISTING_LABEL[l.listingStatus], l.price, l.beds, l.baths, l.area, l.views, l.inquiries, l.offers, fmtDate(l.createdAt)]),
    ]
    const blob = new Blob([rows.map((r) => r.map(csvEscape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `properties-${(user.name || 'user').replace(/\s+/g, '-').toLowerCase()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    go.showToast(`Exported ${listings.length} propert${listings.length === 1 ? 'y' : 'ies'}`)
  }

  if (isLoading) return <div className="up"><Loading /></div>
  if (error) return <div className="up"><ErrorState error={error} onRetry={refetch} /></div>

  const stat = (label, n) => (
    <div className="up-stat">
      <span>{label}</span>
      <b>{n}</b>
      <div className="up-bar thin"><i style={{ width: counts.total ? `${Math.round((n / counts.total) * 100)}%` : '0%' }} /></div>
    </div>
  )

  return (
    <div className="up">
      <div className="up-card">
        <h3 className="up-h">Listing Status Summary</h3>
        <div className="up-stats">
          {stat('Total Properties', counts.total)}
          {stat('Active Listings', counts.active)}
          {stat('Pending', counts.pending)}
          {stat('Under Contract', counts.under_contract)}
        </div>
      </div>

      {bb && (
        <>
          <h3 className="up-section">Buy Box &amp; Acquisition Criteria</h3>
          <div className="up-card">
            <div className="up-bb-top">
              <b>Buy Box Status</b>
              <b>{bb.complete ? 'Complete' : 'Incomplete'} ({bb.completion}% Criteria Met)</b>
            </div>
            <div className="up-bar"><i style={{ width: `${bb.completion}%` }} /></div>
            {bb.summary ? <p className="up-bb-sum">{bb.summary}</p> : null}
            <div className="up-bb-actions">
              <button type="button" className="up-btn gold wide" onClick={() => act('editBuyBox')}>
                <UPIcon name="plus" size={14} stroke={2.4} /> Edit Buy Box Criteria
              </button>
              <button type="button" className="up-btn ghost wide" onClick={() => act('matchAlert')} disabled={d.dealAlertsEnabled}>
                <UPIcon name="bell" size={15} /> {d.dealAlertsEnabled ? 'Match Alerts On' : 'Create Match Alert'}
              </button>
            </div>
          </div>
        </>
      )}

      <div className="up-card">
        <div className="up-head-row tight">
          <h3 className="up-h">Properties ({counts.total})</h3>
          <div className="up-view-toggle" role="group" aria-label="Layout">
            <button type="button" className={!grid ? 'on' : ''} onClick={() => setGrid(false)} aria-label="List view"><UPIcon name="list" size={15} /></button>
            <button type="button" className={grid ? 'on' : ''} onClick={() => setGrid(true)} aria-label="Grid view"><UPIcon name="grid" size={15} /></button>
          </div>
        </div>
        <div className="up-chips">
          {FILTERS.map(([k, l]) => {
            const n = k === 'all' ? counts.total : counts[k]
            return (
              <button key={k} type="button" className={`up-chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>
                {l} ({n})
              </button>
            )
          })}
        </div>
        {!listings.length ? (
          <div className="up-empty">This user has not listed any properties.</div>
        ) : !shown.length ? (
          <div className="up-empty">No {LISTING_LABEL[filter]?.toLowerCase()} properties.</div>
        ) : (
          <ul className={`up-props${grid ? ' grid' : ''}`}>
            {shown.map((p) => <PropRow key={p._id} p={p} go={go} grid={grid} />)}
          </ul>
        )}
      </div>

      {saved.length > 0 && (
        <div className="up-card">
          <h3 className="up-h">Saved Properties ({saved.length})</h3>
          <ul className="up-props">
            {saved.map((p) => (
              <li key={p._id} className="up-prop">
                <button type="button" className="up-prop-img" onClick={() => go.navigate(`/admin/properties/${p._id}/insights`)}>
                  {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span><UPIcon name="home" size={22} /></span>}
                </button>
                <div className="up-prop-main">
                  <span className={`up-tag ${p.listingStatus}`}>{LISTING_LABEL[p.listingStatus]}</span>
                  <button type="button" className="up-prop-addr" onClick={() => go.navigate(`/admin/properties/${p._id}/insights`)}>{p.address}</button>
                  <span className="up-prop-specs">Saved {fmtDate(p.savedAt)}</span>
                </div>
                <div className="up-prop-side"><b>{money0(p.price)}</b></div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="up-card">
        <h3 className="up-h">Property Actions</h3>
        <div className="up-actions3">
          <button type="button" className="up-btn outline" onClick={() => go.navigate(`/admin/properties`)}>
            <UPIcon name="external" size={14} /> Open Properties
          </button>
          <button type="button" className="up-btn outline" onClick={() => go.navigate('/admin/buyboxes')}>
            <UPIcon name="chart" size={14} /> View Match Report
          </button>
          <button type="button" className="up-btn outline" disabled={!listings.length} onClick={exportCsv}>
            <UPIcon name="download" size={14} /> Export Details
          </button>
        </div>
      </div>
    </div>
  )
}

/* ───────────────────────── Subscription ───────────────────────── */

export const SubscriptionTab = ({ user, go, act }) => {
  const { data, isLoading, error, refetch } = useUserSubscription(user._id)
  const [all, setAll] = useState(false)
  if (isLoading) return <div className="up"><Loading /></div>
  if (error) return <div className="up"><ErrorState error={error} onRetry={refetch} /></div>
  const d = data.data
  const plan = d.plan
  const rows = all ? d.billing : d.billing.slice(0, 4)
  const statusText = plan.cancelAtPeriodEnd ? 'Cancels at period end' : plan.live ? (plan.status === 'past_due' ? 'Past due' : 'Active') : plan.status === 'canceled' ? 'Canceled' : 'Free tier'

  return (
    <div className="up">
      <div className="up-card">
        <h3 className="up-h xl">Subscription</h3>
        <div className="up-plan">
          <div className="up-plan-l">
            <span className="up-plan-label">Current Plan</span>
            <div className="up-plan-row">
              <span className="up-crown"><UPIcon name="crown" size={24} stroke={1.7} /></span>
              <div>
                <b className="up-plan-name">{plan.name}</b>
                <span className="up-plan-desc">{plan.description}</span>
              </div>
            </div>
            <div className="up-plan-meta">
              <span>Status: <b>{statusText}</b></span>
              {plan.currentPeriodEnd ? <span>{plan.cancelAtPeriodEnd ? 'Ends' : 'Renews'}: <b>{fmtDate(plan.currentPeriodEnd)}</b></span> : null}
              <span>Deals this period: <b>{plan.dealsPostedThisPeriod}{plan.monthlyDealLimit != null ? ` / ${plan.monthlyDealLimit}` : ''}</b></span>
            </div>
          </div>
          <ul className="up-plan-r">
            {d.features.map((f) => (
              <li key={f.label} className={f.enabled ? '' : 'off'}>
                <UPIcon name={f.enabled ? 'checkCircle' : 'xCircle'} size={17} stroke={1.8} />
                {f.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="up-plan-actions">
          <button type="button" className="up-btn outline" onClick={() => act('upgrade')}>Change Plan</button>
          <button type="button" className="up-btn outline" onClick={() => act('coupon')}>Give Coupon</button>
          <button type="button" className="up-btn outline" onClick={() => act('credit')}>Grant Credit</button>
        </div>

        <div className="up-head-row tight bill">
          <h4 className="up-h2">Billing History</h4>
          {d.billing.length > 4 && (
            <button type="button" className="up-link" onClick={() => setAll((v) => !v)}>{all ? 'Show less' : 'View All'}</button>
          )}
        </div>
        {d.billingNote ? <div className="up-note-warn">{d.billingNote}</div> : null}
        {!d.billing.length ? (
          <div className="up-empty">{plan.hasBilling ? 'No invoices found for this customer.' : 'No billing history yet. This user has not made a payment.'}</div>
        ) : (
          <div className="up-table-wrap">
            <table className="up-table">
              <thead><tr><th>Date</th><th>Description</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{fmtDate(r.date)}</td>
                    <td>{r.url ? <a href={r.url} target="_blank" rel="noreferrer noopener">{r.description}</a> : r.description}</td>
                    <td><b>{money2(r.amount)}</b></td>
                    <td><span className={`up-status ${r.status.toLowerCase()}`}>{r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {d.planHistory.length > 0 && (
          <>
            <h4 className="up-h2 spaced">Plan Changes</h4>
            <ul className="up-hist">
              {d.planHistory.map((h) => (
                <li key={h.id}><span>{h.detail || 'Plan changed'}{h.by ? ` by ${h.by}` : ''}</span><time>{fmtDateTime(h.at)}</time></li>
              ))}
            </ul>
          </>
        )}
        <button type="button" className="up-more-link" onClick={() => go.navigate(`/admin/users/${user._id}?tab=financial`)}>
          Open full billing page
        </button>
      </div>
    </div>
  )
}
