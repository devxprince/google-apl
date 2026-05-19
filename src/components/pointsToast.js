export function initToasts(root){
  window.addEventListener('points:awarded',(e)=>{
    const div = document.createElement('div'); div.className='toast';
    div.textContent = `+${e.detail.points} Points — ${e.detail.reason} (Total: ${e.detail.total})`
    root.appendChild(div)
    setTimeout(()=>div.remove(),2600)
  })
}
