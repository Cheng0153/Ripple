const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { decode } = require('../../out/lib/core/config/migrations')
const { defaults } = require('../../out/lib/core/config/schema')
const { createStore } = require('../../out/lib/storage/config-store')
for (const presets of [null, {}, [{}], [{ name: 'x', value: null }]]) {
  const config = decode({ presets, mode: 'demo', gain: -3, color: 'bogus', palette: 42 }, 1920)
  assert.deepEqual(config.presets, [])
  assert.deepEqual(config.palette, [])
  assert.equal(config.mode, 'live')
  assert.equal(config.gain, defaults.gain)
  assert.equal(config.color, defaults.color)
}
const legacy = {
  ...defaults,
  points: 'auto',
  presets: [{ name: 'old', value: { ...defaults, points: 'auto' } }],
  activePreset: 'old',
  palette: [{ name: 'blue', value: '#00f' }],
}
const migrated = decode(legacy, 1920)
assert.equal(migrated.activePreset, 'old')
assert.equal(migrated.points, 240)
assert.equal(migrated.palette[0].value, '#0000FF')
assert.deepEqual(decode(migrated, 1920), migrated)
fs.mkdirSync('dist', { recursive: true })
const dir = fs.mkdtempSync(path.resolve('dist', 'store-test-'))
const file = path.join(dir, 'ripple.json')
try {
  const store = createStore(file, 1920)
  assert(store.commit(migrated))
  assert.deepEqual(createStore(file, 1920).config, migrated)
  assert(store.commit({ top: false }))
  fs.writeFileSync(file, '{')
  const recovered = createStore(file, 1920)
  assert.deepEqual(recovered.config, migrated)
  assert(recovered.commit({ top: false }))
  assert.equal(fs.readFileSync(file + '.invalid', 'utf8'), '{')
  fs.writeFileSync(file, '')
  assert.deepEqual(createStore(file, 1920).config, migrated)
  const blocked = createStore(path.join(dir, 'missing', 'file'), 1920)
  const log = console.error
  try {
    console.error = () => {}
    assert.equal(blocked.commit({ top: false }), false)
  } finally {
    console.error = log
  }
  assert.equal(blocked.config.top, true)
} finally {
  fs.rmSync(dir, { recursive: true })
}
console.log('Config migration, backups and failed writes passed')
