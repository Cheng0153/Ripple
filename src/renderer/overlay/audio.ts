import type { Diagnostics, RenderConfig } from '../../types'
import { FFT_SIZE, styles } from '../../core/spectrum/processor'

interface AudioFrame {
  stream: MediaStream
  context: AudioContext
  analyser: AnalyserNode
  bins: Uint8Array<ArrayBuffer>
}
function createAudio(
  status: (message: string) => void,
  onReset: () => void,
  diagnostics?: Diagnostics
) {
  let generation = 0
  let active: AudioFrame | null = null
  function stop() {
    generation++
    if (active) {
      active.stream.getTracks().forEach((track) => track.stop())
      active.context.close().catch(console.error)
      active = null
    }
    onReset()
  }
  async function connect(config: RenderConfig) {
    stop()
    const id = generation
    if (config.mode !== 'live') {
      status(config.mode === 'demo' ? '演示动画' : '已暂停')
      return
    }
    status('正在连接系统声音')
    let stream
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
      for (const video of stream.getVideoTracks()) {
        video.stop()
        stream.removeTrack(video)
      }
      if (id !== generation) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const track = stream.getAudioTracks()[0]
      if (!track || track.readyState !== 'live') throw Error('无音频轨道')
      const context = new AudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = FFT_SIZE
      analyser.smoothingTimeConstant = styles[config.response].smooth
      analyser.minDecibels = -85
      analyser.maxDecibels = -14
      const bins = new Uint8Array(analyser.frequencyBinCount)
      active = { context, stream, analyser, bins }
      track.onended = () => {
        if (id === generation) {
          stop()
          status('音频中断，请重新连接')
        }
      }
      context.createMediaStreamSource(stream).connect(analyser)
      await context.resume()
      if (id !== generation) return
      status('系统声音已连接')
      if (config.probe) diagnostics?.start(context)
    } catch (error) {
      if (id !== generation) return
      if (!active) stream?.getTracks().forEach((t) => t.stop())
      stop()
      status('连接失败，请检查权限并重连 · ' + (error instanceof Error ? error.name : 'Error'))
    }
  }
  function read() {
    if (active) active.analyser.getByteFrequencyData(active.bins)
    return active
  }
  return { connect, stop, read }
}
export { createAudio }
