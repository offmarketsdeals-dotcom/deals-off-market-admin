import { useEffect, useRef, useState } from 'react'
import { formatDate, listingTypeLabel } from '../../utils/propertyAdmin'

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
}) => {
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
      <div className="um-table-card">
        <div className="um-empty">
          <strong>Couldn&apos;t load properties</strong>
          {error.message || 'Please try again'}
        </div>
      </div>
    )
  }

  return (
    <div className="um-table-card">
      <div className="um-table-scroll">
        <table className="um-table pm-table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>
                <input
                  type="checkbox"
                  className="um-check"
                  checked={allOnPage}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  aria-label="Select all"
                />
              </th>
              <th>Property</th>
              <th>Owner / Seller</th>
              <th>Listing Type</th>
              <th>Date Listed</th>
              <th>Views</th>
              <th>Saved</th>
              <th>Matches</th>
              <th>Inquiries</th>
              <th>Offers</th>
              <th>Status</th>
              <th style={{ width: 48 }} />
            </tr>
          </thead>
          <tbody>
            {loading && properties.length === 0 ? (
              [...Array(6)].map((_, i) => (
                <tr key={i}>
                  <td colSpan={12}><div className="um-skel" style={{ height: 40, margin: '6px 0' }} /></td>
                </tr>
              ))
            ) : properties.length === 0 ? (
              <tr>
                <td colSpan={12}>
                  <div className="um-empty">
                    <strong>No properties match your filters</strong>
                    Try adjusting search or status pills
                  </div>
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
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="um-check"
                        checked={selected.has(p._id)}
                        onChange={() => onToggle(p._id)}
                      />
                    </td>
                    <td>
                      <div className="pm-prop">
                        <div className="pm-thumb">
                          {p.image ? <img src={p.image} alt="" /> : <span>🏠</span>}
                        </div>
                        <div className="pm-prop-copy">
                          <strong>{p.title || 'Untitled listing'}</strong>
                          <span>{p.address}</span>
                        </div>
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {p.owner ? (
                        <button
                          type="button"
                          className="um-user-cell"
                          style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}
                          onClick={() => onSellerClick(p.owner._id)}
                        >
                          {p.owner.imgUrl ? (
                            <img className="um-avatar" src={p.owner.imgUrl} alt="" />
                          ) : (
                            <span className="um-avatar">{(p.owner.name || p.owner.email || '?').charAt(0).toUpperCase()}</span>
                          )}
                          <div className="um-user-copy">
                            <strong>{p.owner.name || 'Unknown'}</strong>
                            <span>{p.owner.email}</span>
                          </div>
                        </button>
                      ) : (
                        <span className="um-muted">—</span>
                      )}
                    </td>
                    <td>
                      <span className={`pm-type ${p.listingType}`}>{listingTypeLabel(p.listingType)}</span>
                    </td>
                    <td><span className="um-muted">{formatDate(p.createdAt)}</span></td>
                    <td><span className="um-num">{Number(eng.views || 0).toLocaleString()}</span></td>
                    <td><span className="um-num">{Number(eng.saves || 0).toLocaleString()}</span></td>
                    <td><span className="um-num">{Number(eng.matches || 0).toLocaleString()}</span></td>
                    <td><span className="um-num">{Number(eng.leads || 0).toLocaleString()}</span></td>
                    <td><span className="um-num">{Number(eng.offers || 0).toLocaleString()}</span></td>
                    <td>
                      <span className={`pm-status ${p.displayStatus}`}>{statusLabel(p.displayStatus)}</span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="um-actions-wrap" ref={menuId === p._id ? menuRef : null}>
                        <button
                          type="button"
                          className={`um-more${menuId === p._id ? ' open' : ''}`}
                          aria-label="Actions"
                          onClick={() => setMenuId(menuId === p._id ? null : p._id)}
                        >
                          ⋮
                        </button>
                        {menuId === p._id && (
                          <div className="um-menu">
                            {MENU.map((item) => (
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
      </div>

      <div className="um-pager">
        <div className="um-pager-info">
          Showing {from}–{to} of {total.toLocaleString()}
        </div>
        <div className="um-pager-controls">
          <button type="button" className="um-page-btn" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>‹</button>
          {pageButtons().map((n) => (
            <button key={n} type="button" className={`um-page-btn${n === page ? ' active' : ''}`} onClick={() => onPageChange(n)}>{n}</button>
          ))}
          <button type="button" className="um-page-btn" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>›</button>
        </div>
        <select className="um-select" value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))}>
          {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}
        </select>
      </div>
    </div>
  )
}

export default AdminPropertiesTable
