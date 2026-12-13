const {counts}=require('./spectrum')
function appearance(input,maxGap){
  if(!input || typeof input.color!=='string')return null
  let {gap,color,opacity,stroke,roundness,smoothing}=input
  const {points,width,axis}=input
  if(!Number.isInteger(width)||width<25||width>100)return null
  if(axis!=='mel'&&axis!=='log')return null
  if(!counts.includes(points))return null
  const gain=input.gain
  if(!Number.isFinite(gain)||gain<0.6||gain>6||!Number.isInteger(gain*10))return null
  if(!Number.isInteger(gap)||gap<0||gap>maxGap)return null
  for(const n of [opacity,roundness,smoothing]){
    if(!Number.isInteger(n)||n<0||n>100)return null
  }
  if(typeof stroke!=="number"||!Number.isInteger(stroke*2)||stroke<0.5||stroke>10)return null
  color=color.trim().replace(/^#/,'').toUpperCase()
  if(!/^(?:[A-F0-9]{3}|[A-F0-9]{6})$/.test(color))return null
  if(color.length===3)color=color.split('').map(c=>c+c).join('')
  return {gap,gain,points,width,axis,color:'#'+color,opacity,stroke,roundness,smoothing}
}
module.exports=appearance

function updateList(items,removed,name,value){
  if(!Array.isArray(removed)||removed.some(n=>typeof n!=='string'))return null
  const result=items.filter(item=>!removed.includes(item.name))
  if(name==null)return result
  if(typeof name!=='string'||!name.trim()||name.length>24||/[\x00-\x1f]/.test(name))return null
  name=name.trim()
  const index=result.findIndex(item=>item.name===name)
  if(index<0)result.push({name,value})
  else result[index]={name,value}
  return result
}
appearance.defaults=Object.freeze({
  color:'#FFFFFF',gap:8,gain:5,points:512,width:100,axis:'mel',stroke:7,opacity:50,roundness:30,smoothing:40
})
appearance.isDefault=values=>Object.entries(appearance.defaults).every(([key,value])=>values[key]===value)
appearance.migrateDefaults=config=>{
  if(config.defaultsVersion)return
  // Older versions saved the active default as an unnamed copy.
  if(!config.activePreset && config.color==='#FFB6C1' &&
      appearance.isDefault({...config,color:appearance.defaults.color})){
    config.color=appearance.defaults.color
  }
  config.defaultsVersion=1
}
appearance.maxPresets=7
appearance.save=(config,input,limit)=>{
  const values=appearance(input,limit)
  if(!values)return null
  if(typeof input.presetName==='string' && input.presetName.trim()==='内置默认')return null
  const existing=config.presets||[]
  const removed=input.removePresets||[]
  // An explicit save-as target takes precedence over the selected preset.
  const selected=existing.find(p=>p.name===input.selectedName)
  const target=input.presetName??(selected&&Array.isArray(removed)&&!removed.includes(selected.name)?selected.name:null)
  const presets=updateList(existing,removed,target,values)
  const palette=updateList(config.palette||[],input.removeColors||[],input.colorName,values.color)
  if(!presets||!palette)return null
  if(presets.length>appearance.maxPresets)return null
  return {...values,presets,palette}
}

// Older files only stored values. Never guess between identical presets.
appearance.active=(config,name=config.activePreset)=>{
  const matches=config.presets.filter(p=>Object.entries(p.value).every(([k,v])=>config[k]===v))
  if(name===undefined)return matches.length===1?matches[0].name:null
  return matches.some(p=>p.name===name)?name:null
}
