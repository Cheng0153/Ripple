const {app,BrowserWindow}=require('electron')
const fs=require('node:fs')
const assert=require('node:assert/strict')
app.whenReady().then(async()=>{
  const w=new BrowserWindow({width:1920,height:182,useContentSize:true,show:false,frame:false})
  await w.loadURL('about:blank')
  const result=await w.webContents.executeJavaScript(`(()=>{
    document.body.innerHTML='<canvas></canvas>'
    let setConfig
    const ripple={listen:cb=>setConfig=cb,notice:()=>{},status:()=>{}}
    const requestAnimationFrame=()=>{}
    ${fs.readFileSync('spectrum.js','utf8')}
    ${fs.readFileSync('render.js','utf8')}
    const results=[]
    for(const [points,smoothing,stroke] of [[512,60,6],[512,0,6],[128,0,3]]){
      const input=Float32Array.from({length:points},(_,i)=>.08+.65*Math.cos(i*.24)**8+.15*Math.sin(i*1.3)**4)
      const frames=[]
      for(const roundness of [0,60,100]){
        setConfig({mode:'demo',axis:'mel',response:'soft',opacity:40,gap:8,color:'#FFB6C1',roundness,points,smoothing,stroke})
        cfg.mode='static'
        levels=input.slice()
        draw(last+20)
        frames.push(ctx.getImageData(0,0,canvas.width,canvas.height).data)
      }
      function compare(a,b){
        let diff=0,total=0
        for(let i=3;i<a.length;i+=4){
          diff+=Math.abs(a[i]-b[i])
          total+=a[i]
        }
        return +(100*diff/total).toFixed(2)
      }
      results.push({width:innerWidth,points,smoothing,stroke,zeroToFull:compare(frames[0],frames[2]),currentToFull:compare(frames[1],frames[2])})
    }
    return results
  })()`)
  console.table(result)
  assert(result.every(row=>row.zeroToFull>0))
  app.quit()
}).catch(e=>{console.error(e);app.exit(1)})
