import type { Named, Collection, SaveRequest, Appearance } from '../types'
import { appearance, maxPresets } from './config/schema'
function updateList<T>(
  items: Named<T>[],
  removed: string[],
  name: string | null | undefined,
  value: T
) {
  if (!Array.isArray(removed) || removed.some((n) => typeof n !== 'string')) return null
  const result = items.filter((item) => !removed.includes(item.name))
  if (name == null) return result
  if (typeof name !== 'string' || !name.trim() || name.length > 24 || /[\x00-\x1f]/.test(name))
    return null
  name = name.trim()
  const index = result.findIndex((item) => item.name === name)
  if (index < 0) result.push({ name, value })
  else result[index] = { name, value }
  return result
}
const save = (config: Collection, input: SaveRequest, limit: number) => {
  const values = appearance(input, limit)
  if (!values) return null
  if (typeof input.presetName === 'string' && input.presetName.trim() === '内置默认') return null
  const existing = config.presets || []
  const removed = input.removePresets || []
  // An explicit save-as target takes precedence over the selected preset.
  const selected = existing.find((p) => p.name === input.selectedName)
  const target =
    input.presetName ??
    (selected && Array.isArray(removed) && !removed.includes(selected.name) ? selected.name : null)
  const presets = updateList(existing, removed, target, values)
  const palette = updateList(
    config.palette || [],
    input.removeColors || [],
    input.colorName,
    values.color
  )
  if (!presets || !palette) return null
  if (presets.length > maxPresets) return null
  return { ...values, presets, palette }
}

// Older files only stored values. Never guess between identical presets.
const active = (config: Collection, name = config.activePreset) => {
  const matches = config.presets.filter((p) =>
    Object.entries(p.value).every(([k, v]) => config[k as keyof Appearance] === v)
  )
  if (name === undefined) return matches.length === 1 ? matches[0].name : null
  return matches.some((p) => p.name === name) ? name : null
}

export { save, active }
