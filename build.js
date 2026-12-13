const fs=require('node:fs')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const mac=process.platform==='darwin'
if(!mac && process.platform!=='win32')throw Error('Build on Windows or macOS')
const runtime=path.join(__dirname,'node_modules/electron/dist')
require('electron')
const out=path.resolve('dist',mac?'Ripple.app':'Ripple')
const resources=path.join(out,mac?'Contents/Resources':'resources')
fs.mkdirSync('dist',{recursive:true})
if(mac)execFileSync('ditto',[path.join(runtime,'Electron.app'),out])
else fs.cpSync(runtime,out,{recursive:true})
execFileSync(process.execPath,['icons.mjs',...(mac?[]:[path.join(out,'electron.exe')])])
const dest=path.join(resources,'app')
fs.mkdirSync(dest,{recursive:true})
fs.cpSync('assets',path.join(dest,'assets'),{recursive:true})
for(const name of ['main.js','preload.js','spectrum.js','render.js','index.html','appearance.js','settings.html','settings.js','package.json']){
  fs.copyFileSync(name,path.join(dest,name))
}
fs.rmSync(path.join(resources,'default_app.asar'),{force:true})
if(mac){
  for(const key of ['LICENSE','LICENSES.chromium.html'])
    fs.copyFileSync(path.join(runtime,key),path.join(resources,key))
  fs.copyFileSync('assets/ripple.icns',path.join(resources,'Ripple.icns'))
  const plist=path.join(out,'Contents/Info.plist')
  for(const [key,value] of Object.entries({
    CFBundleIconFile:'Ripple.icns',CFBundleIdentifier:'local.ripple.visualizer',CFBundleName:'Ripple',CFBundleDisplayName:'Ripple',
    NSAudioCaptureUsageDescription:'Ripple uses system audio to animate the spectrum locally.'
  }))execFileSync('plutil',['-replace',key,'-string',value,plist])
  execFileSync('codesign',['--force','--deep','--sign','-',out])
}else fs.renameSync(path.join(out,'electron.exe'),path.join(out,'Ripple.exe'))
console.log(out)
