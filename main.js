const {app, BrowserWindow, Menu, Tray, screen, nativeImage, ipcMain, desktopCapturer} = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const {waveHeight,methods,migrate,counts}=require('./spectrum')
const mac = process.platform === 'darwin'
const probe = process.argv.includes('--probe')
const smoke = process.argv.includes('--smoke')
let win, tray, file, status = '正在连接系统声音'
const appearance=require('./appearance')
const config={...appearance.defaults,presets:[],palette:[],response:'soft',top:true,mode:'live'}
if (!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(start)

let editor,preview

function maxGap(gain=config.gain){
  return Math.max(0,screen.getPrimaryDisplay().workArea.height-waveHeight(gain)-18)
}
function applyAppearance(){
  position()
  win.webContents.send('config',{...config,...preview})
}
function showEditor(){
  if(!editor || editor.isDestroyed())return
  if(editor.isMinimized())editor.restore()
  editor.setAlwaysOnTop(true)
  editor.show()
  editor.moveTop()
  editor.focus()
}
function editAppearance(){
  if(editor){showEditor();return}
  editor=new BrowserWindow({title:'Ripple · 自定义外观',icon:path.join(__dirname,'assets','ripple.png'),width:Math.min(776,screen.getPrimaryDisplay().workArea.width-16),height:Math.min(780,screen.getPrimaryDisplay().workArea.height-48),useContentSize:true,
    show:false,resizable:false,autoHideMenuBar:true,backgroundColor:'#EFE9DC',
    webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true}})
  editor.on('blur',()=>editor?.setAlwaysOnTop(false))
  editor.removeMenu()
  editor.webContents.on('will-navigate',e=>e.preventDefault())
  editor.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  editor.once('ready-to-show',showEditor)
  editor.on('closed',()=>{
    editor=null
    preview=null
    if(!win.isDestroyed()){applyAppearance();menu()}
  })
  editor.loadFile('settings.html')
  menu()
}
ipcMain.handle('appearance',(event,action,input)=>{
  if(!editor || event.sender!==editor.webContents)return false
  const limit=maxGap(input?.gain)
  if(action==='read')return {defaults:appearance.defaults,activePreset:config.activePreset,points:config.points,width:config.width,axis:config.axis,workHeight:screen.getPrimaryDisplay().workArea.height,gain:config.gain,maxPresets:appearance.maxPresets,presets:config.presets,palette:config.palette,gap:Math.min(config.gap,limit),roundness:config.roundness,smoothing:config.smoothing,stroke:config.stroke,opacity:config.opacity,color:config.color,limit}
  const values=appearance(input,limit)
  if(!values)return false
  if(action==='save'){
    const saved=appearance.save(config,input,limit)
    if(!saved)return false
    const requested=input.presetName?.trim()||input.selectedName||null
    saved.activePreset=appearance.active(saved,requested)
    if(!smoke)fs.writeFileSync(file,JSON.stringify({...config,...saved,mode:undefined}))
    Object.assign(config,saved)
    menu()
  }else if(action!=='preview')return false
  preview=values
  applyAppearance()
  return true
})

function reveal(){
  if(!win || win.isDestroyed() || !tray)return
  if(config.mode==='off')change('mode','live')
  position()
  if(win.isMinimized())win.restore()
  win.showInactive()
  win.moveTop()
  win.webContents.send('notice',status)
}
app.on('second-instance',reveal)
app.on('activate',reveal)

function position(){
  const a = screen.getPrimaryDisplay().workArea
  const gain=preview?.gain??config.gain
  const height=waveHeight(gain)+18
  const width = Math.round(a.width * (preview?.width??config.width) / 100)
  win.setBounds({x:a.x+Math.round((a.width-width)/2), y:a.y+a.height-height-Math.max(0,Math.min(preview?.gap??config.gap,maxGap(gain))-7), width, height})
  win.setAlwaysOnTop(config.top)
}
function change(key,value){
  config[key]=value
  fs.writeFileSync(file,JSON.stringify({...config,mode:undefined}))
  position()
  win.webContents.send('config',{...config,...preview,reconnect:key==='mode'})
  menu()
}
function selectPreset(item){
  if(editor)return
  const gain=item.value.gain??config.gain
  const limit=maxGap(gain)
  const values=appearance({...item.value,points:item.value.points??config.points,gain,gap:Math.min(item.value.gap,limit)},limit)
  if(!values)return
  values.activePreset=item.name??null
  if(!smoke)fs.writeFileSync(file,JSON.stringify({...config,...values,mode:undefined}))
  Object.assign(config,values)
  applyAppearance()
  menu()
}
function presetMenu(){
  const submenu=config.presets.map(item=>({
    label:item.name.replaceAll('&','&&'),type:'checkbox',enabled:!editor,
    checked:config.activePreset===item.name,
    click:()=>selectPreset(item)
  }))
  const builtin=!config.activePreset && appearance.isDefault(config)
  if(!builtin && !config.activePreset)submenu.unshift({label:'当前为自定义外观',enabled:false},{type:'separator'})
  submenu.push({label:'内置默认',type:'checkbox',checked:builtin,enabled:!editor,
    click:()=>selectPreset({value:appearance.defaults})})
  submenu.push({type:'separator'},{label:'管理外观…',click:()=>setImmediate(editAppearance)})
  return {label:'已保存外观',submenu}
}
function menu(){
  tray.setToolTip('Ripple · '+status)
  tray.setContextMenu(Menu.buildFromTemplate([
    {label:status,enabled:false},
    {label:config.mode==='off'?'恢复显示':'暂停并隐藏',click:()=>change('mode',config.mode==='off'?'live':'off')},
    {label:'重新连接音频',click:()=>change('mode','live')},
    {type:'separator'},
    presetMenu(),
    {label:'自定义外观…',click:()=>setImmediate(editAppearance)},
    {label:'始终置顶',type:'checkbox',checked:config.top,click:i=>change('top',i.checked)},
    {type:'separator'},{label:'退出 Ripple',click:()=>app.quit()}
  ]))
}
function start(){
  app.dock?.hide()
  file=path.join(app.getPath('userData'),'ripple.json')
  if(!smoke && fs.existsSync(file)){
    try{Object.assign(config,JSON.parse(fs.readFileSync(file,'utf8')))}catch{}
  }
  migrate(config,screen.getPrimaryDisplay().workArea.width)
  config.roundness??=Math.round(methods[config.method].bend*200)
  config.smoothing??=0
  config.activePreset=appearance.active(config)
  appearance.migrateDefaults(config)
  if(smoke) config.mode='demo'
  win=new BrowserWindow({show:false,frame:false,transparent:true,hasShadow:false,
    resizable:false,focusable:false,skipTaskbar:true,fullscreenable:false,
    webPreferences:{preload:path.join(__dirname,'preload.js'),backgroundThrottling:false,sandbox:true}})
  win.setIgnoreMouseEvents(true)
  position()
  screen.on('display-metrics-changed',()=>{position();menu()})
  const wc=win.webContents
  wc.on('will-navigate',e=>e.preventDefault())
  wc.setWindowOpenHandler(()=>({action:'deny'}))
  wc.session.setDisplayMediaRequestHandler(async(req,done)=>{
    if(smoke || req.frame!==wc.mainFrame || !req.audioRequested || config.mode!=='live') return done({})
    try{
      const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:0,height:0}})
      const video=sources.find(s=>s.display_id===String(screen.getPrimaryDisplay().id))||sources[0]
      done(video ? {video,audio:'loopback'} : {})
    }catch{done({})}
  })
  const icon=nativeImage.createFromPath(path.join(__dirname,'assets',mac?'trayTemplate.png':'tray.png'))
  if(mac) icon.setTemplateImage(true)
  tray=new Tray(icon)
  if(!mac)tray.on('click',reveal)
  menu()
  ipcMain.on('status',(e,msg)=>{
    if(e.sender!==wc)return
    if(probe) console.log(msg)
    if(probe && msg==='检测到测试音') app.exit(0)
    if(!smoke && !probe)wc.send('notice',msg)
    status=msg
    menu()
    if(smoke && msg==='演示动画') setTimeout(async()=>{
      for(const [i,points] of counts.entries()){
        const method=Object.keys(methods)[i%4]
        const axis=i%2?'log':'mel'
        wc.send('config',{...config,opacity:100,method,points,axis,roundness:methods[method].bend*200})
        await new Promise(resolve=>setTimeout(resolve,350))
        const img=await wc.capturePage()
        const ok=img.crop({x:0,y:0,width:img.getSize().width,height:img.getSize().height-15}).toBitmap().some((v,i)=>i%4===3 && v>128)
        console.log('Ripple smoke',axis,method,ok)
        if(!ok)return app.exit(1)
      }
      editAppearance()
      await new Promise(resolve=>editor.webContents.once('did-finish-load',resolve))
      const check=async code=>editor.webContents.executeJavaScript(code)
      const wait=()=>new Promise(resolve=>setTimeout(resolve,200))
      await wait()
      console.log('First open',editor.isVisible(),editor.isFocused())
      const fixed=await check("!byId('builtin') && byId('current').disabled && !!document.querySelector('#defaultSlot .builtinCard') && !document.querySelector('#defaultSlot .delete') && !document.querySelector('#cards .savedStyle')")
      if(!fixed)return app.exit(1)
      const uniqueColors=await check("initial.palette.push({name:'粉红色',value:'#FFB6C1'});refreshLists();const unique=palette.length===3;initial.palette.pop();refreshLists();unique")
      if(!uniqueColors)return app.exit(1)
      const revertState=await check(`(()=>{
        const button=byId('current')
        const change=value=>{opacity.value=value;opacity.dispatchEvent(new Event('input',{bubbles:true}));return !button.disabled}
        if(!change(60)||change(50)||!change(''))return false
        button.click()
        return button.disabled && opacity.value==='50'
      })()`)
      if(!revertState)return app.exit(1)
      console.log('Read-only default and revert state passed')
      const fits=editor.isVisible() && editor.isFocused() && await check('document.querySelector("footer").getBoundingClientRect().bottom<=innerHeight')
      await check("gap.value=0;hex.value='abc';opacity.value=0;opacity.dispatchEvent(new Event('input',{bubbles:true}))")
      await wait()
      const hidden=!(await wc.capturePage()).toBitmap().some((v,i)=>i%4===3 && v>0)
      const bottom=win.getBounds().y+win.getBounds().height
      const area=screen.getPrimaryDisplay().workArea
      await check("opacity.value=100;roundSlider.value=90;roundSlider.dispatchEvent(new Event('input',{bubbles:true}));smoothSlider.value=35;smoothSlider.dispatchEvent(new Event('input',{bubbles:true}));thickness.value=10;thickness.dispatchEvent(new Event('input',{bubbles:true}))")
      await wait()
      const thick=await wc.executeJavaScript("cfg.roundness===90 && cfg.smoothing===35 && cfg.stroke===10 && cfg.gap===0 && ctx.getImageData(6*devicePixelRatio,(innerHeight-1)*devicePixelRatio,1,1).data[3]>0")
      const valid=thick && fits && hidden && preview?.color==='#AABBCC' && bottom===area.y+area.height
      console.log('Appearance preview',valid,fits,hidden,preview)
      editor.close()
      await wait()
      if(!valid || preview || !appearance.isDefault(config))return app.exit(1)
      editAppearance()
      await new Promise(resolve=>editor.webContents.once('did-finish-load',resolve))
      await wait()
      await check("axis.value='log';widthSlider.value=73;widthSlider.dispatchEvent(new Event('input',{bubbles:true}));points.value='192';heightSlider.value=3.7;heightSlider.dispatchEvent(new Event('input',{bubbles:true}));gap.value=17;hex.value='#123abc';opacity.value=45;stroke.value=1.5;roundness.value=0;smoothing.value=100;keepPreset.click();presetName.value='通勤';keepColor.click();colorName.value='海蓝';form.requestSubmit();true")
      await wait()
      const saved=win.getBounds().width===Math.round(area.width*0.73) && editor?.isVisible() && config.width===73 && config.axis==='log' && config.points===192 && config.gap===17 && config.gain===3.7 && config.color==='#123ABC' && config.opacity===45 && config.stroke===1.5 && config.roundness===0 && config.smoothing===100
      console.log('Appearance save',saved)
      if(!saved||!await check("byId('current').disabled")||config.presets[0]?.name!=='通勤'||config.palette[0]?.value!=='#123ABC')return app.exit(1)
      await check("keepPreset.click();presetName.value='第二套';form.requestSubmit();true")
      await wait()
      if(config.presets.length!==2)return app.exit(1)
      await check("document.querySelectorAll('.delete')[1].click();byId('undo').click();document.querySelectorAll('.delete')[1].click();form.requestSubmit();true")
      await wait()
      if(!editor?.isVisible()||config.presets.length!==1||config.presets[0].name!=='通勤')return app.exit(1)
      console.log('Repeat save, delete and undo passed')
      const restored=await check("gap.value=1;gain.value=1;points.value='2048';axis.value='mel';curveWidth.value=100;document.querySelector('#cards .savedStyle').click();axis.value==='log' && curveWidth.value==='73' && points.value==='192' && gain.value==='3.7' && gap.value==='17' && hex.value==='#123ABC' && palette.length===4 && palette.options[3].value==='海蓝'")
      await wait()
      const colors=await check("palette.selectedIndex=1;palette.onchange();const built=hex.value==='#FFFFFF'&&removeColor.disabled;palette.selectedIndex=2;palette.onchange();const pink=hex.value==='#FFB6C1'&&removeColor.disabled;palette.selectedIndex=3;palette.onchange();built&&pink&&hex.value==='#123ABC'&&!removeColor.disabled")
      if(!colors)return app.exit(1)
      const removed=await check("removeColor.click();!byId('current').disabled && palette.length===3")
      if(!removed||!await check("byId('current').click();byId('current').disabled && palette.length===4"))return app.exit(1)
      console.log('Preset recall and palette',restored,colors)
      if(!restored)return app.exit(1)
      editor.close()
      await wait()
      editAppearance()
      await new Promise(resolve=>editor.webContents.once('did-finish-load',resolve))
      await wait()
      await check("document.querySelector('#cards .savedStyle').click();smoothing.value=50;byId('save').click();true")
      await wait()
      if(config.presets.length!==1||config.presets[0].value.smoothing!==50||config.activePreset!=='通勤')return app.exit(1)
      editor.close()
      await wait()
      editAppearance()
      await new Promise(resolve=>editor.webContents.once('did-finish-load',resolve))
      await wait()
      const reopened=await check("selectedName==='通勤' && smoothing.value==='50' && document.querySelector('#cards .savedStyle').textContent.includes('平滑度  50%')")
      if(!reopened)return app.exit(1)
      await check("opacity.value=62;byId('save').click();true")
      await wait()
      if(config.presets[0].value.opacity!==62)return app.exit(1)
      const defaultsLoaded=await check("document.querySelector('.builtinCard').click();!byId('current').disabled && !selectedName && gain.value==='5' && points.value==='512' && hex.value==='#FFFFFF' && opacity.value==='50'")
      await wait()
      if(!defaultsLoaded||!appearance.isDefault(preview)||config.presets[0].value.opacity!==62)return app.exit(1)
      const reverted=await check("byId('current').click();byId('current').disabled && selectedName==='通勤' && opacity.value==='62'")
      if(!reverted)return app.exit(1)
      console.log('Built-in preview and revert passed')
      editor.close()
      await wait()
      console.log('Preset overwrite and reopen passed')
      config.points=32
      config.gain=1
      config.gap=5
      presetMenu().submenu.find(entry=>entry.label==='内置默认').click()
      if(!appearance.isDefault(config)||config.activePreset||config.presets.length!==1)return app.exit(1)
      const item=presetMenu().submenu.find(entry=>entry.label==='通勤')
      item.click()
      await wait()
      if(!presetMenu().submenu[0].checked || !await wc.executeJavaScript("cfg.smoothing===50 && cfg.opacity===62 && cfg.width===73 && cfg.axis==='log' && cfg.points===192 && cfg.gain===3.7 && cfg.gap===17 && cfg.color==='#123ABC'"))return app.exit(1)
      config.presets.push({name:'同参数',value:{...config.presets[0].value}})
      presetMenu().submenu[1].click()
      const checked=presetMenu().submenu.filter(entry=>entry.checked)
      if(checked.length!==1 || checked[0].label!=='同参数')return app.exit(1)
      console.log('Tray preset applied; duplicate values have one checkmark')
      config.gain=6
      position()
      wc.send('config',{...config,opacity:100})
      await wait()
      const taller=await wc.executeJavaScript("innerHeight===223 && cfg.gain===6")
      console.log('Height at 6x',win.getBounds().height,taller)
      wc.send('notice','系统声音已连接')
      await wait()
      const paper=await wc.executeJavaScript("ctx.getImageData(innerWidth/2*devicePixelRatio,12*devicePixelRatio,1,1).data[0]===239")
      console.log('Paper notice',paper)
      app.exit(saved && taller && paper?0:1)
    },500)
  })
  if(smoke || probe)setTimeout(()=>app.exit(2),25000)
  wc.once('did-finish-load',()=>{
    wc.send('config',{...config,probe})
    if(smoke || probe)win.showInactive()
    else reveal()

  })
  win.loadFile('index.html')
}
