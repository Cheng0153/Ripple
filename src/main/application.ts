import type { Appearance, Selection, Change, RenderConfig } from '../types'
import type { BrowserWindow } from 'electron'
import { app, screen, ipcMain } from 'electron'
import * as path from 'node:path'
import { createStore } from '../storage/config-store'
import { pickAppearance } from '../core/config/schema'
import { createOverlay, createEditor, positionOverlay, showEditor } from './windows'
import { createTray } from './tray'
import { allowSystemAudio } from './capture'
import { registerAppearance } from './ipc'
import { applyPreset } from './presets'

interface LaunchOptions {
  root?: string
  demo?: boolean
  probe?: boolean
  onStatus?: (message: string, runtime: object) => void
}

export const launch = (options: LaunchOptions = {}) => {
  if (!app.requestSingleInstanceLock()) return app.quit()
  app
    .whenReady()
    .then(() => start(options))
    .catch((error) => {
      console.error(error)
      app.exit(1)
    })
}

function start(options: LaunchOptions) {
  const root = options.root ?? __dirname
  app.dock?.hide()
  const store = createStore(
    path.join(app.getPath('userData'), 'ripple.json'),
    screen.getPrimaryDisplay().workArea.width
  )
  const { config } = store
  if (options.demo) config.mode = 'demo'
  const overlayWindow = createOverlay(root)
  const { webContents } = overlayWindow
  let editor: BrowserWindow | null = null,
    preview: Appearance | null = null
  let status = '正在连接系统声音'
  const effective = () => preview ?? pickAppearance(config)
  function updateOverlayBounds() {
    positionOverlay(overlayWindow, effective(), config.top)
  }
  function publish(reconnect = false) {
    updateOverlayBounds()
    webContents.send('config', {
      ...effective(),
      mode: config.mode,
      response: config.response,
      reconnect,
      probe: options.probe,
    } satisfies RenderConfig)
  }
  function reveal() {
    if (overlayWindow.isDestroyed()) return
    if (config.mode === 'off') change('mode', 'live')
    updateOverlayBounds()
    if (overlayWindow.isMinimized()) overlayWindow.restore()
    overlayWindow.showInactive()
    overlayWindow.moveTop()
    webContents.send('notice', status)
  }
  function change(...[key, value]: Change) {
    if (key === 'mode') config.mode = value
    else if (!store.commit({ top: value })) {
      webContents.send('notice', '保存失败')
      return
    }
    publish(key === 'mode')
    refresh()
  }
  function editAppearance() {
    if (editor) return showEditor(editor)
    editor = createEditor(root, () => {
      editor = null
      preview = null
      if (!overlayWindow.isDestroyed()) {
        publish()
        refresh()
      }
    })
    refresh()
  }
  function selectPreset(item: Selection) {
    if (editor) return
    if (!applyPreset(store, item, screen.getPrimaryDisplay().workArea.height)) {
      webContents.send('notice', '保存失败')
      return
    }
    publish()
    refresh()
  }
  const { refresh, presetMenu } = createTray(root, {
    config,
    reveal,
    change,
    editAppearance,
    selectPreset,
    isEditing: () => !!editor,
    status: () => status,
  })
  registerAppearance(
    store,
    () => editor,
    (values, saved) => {
      preview = values
      publish()
      if (saved) refresh()
    }
  )
  app.on('activate', reveal)
  function showOnLaunch() {
    if (options.demo || options.probe) overlayWindow.showInactive()
    else reveal()
    if (process.platform === 'win32' && !options.probe) editAppearance()
  }
  app.on('second-instance', showOnLaunch)
  screen.on('display-metrics-changed', () => {
    updateOverlayBounds()
    refresh()
  })
  allowSystemAudio(webContents, () => config.mode === 'live')
  ipcMain.on('status', (event, message) => {
    if (event.sender !== webContents || typeof message !== 'string') return
    status = message
    if (!options.demo && !options.probe) webContents.send('notice', status)
    refresh()
    options.onStatus?.(status, {
      webContents,
      overlayWindow,
      config,
      editAppearance,
      presetMenu,
      updateOverlayBounds,
      get editor() {
        return editor
      },
      get preview() {
        return preview
      },
    })
  })
  updateOverlayBounds()
  refresh()
  webContents.once('did-finish-load', () => {
    publish()
    showOnLaunch()
  })
  overlayWindow.loadFile(path.join(root, 'index.html'))
}
