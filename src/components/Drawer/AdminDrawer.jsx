import { useEffect, useRef } from 'react'
import './AdminDrawer.css'

/**
 * Reusable right-side slide-out drawer (HubSpot / Intercom / Stripe style).
 *
 * Props:
 *  open        - boolean
 *  onClose     - () => void
 *  title       - string | ReactNode
 *  subtitle    - string | ReactNode  (optional)
 *  badge       - ReactNode (status badge, optional)
 *  avatar      - { src?, fallback? } (optional)
 *  tabs        - [{ id, label }]
 *  activeTab   - string (id)
 *  onTabChange - (id) => void
 *  actions     - ReactNode (header action buttons)
 *  onPrev      - () => void  (prev record, optional)
 *  onNext      - () => void  (next record, optional)
 *  prevLabel   - string
 *  nextLabel   - string
 *  children    - tab content
 *  width       - number (default 680)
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
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  children,
  width = 680,
}) => {
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      // Don't switch records while the admin is typing in a field.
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
        className="adrawer"
        style={{ '--drawer-w': `${width}px` }}
        role="dialog"
        aria-modal="true"
      >
        {/* Navigation arrows */}
        {(onPrev || onNext) && (
          <div className="adrawer-nav">
            <button
              type="button"
              disabled={!onPrev}
              onClick={onPrev}
              title={prevLabel || 'Previous'}
            >
              ← {prevLabel || 'Prev'}
            </button>
            <button
              type="button"
              disabled={!onNext}
              onClick={onNext}
              title={nextLabel || 'Next'}
            >
              {nextLabel || 'Next'} →
            </button>
          </div>
        )}

        {/* Header */}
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

        {/* Tabs */}
        {tabs && tabs.length > 0 && (
          <div className="adrawer-tabs" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                className={activeTab === t.id ? 'active' : ''}
                onClick={() => onTabChange(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="adrawer-body">{children}</div>
      </aside>
    </>
  )
}

export default AdminDrawer
