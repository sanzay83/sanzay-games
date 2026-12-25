"use strict";
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const store = {
  get(k){ try{ return localStorage.getItem("sanzay-games:"+k); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem("sanzay-games:"+k, String(v)); }catch(e){} }
};
function best(key, score, lowerBetter=false){
  const cur = store.get(key);
  if(cur === null || (lowerBetter ? score < +cur : score > +cur)) store.set(key, score);
  return store.get(key);
}
function refreshBestLabels(){
  const labels = {snake:"snake-best", breakout:"breakout-best", bird:"bird-best",
    ttt:"ttt-wins", memory:"memory-best", rps:"rps-wins"};
  $$("[data-best]").forEach(el=>{
    const v = store.get(labels[el.dataset.best]);
    el.textContent = v === null ? "" :
      (el.dataset.best==="memory" ? "Best: "+v+" moves" :
       (el.dataset.best==="ttt"||el.dataset.best==="rps") ? "Wins: "+v : "Best: "+v);
  });
}

/* ---------- filtering / search ---------- */
let filter = "all";
function applyFilter(){
  const q = $("#search").value.trim().toLowerCase();
  let visible = 0;
  $$("#gameGrid .card").forEach(card=>{
    const okCat = filter==="all" || card.dataset.cat.split(" ").includes(filter);
    const okQ = !q || card.dataset.name.includes(q) || card.textContent.toLowerCase().includes(q);
    card.hidden = !(okCat && okQ);
    if(!card.hidden) visible++;
  });
  $("#noResults").hidden = visible > 0;
}
$$(".chip").forEach(chip=>chip.addEventListener("click",()=>{
  $$(".chip").forEach(c=>c.classList.remove("active"));
  chip.classList.add("active"); filter = chip.dataset.filter; applyFilter();
}));
$("#search").addEventListener("input", applyFilter);

/* ---------- stage plumbing ---------- */
let cleanup = null, currentGame = null;
const GAMES = {
  snake:{title:"🐍 Snake", hint:"Arrow keys / WASD, swipe, or the pad. Eat the apple, avoid walls and yourself."},
  breakout:{title:"🧱 Breakout", hint:"Move mouse or finger to steer the paddle. Clear all bricks — you have 3 lives."},
  bird:{title:"🐤 Tap Bird", hint:"Tap the game, click, or press Space to flap. Thread the pipes."},
  ttt:{title:"❌⭕ Tic Tac Toe", hint:"You are X and move first. The computer blocks and attacks."},
  memory:{title:"🃏 Memory Match", hint:"Flip two cards at a time. Find all 8 pairs in fewest moves."},
  rps:{title:"✊✋✌️ Rock Paper Scissors", hint:"First to 5 round-wins takes the match."}
};
function setScore(html){ $("#scorebar").innerHTML = html; }
function openGame(id){
  if(cleanup) cleanup();
  cleanup = null; currentGame = id;
  $("#stage").hidden = false;
  $("#stageTitle").textContent = GAMES[id].title;
  $("#stageHint").textContent = GAMES[id].hint;
  $("#gameArea").innerHTML = ""; $("#gameControls").innerHTML = ""; setScore("");
  cleanup = STARTERS[id]() || null;
  $("#stage").scrollIntoView({behavior:"smooth", block:"start"});
}
$$(".play").forEach(b=>b.addEventListener("click",()=>openGame(b.dataset.game)));
$("#randomBtn").addEventListener("click",()=>{
  const ids = Object.keys(GAMES);
  openGame(ids[Math.floor(Math.random()*ids.length)]);
});
$("#restartBtn").addEventListener("click",()=>{ if(currentGame) openGame(currentGame); });
$("#closeBtn").addEventListener("click",()=>{
  if(cleanup) cleanup(); cleanup = null; currentGame = null;
  $("#stage").hidden = true; refreshBestLabels();
  $("#games").scrollIntoView({behavior:"smooth"});
});
function makeCanvas(w,h){
  const c = document.createElement("canvas"); c.width=w; c.height=h;
  $("#gameArea").appendChild(c); return c;
}
function keyHandler(fn){
  const h = e=>fn(e);
  document.addEventListener("keydown", h);
  return ()=>document.removeEventListener("keydown", h);
}

/* ---------- Snake ---------- */
function startSnake(){
  const c = makeCanvas(400,400), ctx = c.getContext("2d");
  const N=20, S=400/N;
  let snake=[{x:10,y:10}], dir={x:1,y:0}, next=dir, food=place(), score=0, over=false;
  function place(){
    let f; do{ f={x:Math.floor(Math.random()*N), y:Math.floor(Math.random()*N)}; }
    while(snake.some(s=>s.x===f.x&&s.y===f.y)); return f;
  }
  function draw(){
    ctx.fillStyle="#0e1530"; ctx.fillRect(0,0,400,400);
    ctx.font="18px serif"; ctx.fillText("🍎", food.x*S+1, food.y*S+17);
    snake.forEach((s,i)=>{
      ctx.fillStyle = i===0 ? "#00d4a6" : "#2ea87f";
      ctx.beginPath(); ctx.roundRect(s.x*S+1, s.y*S+1, S-2, S-2, 5); ctx.fill();
    });
    if(over){
      ctx.fillStyle="rgba(0,0,0,.65)"; ctx.fillRect(0,0,400,400);
      ctx.fillStyle="#fff"; ctx.font="bold 30px system-ui"; ctx.textAlign="center";
      ctx.fillText("Game Over",200,190);
      ctx.font="18px system-ui"; ctx.fillText("Score "+score+" — tap Restart",200,222); ctx.textAlign="left";
    }
  }
  function scoreHtml(){ setScore(`<span>Score: ${score}</span><span>Best: ${store.get("snake-best")||0}</span>`); }
  function step(){
    if(over) return;
    dir = next;
    const head={x:snake[0].x+dir.x, y:snake[0].y+dir.y};
    if(head.x<0||head.y<0||head.x>=N||head.y>=N||snake.some(s=>s.x===head.x&&s.y===head.y)){
      over=true; best("snake-best",score); scoreHtml(); draw(); refreshBestLabels(); return;
    }
    snake.unshift(head);
    if(head.x===food.x&&head.y===food.y){ score++; food=place(); scoreHtml(); }
    else snake.pop();
    draw();
  }
  function turn(x,y){ if(dir.x!==-x||dir.y!==-y) next={x,y}; }
  const offKeys = keyHandler(e=>{
    const k=e.key.toLowerCase();
    if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k)) e.preventDefault();
    if(k==="arrowup"||k==="w") turn(0,-1);
    if(k==="arrowdown"||k==="s") turn(0,1);
    if(k==="arrowleft"||k==="a") turn(-1,0);
    if(k==="arrowright"||k==="d") turn(1,0);
  });
  let tx=0, ty=0;
  c.addEventListener("touchstart",e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY;},{passive:true});
  c.addEventListener("touchend",e=>{
    const dx=e.changedTouches[0].clientX-tx, dy=e.changedTouches[0].clientY-ty;
    if(Math.max(Math.abs(dx),Math.abs(dy))<24) return;
    Math.abs(dx)>Math.abs(dy) ? turn(Math.sign(dx),0) : turn(0,Math.sign(dy));
  },{passive:true});
  $("#gameControls").innerHTML =
    `<div class="pad"><span></span><button data-d="0,-1">▲</button><span></span>
     <button data-d="-1,0">◀</button><button data-d="0,1">▼</button><button data-d="1,0">▶</button></div>`;
  $$("#gameControls button").forEach(b=>b.addEventListener("click",()=>{
    const [x,y]=b.dataset.d.split(",").map(Number); turn(x,y);
  }));
  scoreHtml(); draw();
  const timer=setInterval(step,130);
  return ()=>{ clearInterval(timer); offKeys(); };
}

/* ---------- Breakout ---------- */
function startBreakout(){
  const c=makeCanvas(480,420), ctx=c.getContext("2d");
  const cols=8, rows=5, bw=52, bh=18, gap=6, top=44, left=(480-(cols*(bw+gap)-gap))/2;
  const colors=["#ff5c8a","#ffb020","#00d4a6","#38b6ff","#8a5cff"];
  let bricks=[], paddle={x:190,w:100,h:12,y:392}, ball, score=0, lives=3, over=false, won=false, raf;
  function resetBall(){ ball={x:240,y:360,vx:3.2*(Math.random()<.5?-1:1),vy:-3.6,r:8}; }
  for(let r=0;r<rows;r++) for(let col=0;col<cols;col++)
    bricks.push({x:left+col*(bw+gap),y:top+r*(bh+gap),alive:true,color:colors[r]});
  resetBall();
  function scoreHtml(){ setScore(`<span>Score: ${score}</span><span>Lives: ${"❤️".repeat(Math.max(lives,0))}</span><span>Best: ${store.get("breakout-best")||0}</span>`); }
  function move(clientX){
    const rect=c.getBoundingClientRect();
    paddle.x=Math.max(0,Math.min(480-paddle.w,(clientX-rect.left)*(480/rect.width)-paddle.w/2));
  }
  c.addEventListener("mousemove",e=>move(e.clientX));
  c.addEventListener("touchmove",e=>{e.preventDefault();move(e.touches[0].clientX);},{passive:false});
  const offKeys=keyHandler(e=>{
    if(e.key==="ArrowLeft") paddle.x=Math.max(0,paddle.x-26);
    if(e.key==="ArrowRight") paddle.x=Math.min(480-paddle.w,paddle.x+26);
  });
  function frame(){
    ctx.fillStyle="#0e1530"; ctx.fillRect(0,0,480,420);
    bricks.forEach(b=>{ if(!b.alive) return; ctx.fillStyle=b.color;
      ctx.beginPath(); ctx.roundRect(b.x,b.y,bw,bh,4); ctx.fill(); });
    ctx.fillStyle="#f2f5ff"; ctx.beginPath(); ctx.roundRect(paddle.x,paddle.y,paddle.w,paddle.h,6); ctx.fill();
    ctx.beginPath(); ctx.arc(ball.x,ball.y,ball.r,0,7); ctx.fillStyle="#ffd166"; ctx.fill();
    if(over||won){
      ctx.fillStyle="rgba(0,0,0,.65)"; ctx.fillRect(0,0,480,420);
      ctx.fillStyle="#fff"; ctx.font="bold 32px system-ui"; ctx.textAlign="center";
      ctx.fillText(won?"You Win! 🎉":"Game Over",240,200);
      ctx.font="18px system-ui"; ctx.fillText("Score "+score+" — tap Restart",240,232); ctx.textAlign="left";
      return;
    }
    ball.x+=ball.vx; ball.y+=ball.vy;
    if(ball.x<ball.r||ball.x>480-ball.r) ball.vx*=-1;
    if(ball.y<ball.r) ball.vy*=-1;
    if(ball.y+ball.r>=paddle.y&&ball.y<paddle.y+paddle.h&&ball.x>paddle.x&&ball.x<paddle.x+paddle.w&&ball.vy>0){
      ball.vy=-Math.abs(ball.vy);
      ball.vx=((ball.x-(paddle.x+paddle.w/2))/(paddle.w/2))*4.2;
    }
    for(const b of bricks){
      if(b.alive&&ball.x>b.x&&ball.x<b.x+bw&&ball.y+ball.r>b.y&&ball.y-ball.r<b.y+bh){
        b.alive=false; ball.vy*=-1; score+=10; scoreHtml(); break;
      }
    }
    if(bricks.every(b=>!b.alive)){ won=true; best("breakout-best",score); scoreHtml(); refreshBestLabels(); }
    if(ball.y>420){
      lives--; scoreHtml();
      if(lives<=0){ over=true; best("breakout-best",score); scoreHtml(); refreshBestLabels(); }
      else resetBall();
    }
    raf=requestAnimationFrame(frame);
  }
  scoreHtml(); frame();
  return ()=>{ cancelAnimationFrame(raf); offKeys(); };
}

/* ---------- Tap Bird ---------- */
function startBird(){
  const c=makeCanvas(400,480), ctx=c.getContext("2d");
  let y=220, vy=0, pipes=[], frameN=0, score=0, over=false, started=false, raf;
  function scoreHtml(){ setScore(`<span>Score: ${score}</span><span>Best: ${store.get("bird-best")||0}</span>`); }
  function flap(){ if(over) return; started=true; vy=-7.6; }
  c.addEventListener("pointerdown",flap);
  const offKeys=keyHandler(e=>{ if(e.key===" "||e.key==="ArrowUp"){e.preventDefault();flap();} });
  $("#gameControls").innerHTML=`<button class="btn primary" id="flapBtn" type="button">🐤 Flap</button>`;
  $("#flapBtn").addEventListener("click",flap);
  function draw(){
    const sky=ctx.createLinearGradient(0,0,0,480); sky.addColorStop(0,"#123a6d"); sky.addColorStop(1,"#0e1530");
    ctx.fillStyle=sky; ctx.fillRect(0,0,400,480);
    ctx.fillStyle="#00d4a6";
    pipes.forEach(p=>{ ctx.fillRect(p.x,0,64,p.top); ctx.fillRect(p.x,p.top+132,64,480); });
    ctx.font="34px serif"; ctx.fillText("🐤",72,y+12);
    ctx.fillStyle="#fff"; ctx.font="bold 34px system-ui"; ctx.textAlign="center";
    ctx.fillText(String(score),200,52);
    if(!started){ ctx.font="18px system-ui"; ctx.fillText("Tap / Space to start",200,110); }
    if(over){
      ctx.fillStyle="rgba(0,0,0,.65)"; ctx.fillRect(0,0,400,480);
      ctx.fillStyle="#fff"; ctx.font="bold 32px system-ui"; ctx.fillText("Game Over",200,220);
      ctx.font="18px system-ui"; ctx.fillText("Score "+score+" — tap Restart",200,254);
    }
    ctx.textAlign="left";
  }
  function loop(){
    if(started&&!over){
      frameN++; vy+=0.42; y+=vy;
      if(frameN%95===0) pipes.push({x:400,top:50+Math.random()*230,passed:false});
      pipes.forEach(p=>{
        p.x-=2.6;
        if(!p.passed&&p.x+64<84){ p.passed=true; score++; scoreHtml(); }
        if(84+24>p.x&&84<p.x+64&&(y-14<p.top||y+14>p.top+132)) over=true;
      });
      pipes=pipes.filter(p=>p.x>-70);
      if(y>466||y<14) over=true;
      if(over){ best("bird-best",score); scoreHtml(); refreshBestLabels(); }
    }
    draw();
    if(!over) raf=requestAnimationFrame(loop); else draw();
  }
  scoreHtml(); loop();
  return ()=>{ cancelAnimationFrame(raf); offKeys(); };
}

/* ---------- Tic Tac Toe ---------- */
function startTTT(){
  const area=$("#gameArea");
  area.innerHTML=`<div><p class="big-msg" id="tttMsg">Your move (X)</p><div class="ttt" id="tttBoard"></div></div>`;
  const board=Array(9).fill(""); let done=false;
  const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const winner=b=>{ for(const L of lines) if(b[L[0]]&&b[L[0]]===b[L[1]]&&b[L[1]]===b[L[2]]) return {w:b[L[0]],L}; return null; };
  function scoreHtml(){ setScore(`<span>Your wins: ${store.get("ttt-wins")||0}</span>`); }
  function render(winLine=[]){
    $("#tttBoard").innerHTML=board.map((v,i)=>
      `<button type="button" data-i="${i}" class="${winLine.includes(i)?"win":""}" ${v||done?"disabled":""}>${v}</button>`).join("");
    $$("#tttBoard button").forEach(b=>b.addEventListener("click",()=>play(+b.dataset.i)));
  }
  function finish(){
    const res=winner(board);
    if(res){
      done=true; render(res.L);
      if(res.w==="X"){ store.set("ttt-wins",+(store.get("ttt-wins")||0)+1); $("#tttMsg").textContent="You win! 🎉"; }
      else $("#tttMsg").textContent="Computer wins. Restart for revenge.";
      scoreHtml(); refreshBestLabels(); return true;
    }
    if(board.every(Boolean)){ done=true; render(); $("#tttMsg").textContent="It's a draw."; return true; }
    return false;
  }
  function cpu(){
    const empty=board.map((v,i)=>v?"":i).filter(v=>v!=="");
    const tryMove=mark=>{ for(const i of empty){ board[i]=mark; const w=winner(board); board[i]=""; if(w) return i; } return -1; };
    let i=tryMove("O"); if(i<0) i=tryMove("X");
    if(i<0) i=board[4]===""?4:empty[Math.floor(Math.random()*empty.length)];
    board[i]="O";
  }
  function play(i){
    if(done||board[i]) return;
    board[i]="X"; render();
    if(finish()) return;
    $("#tttMsg").textContent="Computer is thinking…";
    setTimeout(()=>{ if(done) return; cpu(); render(); if(!finish()) $("#tttMsg").textContent="Your move (X)"; },420);
  }
  scoreHtml(); render();
  return null;
}

/* ---------- Memory Match ---------- */
function startMemory(){
  const icons=["🍎","🚀","🐶","⚽","🎸","🌙","🍕","🚗"];
  const deck=[...icons,...icons].sort(()=>Math.random()-.5);
  let open=[], matched=0, moves=0, lock=false;
  $("#gameArea").innerHTML=`<div><p class="big-msg" id="memMsg">Find the pairs</p><div class="memory" id="memBoard"></div></div>`;
  function scoreHtml(){ setScore(`<span>Moves: ${moves}</span><span>Pairs: ${matched}/8</span><span>Best: ${store.get("memory-best")||"—"}</span>`); }
  $("#memBoard").innerHTML=deck.map((_,i)=>`<button type="button" data-i="${i}">?</button>`).join("");
  $$("#memBoard button").forEach(btn=>btn.addEventListener("click",()=>{
    const i=+btn.dataset.i;
    if(lock||btn.classList.contains("open")||btn.classList.contains("done")) return;
    btn.textContent=deck[i]; btn.classList.add("open"); open.push(btn);
    if(open.length<2) return;
    moves++; scoreHtml();
    const [a,b]=open; open=[];
    if(deck[+a.dataset.i]===deck[+b.dataset.i]){
      a.classList.add("done"); b.classList.add("done"); matched++; scoreHtml();
      if(matched===8){
        best("memory-best",moves,true); scoreHtml(); refreshBestLabels();
        $("#memMsg").textContent=`You win in ${moves} moves! 🎉`;
      }
    } else {
      lock=true;
      setTimeout(()=>{ [a,b].forEach(x=>{x.textContent="?";x.classList.remove("open");}); lock=false; },720);
    }
  }));
  scoreHtml();
  return null;
}

/* ---------- Rock Paper Scissors ---------- */
function startRPS(){
  const moves=[["rock","✊"],["paper","✋"],["scissors","✌️"]];
  const beats={rock:"scissors",paper:"rock",scissors:"paper"};
  let you=0, cpu=0, done=false;
  $("#gameArea").innerHTML=`<div><p class="big-msg" id="rpsMsg">Pick your move — first to 5</p>
    <div class="rps-row">${moves.map(([n,e])=>`<button type="button" data-m="${n}" title="${n}">${e}</button>`).join("")}</div></div>`;
  function scoreHtml(){ setScore(`<span>You: ${you}</span><span>Computer: ${cpu}</span><span>Match wins: ${store.get("rps-wins")||0}</span>`); }
  $$(".rps-row button").forEach(btn=>btn.addEventListener("click",()=>{
    if(done) return;
    const mine=btn.dataset.m, theirs=moves[Math.floor(Math.random()*3)][0];
    const emoji=n=>moves.find(m=>m[0]===n)[1];
    let msg;
    if(mine===theirs) msg=`${emoji(mine)} vs ${emoji(theirs)} — draw.`;
    else if(beats[mine]===theirs){ you++; msg=`${emoji(mine)} beats ${emoji(theirs)} — you score!`; }
    else { cpu++; msg=`${emoji(theirs)} beats ${emoji(mine)} — computer scores.`; }
    if(you>=5||cpu>=5){
      done=true;
      if(you>=5){ store.set("rps-wins",+(store.get("rps-wins")||0)+1); msg+=" You win the match! 🏆"; }
      else msg+=" Computer wins the match. Restart to try again.";
      refreshBestLabels();
    }
    $("#rpsMsg").textContent=msg; scoreHtml();
  }));
  scoreHtml();
  return null;
}

const STARTERS={snake:startSnake,breakout:startBreakout,bird:startBird,ttt:startTTT,memory:startMemory,rps:startRPS};
refreshBestLabels();
