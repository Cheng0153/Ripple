// Filter only the display copy. Renormalize at either edge of the spectrum.
function gaussianKernel(amount: number) {
  if (!amount) return null
  const sigma = amount / 25
  return Float64Array.from({ length: 1 + Math.ceil(3 * sigma) }, (_, i) =>
    Math.exp(-0.5 * (i / sigma) ** 2)
  )
}
function smoothSpectrum(src: Float32Array, out: Float32Array, kernel: Float64Array | null) {
  if (!kernel) return src
  const radius = kernel.length - 1
  for (let i = 0; i < src.length; i++) {
    let sum = 0,
      weight = 0
    const end = Math.min(i + radius, src.length - 1)
    for (let j = Math.max(0, i - radius); j <= end; j++) {
      const w = kernel[Math.abs(i - j)]
      sum += src[j] * w
      weight += w
    }
    out[i] = sum / weight
  }
  return out
}
export { gaussianKernel, smoothSpectrum }
