const form=document.querySelector('form')
const byId=id=>document.getElementById(id)
for(const [label,id,range,unit] of [
  ['曲线宽度','curveWidth','widthSlider','%'],
  ['波形高度','gain','heightSlider','×'],
  ['线条粗细','stroke','thickness','px'],
  ['不透明度','opacity','slider','%'],
  ['曲线圆润度','roundness','roundSlider','%'],
  ['频谱平滑度','smoothing','smoothSlider','%']
]){
  const limits=id==='curveWidth'?'min="25" max="100"':id==='gain'?'min="0.6" max="6" step="0.1"':id==='stroke'?'min="0.5" max="10" step="0.5"':'min="0" max="100"'
  byId('metrics').insertAdjacentHTML('beforeend',
    '<section class="metric"><label for="'+id+'">'+label+'</label>'+
    '<input id="'+range+'" type="range" '+limits+' aria-label="'+label+'">'+
    '<div class="row"><input id="'+id+'" type="number" '+limits+' required><span>'+unit+'</span></div></section>')
}
for(const [id,text] of [
  ['roundness','只改变点与点之间的弧度。0% 用直线连接，调高后转角更圆，峰值高度不变。'],
  ['smoothing','对相邻频段取加权平均。调高能减少毛刺，也会压低窄峰。0% 关闭。']
]){
  const note=document.createElement('p')
  note.className='explain'
  note.id=id+'Help'
  note.textContent=text
  const section=byId(id).closest('section')
  section.after(note)
  for(const field of section.querySelectorAll('input'))field.setAttribute('aria-describedby',note.id)
}
let selectedName=''
const {axis,curveWidth,widthSlider,points,gain,heightSlider,keepPreset,presetName,palette,keepColor,colorName,removeColor}=form.elements
const {gap,hex,picker,stroke,thickness,opacity,slider,roundness,roundSlider,smoothing,smoothSlider}=form.elements
const hint=document.getElementById('hint')
const values=()=>({axis:axis.value,width:curveWidth.valueAsNumber,points:Number(points.value),gain:gain.valueAsNumber,gap:gap.valueAsNumber,color:hex.value,stroke:stroke.valueAsNumber,opacity:opacity.valueAsNumber,
  roundness:roundness.valueAsNumber,smoothing:smoothing.valueAsNumber})
function normalizedColor(){
  let color=hex.value.replace(/^#/,'').toUpperCase()
  if(color.length===3)color=color.split('').map(c=>c+c).join('')
  return '#'+color
}
function syncRevert(){
  if(!initial)return
  const draft=values()
  draft.color=normalizedColor()
  const changed=Object.keys(draft).some(key=>draft[key]!==initial[key])
  byId('current').disabled=!(changed || selectedName!==(initial.activePreset||'') ||
    keepPreset.checked || keepColor.checked || removePresets.length || removeColors.length)
}
function update(){
  syncRevert()
  if(!curveWidth.validity.valid){hint.textContent='曲线宽度请输入 25 至 100 的整数';return false}
  if(!gain.validity.valid){hint.textContent='波形高度为 0.6 至 6 倍，步长 0.1';return false}
  gap.max=Math.max(0,initial.workHeight-waveHeight(gain.valueAsNumber)-18)
  if(!gap.validity.valid)hint.textContent='间距请输入 0 至 '+gap.max+' 的整数'
  else if(!hex.validity.valid)hint.textContent='请输入十六进制颜色，如 #FFB6C1 或 #FFF'
  else if(!stroke.validity.valid)hint.textContent='粗细范围 0.5 至 10 px，每次调整 0.5 px'
  else if(!opacity.validity.valid)hint.textContent='不透明度请输入 0 至 100 的整数'
  else if(!roundness.validity.valid||!smoothing.validity.valid)hint.textContent='圆润度和平滑度请输入 0 至 100 的整数'
  else{
    picker.value=normalizedColor()
    markDefault()
    widthSlider.value=curveWidth.value
    heightSlider.value=gain.value
    thickness.value=stroke.value
    slider.value=opacity.value
    roundSlider.value=roundness.value
    smoothSlider.value=smoothing.value
    hint.textContent=opacity.valueAsNumber===0?'曲线已隐藏，可随时从托盘恢复。':'关闭将放弃未保存的更改'
    return true
  }
  return false
}
let initial
const removePresets=[],removeColors=[]
function fill(data){
  curveWidth.value=data.width
  axis.value=data.axis
  points.value=data.points
  gain.value=data.gain??initial.gain
  gap.value=Math.min(data.gap,Math.max(0,initial.workHeight-waveHeight(gain.valueAsNumber)-18))
  hex.value=data.color
  stroke.value=data.stroke
  opacity.value=data.opacity
  roundness.value=data.roundness
  smoothing.value=data.smoothing
  if(update())ripple.appearance('preview',values())
}
function remaining(){
  return initial.presets.filter(p=>!removePresets.includes(p.name))
}
function selectStyle(p){
  selectedName=p ? p.name : remaining().find(item=>item.name===initial.activePreset)?.name||''
  fill(p?.value||initial)
  presetName.value=selectedName
  palette.selectedIndex=0
  removeColor.disabled=true

  labelSave()
  markDefault()
  for(const card of document.querySelectorAll('.savedStyle'))
    card.setAttribute('aria-pressed',String(card.value===selectedName))
}
byId('current').onclick=()=>{
  if(!initial)return
  removePresets.length=removeColors.length=0
  keepPreset.checked=keepColor.checked=false
  keepPreset.onchange()
  keepColor.onchange()
  colorName.value=''
  refreshLists()
  selectStyle(null)
  hint.textContent='已还原到上次保存的外观'
}
function labelSave(){
  byId('save').textContent=keepPreset.checked?'另存方案':selectedName?'更新方案':'保存'
}
function markDefault(){
  const card=byId('defaultSlot').querySelector('button')
  if(!card)return
  const draft=values()
  const active=!selectedName&&Object.entries(initial.defaults).every(([key,v])=>
    key==='color'?picker.value.toUpperCase()===v:draft[key]===v)
  card.setAttribute('aria-pressed',String(active))
}
const builtinColors=[['白色','#FFFFFF'],['粉红色','#FFB6C1']]
function refreshLists(){
  syncRevert()
  labelSave()
  const swatch=palette.value
  palette.replaceChildren(new Option('预设和收藏颜色',''))
  for(const [name,value] of builtinColors){
    const option=new Option(name+'   '+value,'\u0001'+value)
    option.dataset.color=value
    palette.add(option)
  }
  for(const p of initial.palette)
    if(!removeColors.includes(p.name) && !builtinColors.some(([name,value])=>name===p.name && value===p.value))
      palette.add(new Option(p.name+'   '+p.value,p.name))
  const cards=byId('cards'),items=remaining()
  cards.replaceChildren()
  byId('total').textContent='自定义 '+items.length+'/'+initial.maxPresets
  const builtin={name:'',value:initial.defaults}
  for(const p of [builtin,...items]){
    const v=p.value
    const card=document.createElement('button')
    card.className='savedStyle'
    card.type='button'
    card.value=p.name
    card.setAttribute('aria-pressed',String(selectedName===p.name))
    const title=document.createElement('b'),dot=document.createElement('i')
    dot.style.backgroundColor=v.color
    title.append(dot,p===builtin?'内置默认':p.name)
    const details=document.createElement('div')
    details.className='details'
    for(const text of ['颜色  '+v.color,'高度  '+(v.gain==null?'沿用当前':v.gain+'×'),'间距  '+v.gap+' px',
      '粗细  '+v.stroke+' px','不透明度  '+v.opacity+'%','圆润度  '+v.roundness+'%','平滑度  '+v.smoothing+'%',
      '采样点  '+v.points+' 点','曲线宽度  '+v.width+'%','频率坐标  '+(v.axis==='log'?'对数':'Mel')]){
      const span=document.createElement('span')
      span.textContent=text
      details.append(span)
    }
    card.append(title,details)
    card.onclick=()=>selectStyle(p)
    const entry=document.createElement('div')
    entry.className='entry'
    if(p===builtin){
      card.classList.add('builtinCard')
      const badge=document.createElement('small')
      badge.textContent='只读'
      card.append(badge)
      card.onclick=()=>{
        keepPreset.checked=false
        keepPreset.onchange()
        selectStyle(p)
        hint.textContent='已加载内置默认，可调整后另存'
      }
      entry.append(card)
      byId('defaultSlot').replaceChildren(entry)
      markDefault()
      continue
    }
    const del=document.createElement('button')
    del.type='button'
    del.textContent='删除'
    del.className='delete'
    del.setAttribute('aria-label','删除方案 '+p.name)
    del.onclick=()=>{
      removePresets.push(p.name)
      if(selectedName===p.name)selectedName=''
      if(presetName.value.trim()===p.name){
        presetName.value=''
        keepPreset.checked=false
        keepPreset.onchange()
      }
      refreshLists()
      if(!remaining().length&&!keepPreset.checked){
        selectStyle({name:'',value:initial.defaults})
        hint.textContent='最后一套方案待删除，已预览内置默认'
      }else hint.textContent='待删除「'+p.name+'」，保存后生效'
    }
    entry.append(card,del)
    cards.append(entry)
  }
  palette.value=swatch
  if(!palette.value)palette.selectedIndex=0
  byId('undo').hidden=!removePresets.length
  removeColor.disabled=!palette.value || !!palette.selectedOptions[0]?.dataset.color
  byId('paletteRow').style.display=palette.length>1?'flex':'none'
}
ripple.appearance('read').then(data=>{
  initial=data
  selectedName=data.activePreset||''
  presetName.value=selectedName
  for(const n of counts)points.add(new Option(n+" 点",String(n)))
  refreshLists()
  fill(data)
})
palette.onchange=()=>{
  const builtin=palette.selectedOptions[0]?.dataset.color
  const p=builtin?null:initial.palette.find(item=>item.name===palette.value)
  removeColor.disabled=!p
  if(!p&&!builtin)return
  hex.value=builtin||p.value
  colorName.value=p?.name||''
  if(update())ripple.appearance('preview',values())
}
for(const [box,field] of [[keepColor,colorName],[keepPreset,presetName]]){
  box.onchange=()=>{
    labelSave()
    syncRevert()
    field.disabled=!box.checked
    field.required=box.checked
    if(box.checked){field.focus();field.select()}
  }
}
function removeEntry(list,name,box,field){
  if(!name)return
  list.push(name)
  field.value=''
  box.checked=false
  box.onchange()
  refreshLists()
  hint.textContent='保存后移除，取消可撤销'
}
byId('undo').onclick=()=>{
  const name=removePresets.pop()
  refreshLists()
  if(remaining().length===1)selectStyle(initial.presets.find(p=>p.name===name))
  hint.textContent='已恢复「'+name+'」'
}
removeColor.onclick=()=>removeEntry(removeColors,palette.value,keepColor,colorName)
form.oninput=e=>{
  if(e.target===picker)hex.value=picker.value.toUpperCase()
  if(e.target===widthSlider)curveWidth.value=widthSlider.value
  if(e.target===heightSlider)gain.value=heightSlider.value
  if((e.target===gain||e.target===heightSlider)&&gain.validity.valid&&gap.value)
    gap.value=Math.min(gap.valueAsNumber,Math.max(0,initial.workHeight-waveHeight(gain.valueAsNumber)-18))
  if(e.target===thickness)stroke.value=thickness.value
  if(e.target===slider)opacity.value=slider.value
  if(e.target===roundSlider)roundness.value=roundSlider.value
  if(e.target===smoothSlider)smoothing.value=smoothSlider.value
  if(e.target===picker||e.target===hex){
    palette.selectedIndex=0
    removeColor.disabled=true
  }
  if(update())ripple.appearance('preview',values())
}
form.onsubmit=async e=>{
  e.preventDefault()
  if(!initial||byId('save').disabled||!update())return
  const data={...values(),selectedName,removePresets,removeColors}
  const overwrite=[]
  for(const [box,field,key,items,removed,kind] of [
    [keepPreset,presetName,'presetName',initial.presets,removePresets,'方案'],
    [keepColor,colorName,'colorName',initial.palette,removeColors,'颜色']
  ]){
    if(!box.checked)continue
    const name=field.value.trim()
    if(!name){field.focus();hint.textContent='请输入'+kind+'名称';return}
    if(box===keepPreset&&name==='内置默认'){field.focus();hint.textContent='内置默认只读，请换一个名称';return}
    const exists=items.some(item=>item.name===name)&&!removed.includes(name)
    if(box===keepPreset&&!exists&&remaining().length>=initial.maxPresets){
      hint.textContent='已满 7 套，请覆盖同名方案或先删除一套'
      field.focus()
      return
    }
    if(exists)overwrite.push(kind+'「'+name+'」')
    data[key]=name
  }
  if(overwrite.length&&!confirm('确定覆盖'+overwrite.join('和')+'吗？'))return
  byId('save').disabled=true
  try{
    if(await ripple.appearance('save',data)){
      initial=await ripple.appearance('read')
      removePresets.length=removeColors.length=0
      selectedName=initial.activePreset||''
      keepPreset.checked=keepColor.checked=false
      keepPreset.onchange()
      keepColor.onchange()
      presetName.value=selectedName
      colorName.value=''
      palette.selectedIndex=0
      refreshLists()
      fill(initial)
      byId('cards').querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'})
      hint.textContent=selectedName?'已保存「'+selectedName+'」':'已保存，可继续调整'
      return
    }
  }catch{}finally{byId('save').disabled=false}
  hint.textContent='保存失败，请检查输入或重新打开窗口。'
}
byId('cancel').onclick=()=>window.close()
window.onkeydown=e=>{if(e.key==='Escape')window.close()}
