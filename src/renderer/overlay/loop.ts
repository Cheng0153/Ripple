import type { Diagnostics, RenderConfig } from '../../types'
import { createAudio } from './audio'
import { createCanvas, drawCurve } from './curve'
import { drawNotice } from './notification'
import { spectrum, styles } from '../../core/spectrum/processor'
import { gaussianKernel, smoothSpectrum } from '../../core/spectrum/smoothing'
function startOverlay(diagnostics?: Diagnostics) {
  const ctx = createCanvas()
  let levels = new Float32Array(0),
    filtered = new Float32Array(0)
  let config: RenderConfig | undefined,
    kernel: Float64Array | null = null,
    last = 0,
    pending = false,
    notice = '',
    expires = 0
  const audio = createAudio(ripple.status, () => levels.fill(0), diagnostics)
  function schedule() {
    if (!pending) {
      pending = true
      requestAnimationFrame(draw)
    }
  }
  ripple.listen((next) => {
    if (config?.smoothing !== next.smoothing) kernel = gaussianKernel(next.smoothing)
    const restart = !config || config.mode !== next.mode || next.reconnect
    if (config?.axis !== next.axis) levels.fill(0)
    if (levels.length !== next.points) {
      levels = new Float32Array(next.points)
      filtered = new Float32Array(next.points)
    }
    config = next
    if (restart) audio.connect(next)
    schedule()
  })
  ripple.notice((msg) => {
    notice = msg
    expires = performance.now() + 4000
    schedule()
  })
  window.addEventListener('pagehide', audio.stop)
  function draw(time: number) {
    pending = false
    if (!config) return
    const dt = time - last
    if (dt < 15) {
      schedule()
      return
    }
    last = time
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    if (config.mode !== 'off') {
      const frame = audio.read()
      const bins = frame?.bins ?? (config.mode === 'demo' ? diagnostics?.demo(time) : null)
      if (bins) {
        const rate = frame?.context.sampleRate ?? 48000
        spectrum(
          bins,
          rate,
          levels,
          Math.min(config.gain, 2.4),
          styles[config.response],
          dt,
          config.axis
        )
        if (config.probe && frame) diagnostics?.check(frame.context, bins)
      }
      drawCurve(ctx, smoothSpectrum(levels, filtered, kernel), config)
    }
    if (time < expires) drawNotice(ctx, time, notice, expires)
    if (config.mode !== 'off' || time < expires) schedule()
  }
}
export { startOverlay }
