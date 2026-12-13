import type { EditorSnapshot } from '../../types'
import { EditorState } from './state'
import { renderLists, markSelection } from './lists'
import { byId, form, readFields, fillFields, validateFields, syncFields, field } from './fields'
import { counts, maxPresets } from '../../core/config/schema'
const hint = byId('hint'),
  saveButton = byId('save'),
  revertButton = byId('current')
const keepPreset = field('keepPreset'),
  keepColor = field('keepColor'),
  presetName = field('presetName'),
  colorName = field('colorName')
const palette = byId('palette'),
  removeColor = byId('removeColor')
let state: EditorState
function refresh() {
  revertButton.disabled = !state.dirty
  saveButton.textContent =
    state.presetName !== null ? '另存方案' : state.selectedName ? '更新方案' : '保存'
  markSelection(state)
}
function read() {
  state.update(readFields())
  state.presetName = keepPreset.checked ? presetName.value.trim() : null
  state.colorName = keepColor.checked ? colorName.value.trim() : null
  refresh()
  const error = validateFields(state.saved.workHeight)
  hint.textContent =
    error ||
    (state.draft.opacity === 0 ? '曲线已隐藏，可随时从托盘恢复。' : '关闭将放弃未保存的更改')
  return !error
}
function preview() {
  if (read()) ripple.appearance('preview', state.draft)
}
function toggleNames() {
  for (const [box, input] of [
    [keepPreset, presetName],
    [keepColor, colorName],
  ]) {
    input.disabled = !box.checked
    input.required = box.checked
  }
}
function showDraft() {
  fillFields(state.draft)
  keepPreset.checked = state.presetName !== null
  keepColor.checked = state.colorName !== null
  presetName.value = state.presetName ?? state.selectedName
  colorName.value = state.colorName ?? ''
  toggleNames()
  palette.selectedIndex = 0
  removeColor.disabled = true
  preview()
}
function lists() {
  renderLists(
    state,
    (item) => {
      state.select(item)
      showDraft()
      if (!item.name) hint.textContent = '已加载内置默认，可调整后另存'
    },
    (name) => {
      state.remove(name)
      lists()
      if (!state.presets.length && state.presetName === null) {
        showDraft()
        hint.textContent = '最后一套方案待删除，已预览内置默认'
      } else {
        if (state.presetName === null) {
          keepPreset.checked = false
          presetName.value = state.selectedName
          toggleNames()
        }
        refresh()
        hint.textContent = '待删除「' + name + '」，保存后生效'
      }
    }
  )
  refresh()
}
function reset(saved: EditorSnapshot) {
  state = new EditorState(saved)
  lists()
  showDraft()
}
revertButton.onclick = () => {
  reset(state.saved)
  hint.textContent = '已还原到上次保存的外观'
}
byId('undo').onclick = () => {
  const name = state.undo()
  lists()
  if (state.presets.length === 1) showDraft()
  hint.textContent = '已恢复「' + name + '」'
}
palette.onchange = () => {
  const builtin = palette.selectedOptions[0]?.dataset.color
  const item = state.colors.find((p) => p.name === palette.value)
  removeColor.disabled = !item
  const value = builtin ?? item?.value
  if (!value) return
  field('hex').value = value
  colorName.value = item?.name ?? ''
  preview()
}
removeColor.onclick = () => {
  if (!palette.value) return
  state.removeColors.push(palette.value)
  state.colorName = null
  keepColor.checked = false
  colorName.value = ''
  toggleNames()
  lists()
  hint.textContent = '保存后移除，还原可撤销'
}
form.oninput = (e) => {
  if (!state || e.target === palette) return
  const target = e.target
  if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return
  if (target === keepPreset || target === keepColor) {
    toggleNames()
    const input = target === keepPreset ? presetName : colorName
    if (target.checked) {
      input.focus()
      input.select()
    }
  }
  if (target.id === 'picker' || target.id === 'hex') {
    palette.selectedIndex = 0
    removeColor.disabled = true
  }
  syncFields(target, state.saved.workHeight)
  preview()
}
function confirmNames() {
  const overwrite = []
  for (const [input, name, items, label] of [
    [presetName, state.presetName, state.presets, '方案'],
    [
      colorName,
      state.colorName,
      state.saved.palette.filter((p) => !state.removeColors.includes(p.name)),
      '颜色',
    ],
  ] as const) {
    if (name === null) continue
    const exists = items.some((p) => p.name === name)
    let error = ''
    if (!name) error = '请输入' + label + '名称'
    else if (input === presetName && name === '内置默认') error = '内置默认只读，请换一个名称'
    else if (input === presetName && !exists && items.length >= maxPresets)
      error = '已满 ' + maxPresets + ' 套，请覆盖同名方案或先删除一套'
    if (error) {
      hint.textContent = error
      input.focus()
      return false
    }
    if (exists) overwrite.push(label + '「' + name + '」')
  }
  return !overwrite.length || confirm('确定覆盖' + overwrite.join('和') + '吗？')
}
form.onsubmit = async (event) => {
  event.preventDefault()
  if (!state || saveButton.disabled || !read() || !confirmNames()) return
  saveButton.disabled = true
  form.inert = true
  try {
    if (await ripple.appearance('save', state.payload())) {
      reset(await ripple.appearance('read'))
      byId('cards').querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
      hint.textContent = state.selectedName
        ? '已保存「' + state.selectedName + '」'
        : '已保存，可继续调整'
      return
    }
  } catch (error) {
    console.error(error)
  } finally {
    form.inert = false
    saveButton.disabled = false
  }
  hint.textContent = '保存失败，请检查输入或重新打开窗口。'
}
byId('cancel').onclick = () => window.close()
window.onkeydown = (e) => {
  if (e.key === 'Escape') window.close()
}
const points = byId('points')
for (const n of counts) points.add(new Option(n + ' 点', String(n)))
ripple.appearance('read').then(reset)
