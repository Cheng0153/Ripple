const canvas=document.querySelector('canvas')
document.body.style.margin='0'
document.body.style.overflow='hidden'
const ctx=canvas.getContext('2d')
function resize(){
  canvas.width=innerWidth*devicePixelRatio
  canvas.height=innerHeight*devicePixelRatio
  canvas.style.width=innerWidth+'px'
  canvas.style.height=innerHeight+'px'
  ctx.scale(devicePixelRatio,devicePixelRatio)
}
resize()
window.onresize=resize
let levels=new Float32Array(0)
const demoBins=new Uint8Array(FFT_SIZE/2)
let started, matched=false, cfg, audio, source, analyser, bins, stream, serial=0, last=0
function stop(){
  stream?.getTracks().forEach(t=>t.stop())
  audio?.close()
  audio=source=analyser=stream=null
  levels.fill(0)
}
async function connect(id){
  stop()
  if(cfg.mode!=='live')return ripple.status(cfg.mode==='demo'?'演示动画':'已暂停')
  ripple.status('正在连接系统声音')
  try{
    const capture=await navigator.mediaDevices.getDisplayMedia({audio:true,video:true})
    capture.getVideoTracks().forEach(t=>{t.stop();capture.removeTrack(t)})
    if(id!==serial)return capture.getTracks().forEach(t=>t.stop())
    stream=capture
    const track=stream.getAudioTracks()[0]
    if(!track || track.readyState!=='live')throw Error('无音频轨道')
    track.onended=()=>{if(id===serial){stop();ripple.status('音频中断，请重新连接')}}
    audio=new AudioContext()
    source=audio.createMediaStreamSource(stream)
    analyser=audio.createAnalyser()
    analyser.fftSize=FFT_SIZE
    analyser.smoothingTimeConstant=styles[cfg.response].smooth
    analyser.minDecibels=-85
    analyser.maxDecibels=-14
    bins=new Uint8Array(analyser.frequencyBinCount)
    source.connect(analyser)
    await audio.resume()
    if(id===serial)ripple.status('系统声音已连接')
    if(cfg.probe){
      const tone=audio.createOscillator(), volume=audio.createGain()
      started=audio.currentTime
      tone.frequency.setValueAtTime(3120,started+0.3)
      tone.frequency.setValueAtTime(4350,started+0.7)
      volume.gain.value=0.025
      tone.connect(volume).connect(audio.destination)
      tone.start(started+0.3)
      tone.stop(started+1.1)
    }
  }catch(error){
    if(id===serial){stop();ripple.status('连接失败，请检查权限并重连 · '+error.name)}
  }
}
let kernel,filtered=new Float32Array(0)
ripple.listen(next=>{
  if(cfg?.smoothing!==next.smoothing)kernel=gaussianKernel(next.smoothing)
  const restart=!cfg || cfg.mode!==next.mode || next.reconnect
  if(cfg?.axis!==next.axis)levels.fill(0)
  cfg=next
  if(analyser)analyser.smoothingTimeConstant=styles[cfg.response].smooth
  if(restart)connect(++serial)
})
let notice='',expires=0
ripple.notice(msg=>{
  notice=msg
  expires=performance.now()+4000
})
function drawNotice(t){
  if(!notice||t>=expires)return
  const error=/失败|中断/.test(notice)
  const accent=error?'#a14032':notice==='系统声音已连接'?'#317965':'#807969'
  const font='14px "Segoe UI","Microsoft YaHei",sans-serif'
  ctx.save()
  ctx.globalAlpha=Math.min(1,(expires-t)/220)
  ctx.font='600 '+font
  const label=Math.ceil(ctx.measureText('Ripple').width)
  ctx.font=font
  const fixed=label+72
  const w=Math.min(innerWidth-16,fixed+Math.ceil(ctx.measureText(notice).width))
  const x=Math.round((innerWidth-w)/2)
  ctx.save()
  ctx.shadowColor='rgba(45,37,25,.2)'
  ctx.shadowBlur=5*devicePixelRatio
  ctx.shadowOffsetY=2*devicePixelRatio
  ctx.fillStyle='#efe9dc'
  ctx.beginPath()
  ctx.roundRect(x+.5,7.5,w-1,37,10)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle='#cfc8b9'
  ctx.lineWidth=1
  ctx.stroke()
  ctx.fillStyle=accent
  ctx.beginPath()
  ctx.arc(x+17,26,4,0,Math.PI*2)
  ctx.fill()
  ctx.textBaseline='middle'
  ctx.fillStyle='#236557'
  ctx.font='600 '+font
  ctx.fillText('Ripple',x+29,26)
  ctx.fillStyle='#c9c3b6'
  ctx.fillRect(x+label+42,18,1,16)
  ctx.fillStyle=error?accent:'#353933'
  ctx.font=font
  ctx.fillText(notice,x+label+55,26,w-fixed)
  ctx.restore()
}
function draw(t){
  requestAnimationFrame(draw)
  if(!cfg || t-last<15)return
  const dt=t-last
  const count=cfg.points
  if(levels.length!==count)levels=new Float32Array(count)
  const style=styles[cfg.response]
  last=t
  ctx.clearRect(0,0,innerWidth,innerHeight)
  if(cfg.mode==='off')return drawNotice(t)
  if(analyser){
    analyser.getByteFrequencyData(bins)
    spectrum(bins,audio.sampleRate,levels,Math.min(cfg.gain,2.4),style,dt,cfg.axis)
    if(cfg.probe && started!==undefined){
      const time=audio.currentTime-started
      const bin=Math.round((time<0.75?3120:4350)*FFT_SIZE/audio.sampleRate)
      const present=bins[bin]>95 && bins[bin]>Math.max(bins[bin-5],bins[bin+5])+25
      if(time>0.38 && time<0.75 && present) matched=true
      if(time>0.8 && time<1.25 && matched && present) ripple.status('检测到测试音')
    }
  }else if(cfg.mode==='demo'){
    demoBins.fill(0)
    for(let i=0;i<45;i++){
      const k=Math.round(6*Math.pow(1.14,i))
      demoBins[k]=225*Math.exp(-i/50)*Math.pow(Math.cos(i*1.8+t/480),4)
    }
    spectrum(demoBins,48000,levels,Math.min(cfg.gain,2.4),style,dt,cfg.axis)
  }
  if(filtered.length!==levels.length)filtered=new Float32Array(levels.length)
  const curve=smoothSpectrum(levels,filtered,kernel)
  const step=(innerWidth-12)/(curve.length+1)
  const control=step*cfg.roundness/200
  ctx.beginPath()
  const baseline=Math.min(innerHeight-cfg.stroke/2,innerHeight-7+Math.max(0,7-cfg.gap))
  let x=6,y=baseline
  ctx.moveTo(x,y)
  for(let i=0;i<=curve.length;i++){
    const next=baseline-(innerHeight-18)*(curve[i]||0)

    if(control)ctx.bezierCurveTo(x+control,y,x+step-control,next,x+step,next)
    else ctx.lineTo(x+step,next)
    y=next
    x+=step
  }
  ctx.save()
  ctx.globalAlpha=cfg.opacity/100
  ctx.lineJoin='round'
  ctx.lineCap='round'
  ctx.shadowBlur=3*devicePixelRatio
  ctx.shadowOffsetY=devicePixelRatio
  ctx.shadowColor='#0009'
  ctx.strokeStyle=cfg.color
  ctx.lineWidth=cfg.stroke
  ctx.stroke()
  ctx.restore()
  drawNotice(t)
}
requestAnimationFrame(draw)
