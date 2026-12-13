const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('ripple',{
  appearance:(action,data)=>ipcRenderer.invoke('appearance',action,data),
  notice:fn=>ipcRenderer.on('notice',(_,msg)=>fn(msg)),
  listen:fn=>ipcRenderer.on('config',(_,data)=>fn(data)),
  status:msg=>ipcRenderer.send('status',msg)
})
