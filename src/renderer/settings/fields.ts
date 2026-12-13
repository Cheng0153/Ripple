import type { Appearance } from '../../types'
import { metrics, maxGapFor, normalizeColor } from '../../core/config/schema'
const form = document.querySelector('form')!
function byId(id: 'points' | 'axis' | 'palette'): HTMLSelectElement
function byId(id: 'save' | 'current' | 'removeColor' | 'undo' | 'cancel'): HTMLButtonElement
function byId(id: string): HTMLElement
function byId(id: string) {
  const element = document.getElementById(id)
  if (!element) throw Error('Missing element ' + id)
  return element
}
const sliders = {
  width: 'widthSlider',
  gain: 'heightSlider',
  stroke: 'thickness',
  opacity: 'slider',
  roundness: 'roundSlider',
  smoothing: 'smoothSlider',
}
for (const [key, { label, min, max, step, unit }] of Object.entries(metrics)) {
  const id = key === 'width' ? 'curveWidth' : key,
    range = sliders[key as keyof typeof sliders]
  const limits = 'min="' + min + '" max="' + max + '" step="' + step + '"'
  byId('metrics').insertAdjacentHTML(
    'beforeend',
    '<section class="metric"><label for="' +
      id +
      '">' +
      label +
      '</label>' +
      '<input id="' +
      range +
      '" type="range" ' +
      limits +
      ' aria-label="' +
      label +
      '">' +
      '<div class="row"><input id="' +
      id +
      '" type="number" ' +
      limits +
      ' required><span>' +
      unit +
      '</span></div></section>'
  )
}
for (const [id, text] of [
  ['roundness', '只改变点与点之间的弧度。0% 用直线连接，调高后转角更圆，峰值高度不变。'],
  ['smoothing', '对相邻频段取加权平均。调高能减少毛刺，也会压低窄峰。0% 关闭。'],
]) {
  const note = document.createElement('p')
  note.className = 'explain'
  note.id = id + 'Help'
  note.textContent = text
  const section = byId(id).closest('section')!
  section.after(note)
  for (const field of section.querySelectorAll('input'))
    field.setAttribute('aria-describedby', note.id)
}

const field = (id: string) => byId(id) as HTMLInputElement
const inputFor = (key: string) => field(key === 'width' ? 'curveWidth' : key)
function readFields(): Appearance {
  const values = Object.fromEntries(Object.keys(metrics).map((k) => [k, inputFor(k).valueAsNumber]))
  return {
    ...(values as Record<keyof typeof metrics, number>),
    axis: byId('axis').value === 'log' ? 'log' : 'mel',
    points: Number(byId('points').value),
    gap: field('gap').valueAsNumber,
    color: field('hex').value,
  }
}
function fillFields(data: Appearance) {
  for (const key of Object.keys(metrics))
    inputFor(key).value = String(data[key as keyof typeof metrics])
  byId('axis').value = data.axis
  byId('points').value = String(data.points)
  field('gap').value = String(data.gap)
  field('hex').value = data.color
}
function syncFields(target: HTMLInputElement | HTMLSelectElement, height: number) {
  if (target.id === 'picker') field('hex').value = target.value.toUpperCase()
  for (const [key, id] of Object.entries(sliders))
    if (id === target.id) inputFor(key).value = target.value
  const gain = field('gain'),
    gap = field('gap')
  if (['gain', 'heightSlider'].includes(target.id) && gain.validity.valid && gap.value)
    gap.value = String(Math.min(gap.valueAsNumber, maxGapFor(height, gain.valueAsNumber)))
}
function validateFields(height: number) {
  for (const [key, rule] of Object.entries(metrics)) {
    const input = inputFor(key)
    if (!input.validity.valid)
      return rule.label + '范围 ' + rule.min + ' 至 ' + rule.max + '，步长 ' + rule.step
    field(sliders[key as keyof typeof sliders]).value = input.value
  }
  const gap = field('gap')
  gap.max = String(maxGapFor(height, field('gain').valueAsNumber))
  if (!gap.validity.valid) return '间距请输入 0 至 ' + gap.max + ' 的整数'
  const color = normalizeColor(field('hex').value)
  if (!color || !field('hex').validity.valid) return '请输入十六进制颜色，如 #FFB6C1 或 #FFF'
  field('picker').value = color
  return ''
}
export { form, byId, field, fillFields, syncFields, readFields, validateFields }
