const assert = require('node:assert/strict')
const { createAudio } = require('../../out/lib/renderer/overlay/audio')
function stream() {
  const audio = {
    readyState: 'live',
    stop() {
      this.readyState = 'ended'
    },
  }
  const video = {
    stop() {
      this.stopped = true
    },
  }
  return {
    audio,
    video,
    getVideoTracks: () => [video],
    getAudioTracks: () => [audio],
    getTracks: () => [audio],
    removeTrack: (track) => assert.equal(track, video),
  }
}
async function run() {
  const requests = []
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: { getDisplayMedia: () => new Promise((resolve) => requests.push(resolve)) },
    },
  })
  globalThis.AudioContext = class {
    createAnalyser() {
      return { frequencyBinCount: 4096, getByteFrequencyData: (bins) => bins.fill(42) }
    }
    createMediaStreamSource() {
      return { connect() {} }
    }
    async resume() {}
    async close() {
      this.closed = true
    }
  }
  const messages = []
  const audio = createAudio(
    (text) => messages.push(text),
    () => {}
  )
  const live = { mode: 'live', response: 'soft' }
  const stale = stream(),
    current = stream()
  const first = audio.connect(live),
    second = audio.connect(live)
  requests[1](current)
  await second
  requests[0](stale)
  await first
  assert(stale.video.stopped && current.video.stopped)
  assert.equal(stale.audio.readyState, 'ended')
  assert.equal(audio.read().stream, current)
  assert.equal(audio.read().bins[1], 42)
  const { context } = audio.read()
  current.audio.onended()
  assert.equal(audio.read(), null)
  assert(context.closed)
  assert.match(messages.at(-1), /中断/)
  const third = audio.connect(live)
  await audio.connect({ mode: 'off' })
  const late = stream()
  requests[2](late)
  await third
  assert.equal(late.audio.readyState, 'ended')
  assert.equal(messages.at(-1), '已暂停')
  console.log('Audio reconnect, stale streams, interruption and pause passed')
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
