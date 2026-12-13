const assert = require('node:assert/strict')
const { defaults } = require('../../out/lib/core/config/schema')
const { EditorState, builtinColors } = require('../../out/lib/renderer/settings/state')
const preset = { name: 'Custom', value: { ...defaults, opacity: 70 } }
const saved = {
  ...preset.value,
  presets: [preset],
  activePreset: 'Custom',
  workHeight: 900,
  palette: [...builtinColors, { name: 'User', value: '#123ABC' }],
}
const editor = new EditorState(saved)
assert(!editor.dirty)
assert.equal(editor.colors.length, 1)
editor.update({ ...editor.draft, color: '#fff' })
assert(!editor.dirty)
editor.update({ ...editor.draft, width: 75 })
assert(editor.dirty)
assert.equal(saved.width, 100)
editor.select(preset)
assert(!editor.dirty)
editor.remove(preset.name)
assert(editor.dirty && editor.defaultSelected)
assert.equal(editor.presets.length, 0)
editor.undo()
assert(!editor.dirty)
editor.colorName = 'Color'
assert(editor.dirty)
assert.equal(editor.payload().colorName, 'Color')
assert(!new EditorState(saved).dirty)
console.log('Draft edits, revert, palette deduplication and deletion passed')
