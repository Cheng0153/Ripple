import type { Appearance } from '../../types'
function createCanvas() {
  const canvas = document.querySelector('canvas')!
  document.body.style.margin = '0'
  document.body.style.overflow = 'hidden'
  const ctx = canvas.getContext('2d')!
  function resize() {
    canvas.width = innerWidth * devicePixelRatio
    canvas.height = innerHeight * devicePixelRatio
    canvas.style.width = innerWidth + 'px'
    canvas.style.height = innerHeight + 'px'
    ctx.scale(devicePixelRatio, devicePixelRatio)
  }
  resize()
  window.onresize = resize
  return ctx
}
function drawCurve(ctx: CanvasRenderingContext2D, curve: Float32Array, cfg: Appearance) {
  const step = (innerWidth - 12) / (curve.length + 1)
  const control = (step * cfg.roundness) / 200
  ctx.beginPath()
  const baseline = Math.min(
    innerHeight - cfg.stroke / 2,
    innerHeight - 7 + Math.max(0, 7 - cfg.gap)
  )
  let x = 6,
    y = baseline
  ctx.moveTo(x, y)
  for (let i = 0; i <= curve.length; i++) {
    const next = baseline - (innerHeight - 18) * (curve[i] || 0)

    if (control) ctx.bezierCurveTo(x + control, y, x + step - control, next, x + step, next)
    else ctx.lineTo(x + step, next)
    y = next
    x += step
  }
  ctx.save()
  ctx.globalAlpha = cfg.opacity / 100
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.shadowBlur = 3 * devicePixelRatio
  ctx.shadowOffsetY = devicePixelRatio
  ctx.shadowColor = '#0009'
  ctx.strokeStyle = cfg.color
  ctx.lineWidth = cfg.stroke
  ctx.stroke()
  ctx.restore()
}
export { createCanvas, drawCurve }
