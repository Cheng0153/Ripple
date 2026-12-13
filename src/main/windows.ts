import type { Appearance } from '../types'
import { BrowserWindow, screen } from 'electron'
import * as path from 'node:path'
import { waveHeight, maxGapFor } from '../core/config/schema'
function guard(window: BrowserWindow) {
  window.webContents.on('will-navigate', (e) => e.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
}
function createOverlay(root: string) {
  const overlayWindow = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(root, 'preload.js'),
      backgroundThrottling: false,
      sandbox: true,
    },
  })
  overlayWindow.setIgnoreMouseEvents(true)

  guard(overlayWindow)
  return overlayWindow
}
function showEditor(editor: BrowserWindow) {
  if (!editor || editor.isDestroyed()) return
  if (editor.isMinimized()) editor.restore()
  editor.setAlwaysOnTop(true)
  editor.show()
  editor.moveTop()
  editor.focus()
}

function createEditor(root: string, onClose: () => void) {
  const editor = new BrowserWindow({
    title: 'Ripple · 自定义外观',
    icon: path.join(root, 'assets', 'ripple.png'),
    width: Math.min(776, screen.getPrimaryDisplay().workArea.width - 16),
    height: Math.min(780, screen.getPrimaryDisplay().workArea.height - 48),
    useContentSize: true,
    show: false,
    resizable: false,
    autoHideMenuBar: true,
    backgroundColor: '#EFE9DC',
    webPreferences: { preload: path.join(root, 'preload.js'), sandbox: true },
  })
  editor.on('blur', () => editor?.setAlwaysOnTop(false))
  editor.removeMenu()

  guard(editor)
  editor.once('ready-to-show', () => showEditor(editor))
  editor.on('closed', onClose)
  editor.loadFile(path.join(root, 'settings.html'))
  return editor
}
function positionOverlay(overlayWindow: BrowserWindow, view: Appearance, top: boolean) {
  const area = screen.getPrimaryDisplay().workArea
  const height = waveHeight(view.gain) + 18
  const width = Math.round((area.width * view.width) / 100)
  const gap = Math.min(view.gap, maxGapFor(area.height, view.gain))
  overlayWindow.setBounds({
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + area.height - height - Math.max(0, gap - 7),
    width,
    height,
  })
  overlayWindow.setAlwaysOnTop(top)
}
export { createOverlay, createEditor, positionOverlay, showEditor }
