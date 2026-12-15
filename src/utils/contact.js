// Open the computer's own mail / messaging app addressed to one person. The browser asks which
// app to use the first time (and remembers the choice), so nothing is sent from our servers.
// Browsers do nothing when no app is registered for mailto:/sms:, so if the page never loses
// focus we copy the address / number and say so, instead of failing silently.

const notice = (text) => {
  const el = document.createElement('div')
  el.textContent = text
  el.setAttribute('role', 'status')
  el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100000;background:#111827;color:#fff;padding:12px 18px;border-radius:12px;font:600 13px system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.2);max-width:90vw'
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 5000)
}

const copy = async (value) => {
  try { await navigator.clipboard.writeText(value); return true } catch { return false }
}

const launch = (href, value, what) => {
  let left = false
  const mark = () => { left = true }
  window.addEventListener('blur', mark, { once: true })
  document.addEventListener('visibilitychange', mark, { once: true })
  const a = document.createElement('a')
  a.href = href
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(async () => {
    window.removeEventListener('blur', mark)
    document.removeEventListener('visibilitychange', mark)
    if (left) return
    const ok = await copy(value)
    notice(`${what} did not open. ${ok ? `${value} was copied instead.` : `Contact: ${value}`} Set a default ${what.toLowerCase()} in your browser or system settings.`)
  }, 1800)
}

export const openEmailApp = (email, { subject, body } = {}) => {
  const to = String(email || '').trim()
  if (!to) return false
  const q = []
  if (subject) q.push(`subject=${encodeURIComponent(subject)}`)
  if (body) q.push(`body=${encodeURIComponent(body)}`)
  launch(`mailto:${encodeURIComponent(to).replace(/%40/g, '@')}${q.length ? `?${q.join('&')}` : ''}`, to, 'Mail app')
  return true
}

export const openSmsApp = (phone, { body } = {}) => {
  const raw = String(phone || '').trim()
  const num = raw.replace(/[^\d+]/g, '')
  if (!num) return false
  launch(`sms:${num}${body ? `?body=${encodeURIComponent(body)}` : ''}`, raw, 'Messaging app')
  return true
}
