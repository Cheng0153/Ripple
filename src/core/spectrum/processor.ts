const FFT_SIZE = 8192
const styles = {
  soft: { power: 2.4, attack: 11, release: 96, smooth: 0.42 },
  natural: { power: 1.85, attack: 8, release: 70, smooth: 0.24 },
  lively: { power: 1.5, attack: 4, release: 48, smooth: 0.12 },
  raw: { power: 1, attack: 0, release: 0, smooth: 0 },
}

// Attack and release are time constants in milliseconds.
function spectrum(
  data: Uint8Array,
  rate: number,
  levels: Float32Array,
  gain: number,
  style = styles.natural,
  dt = 1000 / 60,
  axis = 'mel'
) {
  const rise = style.attack ? 1 - Math.exp(-dt / style.attack) : 1
  const fall = style.release ? 1 - Math.exp(-dt / style.release) : 1
  // Maximum of the piecewise-linear FFT spectrum in each frequency band.
  // Include fractional edges so bands narrower than one bin still have data.
  const scale = (2 * data.length) / rate
  // Equal Mel intervals are geometric in (frequency + 700 Hz).
  const shift = axis === 'log' ? 0 : 700
  const upper = Math.min(16000, (data.length - 1) / scale)
  const step = Math.pow((upper + shift) / (20 + shift), 1 / levels.length)
  const offset = shift * scale * (step - 1)
  function sample(x: number) {
    const k = Math.floor(x)
    return data[k] + ((data[k + 1] ?? data[k]) - data[k]) * (x - k)
  }
  let start = 20 * scale,
    left = sample(start)
  for (let i = 0; i < levels.length; i++) {
    const end = Math.min(data.length - 1, start * step + offset)
    const right = sample(end)
    let peak = Math.max(left, right)
    for (let k = Math.floor(start) + 1; k < end; k++) peak = Math.max(peak, data[k])
    left = right
    const target = Math.min(1, Math.pow(peak / 255, style.power) * gain)
    levels[i] += (target - levels[i]) * (target > levels[i] ? rise : fall)
    start = end
  }
}
export { FFT_SIZE, styles, spectrum }
