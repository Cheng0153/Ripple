import type { Bridge, Appearance, SaveRequest } from '../types'
import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('ripple', {
  appearance: (action: string, data?: Appearance | SaveRequest) =>
    ipcRenderer.invoke('appearance', action, data),
  notice: (fn) => {
    ipcRenderer.on('notice', (_, msg) => fn(msg))
  },
  listen: (fn) => {
    ipcRenderer.on('config', (_, data) => fn(data))
  },
  status: (msg) => ipcRenderer.send('status', msg),
} satisfies Bridge)
