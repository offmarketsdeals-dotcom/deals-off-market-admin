import { useEffect, useRef, useState } from 'react'
import { formatDate, timeAgo } from '../../utils/userAdmin'
import { Select, TableScroll } from '../ui'
import { formatPhone } from '../../utils/phone'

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
      { id: 'delete', label: 'Delete User', danger: true },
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
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 })
  const menuRef = useRef(null)

  // The table wrapper forces overflow hidden, which clips an absolutely
  // positioned menu. Position it with `fixed` from the button's rect instead,
  // and flip it upward when there is not enough room below.
  const toggleMenu = (e, id) => {
    if (menuId === id) return setMenuId(null)
    const r = e.currentTarget.getBoundingClientRect()
    const menuH = 360
    const openUp = window.innerHeight - r.bottom < menuH && r.top > window.innerHeight - r.bottom
    setMenuPos({
      top: openUp ? Math.max(8, r.top - menuH - 4) : r.bottom + 4,
      right: Math.max(8, window.innerWidth - r.right),
      maxHeight: Math.min(menuH, (openUp ? r.top : window.innerHeight - r.bottom) - 12),
    })
    setMenuId(id)
  }

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuId(null)
    }
    // Scrolling the menu itself (it has its own scrollbar) must not close it;
    // only scrolling the page behind it should.
    const dismiss = (e) => {
      if (e?.type === 'scroll' && menuRef.current && menuRef.current.contains(e.target)) return
      setMenuId(null)
    }
    document.addEventListener('mousedown', close)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', dismiss)
    return () => {
      document.removeEventListener('mousedown', close)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
    }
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
    <div id="um-users-table" className="um-table-card um-users-table-card">
      <TableScroll className="um-users-table-wrap">
        <table className="um-table um-users-table">
          <thead>
            <tr>
              <th className="uu-col-check">
                <input
                  type="checkbox"
                  className="um-check"
                  checked={allOnPageSelected}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  aria-label="Select all on page"
                />
              </th>
              <th className="uu-col-user">User</th>
              <th className="uu-col-role">Role</th>
              <th className="uu-col-sub">Plan</th>
              <th className="uu-col-status">Status</th>
              <th className="uu-col-verify">Verified</th>
              <th className="uu-col-date">Registered</th>
              <th className="uu-col-active">Active</th>
              <th className="uu-col-bb">Listings / BB</th>
              <th className="uu-col-menu" />
            </tr>
          </thead>
          <tbody>
            {loading && users.length === 0 ? (
              [...Array(5)].map((_, i) => (
                <tr key={i}>
                  <td colSpan={10}><div className="um-skel" style={{ height: 36, margin: '6px 0' }} /></td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={10}>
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
                    <td className="uu-col-check" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="um-check"
                        checked={selected.has(u._id)}
                        onChange={() => onToggle(u._id)}
                        aria-label={`Select ${u.name || u.email}`}
                      />
                    </td>
                    <td className="uu-col-user">
                      <div className="um-user-cell">
                        {u.imgUrl ? (
                          <img className="um-avatar" src={u.imgUrl} alt="" width={36} height={36} />
                        ) : (
                          <span className="um-avatar">{(u.name || u.email || '?').charAt(0).toUpperCase()}</span>
                        )}
                        <div className="um-user-copy">
                          <strong>{u.name || 'Unnamed user'}</strong>
                          <span>{u.email || '—'}</span>
                          {u.phone ? <span className="um-user-phone">{formatPhone(u.phone)}</span> : null}
                        </div>
                      </div>
                    </td>
                    <td className="uu-col-role"><span className={`um-badge ${roleKey}`}>{u.role}</span></td>
                    <td className="uu-col-sub"><span className={`um-sub ${subKey}`}>{u.subscription}</span></td>
                    <td className="uu-col-status">
                      <span className="um-status">
                        <i className={`um-dot ${u.status}`} />
                        {u.status.charAt(0).toUpperCase() + u.status.slice(1)}
                      </span>
                    </td>
                    <td className="uu-col-verify">
                      <span className={`um-verify ${u.verified ? 'yes' : 'no'}`}>
                        {u.verified ? '✓ Yes' : 'No'}
                      </span>
                    </td>
                    <td className="uu-col-date"><span className="um-muted">{formatDate(u.registeredAt)}</span></td>
                    <td className="uu-col-active"><span className="um-muted">{timeAgo(u.lastActive)}</span></td>
                    <td className="uu-col-bb">
                      <div className="um-counts">
                        <span>{u.listingsCount} listings</span>
                        <em>{u.buyBoxCount ? 'Buy Box' : 'No BB'}</em>
                      </div>
                    </td>
                    <td className="uu-col-menu" onClick={(e) => e.stopPropagation()}>
                      <div className="um-actions-wrap um-row-actions" ref={menuId === u._id ? menuRef : null}>
                        <button
                          type="button"
                          className="um-edit-btn"
                          aria-label={`Edit ${u.name || u.email || 'user'}`}
                          title="Edit user"
                          onClick={() => onAction('edit', u)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className={`um-more${menuId === u._id ? ' open' : ''}`}
                          aria-label="Actions"
                          onClick={(e) => toggleMenu(e, u._id)}
                        >
                          ⋮
                        </button>
                        {menuId === u._id && (
                          <div className="um-menu um-menu-fixed" style={{ top: menuPos.top, right: menuPos.right, maxHeight: menuPos.maxHeight }}>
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
      </TableScroll>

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
        <Select
          className="um-select"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          aria-label="Items per page"
        >
          {[5, 8, 10, 25].map((n) => (
            <option key={n} value={n}>{n} per page</option>
          ))}
        </Select>
      </div>
    </div>
  )
}

export default AdminUsersTable
