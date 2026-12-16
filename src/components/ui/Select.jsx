import { Children, Fragment, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/** Flatten <option> children (arrays / fragments / conditionals) into { value, label, disabled }. */
const readOptions = (children) => {
  const out = []
  const walk = (nodes) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return
      if (child.type === Fragment) return walk(child.props.children)
      if (child.type === 'option') {
        const label = Children.toArray(child.props.children).join('')
        out.push({
          value: child.props.value !== undefined ? String(child.props.value) : label,
          label,
          disabled: !!child.props.disabled,
        })
      }
    })
  }
  walk(children)
  return out
}

/**
 * Accessible custom dropdown with the same API as a native <select>:
 * <Select value onChange={(e) => e.target.value} aria-label="Role"><option value="">All</option>…</Select>
 * Pattern: button[role=combobox] + listbox popup (aria-activedescendant), arrow/Home/End/Enter/Space/Esc/Tab,
 * type-ahead, click-outside, flips above when there is no room below.
 * Optional `icon` (ReactNode) is drawn inside the trigger, before the value, e.g. a calendar for date-range pickers.
 */
export default function Select({
  value, onChange, children, className = '', disabled = false, name, id,
  'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, title, placeholder, style, icon,
}) {
  const options = useMemo(() => readOptions(children), [children])
  const uid = useId()
  const listId = `${uid}-list`
  const triggerRef = useRef(null)
  const listRef = useRef(null)
  const typeahead = useRef({ text: '', timer: null })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [pos, setPos] = useState(null)

  const current = String(value ?? '')
  const selectedIndex = options.findIndex((o) => o.value === current)
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null

  const place = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const menuH = Math.min(280, options.length * 38 + 10)
    const below = window.innerHeight - r.bottom
    const up = below < menuH + 12 && r.top > below
    setPos({
      left: r.left,
      minWidth: r.width,
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
      maxHeight: Math.max(120, Math.min(280, (up ? r.top : below) - 16)),
    })
  }, [options.length])

  useLayoutEffect(() => { if (open) place() }, [open, place])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => {
      if (triggerRef.current?.contains(e.target) || listRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const onScroll = (e) => { if (!listRef.current?.contains(e.target)) setOpen(false) }
    const onResize = () => setOpen(false)
    document.addEventListener('mousedown', onDown)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  useEffect(() => {
    if (open && active >= 0) listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const enabled = (i) => options[i] && !options[i].disabled
  const step = (from, dir) => {
    let i = from
    for (let n = 0; n < options.length; n += 1) {
      i = (i + dir + options.length) % options.length
      if (enabled(i)) return i
    }
    return from
  }

  const openMenu = () => {
    if (disabled || options.length === 0) return
    setActive(selectedIndex >= 0 ? selectedIndex : step(-1, 1))
    setOpen(true)
  }

  const choose = (i) => {
    if (!enabled(i)) return
    setOpen(false)
    triggerRef.current?.focus()
    if (options[i].value !== current) {
      onChange?.({ target: { value: options[i].value, name }, currentTarget: { value: options[i].value, name } })
    }
  }

  const onKeyDown = (e) => {
    const k = e.key
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); openMenu() }
      return
    }
    if (k === 'ArrowDown') { e.preventDefault(); setActive((a) => step(a, 1)) }
    else if (k === 'ArrowUp') { e.preventDefault(); setActive((a) => step(a, -1)) }
    else if (k === 'Home') { e.preventDefault(); setActive(step(-1, 1)) }
    else if (k === 'End') { e.preventDefault(); setActive(step(options.length, -1)) }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active) }
    else if (k === 'Escape') { e.preventDefault(); setOpen(false) }
    else if (k === 'Tab') setOpen(false)
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const t = typeahead.current
      clearTimeout(t.timer)
      t.text += k.toLowerCase()
      t.timer = setTimeout(() => { t.text = '' }, 600)
      const from = t.text.length > 1 ? active - 1 : active
      for (let n = 1; n <= options.length; n += 1) {
        const i = (from + n + options.length) % options.length
        if (enabled(i) && options[i].label.toLowerCase().startsWith(t.text)) { setActive(i); break }
      }
    }
  }

  return (
    <span className={`ui-select ${className}`.trim()} style={style}>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        title={title}
        disabled={disabled}
        className="ui-select-btn"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${uid}-o${active}` : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
      >
        {icon ? <span className="ui-select-ico" aria-hidden="true">{icon}</span> : null}
        <span className={`ui-select-value${selected ? '' : ' is-placeholder'}`}>{selected ? selected.label : (placeholder || '')}</span>
        <svg className="ui-select-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && pos && createPortal(
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className="ui-select-list"
          style={pos}
        >
          {options.map((o, i) => (
            <li
              key={`${o.value}-${i}`}
              id={`${uid}-o${i}`}
              data-i={i}
              role="option"
              aria-selected={i === selectedIndex}
              aria-disabled={o.disabled || undefined}
              className={`ui-select-opt${i === active ? ' is-active' : ''}${i === selectedIndex ? ' is-selected' : ''}${o.disabled ? ' is-disabled' : ''}`}
              onMouseEnter={() => enabled(i) && setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              <span>{o.label}</span>
              {i === selectedIndex && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>
              )}
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </span>
  )
}
