const STORAGE_KEY = 'crick_leaderboard_v1'

function loadBoard(){
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
}

function saveBoard(board){ localStorage.setItem(STORAGE_KEY, JSON.stringify(board)) }

function upsertUser(board, name, points){
  const idx = board.findIndex(b=>b.name===name)
  if(idx>=0) board[idx].points = points
  else board.push({name,points})
  board.sort((a,b)=>b.points-a.points)
  return board.slice(0,10)
}

export function initLeaderboard(root){
  root.innerHTML = `<div class="card"><h4>Top Fans</h4><ol id="lb"></ol></div>`
  const lb = root.querySelector('#lb')
  const me = {name:'You',points:0}
  let board = loadBoard()
  board = upsertUser(board, me.name, Number(localStorage.getItem('crick_user_points')||0))
  saveBoard(board)
  function render(){
    lb.innerHTML = ''
    board.forEach(b=>{ const li=document.createElement('li'); li.textContent = `${b.name} — ${b.points}`; if(b.name==='You') li.style.fontWeight='700'; lb.appendChild(li) })
  }
  render()

  window.addEventListener('points:awarded',(e)=>{
    const total = e.detail.total
    board = upsertUser(board, me.name, total)
    saveBoard(board)
    render()
  })
}
