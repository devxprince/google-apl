import { startViewerCounter } from '../engine/viewerCounter.js'
import { commify } from '../utils/formatters.js'
import { matchInfo } from '../data/matchData.js'

export function initHeader(root){
  root.innerHTML = `
    <div class="card" style="display:flex;align-items:center;gap:12px">
      <div class="live-badge">🔴 <span>LIVE</span></div>
      <div style="flex:1">
        <div style="font-weight:700">${matchInfo.title}</div>
        <div style="font-size:13px;color:#9aa4b2">${matchInfo.score}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
        <div class="viewer-count card" id="viewer-count">0 Fans Watching</div>
        <div id="user-points" style="font-size:13px;color:#9aa4b2">Points: 0</div>
      </div>
    </div>`

  const vc = root.querySelector('#viewer-count')
  const up = root.querySelector('#user-points')
  startViewerCounter((n)=> vc.textContent = `${commify(n)} Fans Watching 👥`)
  const pts = Number(localStorage.getItem('crick_user_points')||0)
  up.textContent = `Points: ${pts}`
  window.addEventListener('points:awarded',(e)=> up.textContent = `Points: ${e.detail.total}`)
}
