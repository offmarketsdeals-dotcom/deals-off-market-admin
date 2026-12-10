import { useEffect, useRef } from 'react'
import './AdminDrawer.css'

/**
 * Reusable right-side slide-out drawer (HubSpot / Intercom / Stripe style).
 *
 * Props:
 *  open, onClose, title, subtitle, badge, avatar
 *  tabs, activeTab, onTabChange, actions, onPrev, onNext, prevLabel, nextLabel
 *  children, width
 *  variant     - 'default' | 'profile'
 *  coverSrc    - optional cover image URL (profile variant)
 *  contactActions - ReactNode (email / SMS icon buttons in profile header)
 */
const AdminDrawer = ({
  open,
  onClose,
  title,
  subtitle,
  badge,
  avatar,
  tabs,
  activeTab,
  onTabChange,
  actions,
  contactActions,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  children,
  width = 680,
  variant = 'default',
  coverSrc,
}) => {
  const ref = useRef(null)
  const isProfile = variant === 'profile'

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      const t = e.target
      const typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)
      if (typing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      if (e.key === 'ArrowLeft' && onPrev) onPrev()
      if (e.key === 'ArrowRight' && onNext) onNext()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose, onPrev, onNext])

  if (!open) return null

  return (
    <>
      <div className="adrawer-backdrop" onClick={onClose} />
      <aside
        ref={ref}
        className={`adrawer${isProfile ? ' is-profile' : ''}`}
        style={{ '--drawer-w': `${width}px` }}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Details'}
      >
        {!isProfile && (onPrev || onNext) && (
          <div className="adrawer-nav">
            <button type="button" disabled={!onPrev} onClick={onPrev} title={prevLabel || 'Previous'}>
              ← {prevLabel || 'Prev'}
            </button>
            <button type="button" disabled={!onNext} onClick={onNext} title={nextLabel || 'Next'}>
              {nextLabel || 'Next'} →
            </button>
          </div>
        )}

        {isProfile ? (
          <>
            <div
              className="adrawer-cover"
              style={coverSrc ? { backgroundImage: `url(${coverSrc})` } : undefined}
            >
              <button type="button" className="adrawer-cover-close" onClick={onClose} aria-label="Close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="adrawer-sheet">
              <div className="adrawer-profile">
                <div className="adrawer-profile-avatar">
                  {avatar?.src ? (
                    <img src={avatar.src} alt="" />
                  ) : (
                    <span>{avatar?.fallback || '?'}</span>
                  )}
                </div>
                <div className="adrawer-profile-meta">
                  <div className="adrawer-profile-title">
                    <h2>{title}</h2>
                    {badge != null && badge !== '' && (
                      <span className={`adrawer-status ${String(badge).toLowerCase()}`}>{badge}</span>
                    )}
                  </div>
                  {subtitle && <div className="adrawer-profile-sub">{subtitle}</div>}
                </div>
                <div className="adrawer-profile-actions">
                  {contactActions}
                  {actions}
                </div>
              </div>

              {tabs && tabs.length > 0 && (
                <div className="adrawer-tabs" role="tablist">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      className={activeTab === t.id ? 'active' : ''}
                      aria-selected={activeTab === t.id}
                      aria-label={t.label}
                      title={t.label}
                      onClick={() => onTabChange(t.id)}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="adrawer-body">{children}</div>
            </div>
          </>
        ) : (
          <>
            <header className="adrawer-head">
              <div className="adrawer-head-left">
                {avatar && (
                  <div className="adrawer-avatar">
                    {avatar.src ? (
                      <img src={avatar.src} alt="" />
                    ) : (
                      <span>{avatar.fallback || '?'}</span>
                    )}
                  </div>
                )}
                <div className="adrawer-head-meta">
                  <div className="adrawer-title">
                    {title}
                    {badge && <span className="adrawer-badge">{badge}</span>}
                  </div>
                  {subtitle && <div className="adrawer-subtitle">{subtitle}</div>}
                </div>
              </div>
              <div className="adrawer-head-right">
                {actions}
                <button type="button" className="adrawer-close" onClick={onClose} aria-label="Close">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </header>

            {tabs && tabs.length > 0 && (
              <div className="adrawer-tabs" role="tablist">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    className={activeTab === t.id ? 'active' : ''}
                    aria-selected={activeTab === t.id}
                    onClick={() => onTabChange(t.id)}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="adrawer-body">{children}</div>
          </>
        )}
      </aside>
    </>
  )
}

export default AdminDrawer
