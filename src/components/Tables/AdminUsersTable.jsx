import { useEffect, useRef, useState } from 'react'
import { formatDate, timeAgo, money } from '../../utils/userAdmin'

const MENU = [
  {
    label: 'Account',
    items: [
      { id: 'view', label: 'View Profile' },
      { id: 'edit', label: 'Edit User' },
      { id: 'pause', label: 'Pause Account' },
      { id: 'suspend', label: 'Suspend Account', danger: true },
      { id: 'reactivate', label: 'Reactivate Account' },
      { id: 'impersonate', label: 'Login as User (Impersonate)' },
    ],
  },
  {
    label: 'Subscription & Billing',
    items: [
      { id: 'upgrade', label: 'Upgrade / Change Subscription' },
      { id: 'coupon', label: 'Give Coupon' },
      { id: 'credit', label: 'Grant Credit' },
      { id: 'payments', label: 'View Payment History' },
      { id: 'invoices', label: 'View Invoices' },
    ],
  },
  {
    label: 'Communication',
    items: [
      { id: 'email', label: 'Send Email' },
      { id: 'sms', label: 'Send SMS' },
      { id: 'whatsapp', label: 'Send WhatsApp' },
      { id: 'chats', label: 'View Conversations' },
    ],
  },
  {
    label: 'Security',
    items: [
      { id: 'loginHistory', label: 'View Login History' },
      { id: 'ipHistory', label: 'View IP History' },
      { id: 'devices', label: 'View Device & Browser' },
      { id: 'resetPassword', label: 'Reset Password' },
      { id: 'verifyEmail', label: 'Verify Email' },
      { id: 'verifyPhone', label: 'Verify Phone' },
    ],
  },
  {
    label: 'Internal',
    items: [
      { id: 'notes', label: 'Add Admin Notes' },
      { id: 'tags', label: 'Add Tags' },
    ],
  },
]

const AdminUsersTable = ({
  users,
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
  openUserId,
  onAction,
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

  const allOnPageSelected = users.length > 0 && users.every((u) => selected.has(u._id))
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
          <strong>Couldn&apos;t load users</strong>
          {error.message || 'Please try again'}
        </div>
      </div>
    )
  }

  return (
    <div className="um-table-card">
      <div className="um-table-scroll">
        <table className="um-table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>
                <input
                  type="checkbox"
                  className="um-check"
                  checked={allOnPageSelected}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  aria-label="Select all on page"
                />
              </th>
              <th>User</th>
              <th>Email</th>
              <th>Role</th>
              <th>Subscription</th>
              <th>Status</th>
              <th>Verified</th>
              <th>Country</th>
              <th>Last IP</th>
              <th>Registered</th>
              <th>Last Active</th>
              <th>Revenue</th>
              <th>Listings / BB</th>
              <th style={{ width: 48 }} />
            </tr>
          </thead>
          <tbody>
            {loading && users.length === 0 ? (
              [...Array(6)].map((_, i) => (
                <tr key={i}>
                  <td colSpan={14}><div className="um-skel" style={{ height: 36, margin: '6px 0' }} /></td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={14}>
                  <div className="um-empty">
                    <strong>No users match your filters</strong>
                    Try adjusting search or filter criteria
                  </div>
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const roleKey = String(u.role || 'buyer').toLowerCase()
                const subKey = String(u.subscription || 'free').toLowerCase()
                return (
                  <tr
                    key={u._id}
                    className={`${selected.has(u._id) ? 'is-selected' : ''} ${openUserId === u._id ? 'is-open' : ''}`}
                    onClick={() => onRowClick(u)}
                  >
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="um-check"
                        checked={selected.has(u._id)}
                        onChange={() => onToggle(u._id)}
                        aria-label={`Select ${u.name || u.email}`}
                      />
                    </td>
                    <td>
                      <div className="um-user-cell">
                        {u.imgUrl ? (
                          <img className="um-avatar" src={u.imgUrl} alt="" />
                        ) : (
                          <span className="um-avatar">{(u.name || u.email || '?').charAt(0).toUpperCase()}</span>
                        )}
                        <div className="um-user-copy">
                          <strong>{u.name || 'Unnamed user'}</strong>
                          {u.phone && <span>{u.phone}</span>}
                        </div>
                      </div>
                    </td>
                    <td><span className="um-email">{u.email || '—'}</span></td>
                    <td><span className={`um-badge ${roleKey}`}>{u.role}</span></td>
                    <td><span className={`um-sub ${subKey}`}>{u.subscription}</span></td>
                    <td>
                      <span className="um-status">
                        <i className={`um-dot ${u.status}`} />
                        {u.status.charAt(0).toUpperCase() + u.status.slice(1)}
                      </span>
                    </td>
                    <td>
                      <span className={`um-verify ${u.verified ? 'yes' : 'no'}`}>
                        {u.verified ? '✓ Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td>
                      <span className="um-country">{u.country}</span>
                    </td>
                    <td>
                      <span className="um-muted">{u.lastIp}</span>
                    </td>
                    <td><span className="um-muted">{formatDate(u.registeredAt)}</span></td>
                    <td><span className="um-muted">{timeAgo(u.lastActive)}</span></td>
                    <td><span className="um-num money">{money(u.revenue)}</span></td>
                    <td>
                      <div className="um-counts">
                        <span>{u.listingsCount} listings</span>
                        <em>{u.buyBoxCount ? 'Buy Box done' : 'No Buy Box'}</em>
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="um-actions-wrap" ref={menuId === u._id ? menuRef : null}>
                        <button
                          type="button"
                          className={`um-more${menuId === u._id ? ' open' : ''}`}
                          aria-label="Actions"
                          onClick={() => setMenuId(menuId === u._id ? null : u._id)}
                        >
                          ⋮
                        </button>
                        {menuId === u._id && (
                          <div className="um-menu">
                            {MENU.map((group, gi) => (
                              <div key={group.label}>
                                {gi > 0 && <div className="um-menu-sep" />}
                                <div className="um-menu-label">{group.label}</div>
                                {group.items.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    className={item.danger ? 'danger' : ''}
                                    onClick={() => {
                                      setMenuId(null)
                                      onAction(item.id, u)
                                    }}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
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
          <button type="button" className="um-page-btn" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            ‹
          </button>
          {pageButtons().map((p) => (
            <button
              key={p}
              type="button"
              className={`um-page-btn${p === page ? ' active' : ''}`}
              onClick={() => onPageChange(p)}
            >
              {p}
            </button>
          ))}
          <button type="button" className="um-page-btn" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
            ›
          </button>
        </div>
        <select
          className="um-select"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          aria-label="Items per page"
        >
          {[10, 25, 50, 100].map((n) => (
            <option key={n} value={n}>{n} per page</option>
          ))}
        </select>
      </div>
    </div>
  )
}

export default AdminUsersTable
