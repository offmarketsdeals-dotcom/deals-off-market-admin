// Makes the whole table cell a click target for a lone checkbox, so users do not
// have to hit the 16px input exactly. Works for every table in the admin panel.
const isLoneCheckboxCell = (cell) => {
  const inputs = cell.querySelectorAll('input[type="checkbox"]')
  if (inputs.length !== 1) return null
  const interactive = cell.querySelectorAll('button, a, select, textarea, input:not([type="checkbox"])')
  return interactive.length === 0 ? inputs[0] : null
}

export const installCheckboxCells = () => {
  if (typeof document === 'undefined' || window.__checkboxCellsInstalled) return
  window.__checkboxCellsInstalled = true
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target
      if (!(target instanceof Element)) return
      if (target.closest('input, label')) return
      const cell = target.closest('td, th')
      if (!cell) return
      const input = isLoneCheckboxCell(cell)
      if (!input || input.disabled) return
      e.stopPropagation()
      input.click()
    },
    true,
  )
}
