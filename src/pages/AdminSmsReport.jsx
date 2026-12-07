import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Line, Doughnut } from 'react-chartjs-2'
import '../components/Charts/chartSetup'
import {
  useAdminControlCenter,
  useAdminUsers,
  useAdminProperties,
  useAdminSmsStats,
  useAdminSmsLogs,
  useSyncSmsFromGhl,
  useTestGhlConnection,
  useSendAdminSms,
} from '../hooks/useAdminQueries'
import AdminDrawer from '../components/Drawer/AdminDrawer'
import './AdminUsers.css'
import './AdminSmsReport.css'

const seed = (str) => String(str || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)

const CAMPAIGN_NAMES = [
  'Cleveland Cash Buyers Blast',
  'New Listing Alert — OH',
  'VIP Weekend Deals',
  'Buy Box Match Follow-up',
  'Price Drop Notification',
  'Showing Reminder',
]

const MSG_SNIPPETS = [
  'New off-market deal in your buy box. Reply YES to view.',
  'Price dropped on a matched property. Tap to open.',
  '3 new Cleveland listings match your criteria today.',
  'Your saved property just got an update. View now.',
  'Quick reminder: showing request received. Reply CONFIRM.',
  'VIP only: exclusive deal available for 24 hours.',
]

const MSG_TYPES = ['Alert', 'Follow-up', 'Promo', 'Reminder', 'Match']

const PAGE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'campaigns', label: 'Campaigns' },
  { id: 'recipients', label: 'Recipients' },
  { id: 'logs', label: 'SMS Logs' },
]

const CAMPAIGN_ACTIONS = [
  { id: 'report', label: 'View Campaign Report' },
  { id: 'recipients', label: 'View Recipients' },
  { id: 'logs', label: 'View SMS Logs' },
  { id: 'activity', label: 'View Activity Timeline' },
  { id: 'duplicate', label: 'Duplicate Campaign' },
  { id: 'edit', label: 'Edit Campaign' },
  { id: 'followup', label: 'Send Follow-Up' },
  { id: 'export', label: 'Export Campaign' },
  { id: 'delete', label: 'Delete Campaign', danger: true },
]

const LOG_ACTIONS = [
  { id: 'message', label: 'View Message' },
  { id: 'buyer', label: 'View Buyer' },
  { id: 'campaign', label: 'View Campaign' },
  { id: 'activity', label: 'View Activity' },
  { id: 'resend', label: 'Resend' },
  { id: 'copy', label: 'Copy Phone' },
  { id: 'note', label: 'Add Internal Note' },
]

const CAMPAIGN_DRAWER_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'funnel', label: 'Conversion Funnel' },
  { id: 'recipients', label: 'Recipients' },
  { id: 'activity', label: 'Activity Timeline' },
]

const BUYER_DRAWER_TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'activity', label: 'Activity' },
  { id: 'messages', label: 'Messages' },
  { id: 'notes', label: 'Notes' },
]

const timeAgo = (d) => {
  if (!d) return '—'
  const diff = Date.now() - new Date(d).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

const formatShort = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const formatDay = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : 0)

const fakePhone = (h) => `+1 (216) ${String(500 + (h % 400)).padStart(3, '0')}-${String(1000 + (h % 8000)).padStart(4, '0')}`

const Avatar = ({ user, size = 32, fallback }) => {
  const name = user?.name || user?.fullName || fallback || '?'
  if (user?.imgUrl || user?.profileImage) {
    return (
      <img
        className="smsa-av"
        src={user.imgUrl || user.profileImage}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span className="smsa-av fallback" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {String(name).charAt(0).toUpperCase()}
    </span>
  )
}

const Check = ({ on }) => (
  <span className={`smsa-check ${on ? 'on' : 'off'}`} aria-label={on ? 'Yes' : 'No'}>
    {on ? '✓' : '—'}
  </span>
)

const leadScoreFrom = (h, clicked, replied, viewed, saved, offer) => {
  let s = 28 + (h % 18)
  if (clicked) s += 12
  if (viewed) s += 14
  if (saved) s += 16
  if (replied) s += 18
  if (offer) s += 20
  return Math.min(99, s)
}

const AdminSmsReport = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const LOG_METRICS = new Set(['sent', 'delivered', 'failed', 'replies', 'clicks', 'optouts', 'rate'])
  const initialMetric = (() => {
    const m = searchParams.get('metric')
    if (m === 'credits') return 'credits'
    return LOG_METRICS.has(m) ? m : 'all'
  })()
  const [pageTab, setPageTab] = useState(
    initialMetric !== 'all' && initialMetric !== 'credits' ? 'logs' : 'overview'
  )
  const [range, setRange] = useState('30D')
  const [campaignFilter, setCampaignFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState(
    initialMetric === 'credits' ? 'all' : initialMetric
  )
  const [toast, setToast] = useState('')
  const [menuOpen, setMenuOpen] = useState(null)
  const [logDrawer, setLogDrawer] = useState(null)
  const [logDrawerTab, setLogDrawerTab] = useState('overview')
  const [campaignDrawer, setCampaignDrawer] = useState(null)
  const [campaignTab, setCampaignTab] = useState('overview')
  const [buyerDrawer, setBuyerDrawer] = useState(null)
  const [buyerTab, setBuyerTab] = useState('profile')
  const [editDraft, setEditDraft] = useState(null)
  const [logPage, setLogPage] = useState(1)
  const logPageSize = 8
  const [deletedIds, setDeletedIds] = useState(() => new Set())
  const [extraCampaigns, setExtraCampaigns] = useState([])
  const [notes, setNotes] = useState({})
  const [noteDraft, setNoteDraft] = useState('')
  const [suppressionOpen, setSuppressionOpen] = useState(false)
  const [manageSmsOpen, setManageSmsOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [buyCreditsOpen, setBuyCreditsOpen] = useState(false)
  const [creditBoost, setCreditBoost] = useState(0)
  const [createDraft, setCreateDraft] = useState({
    name: '',
    audience: 'Cash Buyers',
    type: 'Alert',
    message: 'New off-market deal in your buy box. Reply YES to view.',
    phone: '',
    email: '',
    sendNow: false,
  })
  const [ghlSettings, setGhlSettings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('smsa-ghl') || '{}')
    } catch {
      return {}
    }
  })
  const [suppressed, setSuppressed] = useState([
    { id: 's1', phone: '+1 (216) 555-0142', reason: 'Opt-out reply STOP', at: '2026-09-12' },
    { id: 's2', phone: '+1 (440) 555-0198', reason: 'Carrier blocked', at: '2026-09-18' },
    { id: 's3', phone: '+1 (330) 555-0111', reason: 'Manual suppress', at: '2026-09-22' },
  ])
  const [syncing, setSyncing] = useState(false)

  const seriesDays = range === '7D' ? 7 : range === '90D' ? 90 : 14
  const { data: ccData, refetch: refetchCc } = useAdminControlCenter()
  const { data: usersData } = useAdminUsers(1, 40)
  const { data: propsData } = useAdminProperties(1, 40)
  const { data: smsStatsRes, refetch: refetchSmsStats } = useAdminSmsStats(seriesDays)
  const { data: smsLogsRes, refetch: refetchSmsLogs } = useAdminSmsLogs(1, 200)
  const syncSmsMutation = useSyncSmsFromGhl()
  const testGhlMutation = useTestGhlConnection()
  const sendSmsMutation = useSendAdminSms()

  const smsStats = smsStatsRes?.data || {}
  const smsLive = {
    ...(ccData?.data?.sms || ccData?.sms || {}),
    ...smsStats,
  }
  const systemStatus = ccData?.data?.systemStatus || ccData?.systemStatus || []
  const ghlLive = systemStatus.find((s) => s.key === 'ghl' || s.key === 'sms')
  const ghlConnected = Boolean(
    ghlLive?.ok
    || smsStats.connected
    || smsStats.configured
    || smsStats.connection?.ok
    || ghlSettings.connected
  )
  const hasLiveLogs = Boolean(smsLive.hasLogs || (smsLogsRes?.data || []).length)
  const users = usersData?.data || []
  const properties = propsData?.data || []
  const liveLogRows = smsLogsRes?.data || []

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
  }

  useEffect(() => {
    if (!ghlSettings.autoSync || !ghlConnected) return undefined
    const t = window.setTimeout(() => {
      syncSmsMutation.mutateAsync({ maxPages: 3 }).catch(() => {})
    }, 800)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghlSettings.autoSync, ghlConnected])

  const creditsRemaining = (smsLive.remainingCredits ?? 18420) + creditBoost
  const creditsUsedMonth = smsLive.usedThisMonth != null
    ? Number(smsLive.usedThisMonth)
    : Math.max(0, (smsLive.creditBudget || 20000) - Number(smsLive.remainingCredits ?? 18420))
  const lowCredits = Number(creditsRemaining) < 2500

  const builtCampaigns = useMemo(() => {
    const live = Array.isArray(smsStats.campaigns) ? smsStats.campaigns : []
    if (hasLiveLogs && live.length) {
      return live.map((c) => ({
        ...c,
        date: c.date ? new Date(c.date) : new Date(),
        type: c.type || 'Alert',
        status: c.status || 'Sent',
        audience: c.audience || 'GHL Contacts',
        viewed: c.viewed || 0,
        saved: c.saved || 0,
        offers: c.offers || 0,
        closed: c.closed || 0,
        optOuts: c.optOuts || 0,
        clicks: c.clicks || 0,
        replies: c.replies || 0,
      }))
    }
    return CAMPAIGN_NAMES.map((name, i) => {
      const h = seed(name)
      const sent = 800 + (h % 2200) + i * 180
      const delivered = Math.round(sent * (0.955 + (h % 30) / 1000))
      const failed = sent - delivered
      const replies = Math.round(delivered * (0.015 + (h % 20) / 1000))
      const clicks = Math.round(delivered * (0.02 + (h % 25) / 1000))
      const optOuts = Math.round(delivered * (0.002 + (h % 8) / 10000))
      const viewed = Math.round(clicks * (0.58 + (h % 10) / 100))
      const saved = Math.round(viewed * (0.48 + (h % 8) / 100))
      const offers = Math.round(saved * (0.28 + (h % 6) / 100))
      const closed = Math.max(0, Math.round(offers * (0.22 + (h % 5) / 100)))
      const d = new Date()
      d.setDate(d.getDate() - (i * 2 + (h % 5)))
      return {
        id: `camp-${i}`,
        name,
        sent,
        delivered,
        deliveryRate: pct(delivered, sent),
        replies,
        clicks,
        optOuts,
        failed,
        viewed,
        saved,
        offers,
        closed,
        date: d,
        type: MSG_TYPES[i % MSG_TYPES.length],
        status: 'Sent',
        audience: ['VIP Buyers', 'Cash Buyers', 'All Buyers', 'Investors'][i % 4],
        message: MSG_SNIPPETS[i % MSG_SNIPPETS.length],
      }
    })
  }, [hasLiveLogs, smsStats.campaigns])

  const campaigns = useMemo(() => {
    const overrides = new Map(extraCampaigns.map((c) => [c.id, c]))
    const baseIds = new Set(builtCampaigns.map((c) => c.id))
    const base = builtCampaigns
      .filter((c) => !deletedIds.has(c.id))
      .map((c) => overrides.get(c.id) || c)
    const onlyExtras = extraCampaigns.filter((c) => !deletedIds.has(c.id) && !baseIds.has(c.id))
    return [...onlyExtras, ...base]
  }, [builtCampaigns, deletedIds, extraCampaigns])

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (campaignFilter !== 'all' && c.id !== campaignFilter) return false
      if (typeFilter !== 'all' && c.type !== typeFilter) return false
      return true
    })
  }, [campaigns, campaignFilter, typeFilter])

  const logs = useMemo(() => {
    if (hasLiveLogs && liveLogRows.length) {
      return liveLogRows.map((row) => {
        const sentAt = row.sentAt ? new Date(row.sentAt) : new Date()
        const statusRaw = String(row.status || 'unknown')
        const failed = ['failed', 'undelivered', 'rejected', 'error'].includes(statusRaw.toLowerCase())
        const delivered = Boolean(row.deliveredAt)
          || ['delivered', 'read', 'completed', 'connected'].includes(statusRaw.toLowerCase())
        const clicked = Boolean(row.clickedAt)
        const replied = Boolean(row.repliedAt) || row.direction === 'inbound'
        const phone = row.direction === 'inbound'
          ? (row.from || row.to || '—')
          : (row.to || row.from || '—')
        const displayName = row.user?.name
          || (row.direction === 'inbound' ? 'Inbound contact' : 'GHL contact')
        let status = 'Pending'
        if (failed) status = 'Failed'
        else if (replied && row.direction === 'inbound') status = 'Replied'
        else if (delivered) status = 'Delivered'
        else if (statusRaw) status = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1)
        const h = seed(row.ghlMessageId || row._id)
        return {
          id: row._id || row.ghlMessageId,
          ghlMessageId: row.ghlMessageId,
          ghlContactId: row.ghlContactId,
          user: row.user || { _id: row.ghlContactId, name: displayName, phone },
          phone,
          campaign: row.campaignName || row.campaignKey || 'GHL SMS',
          campaignId: row.campaignKey || 'ghl',
          message: row.body || '',
          property: '—',
          type: 'Alert',
          sentAt,
          deliveredAt: row.deliveredAt ? new Date(row.deliveredAt) : (delivered ? sentAt : null),
          clicked,
          replied,
          viewed: false,
          saved: false,
          offer: false,
          failed,
          status,
          date: sentAt,
          leadScore: leadScoreFrom(h, clicked, replied, false, false, false),
          buyerType: row.direction === 'inbound' ? 'Inbound' : 'GHL Contact',
          direction: row.direction,
          raw: row,
        }
      }).sort((a, b) => b.sentAt - a.sentAt)
    }

    const pool = users.length ? users : Array.from({ length: 16 }, (_, i) => ({
      _id: `u${i}`,
      name: ['John Doe', 'Jason Williams', 'Sarah Chen', 'Mike Torres', 'Ava Brooks', 'Chris Patel'][i % 6],
      phone: null,
      email: `buyer${i}@mail.com`,
    }))
    const propPool = properties.length ? properties : [{ title: '9601 Silk Ave, Cleveland, OH' }]

    return pool.slice(0, 24).map((u, i) => {
      const h = seed(String(u._id) + i)
      const camp = campaigns[h % Math.max(1, campaigns.length)] || builtCampaigns[0]
      const prop = propPool[h % propPool.length]
      const sentAt = new Date()
      sentAt.setHours(sentAt.getHours() - (i * 3 + (h % 8)))
      const delivered = h % 11 !== 0
      const clicked = delivered && h % 4 === 0
      const replied = delivered && h % 5 === 0
      const viewed = clicked && h % 3 !== 0
      const saved = viewed && h % 2 === 0
      const offer = saved && h % 7 === 0
      const failed = !delivered
      let status = 'Delivered'
      if (failed) status = 'Failed'
      else if (replied) status = 'Replied'
      else if (clicked) status = 'Clicked'
      const deliveredAt = delivered ? new Date(sentAt.getTime() + 40000) : null
      const leadScore = leadScoreFrom(h, clicked, replied, viewed, saved, offer)
      return {
        id: `log-${u._id}-${i}`,
        user: u,
        phone: u.phone || fakePhone(h),
        campaign: camp.name,
        campaignId: camp.id,
        message: MSG_SNIPPETS[h % MSG_SNIPPETS.length],
        property: prop?.title || [prop?.address, prop?.city].filter(Boolean).join(', ') || '—',
        type: camp.type,
        sentAt,
        deliveredAt,
        clicked,
        replied,
        viewed,
        saved,
        offer,
        failed,
        status,
        date: sentAt,
        leadScore,
        buyerType: ['Cash Buyer', 'Investor', 'VIP Buyer', 'First-Time Buyer'][h % 4],
      }
    }).sort((a, b) => b.sentAt - a.sentAt)
  }, [hasLiveLogs, liveLogRows, users, properties, campaigns, builtCampaigns])

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (campaignFilter !== 'all' && l.campaignId !== campaignFilter) return false
      if (typeFilter !== 'all' && l.type !== typeFilter) return false
      if (statusFilter === 'sent') {
        return l.direction !== 'inbound'
      }
      if (statusFilter === 'delivered' || statusFilter === 'rate') {
        return !l.failed && Boolean(l.deliveredAt || /delivered|read|completed|connected/i.test(String(l.status || '')))
      }
      if (statusFilter === 'failed') {
        return Boolean(l.failed || /failed|undelivered|rejected|error/i.test(String(l.status || '')))
      }
      if (statusFilter === 'replies') {
        return Boolean(l.replied || l.direction === 'inbound' || /replied/i.test(String(l.status || '')))
      }
      if (statusFilter === 'clicks') {
        return Boolean(l.clicked)
      }
      if (statusFilter === 'optouts') {
        return /opt.?out|stop|unsub/i.test(String(l.message || ''))
          || /opt.?out|stop/i.test(String(l.status || ''))
      }
      return true
    })
  }, [logs, campaignFilter, typeFilter, statusFilter])

  const openKpi = (kpi) => {
    if (kpi.action === 'credits') {
      setManageSmsOpen(true)
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.set('metric', 'credits')
        return next
      }, { replace: true })
      showToast('SMS credit balance & settings')
      return
    }
    if (kpi.action === 'optouts') {
      setStatusFilter('optouts')
      setPageTab('logs')
      setLogPage(1)
      setSuppressionOpen(true)
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.set('metric', 'optouts')
        return next
      }, { replace: true })
      showToast('Opt-outs & suppression list')
      return
    }
    if (!kpi.filter) return
    setStatusFilter(kpi.filter)
    setPageTab(kpi.filter === 'rate' ? 'overview' : 'logs')
    setLogPage(1)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('metric', kpi.filter)
      return next
    }, { replace: true })
    const labels = {
      sent: 'sent',
      delivered: 'delivered',
      failed: 'failed',
      replies: 'reply',
      clicks: 'link-click',
      rate: 'delivered (delivery rate)',
    }
    showToast(`Showing ${labels[kpi.filter] || kpi.filter} SMS logs`)
  }

  const clearStatusFilter = () => {
    setStatusFilter('all')
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('metric')
      return next
    }, { replace: true })
  }

  const logPages = Math.max(1, Math.ceil(filteredLogs.length / logPageSize) || 1)
  const logItems = filteredLogs.slice((logPage - 1) * logPageSize, logPage * logPageSize)

  const recipients = useMemo(() => {
    const map = new Map()
    filteredLogs.forEach((l) => {
      const key = String(l.user?._id || l.phone)
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          user: l.user,
          phone: l.phone,
          buyerType: l.buyerType,
          leadScore: l.leadScore,
          campaigns: new Set(),
          clicks: 0,
          replies: 0,
          viewed: 0,
          saved: 0,
          offers: 0,
          lastActivity: l.sentAt,
          logs: [],
        })
      }
      const row = map.get(key)
      row.campaigns.add(l.campaign)
      row.clicks += l.clicked ? 1 : 0
      row.replies += l.replied ? 1 : 0
      row.viewed += l.viewed ? 1 : 0
      row.saved += l.saved ? 1 : 0
      row.offers += l.offer ? 1 : 0
      row.leadScore = Math.max(row.leadScore, l.leadScore)
      if (new Date(l.sentAt) > new Date(row.lastActivity)) row.lastActivity = l.sentAt
      row.logs.push(l)
    })
    return [...map.values()]
      .map((r) => ({ ...r, campaignCount: r.campaigns.size, campaigns: [...r.campaigns] }))
      .sort((a, b) => b.leadScore - a.leadScore)
  }, [filteredLogs])

  const kpis = useMemo(() => {
    const live = hasLiveLogs
    const sent = live && smsLive.sent != null
      ? smsLive.sent
      : (filteredCampaigns.reduce((a, c) => a + c.sent, 0) || 12450)
    const delivered = live && smsLive.delivered != null
      ? smsLive.delivered
      : (filteredCampaigns.reduce((a, c) => a + c.delivered, 0) || 12180)
    const failed = live && smsLive.failed != null
      ? smsLive.failed
      : filteredCampaigns.reduce((a, c) => a + c.failed, 0) || 270
    const replies = live && smsLive.inbound != null
      ? smsLive.inbound
      : filteredCampaigns.reduce((a, c) => a + c.replies, 0) || 248
    const clicks = filteredCampaigns.reduce((a, c) => a + c.clicks, 0) || (live ? 0 : 312)
    const optOuts = smsLive.optOuts != null
      ? smsLive.optOuts
      : filteredCampaigns.reduce((a, c) => a + c.optOuts, 0) || (live ? 0 : 36)
    const deliveryRate = live && smsLive.deliveryRate != null
      ? smsLive.deliveryRate
      : pct(delivered, sent)
    return [
      { label: 'Total Sent', value: Number(sent).toLocaleString(), delta: live ? 'Live' : '+14.5%', up: true, tone: 'blue', filter: 'sent' },
      { label: 'Delivered', value: Number(delivered).toLocaleString(), delta: live ? 'Live' : '+13.8%', up: true, tone: 'green', filter: 'delivered' },
      { label: 'Delivery Rate', value: `${deliveryRate}%`, delta: live ? 'Live' : '+0.2%', up: true, tone: 'teal', filter: 'rate' },
      { label: 'Failed', value: Number(failed).toLocaleString(), delta: live ? 'Live' : '+5.2%', up: false, tone: 'red', filter: 'failed' },
      { label: 'Replies', value: Number(replies).toLocaleString(), delta: live ? 'Live' : '+12.4%', up: true, tone: 'purple', filter: 'replies' },
      { label: 'Link Clicks', value: Number(clicks).toLocaleString(), delta: live ? 'Live' : '+16.8%', up: true, tone: 'indigo', filter: 'clicks' },
      { label: 'Opt-Outs', value: Number(optOuts).toLocaleString(), delta: live ? 'Live' : '+8.4%', up: false, tone: 'orange', action: 'optouts' },
      { label: 'SMS Credits Used', value: Number(creditsUsedMonth).toLocaleString(), delta: live ? 'This month' : '+11.2%', up: true, tone: 'gold', action: 'credits' },
    ]
  }, [filteredCampaigns, smsLive, creditsUsedMonth, hasLiveLogs])

  const chartLabels = useMemo(() => {
    if (smsStats.series?.labels?.length) return smsStats.series.labels
    const n = range === '7D' ? 7 : range === '90D' ? 12 : 14
    const days = []
    for (let i = n - 1; i >= 0; i -= 1) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      days.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    }
    return days
  }, [range, smsStats.series])

  const perfSeries = useMemo(() => {
    if (smsStats.series?.sent) {
      return {
        sent: smsStats.series.sent,
        delivered: smsStats.series.delivered || [],
        failed: smsStats.series.failed || [],
        replies: smsStats.series.replies || [],
        clicks: smsStats.series.clicks || smsStats.series.sent.map(() => 0),
      }
    }
    const base = chartLabels.map((_, i) => 700 + ((i * 37) % 180))
    return {
      sent: base,
      delivered: base.map((v) => Math.round(v * 0.978)),
      failed: base.map((v) => Math.round(v * 0.022)),
      replies: base.map((v) => Math.round(v * 0.02)),
      clicks: base.map((v) => Math.round(v * 0.025)),
    }
  }, [chartLabels, smsStats.series])

  const funnel = useMemo(() => {
    const sent = filteredCampaigns.reduce((a, c) => a + c.sent, 0) || 12450
    const delivered = filteredCampaigns.reduce((a, c) => a + c.delivered, 0) || 12180
    const clicks = filteredCampaigns.reduce((a, c) => a + c.clicks, 0) || 312
    const replies = filteredCampaigns.reduce((a, c) => a + c.replies, 0) || 248
    const viewed = filteredCampaigns.reduce((a, c) => a + (c.viewed || 0), 0) || 186
    const saved = filteredCampaigns.reduce((a, c) => a + (c.saved || 0), 0) || 94
    const offers = filteredCampaigns.reduce((a, c) => a + (c.offers || 0), 0) || 28
    const closed = filteredCampaigns.reduce((a, c) => a + (c.closed || 0), 0) || 6
    const stages = [
      { label: 'Sent', value: sent },
      { label: 'Delivered', value: delivered },
      { label: 'Link Clicked', value: clicks },
      { label: 'Replied', value: replies },
      { label: 'Property Viewed', value: viewed },
      { label: 'Saved Property', value: saved },
      { label: 'Offers Submitted', value: offers },
      { label: 'Closed Deals', value: closed },
    ]
    return stages.map((s) => ({ ...s, pct: pct(s.value, sent) }))
  }, [filteredCampaigns])

  const campaignFunnel = (c) => {
    if (!c) return []
    const stages = [
      { label: 'Sent', value: c.sent },
      { label: 'Delivered', value: c.delivered },
      { label: 'Link Clicked', value: c.clicks },
      { label: 'Replied', value: c.replies },
      { label: 'Property Viewed', value: c.viewed || 0 },
      { label: 'Saved Property', value: c.saved || 0 },
      { label: 'Offers Submitted', value: c.offers || 0 },
      { label: 'Closed Deals', value: c.closed || 0 },
    ]
    return stages.map((s) => ({ ...s, pct: pct(s.value, c.sent || 1) }))
  }

  const deliverability = useMemo(() => {
    const rate = smsLive.deliveryRate ?? 98.2
    return {
      rate,
      label: rate >= 97 ? 'Excellent' : rate >= 92 ? 'Good' : 'Needs Attention',
      failedRate: pct(smsLive.failed ?? 270, 12450),
      invalid: 42,
      carrierErrors: smsLive.failed ?? 118,
      optOuts: smsLive.optOuts ?? 35,
      blocked: 27,
    }
  }, [smsLive])

  const insights = [
    { tone: 'green', title: 'Excellent Delivery', body: 'Delivery rate is above 97% across all campaigns this period.', action: 'View Insights' },
    { tone: 'blue', title: 'High Engagement', body: 'VIP Weekend Deals drove 2.4× more replies than average.', action: 'View Buyers' },
    { tone: 'orange', title: 'Opt-Outs Increased', body: 'Opt-outs rose 8.4%. Review promo frequency for Cash Buyers.', action: 'Open Suppression' },
  ]

  const topBuyers = useMemo(() => recipients.slice(0, 8), [recipients])

  const openCampaignDrawer = (campaign, tab = 'overview') => {
    const live = campaigns.find((c) => c.id === campaign.id) || campaign
    setCampaignDrawer(live)
    setCampaignTab(tab)
    setEditDraft(null)
    setLogDrawer(null)
    setBuyerDrawer(null)
  }

  const openBuyerDrawer = (buyerOrLog, tab = 'profile') => {
    const buyer = buyerOrLog.user
      ? {
          ...buyerOrLog,
          user: buyerOrLog.user,
          phone: buyerOrLog.phone,
          leadScore: buyerOrLog.leadScore,
          buyerType: buyerOrLog.buyerType,
          logs: buyerOrLog.logs || [buyerOrLog],
        }
      : buyerOrLog
    setBuyerDrawer(buyer)
    setBuyerTab(tab)
    setCampaignDrawer(null)
    setLogDrawer(null)
  }

  const exportCampaignCsv = (campaign) => {
    const campLogs = logs.filter((l) => l.campaignId === campaign.id)
    const rows = [
      ['Campaign', 'Type', 'Audience', 'Sent', 'Delivered', 'Delivery Rate', 'Replies', 'Clicks', 'Opt-Outs', 'Closed Deals'].join(','),
      [
        `"${campaign.name.replace(/"/g, '""')}"`,
        campaign.type,
        campaign.audience,
        campaign.sent,
        campaign.delivered,
        `${campaign.deliveryRate}%`,
        campaign.replies,
        campaign.clicks,
        campaign.optOuts,
        campaign.closed || 0,
      ].join(','),
      '',
      ['Buyer', 'Phone', 'Status', 'Clicked', 'Replied', 'Sent At'].join(','),
      ...campLogs.map((l) => [
        `"${(l.user?.name || '').replace(/"/g, '""')}"`,
        l.phone,
        l.status,
        l.clicked ? 'Yes' : 'No',
        l.replied ? 'Yes' : 'No',
        formatShort(l.sentAt),
      ].join(',')),
    ].join('\n')
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sms-campaign-${campaign.name.slice(0, 28).replace(/\W+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCampaignAction = (actionId, campaign) => {
    setMenuOpen(null)
    switch (actionId) {
      case 'report':
        openCampaignDrawer(campaign, 'overview')
        break
      case 'recipients':
        openCampaignDrawer(campaign, 'recipients')
        setCampaignFilter(campaign.id)
        setPageTab('recipients')
        break
      case 'logs':
        setCampaignFilter(campaign.id)
        setPageTab('logs')
        setLogPage(1)
        showToast(`Showing SMS logs for ${campaign.name}`)
        break
      case 'activity':
        openCampaignDrawer(campaign, 'activity')
        break
      case 'duplicate': {
        const copy = {
          ...campaign,
          id: `${campaign.id}-copy-${Date.now()}`,
          name: `${campaign.name} (Copy)`,
          status: 'Draft',
          date: new Date(),
        }
        setExtraCampaigns((prev) => [copy, ...prev])
        showToast('Campaign duplicated')
        break
      }
      case 'edit':
        openCampaignDrawer(campaign, 'overview')
        setEditDraft({
          name: campaign.name,
          type: campaign.type,
          audience: campaign.audience,
          message: campaign.message,
          status: campaign.status,
        })
        break
      case 'followup':
        showToast(`Follow-up queued for non-clickers in “${campaign.name}”`)
        break
      case 'export':
        exportCampaignCsv(campaign)
        showToast('Campaign exported')
        break
      case 'delete':
        if (window.confirm(`Delete SMS campaign “${campaign.name}”?`)) {
          setDeletedIds((prev) => new Set([...prev, campaign.id]))
          if (campaignDrawer?.id === campaign.id) setCampaignDrawer(null)
          showToast('Campaign deleted')
        }
        break
      default:
        break
    }
  }

  const saveCampaignEdit = () => {
    if (!campaignDrawer || !editDraft) return
    const patch = {
      name: editDraft.name.trim() || campaignDrawer.name,
      type: editDraft.type,
      audience: editDraft.audience,
      message: editDraft.message,
      status: editDraft.status,
    }
    setExtraCampaigns((prev) => {
      const exists = prev.some((c) => c.id === campaignDrawer.id)
      if (exists) return prev.map((c) => (c.id === campaignDrawer.id ? { ...c, ...patch } : c))
      return [{ ...campaignDrawer, ...patch }, ...prev]
    })
    setCampaignDrawer({ ...campaignDrawer, ...patch })
    setEditDraft(null)
    showToast('Campaign updated')
  }

  const handleLogAction = (actionId, log) => {
    setMenuOpen(null)
    switch (actionId) {
      case 'message':
        setLogDrawer(log)
        setLogDrawerTab('message')
        setCampaignDrawer(null)
        setBuyerDrawer(null)
        break
      case 'buyer':
        openBuyerDrawer(log, 'profile')
        break
      case 'campaign': {
        const camp = campaigns.find((c) => c.id === log.campaignId)
        if (camp) openCampaignDrawer(camp, 'overview')
        else showToast('Campaign not found')
        break
      }
      case 'activity':
        openBuyerDrawer(log, 'activity')
        break
      case 'resend':
        if (!ghlConnected) {
          showToast('Connect GoHighLevel before resending')
          break
        }
        sendSmsMutation.mutateAsync({
          contactId: log.ghlContactId || undefined,
          phone: log.phone,
          email: log.user?.email,
          name: log.user?.name,
          message: log.message || 'Follow-up from Deals Off Market.',
          fromNumber: ghlSettings.fromNumber || undefined,
          campaignKey: log.campaignId,
          campaignName: `${log.campaign} (Resend)`,
        }).then(() => {
          showToast(`SMS resent to ${log.phone}`)
          refetchSmsLogs()
          refetchSmsStats()
        }).catch((err) => showToast(err.message || 'Resend failed'))
        break
      case 'copy':
        navigator.clipboard?.writeText(log.phone)
        showToast('Phone copied')
        break
      case 'note': {
        const note = window.prompt('Internal note for this SMS / buyer', notes[log.id] || '')
        if (note != null) {
          setNotes((prev) => ({ ...prev, [log.id]: note }))
          showToast('Internal note saved')
        }
        break
      }
      default:
        break
    }
  }

  const saveBuyerNote = () => {
    if (!buyerDrawer || !noteDraft.trim()) return
    const key = buyerDrawer.id || buyerDrawer.phone
    setNotes((prev) => ({
      ...prev,
      [key]: [...(Array.isArray(prev[key]) ? prev[key] : prev[key] ? [prev[key]] : []), {
        text: noteDraft.trim(),
        at: new Date().toISOString(),
      }],
    }))
    setNoteDraft('')
    showToast('Note saved')
  }

  const logDrawerIdx = logDrawer ? filteredLogs.findIndex((l) => l.id === logDrawer.id) : -1
  const onLogPrev = logDrawerIdx > 0
    ? () => { setLogDrawer(filteredLogs[logDrawerIdx - 1]); setLogDrawerTab('overview') }
    : null
  const onLogNext = logDrawerIdx >= 0 && logDrawerIdx < filteredLogs.length - 1
    ? () => { setLogDrawer(filteredLogs[logDrawerIdx + 1]); setLogDrawerTab('overview') }
    : null

  const campaignDrawerIdx = campaignDrawer
    ? filteredCampaigns.findIndex((c) => c.id === campaignDrawer.id)
    : -1

  const buyerTimeline = (buyer) => {
    const base = buyer.logs?.[0] || buyer
    const t0 = new Date(base.sentAt || Date.now()).getTime()
    const steps = [
      { label: 'SMS sent', at: new Date(t0), show: true },
      { label: 'Delivered', at: new Date(t0 + 40000), show: Boolean(base.deliveredAt || !base.failed) },
      { label: 'Link clicked', at: new Date(t0 + 12 * 60000), show: Boolean(base.clicked || buyer.clicks > 0) },
      { label: 'Property viewed', at: new Date(t0 + 18 * 60000), show: Boolean(base.viewed || buyer.viewed > 0) },
      { label: 'Saved property', at: new Date(t0 + 26 * 60000), show: Boolean(base.saved || buyer.saved > 0) },
      { label: 'Buyer replied', at: new Date(t0 + 40 * 60000), show: Boolean(base.replied || buyer.replies > 0) },
      { label: 'Offer submitted', at: new Date(t0 + 90 * 60000), show: Boolean(base.offer || buyer.offers > 0) },
    ]
    return steps.filter((s) => s.show)
  }

  const showOverview = pageTab === 'overview'
  const showCampaigns = pageTab === 'overview' || pageTab === 'campaigns'
  const showRecipients = pageTab === 'recipients' || pageTab === 'overview'
  const showLogs = pageTab === 'logs' || pageTab === 'overview'

  return (
    <div className="smsa" onClick={() => setMenuOpen(null)}>
      <header className="smsa-head">
        <div>
          <nav className="smsa-crumb">
            <button type="button" onClick={() => navigate('/admin')}>Dashboard</button>
            <span>/</span>
            <em>SMS Analytics</em>
          </nav>
          <h1>SMS Analytics</h1>
          <p>Track SMS campaign performance and buyer engagement.</p>
        </div>
        <div className="smsa-head-actions">
          <div className={`smsa-credits${lowCredits ? ' low' : ''}`}>
            <div className="smsa-credits-copy">
              <span>SMS Credits: <strong>{Number(creditsRemaining).toLocaleString()}</strong> remaining</span>
              <em>Used this month: {Number(creditsUsedMonth).toLocaleString()}</em>
              {lowCredits && <strong className="smsa-low-warn">Low credits — top up soon</strong>}
            </div>
            <button type="button" className="um-btn sm" onClick={() => setBuyCreditsOpen(true)}>Buy Credits</button>
            <button type="button" className="um-btn sm" onClick={() => setManageSmsOpen(true)}>Manage SMS</button>
          </div>
          <button
            type="button"
            className="um-btn sm"
            onClick={() => {
              if (!filteredCampaigns[0]) return showToast('No campaigns to export')
              exportCampaignCsv(filteredCampaigns[0])
              showToast('Export started')
            }}
          >
            Export
          </button>
          <button
            type="button"
            className="um-btn primary sm"
            onClick={() => {
              setCreateDraft({
                name: '',
                audience: 'Cash Buyers',
                type: 'Alert',
                message: 'New off-market deal in your buy box. Reply YES to view.',
                phone: '',
                email: '',
                sendNow: false,
              })
              setCreateOpen(true)
            }}
          >
            Create SMS Campaign
          </button>
        </div>
      </header>

      <div className="smsa-page-tabs" role="tablist">
        {PAGE_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={pageTab === t.id}
            className={pageTab === t.id ? 'active' : ''}
            onClick={() => setPageTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="smsa-filters">
        <span className="smsa-daterange">{hasLiveLogs ? 'Live GHL data' : 'Demo data'} · {range}</span>
        <select className="um-select sm" value={campaignFilter} onChange={(e) => { setCampaignFilter(e.target.value); setLogPage(1) }}>
          <option value="all">All Campaigns</option>
          {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="um-select sm" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setLogPage(1) }}>
          <option value="all">All Message Types</option>
          {MSG_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select
          className="um-select sm"
          value={statusFilter}
          onChange={(e) => {
            const v = e.target.value
            setLogPage(1)
            if (v === 'all') {
              clearStatusFilter()
              return
            }
            setStatusFilter(v)
            setPageTab('logs')
            setSearchParams((prev) => {
              const next = new URLSearchParams(prev)
              next.set('metric', v)
              return next
            }, { replace: true })
          }}
        >
          <option value="all">All Statuses</option>
          <option value="sent">Sent</option>
          <option value="delivered">Delivered</option>
          <option value="failed">Failed</option>
          <option value="replies">Replies</option>
          <option value="clicks">Link Clicks</option>
          <option value="optouts">Opt-Outs</option>
          <option value="rate">Delivery Rate</option>
        </select>
        {statusFilter !== 'all' && (
          <button type="button" className="um-btn sm" onClick={clearStatusFilter}>
            Clear status
          </button>
        )}
        <button type="button" className="um-btn sm" onClick={() => setSuppressionOpen(true)}>View Suppression List</button>
        <button
          type="button"
          className="um-btn sm"
          disabled={syncing || syncSmsMutation.isPending}
          onClick={async () => {
            setSyncing(true)
            try {
              const res = await syncSmsMutation.mutateAsync({ maxPages: 5 })
              const n = res?.data?.upserted ?? 0
              showToast(`Synced ${n} SMS messages from GoHighLevel`)
              await Promise.all([refetchSmsLogs(), refetchSmsStats(), refetchCc()])
            } catch (err) {
              showToast(err.message || 'GHL sync failed')
            } finally {
              setSyncing(false)
            }
          }}
        >
          {syncing || syncSmsMutation.isPending ? 'Syncing…' : 'Sync from GHL'}
        </button>
        {smsLive.lastSyncedAt && (
          <em className="smsa-daterange">Last sync {timeAgo(smsLive.lastSyncedAt)}</em>
        )}
      </div>

      {showOverview && (
        <div className="smsa-kpis">
          {kpis.map((k) => {
            const clickable = Boolean(k.filter || k.action)
            const active = (k.filter && statusFilter === k.filter)
              || (k.action === 'optouts' && statusFilter === 'optouts')
              || (k.action === 'credits' && searchParams.get('metric') === 'credits')
            return (
              <button
                key={k.label}
                type="button"
                className={`smsa-kpi t-${k.tone} clickable${active ? ' active' : ''}`}
                onClick={() => openKpi(k)}
                title={`View ${k.label.toLowerCase()}`}
              >
                <em>{k.label}</em>
                <strong>{k.value}</strong>
                <span className={k.up ? 'up' : 'down'}>{k.delta}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="smsa-layout">
        <div className="smsa-main">
          {showOverview && (
            <section className="smsa-panel">
              <div className="smsa-panel-head">
                <h3>SMS Performance Over Time</h3>
                <div className="smsa-range">
                  {['7D', '30D', '90D', 'Custom'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={range === r ? 'active' : ''}
                      onClick={() => (r === 'Custom' ? showToast('Custom range picker') : setRange(r))}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="smsa-chart-h">
                <Line
                  data={{
                    labels: chartLabels,
                    datasets: [
                      { label: 'Sent', data: perfSeries.sent, borderColor: '#2563EB', tension: 0.35, pointRadius: 2, fill: false },
                      { label: 'Delivered', data: perfSeries.delivered, borderColor: '#16A34A', tension: 0.35, pointRadius: 2, fill: false },
                      { label: 'Failed', data: perfSeries.failed, borderColor: '#DC2626', tension: 0.35, pointRadius: 2, fill: false },
                      { label: 'Replies', data: perfSeries.replies, borderColor: '#7C3AED', tension: 0.35, pointRadius: 2, fill: false },
                      { label: 'Link Clicks', data: perfSeries.clicks, borderColor: '#B68A37', tension: 0.35, pointRadius: 2, fill: false },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } },
                    scales: {
                      x: { grid: { display: false }, ticks: { font: { size: 9 } } },
                      y: { grid: { color: '#F3F4F6' }, ticks: { font: { size: 9 } }, beginAtZero: true },
                    },
                  }}
                />
              </div>
            </section>
          )}

          {showCampaigns && (
            <section className="smsa-panel">
              <div className="smsa-panel-head">
                <h3>Campaign Performance <em>({filteredCampaigns.length})</em></h3>
              </div>
              <div className="smsa-table-wrap">
                <table className="smsa-table">
                  <thead>
                    <tr>
                      <th>Campaign Name</th>
                      <th>Sent</th>
                      <th>Delivered</th>
                      <th>Delivery Rate</th>
                      <th>Replies</th>
                      <th>Link Clicks</th>
                      <th>Opt-Outs</th>
                      <th>Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCampaigns.map((c) => (
                      <tr key={c.id} onClick={() => openCampaignDrawer(c, 'overview')}>
                        <td>
                          <strong className="smsa-camp-name">{c.name}</strong>
                          <em className="smsa-camp-type">{c.type} · {c.status}</em>
                        </td>
                        <td>{c.sent.toLocaleString()}</td>
                        <td>{c.delivered.toLocaleString()}</td>
                        <td>{c.deliveryRate}%</td>
                        <td>{c.replies}</td>
                        <td>{c.clicks}</td>
                        <td>{c.optOuts}</td>
                        <td className="smsa-date">{formatDay(c.date)}</td>
                        <td className="smsa-actions" onClick={(e) => e.stopPropagation()}>
                          <div className="um-actions-wrap">
                            <button
                              type="button"
                              className={`um-more${menuOpen === `camp:${c.id}` ? ' open' : ''}`}
                              aria-label="Actions"
                              onClick={() => setMenuOpen(menuOpen === `camp:${c.id}` ? null : `camp:${c.id}`)}
                            >
                              ⋮
                            </button>
                            {menuOpen === `camp:${c.id}` && (
                              <div className="um-menu" onClick={(e) => e.stopPropagation()}>
                                {CAMPAIGN_ACTIONS.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    className={item.danger ? 'danger' : ''}
                                    onClick={() => handleCampaignAction(item.id, c)}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {showRecipients && pageTab !== 'overview' && (
            <section className="smsa-panel">
              <div className="smsa-panel-head">
                <h3>Recipients / Buyer Intelligence <em>({recipients.length})</em></h3>
              </div>
              <div className="smsa-table-wrap">
                <table className="smsa-table recipients">
                  <thead>
                    <tr>
                      <th>Buyer</th>
                      <th>Phone</th>
                      <th>Type</th>
                      <th>Lead Score</th>
                      <th>Campaigns</th>
                      <th>Clicks</th>
                      <th>Replies</th>
                      <th>Views</th>
                      <th>Saves</th>
                      <th>Offers</th>
                      <th>Last Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recipients.map((r) => (
                      <tr key={r.id} onClick={() => openBuyerDrawer(r, 'profile')}>
                        <td>
                          <div className="smsa-buyer">
                            <Avatar user={r.user} size={28} />
                            <strong>{r.user?.name || r.user?.fullName || 'Buyer'}</strong>
                          </div>
                        </td>
                        <td className="nowrap">{r.phone}</td>
                        <td><span className="smsa-chip">{r.buyerType}</span></td>
                        <td><span className="smsa-score">{r.leadScore}</span></td>
                        <td>{r.campaignCount}</td>
                        <td>{r.clicks}</td>
                        <td>{r.replies}</td>
                        <td>{r.viewed}</td>
                        <td>{r.saved}</td>
                        <td>{r.offers}</td>
                        <td>{timeAgo(r.lastActivity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {showLogs && (
            <section className="smsa-panel">
              <div className="smsa-panel-head">
                <h3>Recent SMS Logs</h3>
                {pageTab !== 'logs' && (
                  <button type="button" className="smsa-link" onClick={() => setPageTab('logs')}>
                    View All SMS Logs
                  </button>
                )}
              </div>
              <div className="smsa-table-wrap">
                <table className={`smsa-table logs${pageTab === 'logs' ? ' logs-full' : ' logs-compact'}`}>
                  <thead>
                    <tr>
                      <th>Buyer</th>
                      {pageTab === 'logs' && <th>Phone</th>}
                      <th>Campaign</th>
                      <th>Message</th>
                      <th>Status</th>
                      <th>Sent</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(pageTab === 'logs' ? logItems : logItems.slice(0, 8)).map((l) => (
                      <tr
                        key={l.id}
                        onClick={() => {
                          setLogDrawer(l)
                          setLogDrawerTab('overview')
                          setCampaignDrawer(null)
                          setBuyerDrawer(null)
                        }}
                      >
                        <td>
                          <div className="smsa-buyer">
                            <Avatar user={l.user} size={30} />
                            <div className="smsa-buyer-meta">
                              <strong>{l.user?.name || l.user?.fullName || 'Buyer'}</strong>
                              {pageTab !== 'logs' && <em>{l.phone}</em>}
                            </div>
                          </div>
                        </td>
                        {pageTab === 'logs' && <td className="nowrap">{l.phone}</td>}
                        <td>
                          <button
                            type="button"
                            className="smsa-chip smsa-chip-btn"
                            onClick={(e) => {
                              e.stopPropagation()
                              const camp = campaigns.find((c) => c.id === l.campaignId)
                              if (camp) openCampaignDrawer(camp, 'overview')
                            }}
                          >
                            {l.campaign}
                          </button>
                        </td>
                        <td><span className="smsa-trunc" title={l.message}>{l.message}</span></td>
                        <td>
                          <span className={`smsa-status ${l.status.toLowerCase()}`}>{l.status}</span>
                        </td>
                        <td className="nowrap">{formatShort(l.sentAt)}</td>
                        <td className="smsa-actions" onClick={(e) => e.stopPropagation()}>
                          <div className="um-actions-wrap">
                            <button
                              type="button"
                              className={`um-more${menuOpen === `log:${l.id}` ? ' open' : ''}`}
                              aria-label="Actions"
                              onClick={() => setMenuOpen(menuOpen === `log:${l.id}` ? null : `log:${l.id}`)}
                            >
                              ⋮
                            </button>
                            {menuOpen === `log:${l.id}` && (
                              <div className="um-menu" onClick={(e) => e.stopPropagation()}>
                                {LOG_ACTIONS.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => handleLogAction(item.id, l)}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {pageTab === 'logs' && (
                <div className="smsa-pager">
                  <span>
                    Showing {filteredLogs.length === 0 ? 0 : (logPage - 1) * logPageSize + 1}–
                    {Math.min(logPage * logPageSize, filteredLogs.length)} of {filteredLogs.length} logs
                  </span>
                  <div>
                    <button type="button" disabled={logPage <= 1} onClick={() => setLogPage((p) => p - 1)}>‹</button>
                    <em>{logPage} / {logPages}</em>
                    <button type="button" disabled={logPage >= logPages} onClick={() => setLogPage((p) => p + 1)}>›</button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {showOverview && (
        <div className="smsa-secondary">
          <section className="smsa-panel">
            <h3>SMS Conversion Funnel</h3>
            <ul className="smsa-funnel">
              {funnel.map((s) => (
                <li key={s.label}>
                  <div className="smsa-funnel-meta">
                    <span>{s.label}</span>
                    <strong>{s.value.toLocaleString()}</strong>
                    <em>{s.pct}%</em>
                  </div>
                  <div className="smsa-funnel-bar">
                    <i style={{ width: `${Math.max(3, Math.min(100, s.pct * (s.label === 'Sent' ? 1 : 2.2)))}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="smsa-panel smsa-health">
            <h3>Deliverability Health</h3>
            <div className="smsa-gauge-wrap">
              <div className="smsa-gauge">
                <Doughnut
                  data={{
                    labels: ['Healthy', 'Rest'],
                    datasets: [{
                      data: [deliverability.rate, Math.max(0, 100 - deliverability.rate)],
                      backgroundColor: ['#16A34A', '#E5E7EB'],
                      borderWidth: 0,
                    }],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '75%',
                    plugins: { legend: { display: false }, tooltip: { enabled: false } },
                  }}
                />
                <div className="smsa-gauge-center">
                  <strong>{deliverability.rate}%</strong>
                  <em>{deliverability.label}</em>
                </div>
              </div>
            </div>
            <div className="smsa-health-stats">
              <div><em>Failed Rate</em><strong>{deliverability.failedRate}%</strong></div>
              <div><em>Invalid Numbers</em><strong>{deliverability.invalid}</strong></div>
              <div><em>Carrier Errors</em><strong>{deliverability.carrierErrors}</strong></div>
              <div><em>Opt-Outs</em><strong>{deliverability.optOuts}</strong></div>
              <div><em>Blocked Numbers</em><strong>{deliverability.blocked}</strong></div>
              <div>
                <em>Suppression</em>
                <button type="button" className="smsa-link" onClick={() => setSuppressionOpen(true)}>
                  Manage ({suppressed.length})
                </button>
              </div>
            </div>
          </section>

          <section className="smsa-panel">
            <h3>Smart SMS Insights</h3>
            <ul className="smsa-insights">
              {insights.map((ins) => (
                <li key={ins.title} className={`t-${ins.tone}`}>
                  <strong>{ins.title}</strong>
                  <p>{ins.body}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (ins.action === 'Open Suppression') setSuppressionOpen(true)
                      else if (ins.action === 'View Buyers') setPageTab('recipients')
                      else if (ins.action === 'View Insights') setManageSmsOpen(true)
                      else showToast(ins.action)
                    }}
                  >
                    {ins.action}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="smsa-panel">
            <div className="smsa-panel-head">
              <h3>Top Engaged Buyers</h3>
              <button type="button" className="smsa-link" onClick={() => setPageTab('recipients')}>View all</button>
            </div>
            <ul className="smsa-top">
              {topBuyers.map((b) => (
                <li key={b.id}>
                  <button type="button" className="smsa-top-btn" onClick={() => openBuyerDrawer(b, 'activity')}>
                    <Avatar user={b.user} size={34} />
                    <div>
                      <strong>{b.user?.name || b.user?.fullName || 'Buyer'}</strong>
                      <em>
                        Score {b.leadScore} · {b.clicks} clicks · {b.replies} replies · {b.offers} offers
                      </em>
                    </div>
                  </button>
                </li>
              ))}
              {topBuyers.length === 0 && <li className="empty">No engagement yet</li>}
            </ul>
          </section>
        </div>
      )}

      {/* Campaign Detail Drawer */}
      <AdminDrawer
        open={!!campaignDrawer}
        onClose={() => { setCampaignDrawer(null); setEditDraft(null) }}
        title={campaignDrawer?.name || 'Campaign'}
        subtitle={`${campaignDrawer?.audience || ''} · ${campaignDrawer?.type || ''}`}
        badge={campaignDrawer?.status}
        avatar={{ fallback: '📱' }}
        tabs={CAMPAIGN_DRAWER_TABS}
        activeTab={campaignTab}
        onTabChange={(id) => { setCampaignTab(id); setEditDraft(null) }}
        onPrev={campaignDrawerIdx > 0
          ? () => openCampaignDrawer(filteredCampaigns[campaignDrawerIdx - 1], campaignTab)
          : null}
        onNext={campaignDrawerIdx >= 0 && campaignDrawerIdx < filteredCampaigns.length - 1
          ? () => openCampaignDrawer(filteredCampaigns[campaignDrawerIdx + 1], campaignTab)
          : null}
        actions={
          <>
            <button type="button" className="adrawer-btn" onClick={() => campaignDrawer && handleCampaignAction('export', campaignDrawer)}>Export</button>
            <button type="button" className="adrawer-btn" onClick={() => campaignDrawer && handleCampaignAction('followup', campaignDrawer)}>Follow-Up</button>
            <button
              type="button"
              className="adrawer-btn primary"
              onClick={() => campaignDrawer && handleCampaignAction('edit', campaignDrawer)}
            >
              Edit
            </button>
          </>
        }
        width={720}
      >
        {campaignDrawer && campaignTab === 'overview' && (
          <div className="smsa-camp-drawer">
            <div className="smsa-camp-stats">
              {[
                { label: 'Sent', value: campaignDrawer.sent },
                { label: 'Delivered', value: campaignDrawer.delivered },
                { label: 'Delivery %', value: `${campaignDrawer.deliveryRate}%` },
                { label: 'Replies', value: campaignDrawer.replies },
                { label: 'Clicks', value: campaignDrawer.clicks },
                { label: 'Opt-Outs', value: campaignDrawer.optOuts },
                { label: 'Closed', value: campaignDrawer.closed || 0 },
              ].map((s) => (
                <div key={s.label} className="smsa-camp-stat">
                  <em>{s.label}</em>
                  <strong>{typeof s.value === 'number' ? s.value.toLocaleString() : s.value}</strong>
                </div>
              ))}
            </div>

            {editDraft ? (
              <div className="smsa-edit-form">
                <label>Campaign name
                  <input value={editDraft.name} onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))} />
                </label>
                <label>Type
                  <select value={editDraft.type} onChange={(e) => setEditDraft((d) => ({ ...d, type: e.target.value }))}>
                    {MSG_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
                <label>Audience
                  <input value={editDraft.audience} onChange={(e) => setEditDraft((d) => ({ ...d, audience: e.target.value }))} />
                </label>
                <label>Message
                  <textarea rows={3} value={editDraft.message} onChange={(e) => setEditDraft((d) => ({ ...d, message: e.target.value }))} />
                </label>
                <label>Status
                  <select value={editDraft.status} onChange={(e) => setEditDraft((d) => ({ ...d, status: e.target.value }))}>
                    {['Sent', 'Draft', 'Scheduled', 'Paused'].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <div className="smsa-edit-actions">
                  <button type="button" className="um-btn sm" onClick={() => setEditDraft(null)}>Cancel</button>
                  <button type="button" className="um-btn primary sm" onClick={saveCampaignEdit}>Save Changes</button>
                </div>
              </div>
            ) : (
              <>
                <dl className="adrawer-kv">
                  <dt>Campaign</dt><dd>{campaignDrawer.name}</dd>
                  <dt>Type</dt><dd>{campaignDrawer.type}</dd>
                  <dt>Audience</dt><dd>{campaignDrawer.audience}</dd>
                  <dt>Status</dt><dd>{campaignDrawer.status}</dd>
                  <dt>Sent Date</dt><dd>{formatDay(campaignDrawer.date)}</dd>
                  <dt>Message</dt><dd>{campaignDrawer.message}</dd>
                </dl>
                <div className="smsa-drawer-qa">
                  <button type="button" onClick={() => setCampaignTab('funnel')}>Conversion Funnel</button>
                  <button type="button" onClick={() => handleCampaignAction('recipients', campaignDrawer)}>View Recipients</button>
                  <button type="button" onClick={() => handleCampaignAction('logs', campaignDrawer)}>View SMS Logs</button>
                  <button type="button" onClick={() => handleCampaignAction('followup', campaignDrawer)}>Send Follow-Up</button>
                </div>
              </>
            )}
          </div>
        )}

        {campaignDrawer && campaignTab === 'funnel' && (
          <ul className="smsa-funnel">
            {campaignFunnel(campaignDrawer).map((s) => (
              <li key={s.label}>
                <div className="smsa-funnel-meta">
                  <span>{s.label}</span>
                  <strong>{s.value.toLocaleString()}</strong>
                  <em>{s.pct}%</em>
                </div>
                <div className="smsa-funnel-bar">
                  <i style={{ width: `${Math.max(3, Math.min(100, s.pct * (s.label === 'Sent' ? 1 : 2.2)))}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}

        {campaignDrawer && campaignTab === 'recipients' && (
          <div className="smsa-drawer-list">
            {logs.filter((l) => l.campaignId === campaignDrawer.id).map((l) => (
              <button
                key={l.id}
                type="button"
                className="smsa-drawer-row"
                onClick={() => openBuyerDrawer(l, 'profile')}
              >
                <Avatar user={l.user} size={32} />
                <div>
                  <strong>{l.user?.name || 'Buyer'}</strong>
                  <em>{l.phone} · Score {l.leadScore}</em>
                </div>
                <span className={`smsa-status ${l.status.toLowerCase()}`}>{l.status}</span>
              </button>
            ))}
          </div>
        )}

        {campaignDrawer && campaignTab === 'activity' && (
          <div className="adrawer-timeline">
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">Campaign created / scheduled</div>
              <div className="adrawer-tl-time">{formatDay(campaignDrawer.date)}</div>
            </div>
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">Sent to {campaignDrawer.sent.toLocaleString()} recipients</div>
              <div className="adrawer-tl-time">{formatDay(campaignDrawer.date)}</div>
            </div>
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">{campaignDrawer.delivered.toLocaleString()} delivered ({campaignDrawer.deliveryRate}%)</div>
              <div className="adrawer-tl-time">Delivery</div>
            </div>
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">{campaignDrawer.clicks} clicks · {campaignDrawer.replies} replies</div>
              <div className="adrawer-tl-time">Engagement</div>
            </div>
            <div className="adrawer-tl-item">
              <div className="adrawer-tl-label">{campaignDrawer.offers || 0} offers · {campaignDrawer.closed || 0} closed deals</div>
              <div className="adrawer-tl-time">Conversion</div>
            </div>
          </div>
        )}
      </AdminDrawer>

      {/* Buyer Activity Drawer */}
      <AdminDrawer
        open={!!buyerDrawer}
        onClose={() => setBuyerDrawer(null)}
        title={buyerDrawer?.user?.name || buyerDrawer?.user?.fullName || 'Buyer'}
        subtitle={buyerDrawer?.phone}
        badge={buyerDrawer?.buyerType}
        avatar={buyerDrawer?.user ? {
          src: buyerDrawer.user.imgUrl || buyerDrawer.user.profileImage,
          fallback: (buyerDrawer.user.name || '?').charAt(0),
        } : undefined}
        tabs={BUYER_DRAWER_TABS}
        activeTab={buyerTab}
        onTabChange={setBuyerTab}
        actions={
          <>
            {buyerDrawer?.user?._id && (
              <button type="button" className="adrawer-btn" onClick={() => navigate(`/admin/users/${buyerDrawer.user._id}`)}>
                Full Profile
              </button>
            )}
            <button
              type="button"
              className="adrawer-btn primary"
              onClick={() => {
                navigator.clipboard?.writeText(buyerDrawer?.phone || '')
                showToast('Phone copied')
              }}
            >
              Copy Phone
            </button>
          </>
        }
        width={640}
      >
        {buyerDrawer && buyerTab === 'profile' && (
          <div>
            <div className="smsa-lead-hero">
              <div className="smsa-lead-ring" style={{ '--score': buyerDrawer.leadScore }}>
                <strong>{buyerDrawer.leadScore}</strong>
                <em>Lead Score</em>
              </div>
              <dl className="adrawer-kv" style={{ flex: 1 }}>
                <dt>Name</dt><dd>{buyerDrawer.user?.name || buyerDrawer.user?.fullName || '—'}</dd>
                <dt>Phone</dt><dd>{buyerDrawer.phone}</dd>
                <dt>Email</dt><dd>{buyerDrawer.user?.email || '—'}</dd>
                <dt>Buyer Type</dt><dd>{buyerDrawer.buyerType || '—'}</dd>
                <dt>Clicks</dt><dd>{buyerDrawer.clicks ?? (buyerDrawer.clicked ? 1 : 0)}</dd>
                <dt>Replies</dt><dd>{buyerDrawer.replies ?? (buyerDrawer.replied ? 1 : 0)}</dd>
                <dt>Offers</dt><dd>{buyerDrawer.offers ?? (buyerDrawer.offer ? 1 : 0)}</dd>
              </dl>
            </div>
          </div>
        )}

        {buyerDrawer && buyerTab === 'activity' && (
          <div className="adrawer-timeline">
            {buyerTimeline(buyerDrawer).map((step) => (
              <div key={step.label} className="adrawer-tl-item">
                <div className="adrawer-tl-label">{step.label}</div>
                <div className="adrawer-tl-time">{formatShort(step.at)}</div>
              </div>
            ))}
          </div>
        )}

        {buyerDrawer && buyerTab === 'messages' && (
          <div className="smsa-drawer-list">
            {(buyerDrawer.logs || [buyerDrawer]).map((l) => (
              <button
                key={l.id}
                type="button"
                className="smsa-drawer-row"
                onClick={() => { setLogDrawer(l); setLogDrawerTab('message'); setBuyerDrawer(null) }}
              >
                <div>
                  <strong>{l.campaign || buyerDrawer.campaign}</strong>
                  <em>{l.message}</em>
                </div>
                <span>{formatShort(l.sentAt)}</span>
              </button>
            ))}
          </div>
        )}

        {buyerDrawer && buyerTab === 'notes' && (
          <div>
            {(Array.isArray(notes[buyerDrawer.id || buyerDrawer.phone])
              ? notes[buyerDrawer.id || buyerDrawer.phone]
              : notes[buyerDrawer.id || buyerDrawer.phone]
                ? [{ text: notes[buyerDrawer.id || buyerDrawer.phone], at: new Date().toISOString() }]
                : []
            ).map((n, i) => (
              <div key={i} className="adrawer-note">
                {n.text}
                <div className="adrawer-note-time">{timeAgo(n.at)}</div>
              </div>
            ))}
            <div className="smsa-edit-form">
              <textarea
                rows={3}
                placeholder="Add internal note…"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
              />
              <button type="button" className="um-btn primary sm" onClick={saveBuyerNote}>Add Note</button>
            </div>
          </div>
        )}
      </AdminDrawer>

      {/* SMS Log Drawer */}
      <AdminDrawer
        open={!!logDrawer}
        onClose={() => setLogDrawer(null)}
        title={logDrawer?.user?.name || logDrawer?.user?.fullName || 'SMS Log'}
        subtitle={logDrawer?.phone}
        badge={logDrawer ? <span className={`smsa-status ${logDrawer.status.toLowerCase()}`}>{logDrawer.status}</span> : null}
        avatar={logDrawer?.user ? {
          src: logDrawer.user.imgUrl || logDrawer.user.profileImage,
          fallback: (logDrawer.user.name || '?').charAt(0),
        } : undefined}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'message', label: 'Message' },
          { id: 'timeline', label: 'Timeline' },
        ]}
        activeTab={logDrawerTab}
        onTabChange={setLogDrawerTab}
        onPrev={onLogPrev}
        onNext={onLogNext}
        actions={
          <>
            <button type="button" className="adrawer-btn" onClick={() => logDrawer && handleLogAction('buyer', logDrawer)}>View Buyer</button>
            <button type="button" className="adrawer-btn primary" onClick={() => logDrawer && handleLogAction('resend', logDrawer)}>Resend</button>
          </>
        }
        width={560}
      >
        {logDrawer && logDrawerTab === 'overview' && (
          <dl className="adrawer-kv">
            <dt>Buyer</dt><dd>{logDrawer.user?.name || logDrawer.user?.fullName || '—'}</dd>
            <dt>Phone</dt><dd>{logDrawer.phone}</dd>
            <dt>Campaign</dt><dd>{logDrawer.campaign}</dd>
            <dt>Property</dt><dd>{logDrawer.property}</dd>
            <dt>Lead Score</dt><dd>{logDrawer.leadScore}</dd>
            <dt>Status</dt><dd>{logDrawer.status}</dd>
            <dt>Property</dt><dd>{logDrawer.property || '—'}</dd>
            <dt>Sent</dt><dd>{formatShort(logDrawer.sentAt)}</dd>
            <dt>Delivered</dt><dd>{logDrawer.deliveredAt ? formatShort(logDrawer.deliveredAt) : '—'}</dd>
            <dt>Clicked</dt><dd>{logDrawer.clicked ? 'Yes' : 'No'}</dd>
            <dt>Replied</dt><dd>{logDrawer.replied ? 'Yes' : 'No'}</dd>
            <dt>Lead Score</dt><dd>{logDrawer.leadScore ?? '—'}</dd>
          </dl>
        )}
        {logDrawer && logDrawerTab === 'message' && (
          <div className="smsa-msg-preview">
            <p>{logDrawer.message}</p>
            <div className="smsa-msg-meta">
              <span>{logDrawer.campaign}</span>
              <span>{timeAgo(logDrawer.sentAt)}</span>
            </div>
          </div>
        )}
        {logDrawer && logDrawerTab === 'timeline' && (
          <div className="adrawer-timeline">
            {buyerTimeline(logDrawer).map((step) => (
              <div key={step.label} className="adrawer-tl-item">
                <div className="adrawer-tl-label">{step.label}</div>
                <div className="adrawer-tl-time">{formatShort(step.at)}</div>
              </div>
            ))}
          </div>
        )}
      </AdminDrawer>

      {/* Suppression management */}
      {suppressionOpen && (
        <>
          <div className="adrawer-backdrop" onClick={() => setSuppressionOpen(false)} />
          <aside className="smsa-suppress" role="dialog" aria-modal="true">
            <div className="smsa-suppress-head">
              <div>
                <h3>Suppression List</h3>
                <p>Opt-outs, carrier blocks, and manually suppressed numbers.</p>
              </div>
              <button type="button" className="um-drawer-close" onClick={() => setSuppressionOpen(false)}>×</button>
            </div>
            <div className="smsa-suppress-body">
              {suppressed.map((s) => (
                <div key={s.id} className="smsa-suppress-row">
                  <div>
                    <strong>{s.phone}</strong>
                    <em>{s.reason} · {s.at}</em>
                  </div>
                  <button
                    type="button"
                    className="um-btn sm"
                    onClick={() => {
                      setSuppressed((prev) => prev.filter((x) => x.id !== s.id))
                      showToast('Number removed from suppression')
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="um-btn primary sm"
                onClick={() => {
                  const phone = window.prompt('Phone number to suppress')
                  if (!phone) return
                  setSuppressed((prev) => [
                    { id: `s-${Date.now()}`, phone, reason: 'Manual suppress', at: formatDay(new Date()) },
                    ...prev,
                  ])
                  showToast('Number added to suppression list')
                }}
              >
                + Add Number
              </button>
            </div>
          </aside>
        </>
      )}

      {createOpen && (
        <div className="smsa-modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="smsa-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="smsa-modal-head">
              <h3>Create SMS Campaign</h3>
              <button type="button" className="smsa-modal-close" onClick={() => setCreateOpen(false)}>×</button>
            </div>
            <div className="smsa-modal-body">
              <label>Campaign name
                <input
                  value={createDraft.name}
                  onChange={(e) => setCreateDraft((d) => ({ ...d, name: e.target.value }))}
                  placeholder="e.g. Cleveland Cash Buyers Blast"
                />
              </label>
              <label>Audience
                <input
                  value={createDraft.audience}
                  onChange={(e) => setCreateDraft((d) => ({ ...d, audience: e.target.value }))}
                />
              </label>
              <label>Type
                <select value={createDraft.type} onChange={(e) => setCreateDraft((d) => ({ ...d, type: e.target.value }))}>
                  {MSG_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label>Message
                <textarea
                  rows={4}
                  value={createDraft.message}
                  onChange={(e) => setCreateDraft((d) => ({ ...d, message: e.target.value }))}
                />
              </label>
              <label>Recipient phone (live send)
                <input
                  value={createDraft.phone}
                  onChange={(e) => setCreateDraft((d) => ({ ...d, phone: e.target.value }))}
                  placeholder="+12165550100"
                />
              </label>
              <label>Recipient email (optional)
                <input
                  value={createDraft.email}
                  onChange={(e) => setCreateDraft((d) => ({ ...d, email: e.target.value }))}
                  placeholder="buyer@example.com"
                />
              </label>
              <label className="smsa-checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(createDraft.sendNow)}
                  onChange={(e) => setCreateDraft((d) => ({ ...d, sendNow: e.target.checked }))}
                  disabled={!ghlConnected}
                />
                Send now via GoHighLevel
              </label>
              {!ghlConnected && (
                <p className="smsa-modal-hint">
                  GoHighLevel is not connected. Connect it under Manage SMS before sending live campaigns.
                </p>
              )}
            </div>
            <div className="smsa-modal-foot">
              <button type="button" className="um-btn sm" onClick={() => setCreateOpen(false)}>Cancel</button>
              <button
                type="button"
                className="um-btn primary sm"
                disabled={sendSmsMutation.isPending}
                onClick={async () => {
                  const name = createDraft.name.trim()
                  if (!name) return showToast('Enter a campaign name')
                  const campaignKey = `admin-${Date.now()}`
                  const campaign = {
                    id: campaignKey,
                    name,
                    sent: createDraft.sendNow ? 1 : 0,
                    delivered: 0,
                    deliveryRate: 0,
                    replies: 0,
                    clicks: 0,
                    optOuts: 0,
                    viewed: 0,
                    saved: 0,
                    offers: 0,
                    closed: 0,
                    failed: 0,
                    type: createDraft.type,
                    audience: createDraft.audience,
                    status: createDraft.sendNow ? 'Sent' : 'Draft',
                    message: createDraft.message,
                    date: new Date(),
                  }

                  if (createDraft.sendNow) {
                    if (!createDraft.phone && !createDraft.email) {
                      return showToast('Add a recipient phone or email to send')
                    }
                    try {
                      await sendSmsMutation.mutateAsync({
                        phone: createDraft.phone || undefined,
                        email: createDraft.email || undefined,
                        message: createDraft.message,
                        fromNumber: ghlSettings.fromNumber || undefined,
                        campaignKey,
                        campaignName: name,
                      })
                      showToast('SMS sent via GoHighLevel')
                      await Promise.all([refetchSmsLogs(), refetchSmsStats(), refetchCc()])
                    } catch (err) {
                      showToast(err.message || 'Send failed')
                      return
                    }
                  }

                  setExtraCampaigns((prev) => [campaign, ...prev])
                  setCreateOpen(false)
                  openCampaignDrawer(campaign, 'overview')
                  if (!createDraft.sendNow) {
                    showToast(ghlConnected ? 'Draft campaign created — ready to send via GHL' : 'Draft campaign created')
                  }
                }}
              >
                {sendSmsMutation.isPending
                  ? 'Sending…'
                  : createDraft.sendNow
                    ? 'Create & Send'
                    : 'Create Draft'}
              </button>
            </div>
          </div>
        </div>
      )}

      {buyCreditsOpen && (
        <div className="smsa-modal-backdrop" onClick={() => setBuyCreditsOpen(false)}>
          <div className="smsa-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="smsa-modal-head">
              <h3>Buy SMS Credits</h3>
              <button type="button" className="smsa-modal-close" onClick={() => setBuyCreditsOpen(false)}>×</button>
            </div>
            <div className="smsa-modal-body">
              <p className="smsa-modal-lead">
                Current balance: <strong>{Number(creditsRemaining).toLocaleString()}</strong> credits
              </p>
              <div className="smsa-credit-packs">
                {[
                  { credits: 2500, price: '$49' },
                  { credits: 10000, price: '$159' },
                  { credits: 25000, price: '$349' },
                ].map((pack) => (
                  <button
                    key={pack.credits}
                    type="button"
                    className="smsa-credit-pack"
                    onClick={() => {
                      setCreditBoost((n) => n + pack.credits)
                      setBuyCreditsOpen(false)
                      showToast(`Added ${pack.credits.toLocaleString()} SMS credits (${pack.price})`)
                    }}
                  >
                    <strong>{pack.credits.toLocaleString()} credits</strong>
                    <em>{pack.price}</em>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {manageSmsOpen && (
        <div className="smsa-modal-backdrop" onClick={() => setManageSmsOpen(false)}>
          <div className="smsa-modal smsa-modal-wide" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="smsa-modal-head">
              <h3>Manage SMS / GoHighLevel</h3>
              <button type="button" className="smsa-modal-close" onClick={() => setManageSmsOpen(false)}>×</button>
            </div>
            <div className="smsa-modal-body">
              <div className={`smsa-ghl-status${ghlConnected ? ' ok' : ''}`}>
                <strong>{ghlConnected ? 'Connected' : 'Not connected'}</strong>
                <em>
                  {ghlConnected
                    ? `Location ${smsLive.locationId || ghlSettings.locationId || 'configured'}. Sync pulls SMS from Conversations export; webhooks persist at /webhooks/ghl.`
                    : 'Set GHL_TOKEN + GHL_LOCATION_ID on the server, then Sync from GHL.'}
                </em>
              </div>
              <label>GHL Location ID
                <input
                  value={ghlSettings.locationId || smsLive.locationId || ''}
                  onChange={(e) => setGhlSettings((s) => ({ ...s, locationId: e.target.value }))}
                  placeholder="Location ID"
                />
              </label>
              <label>From number
                <input
                  value={ghlSettings.fromNumber || ''}
                  onChange={(e) => setGhlSettings((s) => ({ ...s, fromNumber: e.target.value }))}
                  placeholder="+1 (216) 555-0100"
                />
              </label>
              <label className="smsa-checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(ghlSettings.autoSync)}
                  onChange={(e) => setGhlSettings((s) => ({ ...s, autoSync: e.target.checked }))}
                />
                Auto-sync campaign results from GHL
              </label>
              <div className="smsa-health-stats smsa-manage-stats">
                <div><em>Credits remaining</em><strong>{Number(creditsRemaining).toLocaleString()}</strong></div>
                <div><em>Used this month</em><strong>{Number(creditsUsedMonth).toLocaleString()}</strong></div>
                <div><em>Budget</em><strong>{Number(smsLive.creditBudget || 20000).toLocaleString()}</strong></div>
                <div><em>Failed rate</em><strong>{deliverability.failedRate}%</strong></div>
              </div>
            </div>
            <div className="smsa-modal-foot">
              <button
                type="button"
                className="um-btn sm"
                disabled={testGhlMutation.isPending}
                onClick={async () => {
                  try {
                    const res = await testGhlMutation.mutateAsync()
                    const ok = res?.data?.ok
                    showToast(ok
                      ? `GHL OK${res.data?.name ? ` — ${res.data.name}` : ''}`
                      : `GHL failed: ${res?.data?.detail || 'check token'}`)
                    refetchCc()
                    refetchSmsStats()
                  } catch (err) {
                    showToast(err.message || 'GHL test failed')
                  }
                }}
              >
                {testGhlMutation.isPending ? 'Testing…' : 'Test Connection'}
              </button>
              <button
                type="button"
                className="um-btn sm"
                disabled={syncing || syncSmsMutation.isPending}
                onClick={async () => {
                  setSyncing(true)
                  try {
                    const res = await syncSmsMutation.mutateAsync({ maxPages: 5 })
                    showToast(`Synced ${res?.data?.upserted ?? 0} messages`)
                    await Promise.all([refetchSmsLogs(), refetchSmsStats(), refetchCc()])
                  } catch (err) {
                    showToast(err.message || 'Sync failed')
                  } finally {
                    setSyncing(false)
                  }
                }}
              >
                Sync Now
              </button>
              <button
                type="button"
                className="um-btn sm"
                onClick={() => setSuppressionOpen(true)}
              >
                Open Suppression
              </button>
              <button
                type="button"
                className="um-btn primary sm"
                onClick={() => {
                  const next = {
                    ...ghlSettings,
                    connected: Boolean(ghlSettings.locationId) || ghlConnected,
                    savedAt: new Date().toISOString(),
                  }
                  setGhlSettings(next)
                  try { localStorage.setItem('smsa-ghl', JSON.stringify(next)) } catch { /* ignore */ }
                  setManageSmsOpen(false)
                  showToast('SMS settings saved')
                }}
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </div>
  )
}

export default AdminSmsReport
