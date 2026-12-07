import * as THREE from 'three';

const TEAMS=[
  {name:'Inter',badge:'◼',main:0x0751a4,trim:0x83dcff,xi:[49,25,6,30,99,23,8,7,32,9,10]},
  {name:'Milan',badge:'◆',main:0xb51d2a,trim:0x171717,xi:[16,23,5,31,22,80,30,13,12,11,9]},
  {name:'Juventus',badge:'★',main:0x191c20,trim:0xf2f2ed,xi:[25,15,3,26,22,8,29,2,7,17,27]},
  {name:'Roma',badge:'●',main:0x8b1e33,trim:0xf0b52d,xi:[99,3,26,23,43,15,4,20,86,21,9]},
  {name:'Napoli',badge:'✦',main:0x128ec4,trim:0xf4f6ed,xi:[32,22,31,13,37,99,6,8,21,19,70]},
  {name:'Lazio',badge:'✚',main:0x78b7df,trim:0xf6f7ed,xi:[35,15,5,25,23,16,21,7,11,14,10]},
  {name:'Atalanta',badge:'▲',main:0x173374,trim:0xd8ebff,xi:[57,16,42,31,77,19,8,99,17,59,90]},
  {name:'Fiorentina',badge:'✿',main:0x672c91,trim:0xf6f4f0,xi:[43,20,3,6,17,27,44,30,28,25,32]},
  {name:'Bologna',badge:'◉',main:0xb31d35,trim:0x15294d,xi:[1,23,3,16,36,4,19,20,28,21,7]},
  {name:'Monza',badge:'◇',main:0xd82035,trim:0xf4f4f1,xi:[20,19,7,3,4,60,21,32,9,47,46]},
  {name:'Como',badge:'◆',main:0x1767ad,trim:0xf4f4f1,xi:[1,27,3,21,4,99,7,5,9,10,8]},
  {name:'Cagliari',badge:'◈',main:0x9e152d,trim:0x132d55,xi:[1,2,14,15,33,8,6,4,39,70,31]},
  {name:'Lecce',badge:'◉',main:0xc0182c,trim:0xf0d744,xi:[30,2,5,4,25,10,29,79,99,69,11]},
  {name:'Parma',badge:'◇',main:0x173c88,trim:0xe9c842,xi:[30,15,37,3,8,80,16,10,14,23,19]},
  {name:'Torino',badge:'◆',main:0x751d32,trim:0xf4f0e8,xi:[20,23,44,15,29,10,8,22,66,19,18]},
  {name:'Venezia',badge:'◈',main:0x152d2b,trim:0xe69238,xi:[1,25,2,15,18,71,19,6,5,10,45]},
  {name:'Udinese',badge:'◉',main:0x242b3d,trim:0xf3f3ec,xi:[40,16,27,28,14,4,8,6,11,32,10]},
  {name:'Sassuolo',badge:'◆',main:0x176b43,trim:0x111b1b,xi:[49,6,21,15,3,42,18,50,10,94,45]},
  {name:'Genoa',badge:'◈',main:0x9e1836,trim:0x172b52,xi:[1,3,27,22,77,25,32,2,92,10,18]},
  {name:'Frosinone',badge:'◉',main:0x174a98,trim:0xf0c941,xi:[22,20,2,30,79,73,14,7,10,24,89]}
];
const FIELD={halfLength:52,halfWidth:34,goalHalfWidth:4.5,goalHeight:2.7};
const GOAL_DEPTH=3.6,PLAYER_RADIUS=.55,BALL_RADIUS=.36,GOAL_POST_RADIUS=.14;
const $=s=>document.querySelector(s);
let mode='ai',home=0,away=1,keys=Object.create(null),state=null,scene,camera,renderer,world,playersRoot,ballRoot,ballMesh,ballShadow,clockLast=0,resizeObserver,audio,soundOn=true;

function renderPicker(selector,selected,setter){
  const root=$(selector);
  root.innerHTML=TEAMS.map((t,i)=>`<button class="team-btn ${i===selected?'active':''}" data-i="${i}" title="${t.name}"><span class="team-dot" style="background:#${t.main.toString(16).padStart(6,'0')}"></span>${t.name}</button>`).join('');
  root.onclick=e=>{const b=e.target.closest('button');if(!b)return;setter(Number(b.dataset.i));renderPicker(selector,selector==='#teamPicker'?home:away,setter)};
}
renderPicker('#teamPicker',home,n=>home=n);renderPicker('#opponentPicker',away,n=>away=n);
document.querySelectorAll('.mode').forEach(button=>button.addEventListener('click',()=>{mode=button.dataset.mode;document.querySelectorAll('.mode').forEach(b=>b.classList.toggle('active',b===button))}));

function setPadStatus(text,ok=false){const el=$('#padStatus');el.textContent='· '+text;el.style.color=ok?'#148c43':''}
window.addEventListener('gamepadconnected',e=>setPadStatus(`${e.gamepad.id.slice(0,20)} COLLEGATO`,true));
window.addEventListener('gamepaddisconnected',()=>setPadStatus('COLLEGA UN CONTROLLER'));
if(navigator.getGamepads?.().some(Boolean))setPadStatus('CONTROLLER COLLEGATO',true);
document.addEventListener('keydown',e=>{const key=e.key.toLowerCase();keys[key]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();if(key==='escape'&&state)togglePause()});
document.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.querySelectorAll('.touch-controls [data-key]').forEach(button=>{
  const key=button.dataset.key;
  button.addEventListener('pointerdown',e=>{e.preventDefault();keys[key]=true;button.setPointerCapture?.(e.pointerId)});
  const release=e=>{e.preventDefault();keys[key]=false};button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
});

function makeRenderer(){
  const host=$('#pitch3d');
  try{
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
    renderer.domElement.setAttribute('aria-label','Partita di calcio 3D');host.replaceChildren(renderer.domElement);
    scene=new THREE.Scene();scene.background=new THREE.Color(0x87c9e8);scene.fog=new THREE.Fog(0x87c9e8,145,300);
    camera=new THREE.PerspectiveCamera(46,1,.1,400);camera.position.set(0,54,76);camera.lookAt(0,0,0);
    const hemi=new THREE.HemisphereLight(0xdff4ff,0x59604a,2.0);scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xfff1d2,3.0);sun.position.set(-35,70,42);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-80;sun.shadow.camera.right=80;sun.shadow.camera.top=75;sun.shadow.camera.bottom=-75;sun.shadow.bias=-.0002;scene.add(sun);
    createStadium();createPitch();createGoals();
    playersRoot=new THREE.Group();scene.add(playersRoot);
    ballRoot=new THREE.Group();scene.add(ballRoot);createBallModel();
    resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);resize();
    return true;
  }catch(error){
    host.innerHTML='<div class="webgl-error"><b>Il browser non ha avviato la grafica 3D.</b><br>Apri il gioco in Chrome, Edge o Firefox con WebGL attivo.</div>';
    console.error('Avvio WebGL non riuscito',error);return false;
  }
}
function resize(){if(!renderer||!camera)return;const host=$('#pitch3d'),w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
function mat(color,roughness=.86){return new THREE.MeshStandardMaterial({color,roughness,flatShading:true})}
function addBox(parent,x,y,z,sx,sy,sz,material){const mesh=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);mesh.position.set(x,y,z);mesh.castShadow=sy>1;mesh.receiveShadow=true;parent.add(mesh);return mesh}
function addLine(parent,x,y,z,sx,sz,material){return addBox(parent,x,y,z,sx,.055,sz,material)}

function createStadium(){
  const stands=mat(0x26373e),roof=mat(0x17262c),bodyGeo=new THREE.CylinderGeometry(.2,.25,.68,6),headGeo=new THREE.SphereGeometry(.19,7,6),seatMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});
  const palette=[0xe8ece8,0x1977a8,0xd6313d,0xe6b845,0x263a7e,0x304c35,0xd9d3c7];
  const crowd=(count,positionFor)=>{
    const bodies=new THREE.InstancedMesh(bodyGeo,seatMat,count),heads=new THREE.InstancedMesh(headGeo,seatMat,count),dummy=new THREE.Object3D();
    for(let i=0;i<count;i++){
      const {x,y,z,rot=0,scale=.82}=positionFor(i);dummy.position.set(x,y,z);dummy.rotation.set(0,rot,0);dummy.scale.setScalar(scale);dummy.updateMatrix();bodies.setMatrixAt(i,dummy.matrix);
      dummy.position.y+=.49*scale;dummy.scale.setScalar(scale*.86);dummy.updateMatrix();heads.setMatrixAt(i,dummy.matrix);
      const color=new THREE.Color(palette[(i*13+Math.floor(i/7)*3)%palette.length]);bodies.setColorAt(i,color);heads.setColorAt(i,color);
    }
    bodies.castShadow=false;heads.castShadow=false;scene.add(bodies,heads);
  };
  for(const sign of [-1,1]){
    for(let row=0;row<8;row++)addBox(scene,0,3.12+row*.36,sign*(39.5+row*1.22),114,.24,1.18,stands);
    addBox(scene,0,5.1,sign*49.1,114,6,.8,stands);addBox(scene,0,8.2,sign*49,116,1.1,10,roof);
    crowd(8*53,i=>{const row=Math.floor(i/53),j=i%53;return{x:-51+j*1.95,y:3.65+row*.37,z:sign*(39.5+row*1.22),rot:(j%3-1)*.06,scale:.94+((i+row)%3)*.05}});
    addBox(scene,sign*61,2.5,0,10,6,79,stands);
    crowd(7*29,i=>{const row=Math.floor(i/29),j=i%29;return{x:sign*(54.5+row*1.12),y:3.35+row*.35,z:-33+j*2.35,rot:sign*.12,scale:.94}});
  }
  const boardMat=mat(0xd3ff42,.6);
  for(let x=-46;x<=46;x+=23){addBox(scene,x,.65,-36.4,18,.9,.42,boardMat);addBox(scene,x,.65,36.4,18,.9,.42,boardMat)}
  const floodMat=new THREE.MeshStandardMaterial({color:0xfff4ce,emissive:0xffdfa0,emissiveIntensity:2});
  for(const x of [-47,47])for(const z of [-38,38]){addBox(scene,x,14,z,2.1,.5,1.5,roof);const lamp=new THREE.Mesh(new THREE.BoxGeometry(1.7,.25,1.1),floodMat);lamp.position.set(x,13.7,z);scene.add(lamp)}
}
function createPitch(){
  const grass=mat(0x2a8b4c),dark=mat(0x247c42),white=mat(0xe4f0d7,.6);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(112,74),grass);ground.rotation.x=-Math.PI/2;ground.position.y=-.09;ground.receiveShadow=true;scene.add(ground);
  for(let i=0;i<8;i++){const stripe=new THREE.Mesh(new THREE.PlaneGeometry(13,68),i%2?dark:grass);stripe.rotation.x=-Math.PI/2;stripe.position.set(-45.5+i*13,.005,0);stripe.receiveShadow=true;scene.add(stripe)}
  const l=FIELD.halfLength,w=FIELD.halfWidth;addLine(scene,0,.06,-w,2*l,0.12,white);addLine(scene,0,.06,w,2*l,.12,white);addLine(scene,-l,.06,0,.12,2*w,white);addLine(scene,l,.06,0,.12,2*w,white);addLine(scene,0,.06,0,.1,2*w,white);
  const circle=new THREE.Mesh(new THREE.RingGeometry(10.85,11.02,48),white);circle.rotation.x=-Math.PI/2;circle.position.y=.07;scene.add(circle);
  const dotGeo=new THREE.CircleGeometry(.21,12);const dotMat=mat(0xe8f2dc);for(const x of [-41,0,41]){const dot=new THREE.Mesh(dotGeo,dotMat);dot.rotation.x=-Math.PI/2;dot.position.set(x,.075,0);scene.add(dot)}
  for(const sign of [-1,1]){
    const penaltyFront=FIELD.halfLength-16.5,penaltyHalfWidth=20.16,sideCenter=(FIELD.halfLength+penaltyFront)/2;
    addLine(scene,sign*sideCenter,.065,-penaltyHalfWidth,16.5,.12,white);addLine(scene,sign*sideCenter,.065,penaltyHalfWidth,16.5,.12,white);addLine(scene,sign*penaltyFront,.065,0,.12,penaltyHalfWidth*2,white);
    const smallFront=FIELD.halfLength-5.5,smallHalfWidth=9.16,smallCenter=(FIELD.halfLength+smallFront)/2;
    addLine(scene,sign*smallCenter,.065,-smallHalfWidth,5.5,.12,white);addLine(scene,sign*smallCenter,.065,smallHalfWidth,5.5,.12,white);addLine(scene,sign*smallFront,.065,0,.12,smallHalfWidth*2,white);
    const penaltySpotX=sign*(FIELD.halfLength-11),radius=9.15,points=[];
    for(let i=0;i<=128;i++){const angle=i/128*Math.PI*2,x=penaltySpotX+Math.cos(angle)*radius,z=Math.sin(angle)*radius;if(sign*(x-sign*penaltyFront)<.001)points.push(new THREE.Vector3(x,.078,z))}
    const arcGeometry=new THREE.BufferGeometry().setFromPoints(points),arc=new THREE.Line(arcGeometry,new THREE.LineBasicMaterial({color:0xe4f0d7}));scene.add(arc);
  }
  for(const x of [-52,52]){const flag=new THREE.Mesh(new THREE.ConeGeometry(.45,1.2,4),mat(0xd6ff42));flag.position.set(x,.8,0);scene.add(flag)}
}
function createGoals(){
  const postMat=mat(0xf6f7ef,.4),netMat=new THREE.LineBasicMaterial({color:0xe6eadf,transparent:true,opacity:.72});
  for(const side of [-1,1]){
    const goal=new THREE.Group();goal.position.x=side*FIELD.halfLength;goal.scale.x=side;scene.add(goal);
    for(const z of [-FIELD.goalHalfWidth,FIELD.goalHalfWidth]){const post=new THREE.Mesh(new THREE.CylinderGeometry(GOAL_POST_RADIUS,GOAL_POST_RADIUS,FIELD.goalHeight,8),postMat);post.position.set(0,FIELD.goalHeight/2,z);post.castShadow=true;goal.add(post)}
    const bar=new THREE.Mesh(new THREE.CylinderGeometry(GOAL_POST_RADIUS,GOAL_POST_RADIUS,FIELD.goalHalfWidth*2,8),postMat);bar.rotation.x=Math.PI/2;bar.position.set(0,FIELD.goalHeight,0);bar.castShadow=true;goal.add(bar);
    const vertices=[],segment=(x1,y1,z1,x2,y2,z2)=>vertices.push(x1,y1,z1,x2,y2,z2),ticks=(min,max,step)=>{const values=[];for(let v=min;v<max;v+=step)values.push(v);values.push(max);return values},zs=ticks(-FIELD.goalHalfWidth,FIELD.goalHalfWidth,.45),ys=ticks(0,FIELD.goalHeight,.45),xs=ticks(0,GOAL_DEPTH,.45);
    for(const z of zs)segment(GOAL_DEPTH,0,z,GOAL_DEPTH,FIELD.goalHeight,z);
    for(const y of ys)segment(GOAL_DEPTH,y,-FIELD.goalHalfWidth,GOAL_DEPTH,y,FIELD.goalHalfWidth);
    for(const edge of [-1,1]){
      for(const y of ys)segment(0,y,edge*FIELD.goalHalfWidth,GOAL_DEPTH,y,edge*FIELD.goalHalfWidth);
      for(const x of xs)segment(x,0,edge*FIELD.goalHalfWidth,x,FIELD.goalHeight,edge*FIELD.goalHalfWidth);
    }
    for(const z of zs)segment(0,FIELD.goalHeight,z,GOAL_DEPTH,FIELD.goalHeight,z);
    for(const x of xs)segment(x,FIELD.goalHeight,-FIELD.goalHalfWidth,x,FIELD.goalHeight,FIELD.goalHalfWidth);
    const netGeometry=new THREE.BufferGeometry();netGeometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));goal.add(new THREE.LineSegments(netGeometry,netMat));
    addLine(scene,side*FIELD.halfLength,.05,-FIELD.goalHalfWidth,.12,FIELD.goalHalfWidth*2,postMat);
  }
}

const formation=[
  ['GK',1,-50.8,0],['DF',2,-39,-23],['DF',4,-42,-8],['DF',5,-42,8],['DF',3,-39,23],
  ['MF',6,-22,-16],['MF',8,-21,0],['MF',10,-22,16],
  ['FW',7,-5,-21],['FW',9,-3,0],['FW',11,-5,21]
];
const shared={torso:new THREE.CylinderGeometry(.38,.45,.82,7,1),shorts:new THREE.CylinderGeometry(.31,.39,.38,7),head:new THREE.SphereGeometry(.23,8,6),arm:new THREE.CylinderGeometry(.11,.135,.62,6),leg:new THREE.CylinderGeometry(.105,.12,.54,6),shoe:new THREE.BoxGeometry(.21,.12,.36),ring:new THREE.RingGeometry(.58,.78,24),arrow:new THREE.ConeGeometry(.23,.48,3)};
function jerseyNumberTexture(number,team){const c=document.createElement('canvas');c.width=128;c.height=128;const g=c.getContext('2d');g.clearRect(0,0,128,128);g.fillStyle=team===0?'#ffffff':'#09141a';g.font=`900 ${number>9?72:96}px Arial`;g.textAlign='center';g.textBaseline='middle';g.fillText(String(number),64,65);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function makePlayer(team,role,number,bx,bz){
  const colors=TEAMS[team===0?home:away],kit=role==='GK'?(team===0?0xf0ba31:0x5be0a4):colors.main,accent=role==='GK'?0x14191c:colors.trim;
  const group=new THREE.Group();group.position.set(team===0?bx:-bx,0,bz);group.rotation.y=team===0?Math.PI/2:-Math.PI/2;playersRoot.add(group);
  const torsoMat=mat(kit),accentMat=mat(accent),skinMat=mat(0xe5b99b),darkMat=mat(0x192126),shortsMat=mat(team===0?0x101b2c:0xf3f0e9);
  const torso=new THREE.Mesh(shared.torso,torsoMat);torso.position.y=1.26;torso.castShadow=true;group.add(torso);
  const shorts=new THREE.Mesh(shared.shorts,shortsMat);shorts.position.y=.68;shorts.castShadow=true;group.add(shorts);
  const head=new THREE.Mesh(shared.head,skinMat);head.position.y=1.91;head.castShadow=true;group.add(head);
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const sleeve=new THREE.Mesh(shared.arm,accentMat);sleeve.position.set(side*.48,1.29,0);sleeve.rotation.z=-side*.19;sleeve.castShadow=true;group.add(sleeve);arms.push(sleeve);
    const leg=new THREE.Mesh(shared.leg,darkMat);leg.position.set(side*.18,.29,0);leg.castShadow=true;group.add(leg);legs.push(leg);
    const shoe=new THREE.Mesh(shared.shoe,mat(0xe6e5d9));shoe.position.set(side*.18,.07,.07);group.add(shoe);
  }
  const numberSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:jerseyNumberTexture(number,team),transparent:true,depthWrite:false,depthTest:false}));numberSprite.scale.set(.36,.36,1);numberSprite.position.set(0,1.38,0);group.add(numberSprite);
  const ring=new THREE.Mesh(shared.ring,new THREE.MeshBasicMaterial({color:0xd9ff49,transparent:true,opacity:.9,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.025;ring.visible=false;group.add(ring);
  const arrow=new THREE.Mesh(shared.arrow,new THREE.MeshBasicMaterial({color:0xd9ff49}));arrow.position.y=2.75;arrow.visible=false;group.add(arrow);
  const stamina=new THREE.Mesh(new THREE.PlaneGeometry(.72,.055),new THREE.MeshBasicMaterial({color:0x06131a,side:THREE.DoubleSide}));stamina.position.set(0,2.54,0);group.add(stamina);
  const staminaFill=new THREE.Mesh(new THREE.PlaneGeometry(.68,.035),new THREE.MeshBasicMaterial({color:0x9cff69,side:THREE.DoubleSide}));staminaFill.position.set(0,2.54,.015);group.add(staminaFill);
  return{team,role,shirtNumber:number,bx:team===0?bx:-bx,bz,group,legs,arms,ring,arrow,staminaFill,vel:new THREE.Vector3(),facing:team===0?Math.PI/2:-Math.PI/2,targetX:team===0?bx:-bx,targetZ:bz,stamina:1,tackleCd:0,tackleUntil:0,kickTime:0,charge:0,saveTimer:0,saveCooldown:0,saveDirection:0,saveHigh:false,runPhase:Math.random()*6,brainCd:.3+Math.random()*.6};
}
function createPlayers(){
  const sharedGeometries=new Set(Object.values(shared));
  for(const child of [...playersRoot.children]){child.traverse(o=>{if(o.geometry&&!sharedGeometries.has(o.geometry))o.geometry.dispose();if(o.material){const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials){m.map?.dispose();m.dispose()}}});playersRoot.remove(child)}
  state.players=[];
  for(let team=0;team<2;team++)formation.forEach(([role,_defaultNumber,x,z],slot)=>{const p=makePlayer(team,role,TEAMS[team===0?home:away].xi[slot]??_defaultNumber,x,z);state.players.push(p)});
  state.controlled=[0,1].map(team=>state.players.findIndex(p=>p.team===team&&p.role==='FW'&&(p.shirtNumber===9||p.shirtNumber===99))>=0?state.players.findIndex(p=>p.team===team&&p.role==='FW'&&(p.shirtNumber===9||p.shirtNumber===99)):state.players.findIndex(p=>p.team===team&&p.role==='FW'));
}
function createBallModel(){
  const white=mat(0xfaf8ef,.48),black=mat(0x14191c,.6);ballMesh=new THREE.Group();
  const sphere=new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS,16,12),white);sphere.castShadow=true;ballMesh.add(sphere);
  const dirs=[[1,1,1],[1,-1,1],[-1,1,1],[-1,-1,1],[1,1,-1],[1,-1,-1],[-1,1,-1],[-1,-1,-1],[0,1.7,.7],[0,-1.7,.7],[1.7,0,-.7],[-1.7,0,-.7]];
  for(const v of dirs){const n=new THREE.Vector3(...v).normalize();const patch=new THREE.Mesh(new THREE.CircleGeometry(.075,5),black);patch.position.copy(n.clone().multiplyScalar(.352));patch.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);ballMesh.add(patch)}
  ballRoot.add(ballMesh);
  ballShadow=new THREE.Mesh(new THREE.CircleGeometry(.62,20),new THREE.MeshBasicMaterial({color:0x07130d,transparent:true,opacity:.24,depthWrite:false}));ballShadow.rotation.x=-Math.PI/2;ballShadow.position.y=.018;ballRoot.add(ballShadow);
}

function dirFor(team){return team===0?state.attackDir:-state.attackDir}
function resetKickoff(team=0){
  state.goalKick=null;state.freeKick=null;state.passGesture.forEach(g=>Object.assign(g,newPassGesture()));$('#goalKickHint').classList.add('hidden');
  for(const p of state.players){p.group.position.set(p.bx,0,p.bz);p.vel.set(0,0,0);p.stamina=1;p.tackleCd=0;p.tackleUntil=0;p.charge=0;p.saveTimer=0;p.saveCooldown=0;p.group.rotation.x=0;p.group.rotation.z=0;p.group.position.y=0}
  let taker=state.players.findIndex(p=>p.team===team&&p.role==='FW'&&p.shirtNumber===9);if(taker<0)taker=state.players.findIndex(p=>p.team===team&&p.role==='FW');const p=state.players[taker],dir=dirFor(team);
  state.charge=[0,0];state.shootWas=[false,false];$('#powerFill').style.width='0%';
  p.group.position.x=-dir*1.2;p.group.position.z=0;state.ball={pos:new THREE.Vector3(0,.37,0),vel:new THREE.Vector3(),owner:taker,spin:new THREE.Vector3(),lastTouch:team};
  state.phase='countdown';state.phaseTime=.9;$('#breakBanner').classList.remove('hidden');$('#breakTitle').textContent='SI RIPARTE';$('#breakSubtitle').textContent='PREPARATI AL CALCIO D\'INIZIO';
}
function startMatch(){
  document.querySelector('.shell').classList.add('playing');$('#menu').classList.add('hidden');$('#fulltime').classList.add('hidden');$('#pauseCurtain').classList.add('hidden');$('#game').classList.remove('hidden');
  $('#homeName').textContent=TEAMS[home].name.toUpperCase();$('#awayName').textContent=TEAMS[away].name.toUpperCase();$('#homeScore').textContent='0';$('#awayScore').textContent='0';$('#statusText').textContent='LIVE · MATCHDAY';
  state={players:[],ball:null,score:[0,0],clock:0,duration:Number($('#duration').value),difficulty:$('#difficulty').value,phase:'match',phaseTime:0,half:1,attackDir:1,paused:false,controlled:[0,11],pressed:[{},{}],shootWas:[false,false],charge:[0,0],passGesture:[newPassGesture(),newPassGesture()],goalKick:null,freeKick:null,history:[],replayFrames:[],replayClock:0,historyClock:0,frameId:0,claimFrame:-1,stats:{shots:[0,0],passes:[0,0],tackles:[0,0],fouls:[0,0]},toast:'',toastClock:0};
  if(!renderer&&!makeRenderer())return;createPlayers();resetKickoff(0);$('#halfLabel').textContent='1° TEMPO';$('#fulltime').classList.add('hidden');$('#powerFill').style.width='0%';clockLast=0;requestAnimationFrame(frame);
}
$('#startBtn').addEventListener('click',startMatch);$('#rematchBtn').addEventListener('click',startMatch);
function returnMenu(){state=null;document.querySelector('.shell').classList.remove('playing');$('#game').classList.add('hidden');$('#fulltime').classList.add('hidden');$('#pauseCurtain').classList.add('hidden');$('#menu').classList.remove('hidden');$('#statusText').textContent='PRONTO AL KICK-OFF'}
$('#menuBtn').addEventListener('click',returnMenu);$('#exitMatchBtn').addEventListener('click',returnMenu);
function togglePause(){if(!state||state.phase==='fulltime')return;state.paused=!state.paused;$('#pauseCurtain').classList.toggle('hidden',!state.paused);$('#pauseBtn').textContent=state.paused?'▶ RIPRENDI':'Ⅱ PAUSA';if(!state.paused){clockLast=0;$('#pitch3d').focus()}}
$('#pauseBtn').addEventListener('click',togglePause);$('#resumeBtn').addEventListener('click',togglePause);$('#skipReplay').addEventListener('click',finishReplay);
$('#soundBtn').addEventListener('click',()=>{soundOn=!soundOn;$('#soundBtn').textContent=soundOn?'♫ AUDIO':'♪ AUDIO OFF';if(soundOn)beep(540,.08)});
function beep(freq=520,duration=.11,type='sine',volume=.03){if(!soundOn)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(volume,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration)}catch{}}

function readInput(team){
  let x=0,z=0,shoot=false,pass=false,through=false,tackle=false,switchPlayer=false,sprint=false,aim=0;
  if(team===0){x=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);z=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);shoot=!!keys[' '];pass=!!keys.e;through=!!keys.r;tackle=!!keys.x;switchPlayer=!!keys.q;sprint=!!keys.shift;aim=z}
  else{x=(keys.l?1:0)-(keys.j?1:0);z=(keys.k?1:0)-(keys.i?1:0);shoot=!!keys.u;pass=!!keys.o;through=!!keys.y;tackle=!!keys.h;switchPlayer=!!keys.p;sprint=!!keys.n;aim=z}
  const pad=navigator.getGamepads?.()[team];if(pad){const dz=v=>Math.abs(v)>.18?v:0,ax=dz(pad.axes[0]||0),az=dz(pad.axes[1]||0),rightZ=dz(pad.axes[3]||0);if(ax||az){x=ax;z=az}if(rightZ)aim=rightZ;pass=!!pad.buttons[0]?.pressed;tackle=!!pad.buttons[1]?.pressed;shoot=!!pad.buttons[2]?.pressed;through=!!pad.buttons[3]?.pressed;switchPlayer=!!pad.buttons[4]?.pressed;sprint=!!(pad.buttons[7]?.pressed||pad.buttons[6]?.pressed)}
  return{x,z,aim,shoot,pass,through,tackle,switchPlayer,sprint};
}
function edge(team,key,value){const prev=!!state.pressed[team][key];state.pressed[team][key]=value;return value&&!prev}
function humanTeam(team){return team===0||mode==='local'}
function selectPlayer(team){
  const list=state.players.map((p,i)=>({p,i})).filter(v=>v.p.team===team&&v.p.role!=='GK');
  const owner=state.ball.owner===null?null:state.players[state.ball.owner];const tx=owner&&owner.team===team?owner.group.position.x:state.ball.pos.x,tz=owner&&owner.team===team?owner.group.position.z:state.ball.pos.z;
  list.sort((a,b)=>Math.hypot(a.p.group.position.x-tx,a.p.group.position.z-tz)-Math.hypot(b.p.group.position.x-tx,b.p.group.position.z-tz));
  const current=state.controlled[team],idx=list.findIndex(v=>v.i===current),next=list[(idx+1)%list.length];if(next)state.controlled[team]=next.i;
}
function closest(team,x,z,excludeKeeper=true){let best=-1,dist=Infinity;for(let i=0;i<state.players.length;i++){const p=state.players[i];if(p.team!==team||(excludeKeeper&&p.role==='GK'))continue;const d=Math.hypot(p.group.position.x-x,p.group.position.z-z);if(d<dist){dist=d;best=i}}return{index:best,distance:dist}}
function aiInput(index){
  const p=state.players[index],team=p.team,owner=state.ball.owner===null?null:state.players[state.ball.owner],pos=p.group.position,ball=state.ball.pos,dir=dirFor(team),target={x:p.bx,z:p.bz};let action={x:0,z:0,aim:0,shoot:false,pass:false,through:false,tackle:false,sprint:false};
  const opponentHas=owner&&owner.team!==team,teammateHas=owner&&owner.team===team;
  const chaser=closest(team,owner?owner.group.position.x:ball.x,owner?owner.group.position.z:ball.z);
  if(p.role==='GK'){
    const line=p.bx;target.x=line;target.z=THREE.MathUtils.clamp((owner?.group.position.z??ball.z)*.78,-5.7,5.7);
    if(opponentHas&&Math.abs(owner.group.position.x-line)<20)target.z=THREE.MathUtils.clamp(owner.group.position.z,-3.3,3.3);
  }else if(!owner||opponentHas){
    if(index===chaser.index){target.x=owner?owner.group.position.x:ball.x;target.z=owner?owner.group.position.z:ball.z;if(opponentHas&&chaser.distance<2.15&&p.tackleCd<=0){action.tackle=true}}
    else{const progress=THREE.MathUtils.clamp(Math.abs((owner?.group.position.x??ball.x)-pos.x)*.18,0,8);target.x=p.bx-dir*progress;target.z=p.bz+(ball.z-p.bz)*.17}
  }else{
    const progress=THREE.MathUtils.clamp((owner.group.position.x*dir+52)*.12,0,9);target.x=p.bx+dir*progress;target.z=p.bz+(owner.group.position.z-p.bz)*.16;
    if(p.role==='FW')target.x+=dir*4.5;
    if(p.role==='MF'&&Math.abs(owner.group.position.x-pos.x)<9)target.z+=Math.sign(p.bz||1)*2.5;
  }
  let dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz);if(d>.3){action.x=dx/d;action.z=dz/d;action.sprint=d>13}
  if(owner===p){p.brainCd-=1/60;const goalX=dir*52,distance=Math.abs(goalX-pos.x),range=state.difficulty==='easy'?18:state.difficulty==='hard'?31:25;
    const goalLane=Math.abs(pos.z)<12;
    if(distance<range&&goalLane&&p.brainCd<=0){action.shoot=true;p.brainCd=state.difficulty==='hard' ? .75 : 1.15+Math.random()*.7}
    else if(p.brainCd<=0&&distance<39&&Math.random()<(state.difficulty==='easy'?.12:.28)){action.pass=true;p.brainCd=1.4}
    else if(p.brainCd<=0)p.brainCd=.4;
    action.x=dir;const near=closest(1-team,pos.x,pos.z);if(near.distance<3.6){action.z=THREE.MathUtils.clamp((pos.z-nearPlayer(1-team,pos.x,pos.z).group.position.z)*.55,-1,1);action.sprint=true}
  }
  return action;
}
function nearPlayer(team,x,z){const c=closest(team,x,z);return state.players[c.index]}

function constrainPlayerPosition(p){
  const pos=p.group.position,r=PLAYER_RADIUS,l=FIELD.halfLength;
  pos.z=THREE.MathUtils.clamp(pos.z,-FIELD.halfWidth+r,FIELD.halfWidth-r);
  pos.x=THREE.MathUtils.clamp(pos.x,-l-GOAL_DEPTH+r,l+GOAL_DEPTH-r);
  for(const side of [-1,1])if(side*pos.x>l-r){
    if(Math.abs(pos.z)<FIELD.goalHalfWidth-r*.75)pos.z=THREE.MathUtils.clamp(pos.z,-FIELD.goalHalfWidth+r,FIELD.goalHalfWidth-r);
    else pos.x=side*(l-r);
  }
}
function resolvePlayerGoalPosts(p){
  const pos=p.group.position,min=PLAYER_RADIUS+GOAL_POST_RADIUS;
  for(const side of [-1,1])for(const postZ of [-FIELD.goalHalfWidth,FIELD.goalHalfWidth]){
    const dx=pos.x-side*FIELD.halfLength,dz=pos.z-postZ,d=Math.hypot(dx,dz);if(d>=min)continue;
    const nx=d>.001?dx/d:-side,nz=d>.001?dz/d:0,overlap=min-d;pos.x+=nx*overlap;pos.z+=nz*overlap;
    const inward=p.vel.x*nx+p.vel.z*nz;if(inward<0){p.vel.x-=inward*nx;p.vel.z-=inward*nz}
  }
  constrainPlayerPosition(p);
}
function movePlayer(p,input,dt,index){
  const pos=p.group.position,dir=dirFor(p.team),human=humanTeam(p.team)&&state.controlled[p.team]===index;
  let ix=input.x,iz=input.z;if(p.role==='GK'&&!human){ix=THREE.MathUtils.clamp((p.targetX-pos.x)*.5,-1,1);iz=THREE.MathUtils.clamp((p.targetZ-pos.z)*.6,-1,1)}
  const staminaFactor=p.stamina<.15?.9:1,top=(p.tackleUntil>0?20:input.sprint&&p.stamina>.03?18.4:13.6)*staminaFactor;
  if(input.sprint&&Math.hypot(ix,iz)>.2)p.stamina=Math.max(0,p.stamina-dt*.095);else p.stamina=Math.min(1,p.stamina+dt*.055);
  p.vel.x+=ix*42*dt;p.vel.z+=iz*42*dt;const v=Math.hypot(p.vel.x,p.vel.z);if(v>top){p.vel.x=p.vel.x/v*top;p.vel.z=p.vel.z/v*top}
  const damping=Math.pow(.91,dt*60);p.vel.x*=damping;p.vel.z*=damping;pos.x+=p.vel.x*dt;pos.z+=p.vel.z*dt;
  constrainPlayerPosition(p);
  if(p.role==='GK'){
    if(human){const ownSide=p.team===0?-state.attackDir:state.attackDir,goalX=ownSide*FIELD.halfLength,boxEdge=goalX-ownSide*16.5,goalInset=goalX-ownSide*PLAYER_RADIUS;pos.x=THREE.MathUtils.clamp(pos.x,Math.min(boxEdge,goalInset),Math.max(boxEdge,goalInset));pos.z=THREE.MathUtils.clamp(pos.z,-20.16+PLAYER_RADIUS,20.16-PLAYER_RADIUS)}
    else{pos.x=THREE.MathUtils.clamp(pos.x,p.bx-2.2,p.bx+2.2);pos.z=THREE.MathUtils.clamp(pos.z,-3.35,3.35)}
  }
  resolvePlayerGoalPosts(p);
  if(Math.hypot(p.vel.x,p.vel.z)>.12)p.facing=Math.atan2(p.vel.x,p.vel.z);
  else if(Math.abs(input.x)>.1||Math.abs(input.z)>.1)p.facing=Math.atan2(input.x,input.z);
  p.saveTimer=Math.max(0,p.saveTimer-dt);p.saveCooldown=Math.max(0,p.saveCooldown-dt);
  const saveBlend=p.role==='GK'&&p.saveTimer>0?Math.sin((1-p.saveTimer/.62)*Math.PI):0;
  p.group.rotation.y=p.facing;p.group.rotation.x=saveBlend*p.saveDirection*1.18;p.group.rotation.z=saveBlend?saveBlend*p.saveDirection*.16:(p.tackleUntil>0?.52:0);p.group.position.y=saveBlend*(p.saveHigh?.62:.18);
  const speedNow=Math.hypot(p.vel.x,p.vel.z);p.runPhase+=dt*(speedNow>.2?15+speedNow*.3:2.5);p.kickTime=Math.max(0,p.kickTime-dt);const swing=Math.sin(p.runPhase)*Math.min(.9,speedNow*.13),kick=p.kickTime>0?Math.sin((p.kickTime/.28)*Math.PI)*1.45:0;
  p.legs[0].rotation.x=swing-kick;p.legs[1].rotation.x=-swing;p.arms[0].rotation.x=-swing*.65;p.arms[1].rotation.x=swing*.65;
  p.arms[0].rotation.z=saveBlend?-saveBlend*p.saveDirection*1.05:0;p.arms[1].rotation.z=saveBlend?saveBlend*p.saveDirection*1.05:0;
  p.staminaFill.scale.x=Math.max(.02,p.stamina);p.staminaFill.position.x=-(1-p.stamina)*.34;
  p.ring.visible=human;p.arrow.visible=human;
}
function shot(p,input,power){
  const b=state.ball;if(b.owner===null||state.players[b.owner]!==p)return;
  const dir=dirFor(p.team),pos=p.group.position,targetZ=THREE.MathUtils.clamp((input.aim||0)*13,-13,13),charge=THREE.MathUtils.clamp(power,.04,1);
  cancelPassGesture(p.team);
  b.owner=null;b.receiver=null;b.lastTouch=p.team;b.pos.set(pos.x+dir*.85,.45,pos.z);b.vel.set(dir*(24+charge*20),.25+charge*10,targetZ*.48+(0-b.pos.z)*.06);b.spin.set(0,0,-dir*(2.5+charge*6));
  if(state.phase==='goalKick'){state.phase='match';state.goalKick=null;$('#statusText').textContent='LIVE · MATCHDAY';$('#statusText').style.color='';$('#goalKickHint').classList.add('hidden')}
  else if(state.phase==='freeKick')finishFreeKick();
  state.stats.shots[p.team]++;p.vel.x-=dir*1.6;p.kickTime=.28;p.tackleCd=Math.max(p.tackleCd,.2);beep(205,.09,'triangle',.025);
}
function newPassGesture(){return{player:-1,held:0,window:0,started:false,waiting:false,committed:false,action:null,input:null}}
function cancelPassGesture(team){const gesture=state?.passGesture?.[team];if(gesture)Object.assign(gesture,newPassGesture())}
function handlePassGesture(p,input,dt){
  const team=p.team,index=state.players.indexOf(p),gesture=state.passGesture[team],wasDown=!!state.pressed[team].pass;
  state.pressed[team].pass=!!input.pass;
  const pressed=input.pass&&!wasDown,released=!input.pass&&wasDown,b=state.ball,receiver=Number.isInteger(b.receiver)?state.players[b.receiver]:null;
  const incomingIndex=b.owner===null&&receiver?.team===team?b.receiver:-1,targetIndex=b.owner===index?index:incomingIndex;
  if(pressed&&targetIndex>=0){
    if(gesture.waiting&&gesture.player===targetIndex&&gesture.window>0){gesture.waiting=false;gesture.action='strong';gesture.input={...input}}
    else Object.assign(gesture,{player:targetIndex,held:0,window:0,started:true,waiting:false,committed:false,action:null,input:{...input}});
  }
  if(gesture.player>=0){
    const target=state.players[gesture.player],targetOwns=target&&b.owner===gesture.player,targetIncoming=target&&b.owner===null&&b.receiver===gesture.player&&target.team===team;
    if(!target||target.team!==team||(!targetOwns&&!targetIncoming)){cancelPassGesture(team);return}
    if(input.pass&&gesture.started){gesture.held+=dt;gesture.input={...input};if(gesture.held>=.22){gesture.started=false;gesture.waiting=false;gesture.action='loft'}}
    if(released&&gesture.started){gesture.started=false;gesture.waiting=true;gesture.window=.27;gesture.input={...input}}
    if(gesture.waiting){gesture.window-=dt;if(gesture.window<=0){gesture.waiting=false;gesture.action='normal'}}
    if(targetOwns&&gesture.action){const action=gesture.action,savedInput=gesture.input||input;pass(target,savedInput,action==='loft',action==='strong');return}
  }
}
function pass(p,input,loft=false,strong=false){
  const b=state.ball;if(b.owner===null||state.players[b.owner]!==p)return;
  const dir=dirFor(p.team),pos=p.group.position,aimX=Math.abs(input.x)>.28?input.x:dir,aimZ=Math.abs(input.z)>.25?input.z:input.aim*.8;
  let target=null,best=-Infinity;
  for(const q of state.players){if(q.team!==p.team||q===p||q.role==='GK')continue;const dx=q.group.position.x-pos.x,dz=q.group.position.z-pos.z,d=Math.hypot(dx,dz),dot=(dx*aimX+dz*aimZ)/(d||1),score=dot*8+(dx*dir)*.11-d*.045;if(score>best){best=score;target=q}}
  const tx=target?target.group.position.x:pos.x+aimX*17,tz=target?target.group.position.z:pos.z+aimZ*8,delta=new THREE.Vector3(tx-pos.x,0,tz-pos.z),len=delta.length();if(!len)return;
  delta.normalize();b.owner=null;b.lastTouch=p.team;b.receiver=target?state.players.indexOf(target):null;b.pos.set(pos.x+delta.x*.9,.4,pos.z+delta.z*.9);const speed=loft?Math.min(27,18+len*.15):strong?Math.min(34,25+len*.2):Math.min(25,16+len*.16);b.vel.set(delta.x*speed,loft?5.8:.48,delta.z*speed);b.spin.set(0,0,loft?3.2:0);
  cancelPassGesture(p.team);
  if(state.phase==='goalKick'){state.phase='match';state.goalKick=null;$('#statusText').textContent='LIVE · MATCHDAY';$('#statusText').style.color='';$('#goalKickHint').classList.add('hidden')}
  else if(state.phase==='freeKick')finishFreeKick();
  state.stats.passes[p.team]++;p.kickTime=.28;p.tackleCd=Math.max(p.tackleCd,.18);beep(loft?450:360,.065,'sine',.02);
}
function carriedBallPoint(p){let fx=p.vel.x,fz=p.vel.z,speed=Math.hypot(fx,fz);if(speed<.35){fx=dirFor(p.team);fz=0}else{fx/=speed;fz/=speed}return{x:p.group.position.x+fx*.86,z:p.group.position.z+fz*.86}}
function tacklePlayer(p,input){
  if(p.tackleCd>0||state.phase!=='match'||state.claimFrame===state.frameId)return;
  const owner=state.ball.owner===null?null:state.players[state.ball.owner];
  if(owner?.team===p.team)return;
  const pos=p.group.position,target=owner?carriedBallPoint(owner):state.ball.pos,toBall=new THREE.Vector3(target.x-pos.x,0,target.z-pos.z),ballDistance=toBall.length();
  const ballDir=ballDistance>.01?toBall.normalize():new THREE.Vector3(Math.sin(p.facing),0,Math.cos(p.facing)),moveLen=Math.hypot(input.x,input.z),moveDir=moveLen>.12?new THREE.Vector3(input.x/moveLen,0,input.z/moveLen):ballDir;
  const forward=ballDir.multiplyScalar(.78).addScaledVector(moveDir,.22).normalize();
  p.tackleApproachSpeed=Math.hypot(p.vel.x,p.vel.z);p.tackleDirX=forward.x;p.tackleDirZ=forward.z;p.tackleCd=.44;p.tackleUntil=.58;p.facing=Math.atan2(forward.x,forward.z);p.group.rotation.y=p.facing;
  const lungeSpeed=humanTeam(p.team)?19.2:17.2;p.vel.set(forward.x*lungeSpeed,0,forward.z*lungeSpeed);
}
function resolveTackleContacts(){
  if(state.phase!=='match'||state.claimFrame===state.frameId)return;
  const b=state.ball,owner=b.owner===null?null:state.players[b.owner];
  for(let i=0;i<state.players.length;i++){
    const p=state.players[i];if(p.tackleUntil<=0||owner?.team===p.team)continue;
    const target=owner&&owner.team!==p.team?owner:null;
    const carried=target?carriedBallPoint(target):null,ballX=carried?carried.x:b.pos.x,ballZ=carried?carried.z:b.pos.z;
    const dx=ballX-p.group.position.x,dz=ballZ-p.group.position.z,ballDistance=Math.hypot(dx,dz),playerDistance=target?Math.hypot(target.group.position.x-p.group.position.x,target.group.position.z-p.group.position.z):Infinity;
    const humanTackler=humanTeam(p.team),ballReach=humanTackler?3.2:2.25,bodyReach=humanTackler?2.35:1.7;
    const tackleX=p.tackleDirX??Math.sin(p.facing),tackleZ=p.tackleDirZ??Math.cos(p.facing),tackleAlignment=(tackleX*dx+tackleZ*dz)/(ballDistance||1);
    if(ballDistance>ballReach||b.pos.y>1.85||tackleAlignment<-.12)continue;
    if(target&&playerDistance<1.08&&ballDistance>1.5){
      const targetFacing=new THREE.Vector3(Math.sin(target.facing),0,Math.cos(target.facing)),toTackler=new THREE.Vector3(p.group.position.x-target.group.position.x,0,p.group.position.z-target.group.position.z).normalize();
      const foulSpeed=humanTeam(p.team)?15.8:16.3;
      if(targetFacing.dot(toTackler)<-.94&&tackleAlignment>.82&&p.tackleApproachSpeed>foulSpeed){awardFoul(p,target);p.tackleUntil=0;state.claimFrame=state.frameId;return}
    }
    if(target&&playerDistance>bodyReach&&ballDistance>1.35)continue;
    const index=i;b.owner=index;b.receiver=null;b.lastTouch=p.team;b.pos.set(ballX,.37,ballZ);b.vel.set(0,0,0);state.passGesture.forEach(g=>Object.assign(g,newPassGesture()));state.stats.tackles[p.team]++;state.claimFrame=state.frameId;p.tackleUntil=0;
    if(target){const pushX=target.group.position.x-p.group.position.x,pushZ=target.group.position.z-p.group.position.z,pushLen=Math.hypot(pushX,pushZ)||1;target.vel.x+=pushX/pushLen*2;target.vel.z+=pushZ/pushLen*2;target.tackleUntil=0}
    if(humanTeam(p.team))state.controlled[p.team]=index;beep(230,.055,'sine',.018);return;
  }
}
function carryBall(dt){
  const index=state.ball.owner;if(index===null)return;const p=state.players[index],pos=p.group.position,dir=dirFor(p.team);let fx=p.vel.x,fz=p.vel.z,speed=Math.hypot(fx,fz);if(speed<.35){fx=dir;fz=0}else{fx/=speed;fz/=speed}
  state.ball.pos.set(pos.x+fx*.86,.37,pos.z+fz*.86);state.ball.vel.set(p.vel.x*.15,0,p.vel.z*.15);
}
function awardFoul(tackler,victim){
  if(state.phase!=='match')return;const attackingTeam=victim.team,dir=dirFor(attackingTeam),raw=state.ball.pos.clone();
  const penalty=Math.sign(raw.x||dir)===dir&&Math.abs(raw.x)>FIELD.halfLength-11.5;
  const spot=penalty?new THREE.Vector3(dir*(FIELD.halfLength-11),.37,0):new THREE.Vector3(THREE.MathUtils.clamp(raw.x,-FIELD.halfLength+2,FIELD.halfLength-2),.37,THREE.MathUtils.clamp(raw.z,-FIELD.halfWidth+2,FIELD.halfWidth-2));
  const taker=closest(attackingTeam,spot.x,spot.z),kicker=state.players[taker.index];if(!kicker)return;
  kicker.group.position.set(spot.x-dir*.95,0,spot.z);kicker.vel.set(0,0,0);kicker.facing=dir>0?Math.PI/2:-Math.PI/2;
  state.controlled[attackingTeam]=taker.index;state.shootWas[attackingTeam]=false;state.charge[attackingTeam]=0;
  state.ball.pos.copy(spot);state.ball.vel.set(0,0,0);state.ball.owner=taker.index;state.ball.receiver=null;state.ball.lastTouch=attackingTeam;
  for(const p of state.players){p.vel.multiplyScalar(.12);p.tackleUntil=0}
  state.passGesture.forEach(g=>Object.assign(g,newPassGesture()));state.pressed[attackingTeam].pass=false;state.pressed[attackingTeam].through=false;state.shootWas[attackingTeam]=false;state.charge[attackingTeam]=0;
  state.stats.fouls[tackler.team]++;state.phase='foul';state.phaseTime=.9;state.freeKick={team:attackingTeam,takerIndex:taker.index,spot:spot.clone(),penalty,elapsed:0};state.toast=penalty?'CALCIO DI RIGORE':'CALCIO DI PUNIZIONE';state.toastClock=.9;
  $('#breakTitle').textContent=penalty?'RIGORE!':'FALLO!';$('#breakSubtitle').textContent='GIOCO FERMO · PREPARA LA BATTUTA';$('#breakBanner').classList.remove('hidden');
  beep(740,.2,'sine',.035);
}
function resolvePlayerContacts(){
  const players=state.players,minDistance=1.02;
  for(let pass=0;pass<2;pass++)for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
    const a=players[i],b=players[j];let dx=b.group.position.x-a.group.position.x,dz=b.group.position.z-a.group.position.z,d=Math.hypot(dx,dz);
    if(d>=minDistance)continue;if(d<.001){dx=((i+j)%2?1:-1)*.01;dz=(i%2?1:-1)*.01;d=Math.hypot(dx,dz)}
    const nx=dx/d,nz=dz/d,push=(minDistance-d)*.52;
    a.group.position.x-=nx*push;a.group.position.z-=nz*push;b.group.position.x+=nx*push;b.group.position.z+=nz*push;
    const closing=(b.vel.x-a.vel.x)*nx+(b.vel.z-a.vel.z)*nz;if(closing<0){const impulse=-closing*.35;a.vel.x-=nx*impulse;a.vel.z-=nz*impulse;b.vel.x+=nx*impulse;b.vel.z+=nz*impulse}
  }
  for(const p of players)resolvePlayerGoalPosts(p);
}
function startGoalKick(team){
  const keeperIndex=state.players.findIndex(p=>p.team===team&&p.role==='GK');if(keeperIndex<0){resetKickoff(team);return}
  const keeper=state.players[keeperIndex],dir=dirFor(team),ownSide=-dir;
  keeper.group.position.set(ownSide*(FIELD.halfLength-3),0,0);keeper.vel.set(0,0,0);keeper.facing=dir>0?Math.PI/2:-Math.PI/2;
  state.controlled[team]=keeperIndex;state.passGesture.forEach(g=>Object.assign(g,newPassGesture()));state.freeKick=null;state.goalKick={team,keeperIndex,elapsed:0};state.phase='goalKick';state.phaseTime=0;
  state.ball={pos:new THREE.Vector3(keeper.group.position.x+dir*.85,.37,0),vel:new THREE.Vector3(),owner:keeperIndex,receiver:null,spin:new THREE.Vector3(),lastTouch:team};
  state.charge[team]=0;state.shootWas[team]=false;keeper.charge=0;$('#powerFill').style.width='0%';
  state.toast='RINVIO DAL FONDO';state.toastClock=2;$('#statusText').textContent='RINVIO DAL FONDO · □ TIRO CARICATO · ✕ PASSAGGIO';$('#statusText').style.color='#d9ff49';
  $('#breakBanner').classList.add('hidden');$('#goalKickHint').classList.remove('hidden');
}
function startCorner(team,side,zSide){
  const x=side*(FIELD.halfLength-.75),z=zSide*(FIELD.halfWidth-.75),receiver=closest(team,x,z),player=state.players[receiver.index];
  if(!player){startGoalKick(1-team);return}
  player.group.position.set(x-side*1.1,0,z-zSide*1.1);player.vel.set(0,0,0);state.controlled[team]=receiver.index;state.passGesture.forEach(g=>Object.assign(g,newPassGesture()));state.freeKick=null;
  state.ball={pos:new THREE.Vector3(x,.38,z),vel:new THREE.Vector3(),owner:receiver.index,receiver:null,spin:new THREE.Vector3(),lastTouch:team};
  state.phase='match';state.toast='CALCIO D’ANGOLO';state.toastClock=1.6;
}
function tryKeeperSave(dt){
  const b=state.ball;if(Math.abs(b.vel.x)<.1)return false;
  for(let i=0;i<state.players.length;i++){
    const keeper=state.players[i];if(keeper.role!=='GK'||keeper.saveCooldown>0)continue;
    const ownSide=keeper.team===0?-state.attackDir:state.attackDir;if(b.vel.x*ownSide<=0)continue;
    const plane=keeper.group.position.x-ownSide*.55,time=(plane-b.pos.x)/b.vel.x;if(time<-.06||time>dt+.025)continue;
    const z=b.pos.z+b.vel.z*time,y=b.pos.y+b.vel.y*time-4.905*time*time,dz=z-keeper.group.position.z,shotSpeed=Math.hypot(b.vel.x,b.vel.z);
    const reach=state.difficulty==='easy'?1.65:state.difficulty==='hard'?2.35:1.95;
    if(y<.32||y>FIELD.goalHeight+.85||Math.abs(z)>FIELD.goalHalfWidth-BALL_RADIUS*.35||Math.abs(dz)>reach+Math.max(0,24-shotSpeed)*.025)continue;
    const direction=Math.sign(dz||b.vel.z||(Math.random()<.5?-1:1));keeper.saveDirection=direction;keeper.saveHigh=y>1.35;keeper.saveTimer=.62;keeper.saveCooldown=.9;
    b.pos.set(plane,Math.max(.38,y),z);b.lastTouch=keeper.team;
    const cleanCatch=y<1.65&&Math.abs(dz)<1.25&&shotSpeed<27;
    if(cleanCatch){
      b.owner=i;b.receiver=null;b.vel.set(0,0,0);state.passGesture.forEach(g=>Object.assign(g,newPassGesture()));
      if(humanTeam(keeper.team))state.controlled[keeper.team]=i;
      state.toast='PRESA SICURA · PORTIERE';state.toastClock=1.1;beep(350,.09,'sine',.025);
    }else{
      b.vel.set(-ownSide*Math.max(6,Math.abs(b.vel.x)*.42),direction*(8+Math.abs(b.vel.z)*.22),Math.max(1.6,b.vel.y*.28));
      state.toast='GRANDE PARATA';state.toastClock=1.05;beep(290,.1,'triangle',.035);
    }
    return true;
  }
  return false;
}
function bounceBallOnGoalFrame(){
  const b=state.ball,r=BALL_RADIUS+GOAL_POST_RADIUS;
  for(const side of [-1,1]){
    const goalX=side*FIELD.halfLength;
    for(const postZ of [-FIELD.goalHalfWidth,FIELD.goalHalfWidth]){
      if(b.pos.y<0||b.pos.y>FIELD.goalHeight)continue;
      const dx=b.pos.x-goalX,dz=b.pos.z-postZ,d=Math.hypot(dx,dz);if(d>=r)continue;
      const nx=d>.001?dx/d:-side,nz=d>.001?dz/d:0,dot=b.vel.x*nx+b.vel.z*nz;
      b.pos.x=goalX+nx*r;b.pos.z=postZ+nz*r;if(dot<0){b.vel.x-=1.55*dot*nx;b.vel.z-=1.55*dot*nz}
    }
    if(Math.abs(b.pos.z)>FIELD.goalHalfWidth+BALL_RADIUS)continue;
    const dx=b.pos.x-goalX,dy=b.pos.y-FIELD.goalHeight,d=Math.hypot(dx,dy);if(d>=r)continue;
    const nx=d>.001?dx/d:-side,ny=d>.001?dy/d:1,dot=b.vel.x*nx+b.vel.y*ny;
    b.pos.x=goalX+nx*r;b.pos.y=FIELD.goalHeight+ny*r;if(dot<0){b.vel.x-=1.55*dot*nx;b.vel.y-=1.55*dot*ny}
  }
}
function checkOut(){
  const b=state.ball;
  bounceBallOnGoalFrame();
  if(Math.abs(b.pos.z)>FIELD.halfWidth+.3){const team=1-b.lastTouch;const spotX=THREE.MathUtils.clamp(b.pos.x,-FIELD.halfLength+3,FIELD.halfLength-3);let c=closest(team,spotX,Math.sign(b.pos.z)*FIELD.halfWidth);b.pos.set(spotX,.4,Math.sign(b.pos.z)*(FIELD.halfWidth-.7));b.owner=c.index;state.toast='RIMESSA LATERALE';state.toastClock=1;return}
  if(Math.abs(b.pos.x)>FIELD.halfLength){const side=Math.sign(b.pos.x),goal=scoredTeamForSide(side);if(Math.abs(b.pos.z)<FIELD.goalHalfWidth-BALL_RADIUS*.35&&b.pos.y>0&&b.pos.y<FIELD.goalHeight-BALL_RADIUS*.35){scoreGoal(goal);return}
    const defending=1-goal;if(b.lastTouch===goal)startGoalKick(defending);else startCorner(goal,side,Math.sign(b.pos.z)||1);return}
}
function stepBall(dt){
  const b=state.ball;if(b.owner!==null){carryBall(dt);return}
  b.vel.y-=9.81*dt;b.pos.addScaledVector(b.vel,dt);
  if(b.pos.y<.36){b.pos.y=.36;if(b.vel.y<-.65){b.vel.y=-b.vel.y*.43;b.vel.x*=.88;b.vel.z*=.88}else b.vel.y=0;const roll=Math.pow(.986,dt*60);b.vel.x*=roll;b.vel.z*=roll;b.spin.x+=b.vel.z*dt*1.7;b.spin.z-=b.vel.x*dt*1.7}
  b.vel.x*=Math.pow(.999,dt*60);b.vel.z*=Math.pow(.999,dt*60);
  tryKeeperSave(dt);checkOut();if(!['match','goalKick'].includes(state.phase)||b.owner!==null)return;
  let best=-1,dist=Infinity;for(let i=0;i<state.players.length;i++){const p=state.players[i],d=Math.hypot(p.group.position.x-b.pos.x,p.group.position.z-b.pos.z),reach=p.role==='GK'?1.18:.78;if(d<reach&&d<dist&&b.pos.y<(p.role==='GK'?2.15:1.28)){dist=d;best=i}}
  const receiver=Number.isInteger(b.receiver)?state.players[b.receiver]:null;
  if(receiver&&receiver.team===b.lastTouch&&b.pos.y<1.45){const receiveDistance=Math.hypot(receiver.group.position.x-b.pos.x,receiver.group.position.z-b.pos.z);if(receiveDistance<1.32&&receiveDistance<=dist+.18)best=b.receiver}
  if(best>=0&&state.claimFrame!==state.frameId){const player=state.players[best];b.owner=best;b.receiver=null;b.vel.set(0,0,0);b.lastTouch=player.team;state.passGesture.forEach((g,team)=>{if(team!==player.team||g.player!==best)Object.assign(g,newPassGesture())});state.claimFrame=state.frameId;if(humanTeam(player.team)){state.controlled[player.team]=best;if(player.role==='GK'){state.toast='PORTIERE IN POSSESSO';state.toastClock=.85}}}
}
function updateBallVisual(){const b=state.ball;ballMesh.position.set(b.pos.x,b.pos.y,b.pos.z);ballMesh.rotation.x+=b.spin.x*.016;ballMesh.rotation.z+=b.spin.z*.016;ballShadow.position.set(b.pos.x,.025,b.pos.z);ballShadow.material.opacity=Math.max(.06,.27-b.pos.y*.06);const s=1+Math.min(.45,b.pos.y*.08);ballShadow.scale.set(s,s,s)}
function saveHistory(dt){state.historyClock+=dt;if(state.historyClock<.055)return;state.historyClock=0;state.history.push({time:state.clock,ball:{pos:state.ball.pos.toArray(),owner:state.ball.owner},players:state.players.map(p=>p.group.position.toArray())});while(state.history.length&&state.clock-state.history[0].time>3)state.history.shift()}
function scoreGoal(team){if(state.phase!=='match')return;state.score[team]++;$(team===0?'#homeScore':'#awayScore').textContent=state.score[team];const name=TEAMS[team===0?home:away].name;$('#goalText').textContent=name+' · RETE!';$('#replayTitle').textContent='REPLAY · '+name;$('#goalBanner').classList.remove('hidden');setTimeout(()=>$('#goalBanner').classList.add('hidden'),1200);state.replayFrames=state.history.filter(f=>state.clock-f.time<2.3);if(state.replayFrames.length<5)state.replayFrames=state.history.slice(-48);state.replayClock=0;$('#replayPanel').classList.remove('hidden');state.phase='replay';state.toast='GOOOAL!';beep(760,.22,'sine',.05);setTimeout(()=>beep(940,.32,'sine',.045),130)}
function finishReplay(){if(!state||state.phase!=='replay')return;$('#replayPanel').classList.add('hidden');const restart=state.score[0]>state.score[1]?1:state.score[0]<state.score[1]?0:1;resetKickoff(restart)}
function beginSecondHalf(){state.half=2;state.attackDir=-1;for(const p of state.players){p.bx=-p.bx;p.group.position.x=-p.group.position.x;p.vel.set(-p.vel.x,p.vel.y,p.vel.z)}state.ball={pos:new THREE.Vector3(0,.37,0),vel:new THREE.Vector3(),owner:null,spin:new THREE.Vector3(),lastTouch:0};$('#halfLabel').textContent='2° TEMPO';$('#breakTitle').textContent='SI CAMBIA CAMPO';$('#breakSubtitle').textContent='IL SECONDO TEMPO STA PER INIZIARE';$('#breakBanner').classList.remove('hidden');state.phase='halftime';state.phaseTime=1.7;beep(420,.12)}
function endMatch(){state.phase='fulltime';$('#halfLabel').textContent='FINE';$('#statusText').textContent='FISCHIO FINALE';const [a,b]=state.score;$('#resultTitle').textContent=a>b?'VITTORIA!':a<b?'PARTITA PERSA':'PAREGGIO';$('#resultScore').textContent=`${TEAMS[home].name.toUpperCase()} ${a} — ${b} ${TEAMS[away].name.toUpperCase()}`;$('#resultStats').innerHTML=`<span>⚽ TIRI ${state.stats.shots[0]} — ${state.stats.shots[1]}</span><span>↗ PASSAGGI ${state.stats.passes[0]} — ${state.stats.passes[1]}</span><span>◉ RECUPERI ${state.stats.tackles[0]} — ${state.stats.tackles[1]}</span><span>⚑ FALLI ${state.stats.fouls[0]} — ${state.stats.fouls[1]}</span>`;$('#fulltime').classList.remove('hidden');beep(390,.36,'triangle',.04)}
function updateClock(){const min=Math.floor(state.clock/state.duration*90),sec=Math.floor((state.clock/state.duration*90-min)*60);$('#minute').textContent=String(min).padStart(2,'0')+':'+String(sec).padStart(2,'0')}
function updateGoalKick(dt){
  const restart=state.goalKick;if(!restart){state.phase='match';return}
  state.frameId++;state.toastClock=Math.max(0,state.toastClock-dt);restart.elapsed+=dt;
  const {team,keeperIndex}=restart,keeper=state.players[keeperIndex];
  if(!humanTeam(team)){
    if(restart.elapsed>.95)pass(keeper,{x:dirFor(team),z:0,aim:0},false);
    carryBall(dt);return;
  }
  const input=readInput(team);movePlayer(keeper,input,dt,keeperIndex);
  if(input.shoot&&state.ball.owner===keeperIndex)cancelPassGesture(team);
  if(input.shoot&&state.ball.owner===keeperIndex){state.charge[team]=Math.min(1,state.charge[team]+dt/1.1);keeper.charge=state.charge[team]}
  if(!input.shoot&&state.shootWas[team]&&state.charge[team]>0){shot(keeper,input,state.charge[team]);state.charge[team]=0;keeper.charge=0}
  state.shootWas[team]=input.shoot;$('#powerFill').style.width=`${Math.round(state.charge[team]*100)}%`;
  if(state.phase==='goalKick')handlePassGesture(keeper,input,dt);
  if(state.phase==='goalKick'&&edge(team,'through',input.through)&&state.ball.owner===keeperIndex){cancelPassGesture(team);pass(keeper,input,true)}
  carryBall(dt);
}
function updateFreeKick(dt){
  const restart=state.freeKick;if(!restart){state.phase='match';return}
  restart.elapsed+=dt;state.toastClock=Math.max(0,state.toastClock-dt);
  const {team,takerIndex}=restart,taker=state.players[takerIndex];if(!taker){finishFreeKick();return}
  if(!humanTeam(team)){
    if(restart.elapsed>.95){const goalDistance=Math.abs(dirFor(team)*FIELD.halfLength-taker.group.position.x);if(restart.penalty||goalDistance<25)shot(taker,{aim:0},restart.penalty?.68:.54);else pass(taker,{x:dirFor(team),z:0,aim:0},false)}
    if(state.phase==='freeKick')carryBall(dt);return;
  }
  state.frameId++;state.controlled[team]=takerIndex;
  const input=readInput(team);
  handlePassGesture(taker,input,dt);
  if(edge(team,'through',input.through)&&state.ball.owner===takerIndex){cancelPassGesture(team);pass(taker,input,true)}
  if(input.shoot&&state.ball.owner===takerIndex){state.charge[team]=Math.min(1,state.charge[team]+dt/1.1);taker.charge=state.charge[team]}
  if(!input.shoot&&state.shootWas[team]&&state.charge[team]>0){shot(taker,input,state.charge[team]);state.charge[team]=0;taker.charge=0}
  state.shootWas[team]=input.shoot;$('#powerFill').style.width=`${Math.round(state.charge[team]*100)}%`;
  if(state.phase==='freeKick'){$('#statusText').textContent=restart.penalty?'RIGORE · □ TIRA · ✕ PASSA':'PUNIZIONE · □ TIRA · ✕ PASSA';$('#statusText').style.color='#d9ff49';carryBall(dt)}
}
function updateKeeperAI(keeper){
  const b=state.ball,owner=b.owner===null?null:state.players[b.owner],ownSide=keeper.team===0?-state.attackDir:state.attackDir,goalX=ownSide*FIELD.halfLength;
  let targetZ=b.pos.z*.2;
  if(owner&&owner.team!==keeper.team){
    const threat=owner.group.position,depth=Math.abs(threat.x-goalX),closing=THREE.MathUtils.clamp((30-depth)/23,0,1),lead=THREE.MathUtils.clamp(.16+(30-depth)/100,.16,.4);
    targetZ=(threat.z+owner.vel.z*lead)*(.42+.58*closing);
  }else if(b.owner===null&&b.vel.x*ownSide>1){
    const interceptTime=(keeper.bx-b.pos.x)/b.vel.x;
    targetZ=interceptTime>0&&interceptTime<2.2?b.pos.z+b.vel.z*interceptTime:b.pos.z*.25;
  }
  keeper.targetX=keeper.bx;keeper.targetZ=THREE.MathUtils.clamp(targetZ,-3.15,3.15);
}
function update(dt){
  if(!state||state.paused||state.phase==='fulltime')return;
  if(state.phase==='replay'){state.replayClock+=dt;if(state.replayClock>2.65)finishReplay();return}
  if(state.phase==='foul'){state.phaseTime-=dt;if(state.phaseTime<=0){state.phase='freeKick';if(state.freeKick)state.freeKick.elapsed=0;$('#breakBanner').classList.add('hidden');$('#statusText').textContent=state.freeKick?.penalty?'RIGORE · □ TIRA · ✕ PASSA':'PUNIZIONE · □ TIRA · ✕ PASSA';$('#statusText').style.color='#d9ff49'}return}
  if(state.phase==='freeKick'){updateFreeKick(dt);return}
  if(state.phase==='countdown'||state.phase==='halftime'){state.phaseTime-=dt;if(state.phaseTime<=0){$('#breakBanner').classList.add('hidden');if(state.phase==='halftime')resetKickoff(0);else state.phase='match'}return}
  if(state.phase==='goalKick'){updateGoalKick(dt);return}
  state.clock+=dt;if(state.clock>=state.duration){state.clock=state.duration;updateClock();endMatch();return}if(state.half===1&&state.clock>=state.duration/2){beginSecondHalf();return}
  updateClock();state.frameId++;state.toastClock=Math.max(0,state.toastClock-dt);
  const owner=state.ball.owner===null?null:state.players[state.ball.owner];state.stats.possession??=[0,0];if(owner)state.stats.possession[owner.team]+=dt;
  const teamInputs=[readInput(0),mode==='local'?readInput(1):null];
  for(let team=0;team<2;team++)if(teamInputs[team]&&edge(team,'switch',teamInputs[team].switchPlayer))selectPlayer(team);
  for(let i=0;i<state.players.length;i++){
    const p=state.players[i],pos=p.group.position;p.tackleCd=Math.max(0,p.tackleCd-dt);p.tackleUntil=Math.max(0,(p.tackleUntil||0)-dt);
    const human=humanTeam(p.team)&&state.controlled[p.team]===i;let input=human?teamInputs[p.team]:aiInput(i);
    if(human){
      if(input.shoot&&state.ball.owner===i)cancelPassGesture(p.team);
      handlePassGesture(p,input,dt);
      if(edge(p.team,'through',input.through)&&state.ball.owner===i){cancelPassGesture(p.team);pass(p,input,true)}
      if(edge(p.team,'tackle',input.tackle))tacklePlayer(p,input);
      if(input.shoot&&state.ball.owner===i){state.charge[p.team]=Math.min(1,state.charge[p.team]+dt/1.1);p.charge=state.charge[p.team]}
      if(!input.shoot&&state.shootWas[p.team]&&state.charge[p.team]>0){if(state.ball.owner===i)shot(p,input,state.charge[p.team]);state.charge[p.team]=0;p.charge=0}
      state.shootWas[p.team]=input.shoot;$('#powerFill').style.width=`${Math.round(state.charge[0]*100)}%`;
    }else{
      if(input.tackle&&state.ball.owner!==null&&state.players[state.ball.owner].team!==p.team)tacklePlayer(p,input);
      if(state.ball.owner===i){if(input.pass)pass(p,input,false);else if(input.through)pass(p,input,true);else if(input.shoot)shot(p,input,.64)}
    }
    if(p.role==='GK'&&!human)updateKeeperAI(p);
    movePlayer(p,input,dt,i);
  }
  resolveTackleContacts();resolvePlayerContacts();stepBall(dt);if(state.phase==='match')saveHistory(dt);
}
function scoredTeamForSide(side){return side===state.attackDir?0:1}
function drawScene(snapshot=null){
  if(snapshot){state.players.forEach((p,i)=>p.group.position.fromArray(snapshot.players[i]));ballMesh.position.fromArray(snapshot.ball.pos)}else{
    for(let i=0;i<state.players.length;i++){const p=state.players[i];p.ring.visible=humanTeam(p.team)&&state.controlled[p.team]===i;p.arrow.visible=p.ring.visible;}
    updateBallVisual();
  }
  if(state.phase==='goalKick'&&state.goalKick){
    const {team,keeperIndex}=state.goalKick,keeper=state.players[keeperIndex],dir=dirFor(team),pos=keeper.group.position;
    const desired=new THREE.Vector3(pos.x-dir*12,8.2,pos.z),look=new THREE.Vector3(pos.x+dir*22,1.05,0);
    camera.position.lerp(desired,.22);camera.lookAt(look);
    $('#statusText').textContent='RINVIO DAL FONDO · □ CARICA · ✕ PASSA';$('#statusText').style.color='#d9ff49';
  }else{
    const ballX=snapshot?snapshot.ball.pos[0]:state.ball.pos.x,ballZ=snapshot?snapshot.ball.pos[2]:state.ball.pos.z,controlled=snapshot?null:state.players[state.controlled[0]],playerX=controlled?.group.position.x??ballX,playerZ=controlled?.group.position.z??ballZ,lookX=THREE.MathUtils.clamp(ballX*.42+playerX*.58,-43,43),lookZ=THREE.MathUtils.clamp(ballZ*.5+playerZ*.5,-16,16);
    const desired=new THREE.Vector3(lookX,36,50+lookZ+Math.abs(lookX)*.02);camera.position.lerp(desired,.085);camera.lookAt(lookX,0,lookZ);
    if(state.phase==='freeKick'){$('#statusText').textContent=state.freeKick?.penalty?'RIGORE · □ TIRA · ✕ PASSA':'PUNIZIONE · □ TIRA · ✕ PASSA';$('#statusText').style.color='#d9ff49'}else if(state.toastClock>0&&state.phase==='match'){$('#statusText').textContent=state.toast;$('#statusText').style.color='#d9ff49'}else if($('#statusText').textContent!== 'LIVE · MATCHDAY'){$('#statusText').textContent='LIVE · MATCHDAY';$('#statusText').style.color=''}
  }
  renderer.render(scene,camera);
}
function frame(ts){if(!state)return;const dt=Math.min(.034,(ts-clockLast)/1000||.016);clockLast=ts;update(dt);let snapshot=null;if(state?.phase==='replay'&&state.replayFrames.length){const i=Math.min(state.replayFrames.length-1,Math.floor(state.replayClock*18));snapshot=state.replayFrames[i]}drawScene(snapshot);if(state)requestAnimationFrame(frame)}

