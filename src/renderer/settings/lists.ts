import type { EditorState } from './state'
import type { Preset } from '../../types'
import { byId } from './fields'
import { builtinColors } from './state'
import { defaults, maxPresets } from '../../core/config/schema'
function markSelection(state: EditorState) {
  for (const button of document.querySelectorAll<HTMLButtonElement>('.savedStyle')) {
    button.setAttribute(
      'aria-pressed',
      String(button.value ? button.value === state.selectedName : state.defaultSelected)
    )
  }
}
function renderLists(
  state: EditorState,
  selectStyle: (item: Preset) => void,
  remove: (name: string) => void
) {
  const palette = byId('palette'),
    removeColor = byId('removeColor'),
    items = state.presets
  const swatch = palette.value
  palette.replaceChildren(new Option('预设和收藏颜色', ''))
  for (const { name, value } of builtinColors) {
    const option = new Option(name + '   ' + value, '\u0001' + value)
    option.dataset.color = value
    palette.add(option)
  }
  for (const p of state.colors) palette.add(new Option(p.name + '   ' + p.value, p.name))
  const cards = byId('cards')
  cards.replaceChildren()
  byId('total').textContent = '自定义 ' + items.length + '/' + maxPresets
  const builtin = { name: '', value: defaults }
  for (const p of [builtin, ...items]) {
    const v = p.value
    const card = document.createElement('button')
    card.className = 'savedStyle'
    card.type = 'button'
    card.value = p.name
    card.setAttribute('aria-pressed', String(state.selectedName === p.name))
    const title = document.createElement('b'),
      dot = document.createElement('i')
    dot.style.backgroundColor = v.color
    title.append(dot, p === builtin ? '内置默认' : p.name)
    const details = document.createElement('div')
    details.className = 'details'
    for (const text of [
      '颜色  ' + v.color,
      '高度  ' + (v.gain == null ? '沿用当前' : v.gain + '×'),
      '间距  ' + v.gap + ' px',
      '粗细  ' + v.stroke + ' px',
      '不透明度  ' + v.opacity + '%',
      '圆润度  ' + v.roundness + '%',
      '平滑度  ' + v.smoothing + '%',
      '采样点  ' + v.points + ' 点',
      '曲线宽度  ' + v.width + '%',
      '频率坐标  ' + (v.axis === 'log' ? '对数' : 'Mel'),
    ]) {
      const span = document.createElement('span')
      span.textContent = text
      details.append(span)
    }
    card.append(title, details)
    card.onclick = () => selectStyle(p)
    const entry = document.createElement('div')
    entry.className = 'entry'
    if (p === builtin) {
      card.classList.add('builtinCard')
      const badge = document.createElement('small')
      badge.textContent = '只读'
      card.append(badge)
      entry.append(card)
      byId('defaultSlot').replaceChildren(entry)

      continue
    }
    const del = document.createElement('button')
    del.type = 'button'
    del.textContent = '删除'
    del.className = 'delete'
    del.setAttribute('aria-label', '删除方案 ' + p.name)

    del.onclick = () => remove(p.name)
    entry.append(card, del)
    cards.append(entry)
  }
  palette.value = swatch
  if (!palette.value) palette.selectedIndex = 0
  byId('undo').hidden = !state.removePresets.length
  removeColor.disabled = !palette.value || !!palette.selectedOptions[0]?.dataset.color
}
export { renderLists, markSelection }
