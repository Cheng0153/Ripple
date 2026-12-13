const { startOverlay } = require('../../src/renderer/overlay/loop')
const { FFT_SIZE } = require('../../src/core/spectrum/processor')
const demoBins = new Uint8Array(FFT_SIZE / 2)
let started,
  matched = false
startOverlay({
  demo(t) {
    demoBins.fill(0)
    for (let i = 0; i < 45; i++) {
      const k = Math.round(6 * Math.pow(1.14, i))
      demoBins[k] = 225 * Math.exp(-i / 50) * Math.pow(Math.cos(i * 1.8 + t / 480), 4)
    }
    return demoBins
  },
  start(audio) {
    const tone = audio.createOscillator(),
      volume = audio.createGain()
    started = audio.currentTime
    tone.frequency.setValueAtTime(3120, started + 0.3)
    tone.frequency.setValueAtTime(4350, started + 0.7)
    volume.gain.value = 0.025
    tone.connect(volume).connect(audio.destination)
    tone.start(started + 0.3)
    tone.stop(started + 1.1)
  },
  check(audio, bins) {
    if (started === undefined) return
    const time = audio.currentTime - started
    const bin = Math.round(((time < 0.75 ? 3120 : 4350) * FFT_SIZE) / audio.sampleRate)
    const present = bins[bin] > 95 && bins[bin] > Math.max(bins[bin - 5], bins[bin + 5]) + 25
    if (time > 0.38 && time < 0.75 && present) matched = true
    if (time > 0.8 && time < 1.25 && matched && present) ripple.status('检测到测试音')
  },
})
