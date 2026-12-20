import { useEffect, useRef, useState } from 'react'
import { formatDate, formatMoney, listingTypeLabel } from '../../utils/propertyAdmin'
import { Select, TableScroll } from '../ui'
import { formatPhone } from '../../utils/phone'

const MENU = [
  { id: 'view', label: 'View Property' },
  { id: 'edit', label: 'Edit Property' },
  { id: 'feature', label: 'Feature / Highlight Listing' },
  { id: 'pause', label: 'Pause / Unpublish Listing' },
  { id: 'approve', label: 'Approve Listing' },
  { id: 'reject', label: 'Reject Listing', danger: true },
  { id: 'link', label: 'Copy Public Link' },
  { id: 'seller', label: 'View Seller Profile' },
  { id: 'duplicate', label: 'Duplicate Listing' },
  { id: 'delete', label: 'Delete Listing', danger: true },
]

const SOLD_MENU_ITEM = { id: 'sale', label: 'Edit Sale Details' }

const Svg = ({ children, size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const statusLabel = (s) => String(s || 'active').replace(/_/g, ' ')

const AdminPropertiesTable = ({
  properties,
  loading,
  error,
  selected,
  onToggle,
  onToggleAll,
  page,
  pages,
  total,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onRowClick,
  openId,
  onAction,
  onSellerClick,
  variant = 'all',
}) => {
  const sold = variant === 'sold'
  const cols = sold ? 11 : 10
  const menuItems = sold ? [SOLD_MENU_ITEM, ...MENU] : MENU
  const [menuId, setMenuId] = useState(null)
  const menuRef = useRef(null)

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuId(null)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const allOnPage = properties.length > 0 && properties.every((p) => selected.has(p._id))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  const pageButtons = () => {
    const btns = []
    const max = Math.min(pages, 7)
    let start = Math.max(1, page - 3)
    let end = Math.min(pages, start + max - 1)
    start = Math.max(1, end - max + 1)
    for (let i = start; i <= end; i++) btns.push(i)
    return btns
  }

  if (error) {
    return (
      <div className="um-table-card pm-table-card pm-surface-card">
        <div className="um-empty pm-empty">
          <strong>Couldn&apos;t load properties</strong>
          {error.message || 'Please try again'}
        </div>
      </div>
    )
  }

  return (
    <div className="um-table-card pm-table-card pm-surface-card">
      <TableScroll className="pm-table-wrap">
        <table className={`um-table pm-table${sold ? ' is-sold' : ''}`}>
          <thead>
            <tr>
              <th className="pm-col-check">
                <input
                  type="checkbox"
                  className="um-check"
                  checked={allOnPage}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  aria-label="Select all"
                />
              </th>
              <th className="pm-col-prop">Property</th>
              <th className="pm-col-seller">{sold ? 'Seller' : 'Owner / Seller'}</th>
              {sold ? (
                <>
                  <th className="pm-col-money">List Price</th>
                  <th className="pm-col-money">Sale Price</th>
                  <th className="pm-col-date">Sold Date</th>
                  <th className="pm-col-num pm-col-dom">Days on Market</th>
                  <th className="pm-col-num">Views</th>
                </>
              ) : (
                <>
                  <th className="pm-col-type">Type</th>
                  <th className="pm-col-date">Listed</th>
                  <th className="pm-col-num">Views</th>
                  <th className="pm-col-num">Saved</th>
                  <th className="pm-col-num">Offers</th>
                </>
              )}
              <th className="pm-col-status">Status</th>
              <th className="pm-col-menu" />
            </tr>
          </thead>
          <tbody>
            {loading && properties.length === 0 ? (
              [...Array(6)].map((_, i) => (
                <tr key={i}>
                  <td colSpan={cols}><div className="um-skel" style={{ height: 40, margin: '6px 0' }} /></td>
                </tr>
              ))
            ) : properties.length === 0 ? (
              <tr>
                <td colSpan={cols}>
                  <div className="um-empty pm-empty">No properties match the active filters.</div>
                </td>
              </tr>
            ) : (
              properties.map((p) => {
                const eng = p.engagement || {}
                return (
                  <tr
                    key={p._id}
                    className={`${selected.has(p._id) ? 'is-selected' : ''} ${openId === p._id ? 'is-open' : ''}`}
                    onClick={() => onRowClick(p)}
                  >
                    <td className="pm-col-check" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="um-check"
                        aria-label={`Select ${p.title || p.address || "listing"}`}
                        checked={selected.has(p._id)}
                        onChange={() => onToggle(p._id)}
                      />
                    </td>
                    <td className="pm-col-prop">
                      <div className="pm-prop">
                        <div className={`pm-thumb st-${p.displayStatus}`}>
                          {p.image ? (
                            <img src={p.image} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                          ) : (
                            <Svg size={18}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /></Svg>
                          )}
                        </div>
                        <div className="pm-prop-copy">
                          <strong>{p.title || 'Untitled listing'}</strong>
                          <span>{p.cityState || p.address}</span>
                        </div>
                      </div>
                    </td>
                    <td className="pm-col-seller" onClick={(e) => e.stopPropagation()}>
                      {p.owner ? (
                        <button
                          type="button"
                          className="um-user-cell seller-cell"
                          title={p.owner.email || p.owner.name || ''}
                          onClick={() => onSellerClick(p.owner._id)}
                        >
                          {p.owner.imgUrl ? (
                            <img className="um-avatar" src={p.owner.imgUrl} alt="" />
                          ) : (
                            <span className="um-avatar">{(p.owner.name || p.owner.email || '?').charAt(0).toUpperCase()}</span>
                          )}
                          <div className="um-user-copy">
                            <strong>{p.owner.name || 'Unknown'}</strong>
                            {p.owner.email ? <span>{p.owner.email}</span> : null}
                            {p.owner.phone ? <span className="um-user-phone">{formatPhone(p.owner.phone)}</span> : null}
                          </div>
                        </button>
                      ) : (
                        <span className="um-muted">—</span>
                      )}
                    </td>
                    {sold ? (
                      <>
                        <td className="pm-col-money"><span className="pm-money">{formatMoney(p.price)}</span></td>
                        <td className="pm-col-money"><span className="pm-money sale">{p.salePrice != null ? formatMoney(p.salePrice) : '—'}</span></td>
                        <td className="pm-col-date"><span className="pm-money">{p.soldAt ? formatDate(p.soldAt) : '—'}</span></td>
                        <td className="pm-col-num pm-col-dom"><span className="um-num">{p.soldAt && p.createdAt ? Math.max(0, Math.floor((new Date(p.soldAt) - new Date(p.createdAt)) / 86400000)) : '—'}</span></td>
                        <td className="pm-col-num"><span className="um-num">{Number(eng.views || 0).toLocaleString()}</span></td>
                      </>
                    ) : (
                      <>
                        <td className="pm-col-type">
                          <span className={`pm-type ${p.listingType}`}>{listingTypeLabel(p.listingType)}</span>
                        </td>
                        <td className="pm-col-date"><span className="um-muted">{formatDate(p.createdAt)}</span></td>
                        <td className="pm-col-num"><span className="um-num">{Number(eng.views || 0).toLocaleString()}</span></td>
                        <td className="pm-col-num"><span className="um-num">{Number(eng.saves || 0).toLocaleString()}</span></td>
                        <td className="pm-col-num"><span className="um-num">{Number(eng.offers || 0).toLocaleString()}</span></td>
                      </>
                    )}
                    <td className="pm-col-status">
                      <span className={`pm-status ${p.displayStatus}`}>{statusLabel(p.displayStatus)}</span>
                    </td>
                    <td className="pm-col-menu" onClick={(e) => e.stopPropagation()}>
                      <div className="um-actions-wrap um-row-actions" ref={menuId === p._id ? menuRef : null}>
                        <button
                          type="button"
                          className="um-edit-btn"
                          aria-label={`Edit ${p.title || 'listing'}`}
                          title={sold ? 'Edit sale details' : 'Edit property'}
                          onClick={() => onAction(sold ? 'sale' : 'edit', p)}
                        >
                          <Svg size={15}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></Svg>
                        </button>
                        <button
                          type="button"
                          className={`um-more${menuId === p._id ? ' open' : ''}`}
                          aria-label={`More actions for ${p.title || 'listing'}`}
                          onClick={() => setMenuId(menuId === p._id ? null : p._id)}
                        >
                          <Svg size={16}><circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" /></Svg>
                        </button>
                        {menuId === p._id && (
                          <div className="um-menu">
                            {menuItems.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                className={item.danger ? 'danger' : ''}
                                onClick={() => {
                                  setMenuId(null)
                                  onAction(item.id, p)
                                }}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </TableScroll>

      <div className="um-pager pm-pager">
        <div className="um-pager-info">
          Showing {from}–{to} of {total.toLocaleString()}
        </div>
        <div className="pm-pager-right">
          <div className="um-pager-controls">
            <button type="button" className="um-page-btn" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              <Svg><path d="m15 18-6-6 6-6" /></Svg>
            </button>
            {pageButtons().map((n) => (
              <button key={n} type="button" className={`um-page-btn${n === page ? ' active' : ''}`} onClick={() => onPageChange(n)}>{n}</button>
            ))}
            <button type="button" className="um-page-btn" aria-label="Next page" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
              <Svg><path d="m9 18 6-6-6-6" /></Svg>
            </button>
          </div>
          <Select className="um-select" aria-label="Rows per page" value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))}>
            {[5, 8, 10, 25].map((n) => <option key={n} value={n}>{n} per page</option>)}
          </Select>
        </div>
      </div>
    </div>
  )
}

export default AdminPropertiesTable
