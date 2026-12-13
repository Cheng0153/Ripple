const {app,BrowserWindow}=require('electron')
const spectrum=require('./spectrum.js')
app.whenReady().then(async()=>{
const w=new BrowserWindow({show:false})
await w.loadURL('about:blank')
const rows=await w.webContents.executeJavaScript(`(async()=>{
 const results=[]
 for(const [hz,db] of [[60,-20],[100,-20],[440,-20],[1000,-20],[5000,-20],[10000,-20],[18000,-20],[1500,-6],[1500,-12],[1500,-30],[1500,-50]]){
 const c=new OfflineAudioContext(1,48000,48000),o=c.createOscillator(),g=c.createGain(),a=c.createAnalyser()
 o.frequency.value=hz;g.gain.value=10**(db/20)
 o.connect(g).connect(a).connect(c.destination);o.start()
 Object.assign(a,{fftSize:${spectrum.FFT_SIZE},smoothingTimeConstant:${spectrum.styles.natural.smooth},minDecibels:-85,maxDecibels:-14})
 const b=new Uint8Array(a.frequencyBinCount),l=new Float32Array(240)
 const steps=Array.from({length:35},(_,i)=>c.suspend(.2+i/60).then(()=>{a.getByteFrequencyData(b);(${spectrum.toString()})(b,48000,l,1,${JSON.stringify(spectrum.styles.natural)});c.resume()}))
 await c.startRendering()
 const max=Math.max(...l)
 results.push([hz,db,max?l.indexOf(max)+1:'-',Math.round(max*820)/10])
 }
 return results
})()`)
console.log(JSON.stringify(rows));app.quit()
}).catch(e=>{console.error(e);app.exit(1)})
