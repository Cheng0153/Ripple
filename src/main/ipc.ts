import type { Appearance, EditorSnapshot, SaveRequest } from '../types'
import type { ConfigStore } from '../storage/config-store'
import { ipcMain, screen } from 'electron'
import { pickAppearance, appearance, maxGapFor } from '../core/config/schema'
import { save, active } from '../core/presets'
function registerAppearance(
  store: ConfigStore,
  getEditor: () => Electron.BrowserWindow | null,
  apply: (values: Appearance, saved: boolean) => void
) {
  ipcMain.handle('appearance', (event, action: string, input?: SaveRequest) => {
    if (event.sender !== getEditor()?.webContents) return false
    const { config } = store
    const workHeight = screen.getPrimaryDisplay().workArea.height
    const limit = maxGapFor(workHeight, input?.gain ?? config.gain)
    if (action === 'read')
      return {
        ...pickAppearance(config),
        gap: Math.min(config.gap, limit),

        activePreset: config.activePreset,
        workHeight,
        presets: config.presets,
        palette: config.palette,
      } satisfies EditorSnapshot
    if (!input) return false
    if (action === 'preview') {
      const values = appearance(input, limit)
      if (!values) return false
      apply(values, false)
      return true
    }
    if (action !== 'save') return false
    const saved = save(config, input, limit)
    if (!saved) return false
    const requested = input.presetName?.trim() || input.selectedName || null
    if (!store.commit({ ...saved, activePreset: active(saved, requested) })) return false
    apply(pickAppearance(saved), true)
    return true
  })
}
export { registerAppearance }
