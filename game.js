const teams=[
  {name:'Inter',mark:'◼',main:'#0751a4',trim:'#75d8ff'},
  {name:'Milan',mark:'◆',main:'#b51d2a',trim:'#171717'},
  {name:'Juventus',mark:'★',main:'#171a1c',trim:'#f4f4ef'},
  {name:'Roma',mark:'●',main:'#8b1e33',trim:'#f0b52d'},
  {name:'Napoli',mark:'✦',main:'#128ec4',trim:'#f4f6ed'},
  {name:'Lazio',mark:'✚',main:'#78b7df',trim:'#f6f7ed'},
  {name:'Atalanta',mark:'▲',main:'#173374',trim:'#d8ebff'},
  {name:'Fiorentina',mark:'✿',main:'#672c91',trim:'#f6f4f0'}
];
const $=s=>document.querySelector(s), W=960,H=540, FIELD={l:36,r:924,t:44,b:496}, GOAL={top:222,bottom:318};
let mode='ai',home=0,away=1,keys=Object.create(null),game=null,lastFrame=0,audio=null,soundOn=true;
const canvas=$('#pitch'),ctx=canvas.getContext('2d');

function renderPicker(id,current,setter){
  const node=$(id);node.innerHTML=teams.map((t,i)=>`<button class="team-btn ${i===current?'active':''}" data-i="${i}"><span class="team-dot" style="background:${t.main}"></span>${t.name}</button>`).join('');
  node.onclick=e=>{const b=e.target.closest('button');if(!b)return;setter(+b.dataset.i);renderPicker(id,id==='#teamPicker'?home:away,setter)};
}
renderPicker('#teamPicker',home,v=>home=v);renderPicker('#opponentPicker',away,v=>away=v);
document.querySelectorAll('.mode').forEach(b=>b.onclick=()=>{document.querySelectorAll('.mode').forEach(x=>x.classList.toggle('active',x===b));mode=b.dataset.mode});

document.addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='escape'&&game)togglePause()});
document.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.querySelectorAll('.touch-controls [data-key]').forEach(button=>{
  const k=button.dataset.key;
  const down=e=>{e.preventDefault();keys[k]=true;button.setPointerCapture?.(e.pointerId)};
  const up=e=>{e.preventDefault();keys[k]=false};
  button.addEventListener('pointerdown',down);button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);button.addEventListener('lostpointercapture',up);
});
window.addEventListener('gamepadconnected',()=>{$('#padStatus').textContent='· CONTROLLER COLLEGATO';$('#padStatus').style.color='#148c43'});
window.addEventListener('gamepaddisconnected',()=>$('#padStatus').textContent='· COLLEGA UN CONTROLLER');
if(navigator.getGamepads?.().some(Boolean)){$('#padStatus').textContent='· CONTROLLER COLLEGATO';$('#padStatus').style.color='#148c43'}

function makePlayer(team,role,number,x,y,kit,trim){return{team,role,number,x,y,vx:0,vy:0,kit,trim,actionCd:0,decisionCd:0,anim:Math.random()*6,baseX:x,baseY:y}}
function keeperX(team){const dir=team===0?game.attackDir:-game.attackDir;return dir>0?72:W-72}
function createPlayers(){
  const out=[];
  const shape=[['GK',1,72,270],['DF',4,202,176],['DF',5,202,364],['MF',8,340,218],['MF',10,340,322],['FW',9,425,270]];
  for(let team=0;team<2;team++){
    const shirt=teams[team===0?home:away];
    for(const [role,num,bx,by] of shape){const x=team===0?bx:W-bx;out.push(makePlayer(team,role,num,x,by,shirt.main,shirt.trim))}
  }
  return out;
}
function kickoff(team=0){
  const c=W/2, mid=game.players.filter(p=>p.role!=='GK');
  mid.forEach(p=>{p.x=p.baseX;p.y=p.baseY;p.vx=0;p.vy=0});
  game.players.filter(p=>p.role==='GK').forEach(p=>{p.x=keeperX(p.team);p.y=H/2;p.vx=p.vy=0});
  const striker=game.players.find(p=>p.team===team&&p.role==='FW');striker.x=c+(team===0?-18:18);striker.y=H/2;
  game.ball={x:c,y:H/2,vx:0,vy:0,owner:game.players.indexOf(striker)};
  game.phase='countdown';game.phaseTime=1.2;$('#breakBanner').classList.remove('hidden');$('#breakTitle').textContent='SI RIPARTE';$('#breakSubtitle').textContent='PREPARATI AL CALCIO D\'INIZIO';
}
function startGame(){
  const homeTeam=teams[home],awayTeam=teams[away];$('#menu').classList.add('hidden');$('#fulltime').classList.add('hidden');$('#pauseCurtain').classList.add('hidden');$('#game').classList.remove('hidden');
  $('#homeName').textContent=homeTeam.name.toUpperCase();$('#awayName').textContent=awayTeam.name.toUpperCase();$('#homeScore').textContent='0';$('#awayScore').textContent='0';$('#statusText').textContent='LIVE · ARCADE LEAGUE';
  const duration=Number($('#duration').value),difficulty=$('#difficulty').value;
  game={players:createPlayers(),ball:{x:W/2,y:H/2,vx:0,vy:0,owner:5},elapsed:0,duration,scores:[0,0],phase:'countdown',phaseTime:1.5,half:1,attackDir:1,paused:false,difficulty,controlled:[5,11],prev:[{},{}],history:[],replayFrames:[],replayTime:0,replayIndex:0,stats:{shots:[0,0],passes:[0,0],tackles:[0,0],possession:[0,0]},lastHistory:0,toast:'',toastTime:0};
  game.ball.owner=game.players.findIndex(p=>p.team===0&&p.role==='FW');canvas.focus();$('#breakBanner').classList.remove('hidden');$('#breakTitle').textContent='SI PARTE';$('#breakSubtitle').textContent='90 MINUTI · LA PARTITA INIZIA ORA';lastFrame=0;requestAnimationFrame(loop);
}
$('#startBtn').onclick=startGame;$('#rematchBtn').onclick=startGame;
function returnToMenu(){$('#game').classList.add('hidden');$('#fulltime').classList.add('hidden');$('#pauseCurtain').classList.add('hidden');$('#menu').classList.remove('hidden');$('#statusText').textContent='PRONTO AL KICK-OFF';game=null}
$('#menuBtn').onclick=returnToMenu;$('#exitMatchBtn').onclick=returnToMenu;
$('#pauseBtn').onclick=togglePause;$('#resumeBtn').onclick=togglePause;$('#skipReplay').onclick=finishReplay;
function togglePause(){if(!game||game.phase==='fulltime')return;game.paused=!game.paused;$('#pauseCurtain').classList.toggle('hidden',!game.paused);$('#pauseBtn').textContent=game.paused?'▶ RIPRENDI':'Ⅱ PAUSA';if(!game.paused){lastFrame=0;canvas.focus()}}
$('#soundBtn')?.addEventListener('click',()=>{soundOn=!soundOn;$('#soundBtn').textContent=soundOn?'♫ AUDIO':'♪ AUDIO OFF';if(soundOn)beep(540,.08)});

function beep(freq=520,duration=.11,type='sine',volume=.035){if(!soundOn)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(volume,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration)}catch{}}
function gamepadInput(team){
  const pads=navigator.getGamepads?.()||[],pad=pads[team];if(!pad)return null;
  const dz=v=>Math.abs(v)>.2?v:0;
  return{x:dz(pad.axes[0]||0),y:dz(pad.axes[1]||0),pass:!!pad.buttons[0]?.pressed,shoot:!!pad.buttons[2]?.pressed,tackle:!!pad.buttons[1]?.pressed,switch:!!pad.buttons[3]?.pressed,sprint:!!(pad.buttons[7]?.pressed||pad.buttons[5]?.pressed)};
}
function readInput(team){
  const gp=gamepadInput(team);let x=0,y=0,shoot=false,pass=false,tackle=false,change=false,sprint=false;
  if(team===0){x=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);y=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);shoot=!!keys[' '];pass=!!keys.e;tackle=!!keys.x;change=!!keys.q;sprint=!!keys.shift}
  else{x=(keys.l?1:0)-(keys.j?1:0);y=(keys.k?1:0)-(keys.i?1:0);shoot=!!keys.u;pass=!!keys.o;tackle=!!keys.h;change=!!keys.p;sprint=!!keys.n}
  if(gp){if(Math.abs(gp.x)>.01)x=gp.x;if(Math.abs(gp.y)>.01)y=gp.y;shoot=gp.shoot;pass=gp.pass;tackle=gp.tackle;change=gp.switch;sprint=gp.sprint}
  return{x,y,shoot,pass,tackle,change,sprint};
}
function pressed(team,name,value){const old=game.prev[team][name]||false;game.prev[team][name]=value;return value&&!old}
function aiInput(p){const team=p.team,ball=game.ball,owner=ball.owner===null?null:game.players[ball.owner],dir=team===0?game.attackDir:-game.attackDir;let x=0,y=0,shoot=false,pass=false,tackle=false;
  const opponentHas=owner&&owner.team!==team,teammateHas=owner&&owner.team===team;
  const chaser=game.players.filter(q=>q.team===team&&q.role!=='GK').sort((a,b)=>Math.hypot((owner?.x??ball.x)-a.x,(owner?.y??ball.y)-a.y)-Math.hypot((owner?.x??ball.x)-b.x,(owner?.y??ball.y)-b.y))[0];
  let tx,ty;
  if(p.role==='GK'){tx=keeperX(team);ty=Math.max(222,Math.min(318,owner?.y??ball.y));if(opponentHas&&Math.abs((owner?.x??ball.x)-tx)<180)ty=Math.max(210,Math.min(330,owner.y))}
  else if(!owner||opponentHas){if(p===chaser){tx=owner?.x??ball.x;ty=owner?.y??ball.y;if(opponentHas&&Math.hypot(tx-p.x,ty-p.y)<42&&p.actionCd<=0){tackle=true;p.actionCd=.65}}else{tx=p.baseX-dir*Math.max(0,90-Math.abs((owner?.x??ball.x)-p.x)*.13);ty=p.baseY+(ball.y-H/2)*.12}}
  else{tx=p.baseX+dir*Math.max(0,(owner.x-W/2)*.13);ty=p.baseY+(ball.y-H/2)*.18;if(p.role==='FW'){tx+=dir*38;ty+=Math.sign(ball.y-H/2)*20}}
  const dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy);if(d>8){x=dx/d;y=dy/d}
  if(owner===p){p.decisionCd-=1/60;const goalX=dir>0?W-20:20,goalDistance=Math.abs(goalX-p.x),goalY=H/2,range=game.difficulty==='easy'?245:game.difficulty==='hard'?395:320;
    if(goalDistance<range&&p.decisionCd<=0){shoot=true;p.decisionCd=game.difficulty==='hard'?.75:1.15+Math.random()*.7}
    else if(p.decisionCd<=0&&goalDistance<560&&Math.random()<(game.difficulty==='easy'?.1:.2)){pass=true;p.decisionCd=1.3}
    else if(p.decisionCd<=0)p.decisionCd=.35;
    if(Math.abs(p.y-goalY)>55)y+=(goalY-p.y)/Math.max(100,Math.abs(goalY-p.y))*.38;
  }
  return{x,y,shoot,pass,tackle,change:false,sprint:false};
}
function canControl(team,index){return team===0||mode==='local'}
function changePlayer(team){const list=game.players.map((p,i)=>({p,i})).filter(v=>v.p.team===team&&v.p.role!=='GK');const target=game.ball.owner!==null&&game.players[game.ball.owner].team===team?game.players[game.ball.owner]:game.ball;list.sort((a,b)=>Math.hypot(a.p.x-target.x,a.p.y-target.y)-Math.hypot(b.p.x-target.x,b.p.y-target.y));const current=game.controlled[team];const next=list.find(v=>v.i!==current);if(next)game.controlled[team]=next.i}
function movePlayer(p,inp,dt){
  const human=canControl(p.team)&&game.controlled[p.team]===game.players.indexOf(p),scale=human?1:game.difficulty==='easy'?.92:game.difficulty==='hard'?1.12:1,boosting=inp.sprint,speed=(p.role==='GK'?120:boosting?218:158)*scale,accel=(p.role==='GK'?640:820)*scale;
  p.vx+=(inp.x||0)*accel*dt;p.vy+=(inp.y||0)*accel*dt;
  const v=Math.hypot(p.vx,p.vy);if(v>speed){p.vx=p.vx/v*speed;p.vy=p.vy/v*speed}
  p.x+=p.vx*dt;p.y+=p.vy*dt;const damp=Math.pow(.84,dt*60);p.vx*=damp;p.vy*=damp;p.anim+=dt*(v>.2?12:3);
  p.x=Math.max(FIELD.l+12,Math.min(FIELD.r-12,p.x));p.y=Math.max(FIELD.t+15,Math.min(FIELD.b-15,p.y));
  if(p.role==='GK'){const goalX=keeperX(p.team);p.x=Math.max(goalX-38,Math.min(goalX+38,p.x));p.y=Math.max(202,Math.min(338,p.y));if(Math.abs(p.x-goalX)>22)p.x+=(goalX-p.x)*.08}
}
function shoot(p,aimY=0){if(game.ball.owner===null||game.players[game.ball.owner]!==p)return;const dir=(p.team===0?game.attackDir:-game.attackDir),goalY=H/2;let vy=(aimY||0)*230+(goalY-p.y)*.45;vy=Math.max(-260,Math.min(260,vy));game.ball.owner=null;game.ball.x=p.x+dir*22;game.ball.y=p.y;game.ball.vx=dir*(600+Math.random()*80);game.ball.vy=vy;game.stats.shots[p.team]++;p.actionCd=.42;p.vx-=dir*55;beep(210,.08,'triangle',.022)}
function pass(p){if(game.ball.owner===null||game.players[game.ball.owner]!==p)return;const dir=p.team===0?game.attackDir:-game.attackDir;const mates=game.players.filter(q=>q.team===p.team&&q!==p&&q.role!=='GK');mates.sort((a,b)=>{const sa=(a.x-p.x)*dir-Math.abs(a.y-p.y)*.55-Math.hypot(a.x-p.x,a.y-p.y)*.12;const sb=(b.x-p.x)*dir-Math.abs(b.y-p.y)*.55-Math.hypot(b.x-p.x,b.y-p.y)*.12;return sb-sa});const target=mates[0];if(!target)return;const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)||1;game.ball.owner=null;game.ball.x=p.x+dir*18;game.ball.y=p.y;game.ball.vx=dx/d*Math.min(540,370+d*.25);game.ball.vy=dy/d*Math.min(540,370+d*.25);game.stats.passes[p.team]++;p.actionCd=.3;beep(380,.06,'sine',.018)}
function tackle(p,aimX,aimY){const enemy=game.players.filter(q=>q.team!==p.team&&q.role!=='GK').sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];if(!enemy||Math.hypot(enemy.x-p.x,enemy.y-p.y)>62)return;p.vx+=(enemy.x-p.x)*2.1;p.vy+=(enemy.y-p.y)*2.1;if(game.ball.owner!==null&&game.players[game.ball.owner]===enemy){game.ball.owner=game.players.indexOf(p);game.stats.tackles[p.team]++;beep(145,.1,'square',.025)}p.actionCd=.75}
function carryBall(owner,dt){const p=game.players[owner],teamDir=(p.team===0?game.attackDir:-game.attackDir);let fx=p.vx,fy=p.vy;const speed=Math.hypot(fx,fy);if(speed<18){fx=teamDir*80;fy=0}else{fx=fx/speed;fy=fy/speed}game.ball.x=p.x+fx*19;game.ball.y=p.y+fy*19;game.ball.vx=p.vx*.12;game.ball.vy=p.vy*.12;
  for(let i=0;i<game.players.length;i++){const q=game.players[i];if(q.team===p.team||q.role==='GK')continue;if(Math.hypot(q.x-p.x,q.y-p.y)<21&&q.actionCd<=0){const defHuman=canControl(q.team,game.controlled[q.team]);if(!defHuman){if(Math.random()<.38){game.ball.owner=i;game.stats.tackles[q.team]++;p.vx*=.25;beep(160,.07,'square',.02)}}else if(readInput(q.team).tackle){game.ball.owner=i;game.stats.tackles[q.team]++;beep(150,.08,'square',.025)}q.actionCd=.7}}
}
function looseBall(dt){const b=game.ball;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vx*=Math.pow(.993,dt*60);b.vy*=Math.pow(.993,dt*60);
  if(b.y<FIELD.t+5||b.y>FIELD.b-5){b.y=Math.max(FIELD.t+5,Math.min(FIELD.b-5,b.y));b.vy*=-.72;game.toast='RIMESSA LATERALE';game.toastTime=.6}
  for(const keeper of game.players.filter(p=>p.role==='GK')){const defendingLeft=keeperX(keeper.team)<W/2;if((defendingLeft&&b.vx<0||!defendingLeft&&b.vx>0)&&Math.abs(b.x-keeper.x)<20&&Math.abs(b.y-keeper.y)<23){b.vx=defendingLeft?Math.abs(b.vx)*.76:-Math.abs(b.vx)*.76;b.vy+=(b.y-keeper.y)*4;b.x+=defendingLeft?8:-8;game.toast='GRANDE PARATA';game.toastTime=.8;beep(260,.09,'triangle',.022)}}
  if(b.x<FIELD.l){if(b.y>GOAL.top&&b.y<GOAL.bottom){scoreGoal(game.attackDir>0?1:0);return}else{b.x=FIELD.l;b.vx=Math.abs(b.vx)*.68;game.toast='PALLA SUL FONDO';game.toastTime=.75}}
  if(b.x>FIELD.r){if(b.y>GOAL.top&&b.y<GOAL.bottom){scoreGoal(game.attackDir>0?0:1);return}else{b.x=FIELD.r;b.vx=-Math.abs(b.vx)*.68;game.toast='PALLA SUL FONDO';game.toastTime=.75}}
  if(b.owner===null){let best=-1,dist=26;for(let i=0;i<game.players.length;i++){const p=game.players[i],d=Math.hypot(p.x-b.x,p.y-b.y);if(d<dist){best=i;dist=d}}if(best>=0){b.owner=best;b.vx=b.vy=0}}
}
function saveHistory(){if(game.phase!=='match')return;const t=game.elapsed;if(t-game.lastHistory<.045)return;game.lastHistory=t;game.history.push({t,ball:{...game.ball},players:game.players.map(p=>({x:p.x,y:p.y,vx:p.vx,vy:p.vy,anim:p.anim}))});while(game.history.length&&t-game.history[0].t>3.1)game.history.shift()}
function scoreGoal(team){if(game.phase!=='match')return;game.scores[team]++;$(team===0?'#homeScore':'#awayScore').textContent=game.scores[team];const scorer=teams[team===0?home:away].name;$('#goalText').textContent=scorer+' · RETE INCREDIBILE';$('#replayTitle').textContent='REPLAY · '+scorer;$('#goalBanner').classList.remove('hidden');setTimeout(()=>$('#goalBanner').classList.add('hidden'),1250);game.phase='replay';game.replayFrames=game.history.filter(f=>game.elapsed-f.t<2.1);if(game.replayFrames.length<5)game.replayFrames=game.history.slice(-45);game.replayIndex=0;game.replayTime=0;$('#replayPanel').classList.remove('hidden');game.toast='GOOOAL!';beep(740,.2,'sine',.05);setTimeout(()=>beep(940,.32,'sine',.045),130)}
function finishReplay(){if(!game||game.phase!=='replay')return;$('#replayPanel').classList.add('hidden');game.phase='countdown';game.phaseTime=.9;kickoff(game.scores[0]===game.scores[1]?1:game.scores[0]>game.scores[1]?1:0)}
function beginSecondHalf(){game.half=2;game.attackDir*=-1;game.players.forEach(p=>{p.x=W-p.x;p.baseX=W-p.baseX;p.vx=-p.vx});game.ball={x:W/2,y:H/2,vx:0,vy:0,owner:null};$('#halfLabel').textContent='2° TEMPO';$('#breakBanner').classList.remove('hidden');$('#breakTitle').textContent='SI CAMBIA CAMPO';$('#breakSubtitle').textContent='IL SECONDO TEMPO STA PER INIZIARE';game.phase='halftime';game.phaseTime=1.8;beep(420,.12);}
function endMatch(){game.phase='fulltime';$('#halfLabel').textContent='FINE';$('#statusText').textContent='FISCHIO FINALE';const a=game.scores[0],b=game.scores[1];$('#resultTitle').textContent=a>b?'VITTORIA!':a<b?'PARTITA PERSA':'PAREGGIO';$('#resultScore').textContent=`${teams[home].name.toUpperCase()} ${a} — ${b} ${teams[away].name.toUpperCase()}`;$('#resultStats').innerHTML=`<span>⚽ TIRI ${game.stats.shots[0]} — ${game.stats.shots[1]}</span><span>↗ PASSAGGI ${game.stats.passes[0]} — ${game.stats.passes[1]}</span><span>◉ RECUPERI ${game.stats.tackles[0]} — ${game.stats.tackles[1]}</span>`;$('#fulltime').classList.remove('hidden');beep(390,.36,'triangle',.04)}
function update(dt){
  if(!game||game.paused)return;
  if(game.phase==='fulltime')return;
  if(game.phase==='replay'){game.replayTime+=dt;game.replayIndex=Math.min(game.replayFrames.length-1,Math.floor(game.replayTime*18));if(game.replayTime>2.65)finishReplay();return}
  if(game.phase==='countdown'||game.phase==='halftime'){game.phaseTime-=dt;if(game.phaseTime<=0){$('#breakBanner').classList.add('hidden');if(game.phase==='halftime'){kickoff(0)}else{game.phase='match';game.phaseTime=0}}return}
  const halfDuration=game.duration/2;game.elapsed+=dt;if(game.elapsed>=game.duration){game.elapsed=game.duration;endMatch();return}if(game.half===1&&game.elapsed>=halfDuration){beginSecondHalf();return}
  game.stats.possession[game.ball.owner===null?0:game.players[game.ball.owner].team]+=dt;
  if(game.toastTime>0)game.toastTime-=dt;
  const currentOwner=game.ball.owner===null?null:game.players[game.ball.owner];
  const teamInputs=[readInput(0),mode==='local'?readInput(1):null];
  for(let team=0;team<2;team++)if(teamInputs[team]&&pressed(team,'change',teamInputs[team].change))changePlayer(team);
  for(let i=0;i<game.players.length;i++){
    const p=game.players[i];p.actionCd=Math.max(0,p.actionCd-dt);const human=canControl(p.team,i)&&game.controlled[p.team]===i;
    let inp=human?teamInputs[p.team]:aiInput(p);
    if(p.role==='GK'&&game.ball.owner!==null&&game.players[game.ball.owner].team!==p.team){inp=aiInput(p)}
    if(human){if(pressed(p.team,'pass',inp.pass))pass(p);if(pressed(p.team,'shoot',inp.shoot)){if(game.ball.owner===i)shoot(p,inp.y)}if(pressed(p.team,'tackle',inp.tackle))tackle(p,inp.x,inp.y)}
    else if(currentOwner===p&&p.actionCd<=0){if(inp.pass&&game.ball.owner===i)pass(p);else if(inp.shoot&&game.ball.owner===i)shoot(p,0)}
    movePlayer(p,inp,dt);
  }
  if(game.ball.owner!==null)carryBall(game.ball.owner,dt);else looseBall(dt);
  if(game.phase==='match')saveHistory();
}

function drawPitch(){
  ctx.fillStyle='#10231d';ctx.fillRect(0,0,W,H);
  for(let x=0;x<W;x+=24){ctx.fillStyle=x%48===0?'#247944':'#2b854a';ctx.fillRect(x,38,24,464)}
  ctx.fillStyle='#ffffff0b';for(let i=0;i<150;i++){const x=(i*67)%W,y=i%2?7:520;ctx.beginPath();ctx.arc(x,y,1.3+(i%3)*.35,0,Math.PI*2);ctx.fill()}
  ctx.fillStyle='#dadfcf';ctx.fillRect(0,38,W,5);ctx.fillRect(0,497,W,5);
  ctx.strokeStyle='#e7f2dd';ctx.lineWidth=2.2;ctx.strokeRect(FIELD.l,FIELD.t,FIELD.r-FIELD.l,FIELD.b-FIELD.t);ctx.beginPath();ctx.moveTo(W/2,FIELD.t);ctx.lineTo(W/2,FIELD.b);ctx.stroke();ctx.beginPath();ctx.arc(W/2,H/2,66,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#f0f3e8';ctx.beginPath();ctx.arc(W/2,H/2,3,0,Math.PI*2);ctx.fill();
  ctx.strokeRect(FIELD.l,164,128,212);ctx.strokeRect(FIELD.r-128,164,128,212);ctx.strokeRect(FIELD.l,212,53,116);ctx.strokeRect(FIELD.r-53,212,53,116);ctx.beginPath();ctx.arc(FIELD.l+128,H/2,2.7,0,Math.PI*2);ctx.arc(FIELD.r-128,H/2,2.7,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d9e7d4';ctx.beginPath();ctx.arc(FIELD.l+128,H/2,45,-.88,.88);ctx.stroke();ctx.beginPath();ctx.arc(FIELD.r-128,H/2,45,Math.PI-.88,Math.PI+.88);ctx.stroke();
  ctx.fillStyle='#f0f2e8';ctx.fillRect(9,GOAL.top,FIELD.l-9,GOAL.bottom-GOAL.top);ctx.fillRect(FIELD.r,GOAL.top,W-9-FIELD.r,GOAL.bottom-GOAL.top);ctx.strokeStyle='#c1d0c0';ctx.lineWidth=1;for(let y=GOAL.top+8;y<GOAL.bottom;y+=12){ctx.beginPath();ctx.moveTo(10,y);ctx.lineTo(FIELD.l,y);ctx.moveTo(FIELD.r,y);ctx.lineTo(W-10,y);ctx.stroke()}for(let x=14;x<FIELD.l;x+=7){ctx.beginPath();ctx.moveTo(x,GOAL.top);ctx.lineTo(x,GOAL.bottom);ctx.moveTo(W-x,GOAL.top);ctx.lineTo(W-x,GOAL.bottom);ctx.stroke()}
}
function drawPlayer(p,i,frame,clock){
  const x=frame?.players[i]?.x??p.x,y=frame?.players[i]?.y??p.y,anim=frame?.players[i]?.anim??p.anim,selected=game.controlled[p.team]===i&&canControl(p.team,i);
  ctx.save();ctx.translate(x,y);ctx.fillStyle='#04130b55';ctx.beginPath();ctx.ellipse(2,12,15,7,0,0,Math.PI*2);ctx.fill();
  const moving=Math.hypot(p.vx,p.vy)>12,leg=Math.sin(anim)*4*(moving?1:.16);ctx.strokeStyle='#152520';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-4,7);ctx.lineTo(-5+leg,13);ctx.moveTo(4,7);ctx.lineTo(5-leg,13);ctx.stroke();
  ctx.fillStyle=p.kit;ctx.beginPath();ctx.ellipse(0,-1,12,14,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=selected?'#d9ff49':'#ffffff';ctx.lineWidth=selected?3:1.5;ctx.stroke();ctx.fillStyle=p.trim;ctx.fillRect(-2,-12,4,19);ctx.fillStyle='#f0c5a5';ctx.beginPath();ctx.arc(0,-14,7,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=p.team===0?'#fff':'#10202a';ctx.font='bold 8px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(p.number),0,1);
  if(selected){ctx.fillStyle='#d9ff49';ctx.beginPath();ctx.moveTo(0,-31);ctx.lineTo(-7,-41);ctx.lineTo(7,-41);ctx.closePath();ctx.fill()}
  if(game.ball.owner===i){ctx.strokeStyle='#ffffffb0';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,21+Math.sin(clock*8)*1.5,0,Math.PI*2);ctx.stroke()}
  ctx.restore();
}
function drawBall(ball,clock){ctx.save();ctx.shadowColor='#17221c';ctx.shadowBlur=6;ctx.fillStyle='#07130c55';ctx.beginPath();ctx.ellipse(ball.x+3,ball.y+7,9,5,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#fbfaf3';ctx.beginPath();ctx.arc(ball.x,ball.y,7.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#18221e';ctx.lineWidth=1.2;ctx.stroke();ctx.fillStyle='#17221e';for(let i=0;i<5;i++){const a=i*Math.PI*2/5+clock*2;ctx.beginPath();ctx.arc(ball.x+Math.cos(a)*3.2,ball.y+Math.sin(a)*3.2,1.2,0,Math.PI*2);ctx.fill()}ctx.restore()}
function drawScene(frame=null){
  drawPitch();const clock=frame?.t??game.elapsed;
  game.players.forEach((p,i)=>{if(p.role==='GK'||Math.hypot(p.vx,p.vy)>30){}drawPlayer(p,i,frame,clock)});
  drawBall(frame?.ball??game.ball,clock);
  if(game.toastTime>0&&game.phase==='match'){ctx.fillStyle='#fff';ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.fillText(game.toast,W/2,66)}
  const matchMinutes=Math.floor(game.elapsed/game.duration*90),seconds=Math.floor((game.elapsed/game.duration*90-matchMinutes)*60);$('#minute').textContent=String(matchMinutes).padStart(2,'0')+':'+String(seconds).padStart(2,'0');
}
function loop(ts){if(!game)return;const dt=Math.min(.034,(ts-lastFrame)/1000||.016);lastFrame=ts;update(dt);let frame=null;if(game?.phase==='replay'&&game.replayFrames.length)frame=game.replayFrames[game.replayIndex];drawScene(frame);if(game)requestAnimationFrame(loop)}
