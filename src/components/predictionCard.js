import { options, castVote } from '../engine/predictionEngine.js'

export function initPredictionCard(root){
  const left = document.createElement('div'); left.className='left'
  left.innerHTML = `<div class="card prediction-card">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div><strong>⏳ Predict Ball</strong><div class="timer" id="timer">6s</div></div>
      <div id="status">Open</div>
    </div>
    <div class="options" id="options"></div>
  </div>`
  root.appendChild(left)

  const optsRoot = left.querySelector('#options')
  options.forEach((label,i)=>{
    const el = document.createElement('div'); el.className='option card';
    el.innerHTML = `<div style="width:120px">${label}</div><div class="bar"><div class="fill" data-index="${i}"></div></div><div class="count" data-count="${i}">0</div>`
    el.addEventListener('click',()=>{
      const ok = castVote(i)
      if(ok) el.style.boxShadow='0 0 0 3px rgba(0,230,118,0.12)'
    })
    optsRoot.appendChild(el)
  })

  window.addEventListener('prediction:update',(e)=>{
    const s=e.detail
    s.votes.forEach((v,i)=>{
      const fill = left.querySelector(`.fill[data-index="${i}"]`)
      const pct = s.total?Math.round((v/s.total)*100):0
      fill.style.width = pct+'%'
      left.querySelector(`.count[data-count="${i}"]`).textContent = v
    })
  })

  window.addEventListener('prediction:locked',()=> left.querySelector('#status').textContent='Locked')
  window.addEventListener('prediction:result',(e)=>{
    const r = e.detail.result
    left.querySelector('#status').textContent = `Result: ${r}`
  })
}
