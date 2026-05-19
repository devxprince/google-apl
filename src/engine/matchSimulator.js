const outcomes = ['dot','runs1','runs2','runs3','four','six','wicket']

export function startMatchSimulator(){
  let ball = 0
  setInterval(()=>{
    ball++
    const over = Math.floor(ball/6)+1
    const ballInOver = (ball%6)+1
    const outcome = outcomes[Math.floor(Math.random()*outcomes.length)]
    const detail = {over,ball:ballInOver,desc:outcome}
    window.dispatchEvent(new CustomEvent('ball:ready', {detail}))
    setTimeout(()=> window.dispatchEvent(new CustomEvent('ball:active', {detail})), 1000)
    setTimeout(()=> window.dispatchEvent(new CustomEvent('ball:locked', {detail})), 7000)
    setTimeout(()=> window.dispatchEvent(new CustomEvent('ball:result', {detail})), 10000)
  },15000)
}
