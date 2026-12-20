// One display format for every phone number in the admin: +1 (216) 290-0739.
// Numbers that are not US/Canada are shown as +digits; empty values return ''.
export const formatPhone = (raw) => {
  const s = String(raw || '').trim()
  if (!s) return ''
  const d = s.replace(/\D/g, '')
  const us = d.length === 11 && d.startsWith('1') ? d.slice(1) : d.length === 10 ? d : null
  if (us) return `+1 (${us.slice(0, 3)}) ${us.slice(3, 6)}-${us.slice(6)}`
  return s.startsWith('+') ? `+${d}` : s
}
