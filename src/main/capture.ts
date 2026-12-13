import { screen, desktopCapturer } from 'electron'
function allowSystemAudio(webContents: Electron.WebContents, isLive: () => boolean) {
  webContents.session.setDisplayMediaRequestHandler(async (req, done) => {
    if (req.frame !== webContents.mainFrame || !req.audioRequested || !isLive()) return done({})
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 0, height: 0 },
      })
      const video =
        sources.find((s) => s.display_id === String(screen.getPrimaryDisplay().id)) || sources[0]
      done(video ? { video, audio: 'loopback' } : {})
    } catch {
      done({})
    }
  })
}
export { allowSystemAudio }
