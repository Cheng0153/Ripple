const assert = require('node:assert/strict')
const { migrate, pointCount, migrateDefaults } = require('../../out/lib/core/config/migrations')
const { counts, waveHeight } = require('../../out/lib/core/config/schema')
const processor = require('../../out/lib/core/spectrum/processor')
const spectrum = Object.assign(
  processor.spectrum,
  processor,
  require('../../out/lib/core/spectrum/smoothing')
)
for (const rate of [44100, 48000, 96000]) {
  const levels = new Float32Array(240),
    bins = new Uint8Array(spectrum.FFT_SIZE / 2)
  const peak = (hz) => {
    levels.fill(0)
    bins.fill(0)
    bins[Math.round((hz * spectrum.FFT_SIZE) / rate)] = 255
    spectrum(bins, rate, levels, 2)
    assert(Math.max(...levels) > 0.7 && Math.max(...levels) <= 1)
    return levels.indexOf(Math.max(...levels))
  }
  assert(peak(100) < peak(5000))
  bins.fill(0)
  for (let n = 0; n < 50; n++) spectrum(bins, rate, levels, 1)
  assert(Math.max(...levels) < 0.001)
}
console.log('Spectrum tests passed')

const peaks = []
for (const style of Object.values(spectrum.styles)) {
  const data = new Uint8Array(spectrum.FFT_SIZE / 2),
    levels = new Float32Array(240)
  data[128] = 128
  spectrum(data, 48000, levels, 1, style)
  peaks.push(Math.max(...levels))
  const half = levels.slice()
  data.fill(0)
  spectrum(data, 48000, levels, 1, style, 32)
  for (let i = 0; i < 2; i++) spectrum(data, 48000, half, 1, style, 16)
  assert(Math.abs(Math.max(...levels) - Math.max(...half)) < 1e-6)
  if (style === spectrum.styles.raw) assert.equal(Math.max(...levels), 0)
}
assert(peaks.every((p, i) => i === 0 || p > peaks[i - 1]))
assert(Math.abs(peaks[3] - 128 / 255) < 1e-6)
console.log('Style tests passed', peaks)

for (const [style, method] of Object.entries({
  soft: 'bezier50',
  natural: 'bezier34',
  lively: 'bezier16',
  raw: 'linear',
})) {
  const config = { style }
  migrate(config)
  assert.deepEqual(config, { method, response: style, points: 512, width: 100, axis: 'mel' })
  config.method = 'linear'
  migrate(config)
  assert.deepEqual(config, {
    method: 'linear',
    response: style,
    points: 512,
    width: 100,
    axis: 'mel',
  })
}

assert.equal(pointCount(1920, 'auto'), 240)
assert.equal(pointCount(1366, 'auto'), 160)
assert.equal(pointCount(3840, 'auto'), 480)
for (const n of counts) {
  assert.equal(pointCount(1920, n), n)
  const config = { points: n }
  migrate(config)
  assert.equal(config.points, n)
}
for (const rate of [44100, 48000, 96000]) {
  for (const axis of ['mel', 'log'])
    for (const n of [...counts, 240, 480]) {
      const bins = new Uint8Array(spectrum.FFT_SIZE / 2),
        levels = new Float32Array(n)
      for (const hz of [60, 100, 440, 1000, 5000, 15000]) {
        const bin = Math.round((hz * spectrum.FFT_SIZE) / rate)
        bins.fill(0)
        bins[bin] = 255
        spectrum(bins, rate, levels, 1, spectrum.styles.raw, 16, axis)
        const mel = (f) => 2595 * Math.log10(1 + f / 700)
        const expected =
          axis === 'log'
            ? (n * Math.log((bin * rate) / spectrum.FFT_SIZE / 20)) / Math.log(800)
            : (n * (mel((bin * rate) / spectrum.FFT_SIZE) - mel(20))) / (mel(16000) - mel(20))
        assert.equal(Math.max(...levels), 1)
        assert(Math.abs(levels.indexOf(1) + 0.5 - expected) <= 0.501)
      }
      bins.fill(128)
      spectrum(bins, rate, levels, 1, spectrum.styles.raw, 16, axis)
      assert(levels.every((x) => Math.abs(x - 128 / 255) < 1e-6))
    }
}
const legacy = {
  width: 50,
  axis: 'log',
  points: 'auto',
  presets: [{ value: { points: 'auto' } }, { value: { points: 64 } }],
}
migrate(legacy, 1920)
assert.equal(legacy.points, 128)
assert.deepEqual(
  legacy.presets.map((p) => p.value),
  [128, 64].map((points) => ({ points, width: 50, axis: 'log' }))
)
const savedAxis = { axis: 'log' }
migrate(savedAxis)
assert.equal(savedAxis.axis, 'log')
console.log('Mel and log mapping and point counts passed')

const schema = require('../../out/lib/core/config/schema')
const appearance = Object.assign(schema.appearance, schema, require('../../out/lib/core/presets'))
const sample = {
  color: 'aB0',
  gap: 0,
  gain: 2.4,
  points: 512,
  width: 100,
  axis: 'mel',
  stroke: 3,
  opacity: 0,
  roundness: 68,
  smoothing: 0,
}
assert.deepEqual(appearance(sample, 900), {
  color: '#AABB00',
  gap: 0,
  gain: 2.4,
  points: 512,
  width: 100,
  axis: 'mel',
  stroke: 3,
  opacity: 0,
  roundness: 68,
  smoothing: 0,
})
assert.equal(
  appearance({ ...sample, color: '#123abc', opacity: 100, gap: 900 }, 900).color,
  '#123ABC'
)
for (const stroke of [0.5, 1.5, 10])
  assert.equal(appearance({ ...sample, stroke }, 900).stroke, stroke)
for (const invalid of [
  { points: 'auto' },
  { width: 24 },
  { width: 101 },
  { width: 50.5 },
  { axis: 'linear' },
  { points: 513 },
  { points: '128' },
  { gain: 0.5 },
  { gain: 6.1 },
  { gain: 2.45 },
  { roundness: 101 },
  { smoothing: -1 },
  { roundness: 1.2 },
  { stroke: 0 },
  { stroke: 10.5 },
  { stroke: 1.2 },
  { color: 'xyz' },
  { gap: -1 },
  { gap: 901 },
  { gap: 0.5 },
  { opacity: -1 },
  { opacity: 101 },
])
  assert.equal(appearance({ ...sample, ...invalid }, 900), null)
console.log('Appearance validation passed')

assert.deepEqual(
  [0.6, 1, 1.6, 2.4, 3, 3.6, 4.8, 6].map(waveHeight),
  [82, 82, 82, 82, 103, 123, 164, 205]
)

const src = new Float32Array(41),
  out = new Float32Array(41)
src[20] = 1
assert.equal(spectrum.smoothSpectrum(src, out, spectrum.gaussianKernel(0)), src)
let previous = 1
for (const amount of [20, 50, 100]) {
  const weights = spectrum.gaussianKernel(amount)
  spectrum.smoothSpectrum(src, out, weights)
  assert(out[20] < previous && out[20] > out[19] && out[19] === out[21])
  assert.equal(src[20], 1)
  previous = out[20]
  spectrum.smoothSpectrum(new Float32Array(41).fill(0.5), out, weights)
  assert(out.every((x) => x === 0.5))
}
console.log('Spatial smoothing passed')

const plain = appearance.save({}, sample, 900)
assert.deepEqual(plain.palette, [])
const named = appearance.save({}, { ...sample, presetName: 'Morning', colorName: 'Green' }, 900)
const history = JSON.parse(JSON.stringify(named))
assert.equal(history.presets[0].value.color, '#AABB00')
assert.equal(history.palette[0].name, 'Green')
const changed = appearance.save(history, { ...sample, color: '#FEF', presetName: 'Morning' }, 900)
assert.equal(changed.presets.length, 1)
assert.equal(changed.presets[0].value.color, '#FFEEFF')
assert.equal(changed.palette[0].value, '#AABB00')
assert.deepEqual(
  appearance.save(changed, { ...sample, removeColors: ['Green'], removePresets: ['Morning'] }, 900),
  plain
)
assert.equal(appearance.save({}, { ...sample, colorName: ' ' }, 900), null)
console.log('Named appearances and palette passed')

let full = plain
for (let i = 1; i <= 7; i++) full = appearance.save(full, { ...sample, presetName: String(i) }, 900)
assert.equal(full.presets.length, 7)
assert.equal(appearance.save(full, { ...sample, presetName: '8' }, 900), null)
assert.equal(
  appearance.save(full, { ...sample, presetName: '1', stroke: 5 }, 900).presets[0].value.stroke,
  5
)
assert.equal(
  appearance.save(full, { ...sample, presetName: '8', removePresets: ['1'] }, 900).presets.length,
  7
)
assert.equal(appearance.save(full, { ...sample, colorName: 'Blue' }, 900).palette.length, 1)
console.log('Seven preset limit passed')

const same = { ...sample, presets: ['A', 'B'].map((name) => ({ name, value: { ...sample } })) }
assert.equal(appearance.active(same), null)
assert.equal(appearance.active(same, 'B'), 'B')
assert.equal(appearance.active({ ...same, stroke: 5 }, 'B'), null)
assert.equal(appearance.active({ ...same, presets: same.presets.slice(0, 1) }, 'B'), null)
assert.equal(appearance.active({ ...same, presets: same.presets.slice(0, 1) }), 'A')
assert.equal(appearance.active(JSON.parse(JSON.stringify({ ...same, activePreset: 'B' }))), 'B')
console.log('Active preset identity passed')

const edited = appearance.save(named, { ...sample, selectedName: 'Morning', smoothing: 50 }, 900)
assert.equal(edited.presets.length, 1)
assert.equal(edited.presets[0].value.smoothing, 50)
const copy = appearance.save(
  edited,
  { ...sample, selectedName: 'Morning', presetName: 'Evening', smoothing: 80 },
  900
)
assert.deepEqual(
  copy.presets.map((p) => p.value.smoothing),
  [50, 80]
)
const deleted = appearance.save(
  copy,
  { ...sample, selectedName: 'Morning', removePresets: ['Morning'] },
  900
)
assert.deepEqual(
  deleted.presets.map((p) => p.name),
  ['Evening']
)
assert.equal(
  appearance.save(full, { ...sample, selectedName: '1', stroke: 4 }, 900).presets[0].value.stroke,
  4
)
console.log('Overwrite, save as and delete passed')

assert.deepEqual(appearance(appearance.defaults, 900), appearance.defaults)
assert(!appearance.isDefault({ ...appearance.defaults, width: 45 }))
assert(!appearance.isDefault({ ...appearance.defaults, axis: 'log' }))
const reset = appearance.save(full, { ...appearance.defaults, selectedName: '' }, 900)
assert.deepEqual(reset.presets, full.presets)
assert(appearance.isDefault(reset))
assert(!appearance.isDefault({ ...reset, gain: 2.4 }))
const oldPink = { ...appearance.defaults, color: '#FFB6C1' }
const migrated = { ...oldPink }
migrateDefaults(migrated)
assert.equal(migrated.color, '#FFFFFF')
for (const custom of [
  { ...oldPink, activePreset: 'Pink' },
  { ...oldPink, width: 70 },
  { ...migrated, color: '#FFB6C1' },
]) {
  migrateDefaults(custom)
  assert.equal(custom.color, '#FFB6C1')
}
console.log('Built-in defaults passed')
assert.equal(appearance.save(full, { ...sample, presetName: '内置默认' }, 900), null)
