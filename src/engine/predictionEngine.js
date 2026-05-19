const options = ['Dot Ball','1-3 Runs','Boundary (4/6)','Wicket']
let state = {phase:'WAITING',votes:[0,0,0,0],total:0}
let userVote = null
let userPoints = Number(localStorage.getItem('crick_user_points')||0)

function simulateOthers(){
  const spikes = Array.from({length:4},()=>Math.random()*200 + 20)
  spikes.forEach((v,i)=> state.votes[i]+=Math.round(v))
  state.total = state.votes.reduce((a,b)=>a+b,0)
  window.dispatchEvent(new CustomEvent('prediction:update',{detail:state}))
}

function mapOutcomeToIndex(outcome){
  if(outcome==='dot') return 0
  if(outcome==='runs1' || outcome==='runs2' || outcome==='runs3') return 1
  if(outcome==='four' || outcome==='six') return 2
  if(outcome==='wicket') return 3
  return 0
}

export function initPredictionEngine(){
  window.addEventListener('ball:ready',()=>{
    userVote = null
    state = {phase:'OPEN',votes:[100,200,120,40],total:460}
    window.dispatchEvent(new CustomEvent('prediction:update',{detail:state}))
    const t1 = setInterval(simulateOthers,800)
    setTimeout(()=>{ clearInterval(t1); state.phase='LOCKED'; window.dispatchEvent(new CustomEvent('prediction:locked',{detail:state})) },7000)
  })
  window.addEventListener('ball:result',(e)=>{
    state.phase='RESULT'
    state.result = e.detail.desc
    const winningIndex = mapOutcomeToIndex(e.detail.desc)
    // Award points to user if they voted
    let points = 0
    let reason = ''
    if(userVote!==null){
      if(userVote===winningIndex){
        points = 200
        reason = 'Exact match'
      } else if(userVote===1 && winningIndex===2){
        // predicted 1-3, actual was boundary -> close
        points = 50
        reason = 'Close prediction'
      } else {
        points = 0
        reason = 'No points'
      }
    }
    if(points>0){
      userPoints += points
      localStorage.setItem('crick_user_points', userPoints)
      window.dispatchEvent(new CustomEvent('points:awarded',{detail:{points,reason,total:userPoints}}))
    }
    window.dispatchEvent(new CustomEvent('prediction:result',{detail:state}))
  })
}

export function castVote(idx){
  if(state.phase!=='OPEN') return false
  state.votes[idx]++
  state.total++
  userVote = idx
  window.dispatchEvent(new CustomEvent('prediction:update',{detail:state}))
  window.dispatchEvent(new CustomEvent('prediction:user-voted',{detail:{choice:idx}}))
  return true
}

export function getUserPoints(){ return userPoints }

export {options}
