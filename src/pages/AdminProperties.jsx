import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  useAdminProperties,
  useAdminUsers,
  useAdminPropertyInsights,
  useAdminControlCenter,
  useUpdateAdminProperty,
  useDeleteAdminProperty,
  useDuplicateAdminProperty,
} from '../hooks/useAdminQueries'
import AdminPropertiesTable from '../components/Tables/AdminPropertiesTable'
import PropertyDrawer from '../components/PropertyDrawer'
import { useRecordPropertySale } from '../hooks/usePropertyDrawer'
import config from '../api/config'
import {
  enrichProperty,
  getPropertyMeta,
  setPropertyMeta,
  cachePropertyMetrics,
  formatMoney,
  formatDate,
  listingTypeLabel,
  publicPropertyUrl,
  trend7d,
  canPause,
  canUnpause,
} from '../utils/propertyAdmin'
import { Select } from '../components/ui'
import './AdminUsers.css'
import './AdminProperties.css'

const ICONS = {
  home: <><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" /><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" /><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" /><path d="M10 6h4" /><path d="M10 10h4" /><path d="M10 14h4" /><path d="M10 18h4" /></>,
  active: <><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" /><path d="m9 12 2 2 4-4" /></>,
  contract: <><path d="M20 19.5v.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8.5L18 5.5" /><path d="M8 18h1" /><path d="M18.42 9.61a2.1 2.1 0 1 1 2.97 2.97L16.95 17 13 18l.99-3.95 4.43-4.44Z" /></>,
  sold: <><circle cx="12" cy="12" r="10" /><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" /><path d="M12 18V6" /></>,
  views: <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  leads: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></>,
  plus: <><path d="M5 12h14" /><path d="M12 5v14" /></>,
  refresh: <><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></>,
  sliders: <><line x1="21" x2="14" y1="4" y2="4" /><line x1="10" x2="3" y1="4" y2="4" /><line x1="21" x2="12" y1="12" y2="12" /><line x1="8" x2="3" y1="12" y2="12" /><line x1="21" x2="16" y1="20" y2="20" /><line x1="12" x2="3" y1="20" y2="20" /><line x1="14" x2="14" y1="2" y2="6" /><line x1="8" x2="8" y1="10" y2="14" /><line x1="16" x2="16" y1="18" y2="22" /></>,
  arrowLeft: <><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></>,
  arrowRight: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  x: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M18 17V9" /><path d="M13 17V5" /><path d="M8 17v-3" /></>,
  calendar: <><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  layers: <><path d="m12 2 10 5-10 5L2 7z" /><path d="m2 17 10 5 10-5" /><path d="m2 12 10 5 10-5" /></>,
  pin: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  user: <><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  house: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /><path d="M9 20v-6h6v6" /></>,
}

const Icon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
)

const STATUS_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'under_contract', label: 'Under Contract' },
  { id: 'sold', label: 'Sold' },
  { id: 'pending', label: 'Pending Approval' },
  { id: 'paused', label: 'Paused' },
]

const statusFromSearch = (params) => {
  const status = params.get('status')
  return STATUS_PILLS.some((s) => s.id === status) ? status : 'all'
}

const AdminProperties = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [search, setSearch] = useState('')
  const [statusPill, setStatusPill] = useState(() => statusFromSearch(searchParams))
  const [filters, setFilters] = useState({
    type: 'all',
    listingType: 'all',
    featured: 'all',
    beds: 'all',
    baths: 'all',
    state: 'all',
    seller: 'all',
    priceMin: '',
    priceMax: '',
    listed: 'all',
  })
  const [showMore, setShowMore] = useState(false)
  const [selected, setSelected] = useState(() => new Set())
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('overview')
  const [metaTick, setMetaTick] = useState(0)
  const [toast, setToast] = useState('')
  const [soldRange, setSoldRange] = useState('all')
  const [saleModal, setSaleModal] = useState(null)
  const [saleForm, setSaleForm] = useState({ propertyId: '', price: '', date: '' })
  const [saleError, setSaleError] = useState('')
  const soldView = statusPill === 'sold'

  const queryClient = useQueryClient()
  const { error, refetch, isFetching } = useAdminProperties(1, 10)
  const { data: allData, isLoading, refetch: refetchAll } = useAdminProperties(1, 1000)
  const { data: usersData } = useAdminUsers(1, 1000)
  const { data: ccData } = useAdminControlCenter()
  const { data: insightsData } = useAdminPropertyInsights(drawer?._id)
  const recordSale = useRecordPropertySale()
  const updatePropertyMutation = useUpdateAdminProperty()
  const deletePropertyMutation = useDeleteAdminProperty()
  const duplicatePropertyMutation = useDuplicateAdminProperty()

  const showToast = (msg) => {
    setToast(msg)
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 2800)
  }

  const patchPropertyCache = (propertyId, patch) => {
    const id = String(propertyId)
    queryClient.setQueriesData({ queryKey: ['admin', 'properties'] }, (old) => {
      if (!old?.data || !Array.isArray(old.data)) return old
      return {
        ...old,
        data: old.data.map((p) => (String(p._id) === id ? { ...p, ...patch } : p)),
      }
    })
    queryClient.setQueriesData({ queryKey: ['admin', 'views'] }, (old) => {
      if (!old?.data || !Array.isArray(old.data)) return old
      return {
        ...old,
        data: old.data.map((p) => (String(p._id) === id ? { ...p, ...patch } : p)),
      }
    })
    setMetaTick((t) => t + 1)
    setDrawer((d) => (d && String(d._id) === id ? { ...d, ...patch } : d))
  }

  const usersById = useMemo(() => {
    const map = {}
    ;(usersData?.data || []).forEach((u) => { map[String(u._id)] = u })
    return map
  }, [usersData])

  const enriched = useMemo(() => {
    void metaTick
    return (allData?.data || []).map((p) =>
      enrichProperty(p, {
        owner: usersById[String(p.user)] || null,
        meta: getPropertyMeta(p._id),
      })
    )
  }, [allData, usersById, metaTick])

  useEffect(() => {
    const stats = insightsData?.data?.stats
    if (!drawer?._id || !stats) return
    cachePropertyMetrics(drawer._id, {
      totalViews: stats.totalViews,
      uniqueViewers: stats.uniqueViewers,
      saves: stats.saves,
      leads: stats.questions,
      offers: stats.offers,
    })
    setMetaTick((t) => t + 1)
  }, [insightsData, drawer?._id])

  const stats = useMemo(() => {
    const active = enriched.filter((p) => p.displayStatus === 'active').length
    const under = enriched.filter((p) => p.displayStatus === 'under_contract').length
    const sold = enriched.filter((p) => p.displayStatus === 'sold').length
    const pending = enriched.filter((p) => p.displayStatus === 'pending').length
    const paused = enriched.filter((p) => p.displayStatus === 'paused').length
    const totalViews = enriched.reduce((s, p) => s + (p.engagement?.views || 0), 0)
    const totalLeads = enriched.reduce((s, p) => s + (p.engagement?.leads || 0), 0)
    return {
      total: allData?.meta?.count ?? enriched.length,
      active, under, sold, pending, paused, totalViews, totalLeads,
      totalDelta: trend7d(enriched),
      activeDelta: null, // week-over-week change is not computed for these, so none is shown
      underDelta: null,
      soldDelta: null,
      viewsDelta: null,
      leadsDelta: null,
    }
  }, [enriched, allData])

  const soldStats = useMemo(() => {
    const sold = enriched.filter((p) => p.displayStatus === 'sold')
    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
    const yearStart = new Date(now.getFullYear(), 0, 1).getTime()
    const dated = sold.filter((p) => p.soldAt)
    const dom = dated
      .map((p) => Math.floor((new Date(p.soldAt) - new Date(p.createdAt)) / 86400000))
      .filter((d) => Number.isFinite(d) && d >= 0)
    const priced = sold.filter((p) => p.salePrice != null)
    return {
      total: sold.length,
      month: dated.filter((p) => new Date(p.soldAt).getTime() >= monthStart).length,
      year: dated.filter((p) => new Date(p.soldAt).getTime() >= yearStart).length,
      avgDays: dom.length ? Math.round(dom.reduce((a, b) => a + b, 0) / dom.length) : null,
      volume: priced.length ? priced.reduce((a, p) => a + Number(p.salePrice), 0) : null,
      pricedCount: priced.length,
    }
  }, [enriched])

  const states = useMemo(() => {
    const set = new Set(enriched.map((p) => p.location?.address?.state).filter(Boolean))
    return [...set].sort()
  }, [enriched])

  const sellers = useMemo(() => {
    const map = new Map()
    enriched.forEach((p) => {
      if (p.owner) map.set(String(p.owner._id), p.owner)
    })
    return [...map.values()].sort((a, b) => String(a.name || '').localeCompare(b.name || ''))
  }, [enriched])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const now = Date.now()
    const out = enriched.filter((p) => {
      if (statusPill !== 'all' && p.displayStatus !== statusPill) return false

      if (q) {
        const a = p.location?.address || {}
        const hay = [
          p.title, p._id, p.owner?.name, p.owner?.email,
          a.streetAddress, a.city, a.state, a.zipCode, a.country,
        ].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }

      if (filters.listingType !== 'all' && p.listingType !== filters.listingType) return false
      if (filters.featured === 'yes' && !p.featured) return false
      if (filters.featured === 'no' && p.featured) return false
      if (filters.state !== 'all' && p.location?.address?.state !== filters.state) return false
      if (filters.seller !== 'all' && String(p.ownerId) !== filters.seller) return false
      if (filters.beds !== 'all' && Number(p.bedrooms) < Number(filters.beds)) return false
      if (filters.baths !== 'all' && Number(p.bathrooms) < Number(filters.baths)) return false
      if (filters.priceMin && Number(p.price) < Number(filters.priceMin)) return false
      if (filters.priceMax && Number(p.price) > Number(filters.priceMax)) return false

      if (statusPill === 'sold' && soldRange !== 'all') {
        if (!p.soldAt) return false
        const t = new Date(p.soldAt).getTime()
        const n = new Date()
        if (soldRange === 'month' && t < new Date(n.getFullYear(), n.getMonth(), 1).getTime()) return false
        if (soldRange === '30d' && now - t > 30 * 86400000) return false
        if (soldRange === 'year' && t < new Date(n.getFullYear(), 0, 1).getTime()) return false
        if (soldRange === 'lastyear' && (t < new Date(n.getFullYear() - 1, 0, 1).getTime() || t >= new Date(n.getFullYear(), 0, 1).getTime())) return false
      }

      if (filters.listed !== 'all' && p.createdAt) {
        const age = now - new Date(p.createdAt).getTime()
        const day = 86400000
        if (filters.listed === '7d' && age > 7 * day) return false
        if (filters.listed === '30d' && age > 30 * day) return false
        if (filters.listed === '90d' && age > 90 * day) return false
      }

      return true
    })
    return statusPill === 'sold'
      ? out.sort((a, b) => new Date(b.soldAt || 0) - new Date(a.soldAt || 0))
      : out
  }, [enriched, search, statusPill, filters, soldRange])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => { setPage(1) }, [search, statusPill, filters, pageSize])

  useEffect(() => {
    setStatusPill(statusFromSearch(searchParams))
  }, [searchParams])

  // Deep-link from Insights "Edit Property" → open that listing in the drawer.
  useEffect(() => {
    const highlight = searchParams.get('highlight')
    if (!highlight || !enriched.length) return
    const match = enriched.find((p) => String(p._id) === String(highlight))
    if (!match) return
    setDrawer(match)
    setDrawerTab('overview')
    const next = new URLSearchParams(searchParams)
    next.delete('highlight')
    setSearchParams(next, { replace: true })
  }, [enriched, searchParams, setSearchParams])

  const selectStatus = (id) => {
    const next = new URLSearchParams(searchParams)
    if (!id || id === 'all') next.delete('status')
    else next.set('status', id)
    setSearchParams(next, { replace: true })
  }
  useEffect(() => { if (page > pages) setPage(pages) }, [page, pages])

  useEffect(() => {
    if (!drawer) return
    const fresh = enriched.find((p) => p._id === drawer._id)
    if (fresh) setDrawer(fresh)
  }, [enriched]) // eslint-disable-line react-hooks/exhaustive-deps

  const resetFilters = () => {
    setSearch('')
    setSoldRange('all')
    setFilters({
      type: 'all', listingType: 'all', featured: 'all', beds: 'all', baths: 'all',
      state: 'all', seller: 'all', priceMin: '', priceMax: '', listed: 'all',
    })
    if (!soldView) selectStatus('all')
  }

  const setFilter = (k, v) => setFilters((f) => ({ ...f, [k]: v }))

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = (checked) => {
    setSelected((prev) => {
      const next = new Set(prev)
      pageItems.forEach((p) => (checked ? next.add(p._id) : next.delete(p._id)))
      return next
    })
  }

  const selectedList = useMemo(() => enriched.filter((p) => selected.has(p._id)), [enriched, selected])

  const exportCsv = (list) => {
    const rows = [
      ['Title', 'Address', 'Seller', 'Price', 'Status', 'Type', 'Views', 'Saves', 'Matches', 'Leads', 'Offers', 'Listed'],
      ...list.map((p) => [
        p.title, p.address, p.owner?.name || '', p.price, p.displayStatus, p.listingType,
        p.engagement.views, p.engagement.saves, p.engagement.matches, p.engagement.leads, p.engagement.offers,
        formatDate(p.createdAt),
      ]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `properties-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${list.length} properties`)
  }

  const applyPropertyPatch = async (list, payload, successMsg) => {
    const items = Array.isArray(list) ? list : [list]
    try {
      await Promise.all(
        items.map(async (p) => {
          const res = await updatePropertyMutation.mutateAsync({ propertyId: p._id, ...payload })
          patchPropertyCache(p._id, res?.data || payload)
          setPropertyMeta(p._id, {
            featured: (res?.data?.featured ?? payload.featured) ?? undefined,
            adminStatus: (res?.data?.adminStatus ?? payload.adminStatus) === 'ok'
              ? null
              : (res?.data?.adminStatus ?? payload.adminStatus),
          })
        })
      )
      showToast(successMsg)
      setSelected(new Set())
    } catch (e) {
      showToast(e?.message || 'Could not update listing')
    }
  }

  const bulkStatus = (adminStatus) => {
    applyPropertyPatch(
      selectedList,
      { adminStatus: adminStatus || 'ok' },
      `${selectedList.length} listings updated`
    )
  }

  const openSale = (property) => {
    setSaleError('')
    if (property) {
      setSaleForm({
        propertyId: property._id,
        price: property.salePrice != null ? String(property.salePrice) : '',
        date: property.soldAt ? new Date(property.soldAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      })
      setSaleModal({ mode: property.displayStatus === 'sold' ? 'edit' : 'mark', property })
    } else {
      setSaleForm({ propertyId: '', price: '', date: new Date().toISOString().slice(0, 10) })
      setSaleModal({ mode: 'add', property: null })
    }
  }

  const submitSale = async () => {
    setSaleError('')
    if (!saleForm.propertyId) { setSaleError('Choose a property.'); return }
    if (saleForm.price !== '' && (!Number.isFinite(Number(saleForm.price)) || Number(saleForm.price) < 0)) { setSaleError('Enter a valid sale price.'); return }
    if (!saleForm.date) { setSaleError('Pick the sold date.'); return }
    try {
      const res = await recordSale.mutateAsync({
        propertyId: saleForm.propertyId,
        salePrice: saleForm.price === '' ? undefined : Number(saleForm.price),
        soldAt: saleForm.date,
      })
      patchPropertyCache(saleForm.propertyId, res?.data || {})
      showToast('Sale recorded')
      setSaleModal(null)
    } catch (e) {
      setSaleError(e?.message || 'Could not record the sale')
    }
  }

  const handleAction = (actionId, property) => {
    switch (actionId) {
      case 'view':
        window.open(publicPropertyUrl(config.weburl, property._id), '_blank', 'noopener,noreferrer')
        break
      case 'edit':
        setDrawer(property)
        showToast('Drawer open — use marketplace seller tools for full field edits')
        break
      case 'feature':
        applyPropertyPatch(
          property,
          { featured: !property.featured },
          property.featured ? 'Removed featured highlight' : 'Listing featured'
        )
        break
      case 'pause':
        if (canUnpause(property)) applyPropertyPatch(property, { adminStatus: 'ok' }, 'Listing unpaused')
        else if (canPause(property)) applyPropertyPatch(property, { adminStatus: 'paused' }, 'Listing paused')
        else showToast('Only live or paused listings can be paused or resumed. Use Approve or Reject instead.')
        break
      case 'approve':
        applyPropertyPatch(property, { adminStatus: 'ok' }, 'Listing approved')
        break
      case 'reject':
        applyPropertyPatch(property, { adminStatus: 'rejected' }, 'Listing rejected')
        break
      case 'link':
        navigator.clipboard?.writeText(publicPropertyUrl(config.weburl, property._id))
        showToast('Public link copied')
        break
      case 'seller':
        if (property.ownerId) navigate(`/admin/users/${property.ownerId}`)
        else showToast('No seller linked')
        break
      case 'duplicate':
        duplicatePropertyMutation
          .mutateAsync(property._id)
          .then(() => {
            refetchAll()
            showToast('Listing duplicated')
          })
          .catch((e) => showToast(e?.message || 'Could not duplicate'))
        break
      case 'delete':
        if (!window.confirm(`Delete “${property.title || 'this listing'}”? This cannot be undone.`)) break
        deletePropertyMutation
          .mutateAsync(property._id)
          .then(() => {
            queryClient.setQueriesData({ queryKey: ['admin', 'properties'] }, (old) => {
              if (!old?.data) return old
              return {
                ...old,
                data: old.data.filter((p) => String(p._id) !== String(property._id)),
              }
            })
            if (drawer && String(drawer._id) === String(property._id)) setDrawer(null)
            showToast('Listing deleted')
          })
          .catch((e) => showToast(e?.message || 'Could not delete'))
        break
      case 'sale':
        openSale(property)
        break
      case 'insights':
        navigate(`/admin/properties/${property._id}/insights`)
        break
      default:
        showToast('Action recorded')
    }
  }

  const drawerIdx = drawer ? filtered.findIndex((p) => p._id === drawer._id) : -1
  const kpis = [
    { tone: 'sky', icon: 'home', label: 'Total Properties', value: stats.total, delta: stats.totalDelta, status: 'all' },
    { tone: 'violet', icon: 'active', label: 'Active Properties', value: stats.active, sub: 'Live on marketplace', status: 'active' },
    { tone: 'emerald', icon: 'contract', label: 'Under Contract', value: stats.under, sub: 'Escrow in progress', status: 'under_contract' },
    { tone: 'amber', icon: 'sold', label: 'Sold Properties', value: stats.sold, sub: 'Closed deals', status: 'sold', emphasize: true },
    { tone: 'cyan', icon: 'views', label: 'Total Views', value: stats.totalViews, sub: 'Across all listings' },
    { tone: 'rose', icon: 'leads', label: 'Total Inquiries', value: stats.totalLeads, sub: 'Buyer messages' },
  ]

  const soldKpis = [
    { tone: 'amber', icon: 'active', label: 'Total Sold Properties', value: soldStats.total },
    { tone: 'emerald', icon: 'calendar', label: 'Sold This Month', value: soldStats.month },
    { tone: 'sky', icon: 'calendar', label: 'Sold This Year', value: soldStats.year },
    { tone: 'violet', icon: 'clock', label: 'Avg. Days on Market', value: soldStats.avgDays, raw: soldStats.avgDays == null ? '—' : null },
    {
      tone: 'teal',
      icon: 'layers',
      label: 'Total Sales Volume',
      value: soldStats.volume,
      raw: soldStats.volume == null ? '—' : formatMoney(soldStats.volume),
      sub: soldStats.pricedCount && soldStats.pricedCount < soldStats.total ? `${soldStats.pricedCount} of ${soldStats.total} with a sale price` : null,
    },
  ]

  const pillCounts = {
    all: stats.total,
    active: stats.active,
    under_contract: stats.under,
    sold: stats.sold,
    pending: stats.pending,
    paused: stats.paused,
  }

  void ccData

  return (
    <div className="um pm-page">
      <header className="pm-head">
        <div>
          <h1>{soldView ? 'Sold Properties' : 'All Properties'}</h1>
          <p>{soldView ? 'A complete history of closed deals and performance.' : 'Manage marketplace listings, sellers, and performance.'}</p>
        </div>
        <div className="pm-head-actions">
          <button
            type="button"
            className={`pm-btn${isFetching || isLoading ? ' spinning' : ''}`}
            onClick={() => { refetch(); refetchAll() }}
            disabled={isFetching || isLoading}
          >
            <Icon name="refresh" size={14} />
            Refresh
          </button>
          <button type="button" className="pm-btn" onClick={() => exportCsv(filtered)}>
            <Icon name="download" size={14} /> Export
          </button>
          {soldView ? (
            <button type="button" className="pm-btn gold" onClick={() => openSale(null)}>
              <Icon name="plus" size={14} /> Add Sold Property
            </button>
          ) : (
            <button
              type="button"
              className="pm-btn gold"
              onClick={() => showToast('Sellers create listings in the main app. Use Login as User on a seller profile to list for them.')}
            >
              <Icon name="plus" size={14} /> How to add a listing
            </button>
          )}
        </div>
      </header>

      <section className={`pm-kpis${soldView ? ' sold' : ''}`} aria-label={soldView ? 'Sold Properties Summary Metrics' : 'Properties Summary Metrics'}>
        {(soldView ? soldKpis : kpis).map((k) => (
          <button
            key={k.label}
            type="button"
            className={`pm-kpi k-${k.tone}${k.emphasize ? ' emphasize' : ''}${k.status && statusPill === k.status ? ' active' : ''}${k.status ? ' is-link' : ''}`}
            onClick={k.status ? () => selectStatus(k.status) : undefined}
            disabled={!k.status}
          >
            <span className="pm-kpi-head">
              <span className="pm-kpi-label">{k.label}</span>
              <span className="pm-kpi-icon"><Icon name={k.icon} size={14} /></span>
            </span>
            <span className="pm-kpi-value">{isLoading ? '…' : (k.raw != null ? k.raw : Number(k.value).toLocaleString())}</span>
            {k.delta != null ? (
              <span className={`pm-kpi-delta${k.delta >= 0 ? ' up' : ' down'}`}>
                {k.delta >= 0 ? '+' : ''}{k.delta}% vs last 7 days
              </span>
            ) : k.sub ? (
              <span className="pm-kpi-sub">{k.sub}</span>
            ) : null}
          </button>
        ))}
      </section>

      <section className="pm-toolbar pm-surface-card" aria-label="Search and Status Filters">
        <div className="pm-search-row">
          <div className="pm-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              placeholder="Search by address, property ID, seller, city, or ZIP.." aria-label="Search by address, property ID, seller, city, or ZIP"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {soldView && (
            <>
              <label className="pm-sold-select">
                <Icon name="calendar" size={15} />
                <Select className="um-select" value={soldRange} onChange={(e) => setSoldRange(e.target.value)} aria-label="Sold date">
                  <option value="all">Sold Date: All Time</option>
                  <option value="month">Sold Date: This Month</option>
                  <option value="30d">Sold Date: Last 30 Days</option>
                  <option value="year">Sold Date: This Year</option>
                  <option value="lastyear">Sold Date: Last Year</option>
                </Select>
              </label>
              <label className="pm-sold-select">
                <Icon name="pin" size={15} />
                <Select className="um-select" value={filters.state} onChange={(e) => setFilter('state', e.target.value)} aria-label="Location">
                  <option value="all">All Locations</option>
                  {states.map((st) => <option key={st} value={st}>{st}</option>)}
                </Select>
              </label>
              <label className="pm-sold-select">
                <Icon name="user" size={15} />
                <Select className="um-select" value={filters.seller} onChange={(e) => setFilter('seller', e.target.value)} aria-label="Seller">
                  <option value="all">All Sellers</option>
                  {sellers.map((sl) => <option key={sl._id} value={sl._id}>{sl.name || sl.email}</option>)}
                </Select>
              </label>
            </>
          )}
          <button type="button" className="pm-btn pm-more-btn" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore}>
            <Icon name="sliders" size={14} />
            More Filters
          </button>
        </div>

        <div className={`pm-more-filters${showMore ? '' : ' is-hidden'}`}>
          <Select className="um-select" value={filters.listingType} onChange={(e) => setFilter('listingType', e.target.value)}>
            <option value="all">All Listing Types</option>
            <option value="featured">Featured</option>
            <option value="premium">Premium</option>
            <option value="exclusive">Exclusive Off-Market</option>
            <option value="standard">Standard</option>
          </Select>
          <Select className="um-select" value={filters.featured} onChange={(e) => setFilter('featured', e.target.value)}>
            <option value="all">Featured</option>
            <option value="yes">Featured only</option>
            <option value="no">Not featured</option>
          </Select>
          <Select className="um-select" value={filters.beds} onChange={(e) => setFilter('beds', e.target.value)}>
            <option value="all">Bedrooms</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+ beds</option>)}
          </Select>
          <Select className="um-select" value={filters.baths} onChange={(e) => setFilter('baths', e.target.value)}>
            <option value="all">Bathrooms</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+ baths</option>)}
          </Select>
          <Select className="um-select" value={filters.state} onChange={(e) => setFilter('state', e.target.value)}>
            <option value="all">All States</option>
            {states.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select className="um-select" value={filters.seller} onChange={(e) => setFilter('seller', e.target.value)}>
            <option value="all">All Sellers</option>
            {sellers.map((s) => <option key={s._id} value={s._id}>{s.name || s.email}</option>)}
          </Select>
          <Select className="um-select" value={filters.listed} onChange={(e) => setFilter('listed', e.target.value)}>
            <option value="all">Date Listed</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </Select>
          <input className="um-select pm-price-input" type="number" placeholder="Min $" aria-label="Min $" value={filters.priceMin} onChange={(e) => setFilter('priceMin', e.target.value)} />
          <input className="um-select pm-price-input" type="number" placeholder="Max $" aria-label="Max $" value={filters.priceMax} onChange={(e) => setFilter('priceMax', e.target.value)} />
          <button type="button" className="pm-reset" onClick={resetFilters}>Reset Filters</button>
        </div>

        <div className="pm-pills">
          {(soldView ? [{ id: 'all-sold', label: 'All' }, { id: 'sold', label: 'Sold' }] : STATUS_PILLS).map((s) => (
            <button
              key={s.id}
              type="button"
              className={`pm-pill${statusPill === s.id ? ' active' : ''}`}
              onClick={() => (s.id === 'all-sold' ? resetFilters() : selectStatus(s.id))}
            >
              {s.label}
              <span className="count">{s.id === 'all-sold' ? stats.sold : (pillCounts[s.id] ?? 0)}</span>
            </button>
          ))}
        </div>
      </section>

      {selected.size > 0 && (
        <div className="um-bulk">
          <strong>{selected.size} selected</strong>
          <div className="um-bulk-actions">
            <button type="button" className="um-btn sm" onClick={() => bulkStatus(null)}>Approve</button>
            <button type="button" className="um-btn sm" onClick={() => applyPropertyPatch(selectedList, { featured: true }, 'Featured selected listings')}>Feature</button>
            <button type="button" className="um-btn sm" onClick={() => {
              const live = selectedList.filter(canPause)
              if (!live.length) { showToast('None of the selected listings can be paused'); return }
              applyPropertyPatch(live, { adminStatus: 'paused' }, `Paused ${live.length} listing${live.length === 1 ? '' : 's'}`)
            }}>Pause</button>
            <button type="button" className="um-btn sm" onClick={() => bulkStatus('rejected')}>Reject</button>
            <button type="button" className="um-btn sm" onClick={() => exportCsv(selectedList)}>Export</button>
            <button
              type="button"
              className="um-btn sm danger"
              onClick={async () => {
                if (!window.confirm(`Delete ${selectedList.length} listing(s)? This cannot be undone.`)) return
                try {
                  await Promise.all(selectedList.map((p) => deletePropertyMutation.mutateAsync(p._id)))
                  queryClient.setQueriesData({ queryKey: ['admin', 'properties'] }, (old) => {
                    if (!old?.data) return old
                    const ids = new Set(selectedList.map((p) => String(p._id)))
                    return { ...old, data: old.data.filter((p) => !ids.has(String(p._id))) }
                  })
                  setSelected(new Set())
                  showToast('Listings deleted')
                } catch (e) {
                  showToast(e?.message || 'Could not delete')
                }
              }}
            >
              Delete
            </button>
            <button type="button" className="um-btn sm ghost" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        </div>
      )}

      <AdminPropertiesTable
        variant={soldView ? 'sold' : 'all'}
        properties={pageItems}
        loading={isLoading}
        error={error}
        selected={selected}
        onToggle={toggle}
        onToggleAll={toggleAll}
        page={page}
        pages={pages}
        total={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(1) }}
        onRowClick={(p) => { setDrawer(p); setDrawerTab('overview') }}
        openId={drawer?._id}
        onAction={handleAction}
        onSellerClick={(id) => navigate(`/admin/users/${id}`)}
      />

      {drawer && (
        <PropertyDrawer
          key={drawer._id}
          property={drawer}
          index={drawerIdx}
          total={filtered.length}
          soldView={statusPill === 'sold'}
          tab={drawerTab}
          onTab={setDrawerTab}
          onPrev={() => { if (drawerIdx > 0) { setDrawer(filtered[drawerIdx - 1]); setDrawerTab('overview') } }}
          onNext={() => { if (drawerIdx >= 0 && drawerIdx < filtered.length - 1) { setDrawer(filtered[drawerIdx + 1]); setDrawerTab('overview') } }}
          onClose={() => setDrawer(null)}
          allProperties={enriched}
          onSelectProperty={(p) => { setDrawer(p); setDrawerTab('overview') }}
          onAction={handleAction}
          onSale={(p) => openSale(p)}
          onOpenInsights={(p) => navigate(`/admin/properties/${p._id}/insights`)}
          onOpenProfile={(uid) => navigate(`/admin/users/${uid}`)}
          onToast={showToast}
        />
      )}

      {saleModal && (
        <div className="pm-sale-wrap" role="dialog" aria-modal="true" aria-label="Record sale">
          <div className="pm-sale-backdrop" onClick={() => setSaleModal(null)} />
          <div className="pm-sale">
            <h3>{saleModal.mode === 'add' ? 'Add Sold Property' : saleModal.mode === 'edit' ? 'Edit Sale Details' : 'Mark as Sold'}</h3>
            <p>Record the real closing price and date. Leave the price blank if it is not known.</p>
            <label>
              Property
              {saleModal.property ? (
                <input value={saleModal.property.title || saleModal.property.address} disabled />
              ) : (
                <Select className="um-select" value={saleForm.propertyId} onChange={(e) => setSaleForm((f) => ({ ...f, propertyId: e.target.value }))}>
                  <option value="">Select a listing…</option>
                  {enriched.filter((p) => p.displayStatus !== 'sold').map((p) => (
                    <option key={p._id} value={p._id}>{(p.title || 'Untitled')} — {p.cityState}</option>
                  ))}
                </Select>
              )}
            </label>
            <label>
              Sale price (USD)
              <input type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 410000" aria-label="e.g. 410000" value={saleForm.price} onChange={(e) => setSaleForm((f) => ({ ...f, price: e.target.value }))} />
            </label>
            <label>
              Sold date
              <input type="date" max={new Date().toISOString().slice(0, 10)} value={saleForm.date} onChange={(e) => setSaleForm((f) => ({ ...f, date: e.target.value }))} />
            </label>
            {saleError && <div className="pm-sale-error" role="alert">{saleError}</div>}
            <div className="pm-sale-foot">
              <button type="button" className="pm-btn" onClick={() => setSaleModal(null)}>Cancel</button>
              <button type="button" className="pm-btn gold" onClick={submitSale} disabled={recordSale.isPending}>{recordSale.isPending ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="um-toast pm-toast" role="status" aria-live="polite">
          <span className="pm-toast-dot" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}

export default AdminProperties
