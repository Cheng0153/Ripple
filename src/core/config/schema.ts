import type { Appearance } from '../../types'
const counts = [
  32, 48, 64, 96, 128, 160, 192, 240, 256, 320, 384, 480, 512, 640, 768, 960, 1024, 1280, 1536,
  1920, 2048,
]
const percentage = { min: 0, max: 100, step: 1, unit: '%' }
const metrics = {
  width: { ...percentage, label: '曲线宽度', min: 25, default: 100 },
  gain: { label: '波形高度', unit: '×', min: 0.6, max: 6, step: 0.1, default: 5 },
  stroke: { label: '线条粗细', unit: 'px', min: 0.5, max: 10, step: 0.5, default: 7 },
  opacity: { ...percentage, label: '不透明度', default: 50 },
  roundness: { ...percentage, label: '曲线圆润度', default: 30 },
  smoothing: { ...percentage, label: '频谱平滑度', default: 40 },
}
const defaults: Readonly<Appearance> = Object.freeze({
  color: '#FFFFFF',
  gap: 8,
  points: 512,
  axis: 'mel',
  ...(Object.fromEntries(Object.entries(metrics).map(([k, s]) => [k, s.default])) as Record<
    keyof typeof metrics,
    number
  >),
})
function normalizeColor(input: unknown) {
  if (typeof input !== 'string') return null
  const hex = input.trim().replace(/^#/, '').toUpperCase()
  if (!/^(?:[A-F0-9]{3}|[A-F0-9]{6})$/.test(hex)) return null
  return (
    '#' +
    (hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex)
  )
}
function validMetric(value: unknown, { min, max, step }: typeof metrics.gain) {
  return (
    typeof value === 'number' &&
    value >= min &&
    value <= max &&
    Number.isInteger(value * (1 / step))
  )
}
function appearance(input: Appearance, maxGap: number) {
  if (!input) return null
  const color = normalizeColor(input.color)
  if (!color || !counts.includes(input.points) || !['mel', 'log'].includes(input.axis)) return null
  if (!Number.isSafeInteger(input.gap) || input.gap < 0 || input.gap > maxGap) return null
  if (
    !Object.entries(metrics).every(([key, rule]) =>
      validMetric(input[key as keyof Appearance], rule)
    )
  )
    return null
  return { ...pickAppearance(input), color }
}
function pickAppearance(input: Appearance): Appearance {
  const { axis, points, color, gap, width, gain, stroke, opacity, roundness, smoothing } = input
  return { axis, points, color, gap, width, gain, stroke, opacity, roundness, smoothing }
}
const maxPresets = 7
const isDefault = (values: Appearance) =>
  Object.entries(defaults).every(([key, v]) => values[key as keyof Appearance] === v)
const waveHeight = (gain: number) => Math.round(82 * Math.max(1, gain / 2.4))
const maxGapFor = (height: number, gain: number) => Math.max(0, height - waveHeight(gain) - 18)

export {
  defaults,
  counts,
  metrics,
  normalizeColor,
  appearance,
  pickAppearance,
  isDefault,
  maxPresets,
  waveHeight,
  maxGapFor,
  validMetric,
}
