import type { Appearance, Config, Named, ResponseStyle } from '../../types'
import {
  counts,
  defaults,
  isDefault,
  metrics,
  pickAppearance,
  normalizeColor,
  maxPresets,
  validMetric,
  appearance,
} from './schema'
import { styles } from '../spectrum/processor'
import { active } from '../presets'

type LegacyView = { width?: number; axis?: string; points?: unknown }
type Legacy = LegacyView & {
  style?: string
  method?: string
  response?: string
  presets?: Named<LegacyView>[]
}
function pointCount(width: number, setting: unknown) {
  if (setting !== 'auto')
    return typeof setting === 'number' && counts.includes(setting) ? setting : defaults.points
  const target = Math.round(width / 8)
  return counts.reduce((best, n) => (Math.abs(n - target) < Math.abs(best - target) ? n : best))
}
const methods = {
  bezier50: { label: '三次贝塞尔（50%）', bend: 0.5 },
  bezier34: { label: '三次贝塞尔（34%）', bend: 0.34 },
  bezier16: { label: '三次贝塞尔（16%）', bend: 0.16 },
  linear: { label: '线性插值', bend: 0 },
}
function migrate(config: Legacy, workWidth = 1920) {
  const old: Record<string, string> = {
    soft: 'bezier50',
    natural: 'bezier34',
    lively: 'bezier16',
    raw: 'linear',
  }
  if (!Object.hasOwn(methods, config.method ?? ''))
    config.method =
      config.style && Object.hasOwn(old, config.style) ? old[config.style] : 'bezier34'
  if (typeof config.response !== 'string' || !Object.hasOwn(styles, config.response ?? ''))
    config.response =
      typeof config.style === 'string' && Object.hasOwn(styles, config.style)
        ? config.style
        : 'natural'
  // Freeze legacy adaptive counts at the nearest available size.
  function migrateView(view: LegacyView, width: number, axis: string) {
    if (typeof view.width !== 'number' || !validMetric(view.width, metrics.width))
      view.width = width
    if (view.axis !== 'log' && view.axis !== 'mel') view.axis = axis
    view.points = pointCount(
      Math.round((workWidth * view.width) / 100),
      view.points ?? config.points
    )
  }
  migrateView(config, 100, 'mel')
  for (const preset of config.presets || [])
    migrateView(preset.value, config.width ?? 100, config.axis ?? 'mel')
  delete config.style
}
const migrateDefaults = (config: Config) => {
  if (config.defaultsVersion) return
  // Older versions saved the active default as an unnamed copy.
  if (
    !config.activePreset &&
    config.color === '#FFB6C1' &&
    isDefault({ ...config, color: defaults.color })
  ) {
    config.color = defaults.color
  }
  config.defaultsVersion = 1
}
function normalizeList<T>(items: unknown, convert: (value: unknown) => T | null) {
  const entries = new Map<string, Named<T>>()
  if (Array.isArray(items))
    for (const item of items) {
      if (
        !item ||
        typeof item.name !== 'string' ||
        !item.name.trim() ||
        item.name.length > 24 ||
        /[\x00-\x1f]/.test(item.name)
      )
        continue
      const value = convert(item.value)
      const name = item.name.trim()
      if (value) entries.set(name, { name, value })
    }
  return [...entries.values()]
}
function decode(raw: Record<string, unknown>, workWidth: number): Config {
  const config = { ...defaults, response: 'soft', ...raw } as Appearance & Legacy
  config.presets = normalizeList(raw.presets, (v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : null
  )
  migrate(config, workWidth)
  const values = pickAppearance(config)
  for (const [name, rule] of Object.entries(metrics)) {
    if (!validMetric(values[name as keyof typeof metrics], rule))
      values[name as keyof typeof metrics] = defaults[name as keyof typeof metrics]
  }
  values.color = normalizeColor(values.color) ?? defaults.color
  if (!Number.isSafeInteger(values.gap) || values.gap < 0) values.gap = defaults.gap
  const presets = (config.presets ?? [])
    .flatMap(({ name, value }) => {
      if (name === '内置默认') return []
      const candidate = { ...values, ...value }
      if (
        (candidate.axis !== 'log' && candidate.axis !== 'mel') ||
        typeof candidate.points !== 'number'
      )
        return []
      const validated = appearance(
        { ...candidate, axis: candidate.axis, points: candidate.points },
        Number.MAX_SAFE_INTEGER
      )
      return validated ? [{ name, value: validated }] : []
    })
    .slice(0, maxPresets)
  const result: Config = {
    ...values,
    presets,
    palette: normalizeList(raw.palette, normalizeColor),
    schemaVersion: 1,
    defaultsVersion: raw.defaultsVersion === 1 ? 1 : 0,
    top: typeof raw.top === 'boolean' ? raw.top : true,
    mode: 'live',
    response: config.response as ResponseStyle,
    activePreset:
      typeof raw.activePreset === 'string' || raw.activePreset === null
        ? raw.activePreset
        : undefined,
  }
  result.activePreset = active(result)
  migrateDefaults(result)
  return result
}
export { decode, migrate, migrateDefaults, pointCount, methods }
