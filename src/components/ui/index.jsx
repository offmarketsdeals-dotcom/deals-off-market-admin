import { useEffect, useRef, useState } from 'react'
import './ui.css'
export { default as Select } from './Select.jsx'

export { default as Drawer } from '../Drawer/AdminDrawer'

const cx = (...parts) => parts.filter(Boolean).join(' ')
const fmt = (v) => (typeof v === 'number' ? v.toLocaleString() : v)

/** Grid of KpiCard tiles. All tiles share one height. cols: 2-7. */
export const KpiGrid = ({ cols = 4, className, children }) => (
  <div className={cx('ui-kpis', className)} data-cols={cols}>{children}</div>
)

/** One KPI tile. icon is a ReactNode. tone: blue|purple|orange|green|teal|pink|red|indigo|gold|gray. */
export const KpiCard = ({ tone = 'gray', icon, label, value, sub, delta, deltaLabel = 'vs last 7 days', onClick, title, active }) => {
  const clickable = typeof onClick === 'function'
  return (
    <button
      type="button"
      className={cx('ui-kpi', `ui-t-${tone}`, clickable && 'is-link', active && 'is-active')}
      aria-pressed={active == null ? undefined : active}
      onClick={onClick}
      disabled={!clickable}
      title={title}
    >
      <span className="ui-kpi-head">
        {icon && <span className="ui-kpi-icon">{icon}</span>}
        <span className="ui-kpi-label">{label}</span>
      </span>
      <span className="ui-kpi-value">{value == null || value === '' ? 'N/A' : fmt(value)}</span>
      {sub && <span className="ui-kpi-sub">{sub}</span>}
      {delta != null && (
        <span className={cx('ui-kpi-delta', delta >= 0 ? 'up' : 'down')}>
          {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}% {deltaLabel}
        </span>
      )}
    </button>
  )
}

/** Surface card with optional header. flush removes padding (tables, lists). */
export const Card = ({ title, note, action, flush = false, className, children }) => (
  <section className={cx('ui-card', flush && 'is-flush', className)}>
    {(title || action) && (
      <div className="ui-card-head" style={flush ? { padding: '16px 20px 0', marginBottom: 12 } : undefined}>
        <div>
          {title && <h3 className="ui-card-title">{title}</h3>}
          {note && <p className="ui-card-note">{note}</p>}
        </div>
        {action}
      </div>
    )}
    <div className="ui-card-body">{children}</div>
  </section>
)

/** Page title row with right-aligned actions. */
export const PageHeader = ({ title, subtitle, actions }) => (
  <header className="ui-pagehead">
    <div>
      <h2>{title}</h2>
      {subtitle && <p>{subtitle}</p>}
    </div>
    {actions && <div className="ui-pagehead-actions">{actions}</div>}
  </header>
)

/** Small pill. tone uses the same palette as KpiCard. */
export const Chip = ({ tone = 'gray', icon, children, title }) => (
  <span className={cx('ui-chip', `ui-t-${tone}`)} title={title}>
    {icon}
    {children}
  </span>
)

/** Button or link-button. variant: default|primary|danger. size: md|sm. Pass href for an anchor. */
export const ActionButton = ({ variant = 'default', size = 'md', icon, href, children, className, ...rest }) => {
  const cls = cx('ui-btn', variant !== 'default' && variant, size === 'sm' && 'sm', className)
  const body = (
    <>
      {icon}
      {children}
    </>
  )
  if (href) return <a className={cls} href={href} {...rest}>{body}</a>
  return <button type="button" className={cls} {...rest}>{body}</button>
}

const initialOf = (name) => (String(name || '?').trim().charAt(0) || '?').toUpperCase()

/** Round avatar; falls back to the initial when there is no photo or it fails to load. */
export const Avatar = ({ src, name, size = 34 }) => {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [src])
  const showImg = src && !failed
  return (
    <span className="ui-avatar" style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.4)) }}>
      {showImg
        ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
        : initialOf(name)}
    </span>
  )
}

const HomeGlyph = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" />
  </svg>
)

/** Image that shows a neutral placeholder when the URL is missing or broken (e.g. the dead photo host). */
export const ImageWithPlaceholder = ({ src, alt = '', width = 44, height = 44, radius, icon }) => {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [src])
  const showImg = src && !failed
  return (
    <span className="ui-img" style={{ width, height, borderRadius: radius }}>
      {showImg
        ? <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
        : (icon || <HomeGlyph size={Math.max(14, Math.round(Math.min(width, height) * 0.4))} />)}
    </span>
  )
}

/** Centered modal. Closes on Escape and backdrop click. width in px (default 1100). */
export const Modal = ({ open, onClose, title, subtitle, width = 1100, footer, children }) => {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="ui-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div
        className="ui-modal"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
        ref={ref}
        style={{ '--ui-modal-w': `${width}px` }}
      >
        <div className="ui-modal-head">
          <div>
            <h3 className="ui-modal-title">{title}</h3>
            {subtitle && <p className="ui-modal-sub">{subtitle}</p>}
          </div>
          <button type="button" className="ui-modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="ui-modal-body">{children}</div>
        {footer && <div className="ui-modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

/**
 * TableScroll: the one scroll area every admin data table sits in.
 * - Caps the height (about 70% of the screen, 360 to 760px) so the table body scrolls inside its card
 *   and the page never grows endlessly. Pass `maxHeight` to override.
 * - Keeps the header row pinned while the body scrolls.
 * - Scrolls sideways only when the table is genuinely wider than the card.
 * - Row action menus (.um-menu, .bb-row-menu) are floated with `position: fixed`
 *   so the scroll area never clips them.
 */
export const TableScroll = ({ className, maxHeight, style, children, ...rest }) => {
  const ref = useRef(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return undefined
    const place = (menu) => {
      const anchor = menu.parentElement
      if (!anchor) return
      const r = anchor.getBoundingClientRect()
      const gap = 4
      const below = window.innerHeight - r.bottom - 12
      const above = r.top - 12
      const h = Math.min(menu.scrollHeight || 260, 380)
      const up = below < h && above > below
      menu.style.position = 'fixed'
      menu.style.left = 'auto'
      menu.style.bottom = 'auto'
      menu.style.right = `${Math.max(8, window.innerWidth - r.right)}px`
      menu.style.top = `${up ? Math.max(8, r.top - h - gap) : r.bottom + gap}px`
      menu.style.maxHeight = `${Math.max(120, up ? above : below)}px`
      menu.style.overflowY = 'auto'
      menu.style.zIndex = '1000'
      menu.dataset.floated = '1'
    }
    const sel = '.um-menu:not(.um-menu-fixed), .bb-row-menu'
    const scan = () => root.querySelectorAll(sel).forEach(place)
    const mo = new MutationObserver(scan)
    mo.observe(root, { childList: true, subtree: true })
    root.addEventListener('scroll', scan, { passive: true })
    window.addEventListener('scroll', scan, { passive: true, capture: true })
    window.addEventListener('resize', scan)
    return () => {
      mo.disconnect()
      root.removeEventListener('scroll', scan)
      window.removeEventListener('scroll', scan, { capture: true })
      window.removeEventListener('resize', scan)
    }
  }, [])
  return (
    <div
      ref={ref}
      className={cx('ui-table-scroll', className)}
      style={maxHeight ? { ...style, '--ui-table-max': maxHeight } : style}
      {...rest}
    >
      {children}
    </div>
  )
}
