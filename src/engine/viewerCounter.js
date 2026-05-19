let viewers = 450000
export function startViewerCounter(cb){
  setInterval(()=>{
    const delta = Math.round((Math.random()-0.4)*2000)
    viewers = Math.max(1000, viewers + delta)
    cb && cb(viewers)
  },2500)
}

export function getViewerCount(){return viewers}
