const { app, screen } = require('electron')
const { counts } = require('../../out/lib/core/config/schema')
const { methods } = require('../../out/lib/core/config/migrations')
const schema = require('../../out/lib/core/config/schema')
const appearance = Object.assign(schema.appearance, schema, require('../../out/lib/core/presets'))
module.exports = async function runSmoke(runtime) {
  const { webContents, overlayWindow, config, editAppearance, presetMenu, updateOverlayBounds } =
    runtime
  await webContents.executeJavaScript(
    "window.ctx=document.querySelector('canvas').getContext('2d');ripple.listen(data=>window.cfg=data);true"
  )
  async function openEditor() {
    editAppearance()
    await new Promise((resolve) => runtime.editor.webContents.once('did-finish-load', resolve))
    await until(
      () => check("!!byId('defaultSlot').querySelector('button') && !!byId('hex').value"),
      'settings initialization'
    )
  }
  async function closeEditor() {
    const editor = runtime.editor
    const closed = new Promise((resolve) => editor.once('closed', resolve))
    editor.close()
    await closed
  }
  async function until(test, label) {
    const deadline = Date.now() + 5000
    while (!(await test())) {
      if (Date.now() >= deadline) throw Error('Timeout waiting for ' + label)
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
  }
  const check = async (code) =>
    runtime.editor.webContents.executeJavaScript(
      "window.byId=id=>document.getElementById(id);window.form=document.querySelector('form');" +
        code
    )
  const wait = () => new Promise((resolve) => setTimeout(resolve, 200))
  if (process.platform === 'win32') {
    console.log('Launch editor created', !!runtime.editor)
    await until(
      () => runtime.editor?.isVisible() && runtime.editor.isFocused(),
      'automatic settings window'
    )
    await until(() => check("opacity.value==='50'"), 'initial appearance')
    const first = runtime.editor
    await check("opacity.value=63;opacity.dispatchEvent(new Event('input',{bubbles:true}));true")
    first.hide()
    app.emit('second-instance')
    await until(() => first.isVisible() && first.isFocused(), 'restored settings window')
    if (runtime.editor !== first || !(await check("opacity.value==='63'")))
      throw Error('Lost appearance draft')
    await closeEditor()
    app.emit('second-instance')
    await until(() => runtime.editor?.isVisible(), 'reopened settings window')
    await until(() => check("opacity.value==='50'"), 'saved appearance after reopen')
    console.log('Windows launch, draft preservation and reopen passed')
    await closeEditor()
  }
  for (const [i, points] of counts.entries()) {
    const method = Object.keys(methods)[i % 4]
    const axis = i % 2 ? 'log' : 'mel'
    webContents.send('config', {
      ...config,
      opacity: 100,
      method,
      points,
      axis,
      roundness: methods[method].bend * 200,
    })
    await new Promise((resolve) => setTimeout(resolve, 350))
    const img = await webContents.capturePage()
    const ok = img
      .crop({ x: 0, y: 0, width: img.getSize().width, height: img.getSize().height - 15 })
      .toBitmap()
      .some((v, i) => i % 4 === 3 && v > 128)
    console.log('Ripple smoke', axis, method, ok)
    if (!ok) return app.exit(1)
  }
  await openEditor()
  await until(() => runtime.editor.isVisible() && runtime.editor.isFocused(), 'focused editor')
  console.log('First open', runtime.editor.isVisible(), runtime.editor.isFocused())
  const fixed = await check(
    "!byId('builtin') && byId('current').disabled && !!document.querySelector('#defaultSlot .builtinCard') && !document.querySelector('#defaultSlot .delete') && !document.querySelector('#cards .savedStyle')"
  )
  if (!fixed) return app.exit(1)
  if (!(await check('palette.length===3'))) return app.exit(1)
  const revertState = await check(`(()=>{
        const button=byId('current')
        const change=value=>{opacity.value=value;opacity.dispatchEvent(new Event('input',{bubbles:true}));return !button.disabled}
        if(!change(60)||change(50)||!change(''))return false
        button.click()
        return button.disabled && opacity.value==='50'
      })()`)
  if (!revertState) return app.exit(1)
  console.log('Read-only default and revert state passed')
  const fits =
    runtime.editor.isVisible() &&
    (await check('document.querySelector("footer").getBoundingClientRect().bottom<=innerHeight'))
  await check(
    "gap.value=0;hex.value='abc';opacity.value=0;opacity.dispatchEvent(new Event('input',{bubbles:true}))"
  )
  await until(
    () =>
      webContents.executeJavaScript(
        'window.cfg?.opacity === 0 && !ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data.some((v, i) => i % 4 === 3 && v > 0)'
      ),
    'transparent overlay canvas'
  )
  const bottom = overlayWindow.getBounds().y + overlayWindow.getBounds().height
  const area = screen.getPrimaryDisplay().workArea
  await check(
    "opacity.value=100;roundSlider.value=90;roundSlider.dispatchEvent(new Event('input',{bubbles:true}));smoothSlider.value=35;smoothSlider.dispatchEvent(new Event('input',{bubbles:true}));thickness.value=10;thickness.dispatchEvent(new Event('input',{bubbles:true}))"
  )
  await until(
    () =>
      webContents.executeJavaScript(
        'cfg.roundness===90 && cfg.smoothing===35 && cfg.stroke===10 && cfg.gap===0 && ctx.getImageData(6*devicePixelRatio,(innerHeight-1)*devicePixelRatio,1,1).data[3]>0'
      ),
    'visible thick overlay curve'
  )
  const valid = fits && runtime.preview?.color === '#AABBCC' && bottom === area.y + area.height
  console.log('Appearance preview', valid, fits, runtime.preview)
  await closeEditor()
  if (!valid || runtime.preview || !appearance.isDefault(config)) return app.exit(1)
  await openEditor()
  await check(
    "axis.value='log';widthSlider.value=73;widthSlider.dispatchEvent(new Event('input',{bubbles:true}));points.value='192';heightSlider.value=3.7;heightSlider.dispatchEvent(new Event('input',{bubbles:true}));gap.value=17;hex.value='#123abc';opacity.value=45;stroke.value=1.5;roundness.value=0;smoothing.value=100;keepPreset.click();presetName.value='通勤';keepColor.click();colorName.value='海蓝';form.requestSubmit();true"
  )
  await until(() => check("!byId('save').disabled"), 'save')
  const saved =
    overlayWindow.getBounds().width === Math.round(area.width * 0.73) &&
    runtime.editor?.isVisible() &&
    config.width === 73 &&
    config.axis === 'log' &&
    config.points === 192 &&
    config.gap === 17 &&
    config.gain === 3.7 &&
    config.color === '#123ABC' &&
    config.opacity === 45 &&
    config.stroke === 1.5 &&
    config.roundness === 0 &&
    config.smoothing === 100
  console.log('Appearance save', saved)
  if (
    !saved ||
    !(await check("byId('current').disabled")) ||
    config.presets[0]?.name !== '通勤' ||
    config.palette[0]?.value !== '#123ABC'
  )
    return app.exit(1)
  await check("keepPreset.click();presetName.value='第二套';form.requestSubmit();true")
  await until(() => check("!byId('save').disabled"), 'save')
  if (config.presets.length !== 2) return app.exit(1)
  await check(
    "document.querySelectorAll('.delete')[1].click();byId('undo').click();document.querySelectorAll('.delete')[1].click();form.requestSubmit();true"
  )
  await until(() => check("!byId('save').disabled"), 'save')
  if (
    !runtime.editor?.isVisible() ||
    config.presets.length !== 1 ||
    config.presets[0].name !== '通勤'
  )
    return app.exit(1)
  console.log('Repeat save, delete and undo passed')
  const restored = await check(
    "gap.value=1;gain.value=1;points.value='2048';axis.value='mel';curveWidth.value=100;document.querySelector('#cards .savedStyle').click();axis.value==='log' && curveWidth.value==='73' && points.value==='192' && gain.value==='3.7' && gap.value==='17' && hex.value==='#123ABC' && palette.length===4 && palette.options[3].value==='海蓝'"
  )
  await wait()
  const colors = await check(
    "palette.selectedIndex=1;palette.onchange();const built=hex.value==='#FFFFFF'&&removeColor.disabled;palette.selectedIndex=2;palette.onchange();const pink=hex.value==='#FFB6C1'&&removeColor.disabled;palette.selectedIndex=3;palette.onchange();built&&pink&&hex.value==='#123ABC'&&!removeColor.disabled"
  )
  if (!colors) return app.exit(1)
  const removed = await check("removeColor.click();!byId('current').disabled && palette.length===3")
  if (
    !removed ||
    !(await check("byId('current').click();byId('current').disabled && palette.length===4"))
  )
    return app.exit(1)
  console.log('Preset recall and palette', restored, colors)
  if (!restored) return app.exit(1)
  await closeEditor()
  await openEditor()
  await check(
    "document.querySelector('#cards .savedStyle').click();smoothing.value=50;byId('save').click();true"
  )
  await until(() => check("!byId('save').disabled"), 'save')
  if (
    config.presets.length !== 1 ||
    config.presets[0].value.smoothing !== 50 ||
    config.activePreset !== '通勤'
  )
    return app.exit(1)
  await closeEditor()
  await openEditor()
  const reopened = await check(
    "presetName.value==='通勤' && smoothing.value==='50' && document.querySelector('#cards .savedStyle').textContent.includes('平滑度  50%')"
  )
  if (!reopened) return app.exit(1)
  await check("opacity.value=62;byId('save').click();true")
  await until(() => check("!byId('save').disabled"), 'save')
  if (config.presets[0].value.opacity !== 62) return app.exit(1)
  const defaultsLoaded = await check(
    "document.querySelector('.builtinCard').click();!byId('current').disabled && !presetName.value && gain.value==='5' && points.value==='512' && hex.value==='#FFFFFF' && opacity.value==='50'"
  )
  await wait()
  if (
    !defaultsLoaded ||
    !appearance.isDefault(runtime.preview) ||
    config.presets[0].value.opacity !== 62
  )
    return app.exit(1)
  const reverted = await check(
    "byId('current').click();byId('current').disabled && presetName.value==='通勤' && opacity.value==='62'"
  )
  if (!reverted) return app.exit(1)
  console.log('Built-in preview and revert passed')
  await closeEditor()
  console.log('Preset overwrite and reopen passed')
  config.points = 32
  config.gain = 1
  config.gap = 5
  presetMenu()
    .submenu.find((entry) => entry.label === '内置默认')
    .click()
  if (!appearance.isDefault(config) || config.activePreset || config.presets.length !== 1)
    return app.exit(1)
  const item = presetMenu().submenu.find((entry) => entry.label === '通勤')
  item.click()
  await wait()
  if (
    !presetMenu().submenu[0].checked ||
    !(await webContents.executeJavaScript(
      "cfg.smoothing===50 && cfg.opacity===62 && cfg.width===73 && cfg.axis==='log' && cfg.points===192 && cfg.gain===3.7 && cfg.gap===17 && cfg.color==='#123ABC'"
    ))
  )
    return app.exit(1)
  config.presets.push({ name: '同参数', value: { ...config.presets[0].value } })
  presetMenu().submenu[1].click()
  const checked = presetMenu().submenu.filter((entry) => entry.checked)
  if (checked.length !== 1 || checked[0].label !== '同参数') return app.exit(1)
  console.log('Tray preset applied; duplicate values have one checkmark')
  config.gain = 6
  updateOverlayBounds()
  webContents.send('config', { ...config, opacity: 100 })
  await wait()
  const taller = await webContents.executeJavaScript('innerHeight===223 && cfg.gain===6')
  console.log('Height at 6x', overlayWindow.getBounds().height, taller)
  webContents.send('notice', '系统声音已连接')
  await wait()
  const paper = await webContents.executeJavaScript(
    'ctx.getImageData(innerWidth/2*devicePixelRatio,12*devicePixelRatio,1,1).data[0]===239'
  )
  console.log('Paper notice', paper)
  app.exit(saved && taller && paper ? 0 : 1)
}
