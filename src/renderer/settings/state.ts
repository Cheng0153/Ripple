import type { Appearance, EditorSnapshot, Preset, SaveRequest } from '../../types'
import {
  pickAppearance,
  maxGapFor,
  normalizeColor,
  defaults,
  isDefault,
} from '../../core/config/schema'
const builtinColors = [
  { name: '白色', value: '#FFFFFF' },
  { name: '粉红色', value: '#FFB6C1' },
]
class EditorState {
  readonly saved: EditorSnapshot
  removePresets: string[]
  removeColors: string[]
  selectedName: string
  draft: Appearance
  presetName: string | null
  colorName: string | null
  constructor(saved: EditorSnapshot) {
    this.saved = saved
    this.removePresets = []
    this.removeColors = []
    this.selectedName = saved.activePreset || ''
    this.draft = pickAppearance(saved)
    this.presetName = null
    this.colorName = null
  }
  get dirty() {
    return !!(
      this.selectedName !== (this.saved.activePreset || '') ||
      this.removePresets.length ||
      this.removeColors.length ||
      this.presetName !== null ||
      this.colorName !== null ||
      Object.keys(defaults).some(
        (k) => this.draft[k as keyof Appearance] !== this.saved[k as keyof Appearance]
      )
    )
  }
  get presets() {
    return this.saved.presets.filter((p) => !this.removePresets.includes(p.name))
  }
  get colors() {
    return this.saved.palette.filter(
      (p) =>
        !this.removeColors.includes(p.name) &&
        !builtinColors.some((c) => c.name === p.name && c.value === p.value)
    )
  }
  get defaultSelected() {
    return !this.selectedName && isDefault(this.draft)
  }
  select(item: Preset) {
    this.selectedName = item.name
    this.presetName = null
    this.draft = pickAppearance(item.value)
    this.draft.gap = Math.min(this.draft.gap, maxGapFor(this.saved.workHeight, this.draft.gain))
  }
  update(values: Appearance) {
    this.draft = { ...values, color: normalizeColor(values.color) ?? values.color }
  }
  remove(name: string) {
    this.removePresets.push(name)
    if (this.selectedName === name) this.selectedName = ''
    if (this.presetName === name) this.presetName = null
    if (!this.presets.length && this.presetName === null) this.select({ name: '', value: defaults })
  }
  undo() {
    const name = this.removePresets.pop()
    const restored = this.presets.find((p) => p.name === name)
    if (restored && this.presets.length === 1) this.select(restored)
    return name
  }
  payload(): SaveRequest {
    return {
      ...this.draft,
      selectedName: this.selectedName,
      removePresets: this.removePresets,
      removeColors: this.removeColors,
      presetName: this.presetName ?? undefined,
      colorName: this.colorName ?? undefined,
    }
  }
}
export { EditorState, builtinColors }
