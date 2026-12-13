function drawNotice(ctx: CanvasRenderingContext2D, t: number, notice: string, expires: number) {
  if (!notice || t >= expires) return
  const error = /失败|中断/.test(notice)
  const accent = error ? '#a14032' : notice === '系统声音已连接' ? '#317965' : '#807969'
  const font = '14px "Segoe UI","Microsoft YaHei",sans-serif'
  ctx.save()
  ctx.globalAlpha = Math.min(1, (expires - t) / 220)
  ctx.font = '600 ' + font
  const label = Math.ceil(ctx.measureText('Ripple').width)
  ctx.font = font
  const fixed = label + 72
  const w = Math.min(innerWidth - 16, fixed + Math.ceil(ctx.measureText(notice).width))
  const x = Math.round((innerWidth - w) / 2)
  ctx.save()
  ctx.shadowColor = 'rgba(45,37,25,.2)'
  ctx.shadowBlur = 5 * devicePixelRatio
  ctx.shadowOffsetY = 2 * devicePixelRatio
  ctx.fillStyle = '#efe9dc'
  ctx.beginPath()
  ctx.roundRect(x + 0.5, 7.5, w - 1, 37, 10)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = '#cfc8b9'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(x + 17, 26, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#236557'
  ctx.font = '600 ' + font
  ctx.fillText('Ripple', x + 29, 26)
  ctx.fillStyle = '#c9c3b6'
  ctx.fillRect(x + label + 42, 18, 1, 16)
  ctx.fillStyle = error ? accent : '#353933'
  ctx.font = font
  ctx.fillText(notice, x + label + 55, 26, w - fixed)
  ctx.restore()
}
export { drawNotice }
