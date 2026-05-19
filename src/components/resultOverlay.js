function playBeep(){
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)()
    const o = ctx.createOscillator(); const g = ctx.createGain()
    o.type='sine'; o.frequency.value = 440
    o.connect(g); g.connect(ctx.destination); g.gain.value=0.02
    o.start(); o.stop(ctx.currentTime+0.12)
  }catch(e){/* ignore */}
}

function confettiBurst(){
  const c = document.createElement('canvas'); c.style.position='fixed'; c.style.left=0; c.style.top=0; c.style.width='100%'; c.style.height='100%'; c.style.zIndex=9998
  c.width = innerWidth; c.height = innerHeight
  document.body.appendChild(c)
  const ctx = c.getContext('2d')
  const pieces = Array.from({length:80},()=>({x:Math.random()*c.width,y:-20,vy:Math.random()*4+2, vx:(Math.random()-0.5)*6, s:Math.random()*8+4, c:`hsl(${Math.random()*360},80%,60%)`}))
  let t=0
  const id = setInterval(()=>{
    t+=16; ctx.clearRect(0,0,c.width,c.height)
    pieces.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.vy+=0.12; ctx.fillStyle=p.c; ctx.fillRect(p.x,p.y,p.s,p.s) })
    if(t>2200){ clearInterval(id); c.remove() }
  },16)
}

export function showResultOverlay(text){
  const el = document.createElement('div')
  el.className='card'
  el.style.position='fixed'; el.style.left='50%'; el.style.top='40%'; el.style.transform='translate(-50%,-50%)'; el.style.zIndex=9999; el.style.padding='18px 22px'; el.style.fontSize='18px'
  el.textContent = text
  document.body.appendChild(el)
  playBeep()
  confettiBurst()
  setTimeout(()=>el.remove(),3000)
}

window.addEventListener('prediction:result',(e)=> showResultOverlay(`Result: ${e.detail.result}`))
