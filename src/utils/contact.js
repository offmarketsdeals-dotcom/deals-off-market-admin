// Open the computer's own mail / messaging app addressed to one person. The browser asks which
// app to use the first time (and remembers the choice), so nothing is sent from our servers.
const open = (href) => {
  const a = document.createElement('a')
  a.href = href
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export const openEmailApp = (email, { subject, body } = {}) => {
  const to = String(email || '').trim()
  if (!to) return false
  const q = []
  if (subject) q.push(`subject=${encodeURIComponent(subject)}`)
  if (body) q.push(`body=${encodeURIComponent(body)}`)
  open(`mailto:${encodeURIComponent(to).replace(/%40/g, '@')}${q.length ? `?${q.join('&')}` : ''}`)
  return true
}

export const openSmsApp = (phone, { body } = {}) => {
  const num = String(phone || '').replace(/[^\d+]/g, '')
  if (!num) return false
  open(`sms:${num}${body ? `?body=${encodeURIComponent(body)}` : ''}`)
  return true
}
