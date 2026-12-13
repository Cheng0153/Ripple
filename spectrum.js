const FFT_SIZE=8192
const counts=[32,48,64,96,128,160,192,240,256,320,384,480,512,640,768,960,1024,1280,1536,1920,2048]
// Above the previous maximum, increase canvas headroom instead of clipping more peaks.
function waveHeight(gain){
  return Math.round(82*Math.max(1,gain/2.4))
}
function pointCount(width,setting){
  if(setting!=='auto')return counts.includes(setting)?setting:512
  const target=Math.round(width/8)
  return counts.reduce((best,n)=>Math.abs(n-target)<Math.abs(best-target)?n:best)
}
const methods = {
  bezier50:{label:'三次贝塞尔（50%）',bend:0.50},
  bezier34:{label:'三次贝塞尔（34%）',bend:0.34},
  bezier16:{label:'三次贝塞尔（16%）',bend:0.16},
  linear:{label:'线性插值',bend:0}
}
function migrate(config,workWidth=1920){
  const old={soft:'bezier50',natural:'bezier34',lively:'bezier16',raw:'linear'}
  if(!Object.hasOwn(methods,config.method))config.method=old[config.style] || 'bezier34'
  if(!Object.hasOwn(styles,config.response))config.response=Object.hasOwn(styles,config.style)?config.style:'natural'
  // Freeze legacy adaptive counts at the nearest available size.
  function migrateView(view,width,axis){
    if(!Number.isInteger(view.width)||view.width<25||view.width>100)view.width=width
    if(view.axis!=='log'&&view.axis!=='mel')view.axis=axis
    view.points=pointCount(Math.round(workWidth*view.width/100),view.points??config.points)
  }
  migrateView(config,100,'mel')
  for(const preset of config.presets||[])migrateView(preset.value,config.width,config.axis)
  delete config.style
}
const styles = {
  soft:    {power:2.4, attack:11, release:96, smooth:0.42},
  natural: {power:1.85,attack:8,  release:70, smooth:0.24},
  lively:  {power:1.5, attack:4,  release:48, smooth:0.12},
  raw:     {power:1, attack:0, release:0, smooth:0}
}

// Attack and release are time constants in milliseconds.
function spectrum(data,rate,levels,gain,style=styles.natural,dt=1000/60,axis='mel'){
  const rise=style.attack ? 1-Math.exp(-dt/style.attack) : 1
  const fall=style.release ? 1-Math.exp(-dt/style.release) : 1
  // Maximum of the piecewise-linear FFT spectrum in each frequency band.
  // Include fractional edges so bands narrower than one bin still have data.
  const scale=2*data.length/rate
  // Equal Mel intervals are geometric in (frequency + 700 Hz).
  const shift=axis==='log'?0:700
  const upper=Math.min(16000,(data.length-1)/scale)
  const step=Math.pow((upper+shift)/(20+shift),1/levels.length)
  const offset=shift*scale*(step-1)
  function sample(x){
    const k=Math.floor(x)
    return data[k]+((data[k+1]??data[k])-data[k])*(x-k)
  }
  let start=20*scale, left=sample(start)
  for(let i=0;i<levels.length;i++){
    const end=Math.min(data.length-1,start*step+offset)
    const right=sample(end)
    let peak=Math.max(left,right)
    for(let k=Math.floor(start)+1;k<end;k++)peak=Math.max(peak,data[k])
    left=right
    const target=Math.min(1,Math.pow(peak/255,style.power)*gain)
    levels[i]+=(target-levels[i])*(target>levels[i]?rise:fall)
    start=end
  }
}
// Filter only the display copy. Renormalize at either edge of the spectrum.
function gaussianKernel(amount){
  if(!amount)return null
  const sigma=amount/25
  return Float64Array.from({length:1+Math.ceil(3*sigma)},(_,i)=>Math.exp(-0.5*(i/sigma)**2))
}
function smoothSpectrum(src,out,kernel){
  if(!kernel)return src
  const radius=kernel.length-1
  for(let i=0;i<src.length;i++){
    let sum=0,weight=0
    const end=Math.min(i+radius,src.length-1)
    for(let j=Math.max(0,i-radius);j<=end;j++){
      const w=kernel[Math.abs(i-j)]
      sum+=src[j]*w
      weight+=w
    }
    out[i]=sum/weight
  }
  return out
}
spectrum.gaussianKernel=gaussianKernel
spectrum.smoothSpectrum=smoothSpectrum
spectrum.waveHeight=waveHeight
spectrum.pointCount=pointCount
spectrum.counts=counts
spectrum.FFT_SIZE=FFT_SIZE
spectrum.styles=styles
spectrum.methods=methods
spectrum.migrate=migrate
if(typeof module!=='undefined')module.exports=spectrum
