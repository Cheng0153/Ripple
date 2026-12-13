import type { Selection } from '../types'
import type { ConfigStore } from '../storage/config-store'
import { appearance, maxGapFor } from '../core/config/schema'
function applyPreset(store: ConfigStore, item: Selection, height: number) {
  const limit = maxGapFor(height, item.value.gain)
  const values = appearance({ ...item.value, gap: Math.min(item.value.gap, limit) }, limit)
  return values && store.commit({ ...values, activePreset: item.name ?? null })
}
export { applyPreset }
