import type { Change, Config, Selection } from '../types'
interface TrayActions {
  config: Config
  reveal: () => void
  change: (...args: Change) => void
  editAppearance: () => void
  selectPreset: (item: Selection) => void
  isEditing: () => boolean
  status: () => string
}
import { Tray, Menu, app, nativeImage } from 'electron'
import * as path from 'node:path'
import * as appearance from '../core/config/schema'
function createTray(
  root: string,
  { config, reveal, change, editAppearance, selectPreset, isEditing, status }: TrayActions
) {
  const mac = process.platform === 'darwin'
  const icon = nativeImage.createFromPath(
    path.join(root, 'assets', mac ? 'trayTemplate.png' : 'tray.png')
  )
  if (mac) icon.setTemplateImage(true)
  const tray = new Tray(icon)
  if (!mac) tray.on('click', reveal)
  function presetMenu() {
    const submenu = config.presets.map<Electron.MenuItemConstructorOptions>((item) => ({
      label: item.name.replaceAll('&', '&&'),
      type: 'checkbox',
      enabled: !isEditing(),
      checked: config.activePreset === item.name,
      click: () => selectPreset(item),
    }))
    const builtin = !config.activePreset && appearance.isDefault(config)
    if (!builtin && !config.activePreset)
      submenu.unshift({ label: '当前为自定义外观', enabled: false }, { type: 'separator' })
    submenu.push({
      label: '内置默认',
      type: 'checkbox',
      checked: builtin,
      enabled: !isEditing(),
      click: () => selectPreset({ value: appearance.defaults }),
    })
    submenu.push(
      { type: 'separator' },
      { label: '管理外观…', click: () => setImmediate(editAppearance) }
    )
    return { label: '已保存外观', submenu }
  }
  function updateTrayMenu() {
    tray.setToolTip('Ripple · ' + status())
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: status(), enabled: false },
        {
          label: config.mode === 'off' ? '恢复显示' : '暂停并隐藏',
          click: () => change('mode', config.mode === 'off' ? 'live' : 'off'),
        },
        { label: '重新连接音频', click: () => change('mode', 'live') },
        { type: 'separator' },
        presetMenu(),
        { label: '自定义外观…', click: () => setImmediate(editAppearance) },
        {
          label: '始终置顶',
          type: 'checkbox',
          checked: config.top,
          click: (i) => change('top', i.checked),
        },
        { type: 'separator' },
        { label: '退出 Ripple', click: () => app.quit() },
      ])
    )
  }
  return { refresh: updateTrayMenu, presetMenu }
}
export { createTray }
