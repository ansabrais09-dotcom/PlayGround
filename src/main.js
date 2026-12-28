import * as THREE from 'three';

const game=document.getElementById('game'), start=document.getElementById('start');
const scene=new THREE.Scene(); scene.background=new THREE.Color(0x78b9df); scene.fog=new THREE.Fog(0x78b9df,28,62);
const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.1,100); camera.rotation.order='YXZ';
const renderer=new THREE.WebGLRenderer({antialias:false}); renderer.setSize(innerWidth,innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; game.appendChild(renderer.domElement);

const hemi=new THREE.HemisphereLight(0xbfe2ff,0x6a4b32,2); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1bd,2.4); sun.position.set(-25,35,10); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=sun.shadow.camera.bottom=-30; sun.shadow.camera.right=sun.shadow.camera.top=30; scene.add(sun);

const colors={grass:0x6fbd43,dirt:0x94623e,stone:0x85898a,wood:0x9a6338,leaves:0x3d802e,sand:0xd9c27a};
const mats={}; for(const [n,c] of Object.entries(colors)) mats[n]=new THREE.MeshLambertMaterial({color:c});
const geom=new THREE.BoxGeometry(1,1,1); const blocks=new Map();
function key(x,y,z){return `${x},${y},${z}`} function h(x,z){return Math.floor(3+Math.sin(x*.23)*1.7+Math.cos(z*.19)*1.3+Math.sin((x+z)*.11)*1)}
function addBlock(x,y,z,type){const b=new THREE.Mesh(geom,mats[type]);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;b.userData={type};scene.add(b);blocks.set(key(x,y,z),b)}
for(let x=-24;x<=24;x++)for(let z=-24;z<=24;z++){const top=h(x,z);for(let y=-2;y<=top;y++){let t=y===top?'grass':y>=top-2?'dirt':'stone';if(top<=1&&y===top)t='sand';addBlock(x,y,z,t)}}
// Trees
for(const [tx,tz] of [[-10,-8],[8,-12],[13,7],[-14,10],[3,14]]){const top=h(tx,tz)+1;for(let y=0;y<4;y++)addBlock(tx,top+y,tz,'wood');for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(let dy=3;dy<=5;dy++){if(Math.abs(dx)+Math.abs(dz)+Math.abs(dy-4)<5&&!blocks.has(key(tx+dx,top+dy,tz+dz)))addBlock(tx+dx,top+dy,tz+dz,'leaves')}}

// sun disk and clouds
const sunDisk=new THREE.Mesh(new THREE.SphereGeometry(2.5,16,8),new THREE.MeshBasicMaterial({color:0xfff0a0}));scene.add(sunDisk);
const cloudMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9});
for(let i=0;i<12;i++){const g=new THREE.Group();for(let j=0;j<3;j++){const c=new THREE.Mesh(new THREE.BoxGeometry(4+Math.random()*3,1,2),cloudMat);c.position.x=j*3;c.position.y=Math.random();g.add(c)}g.position.set(-35+i*7,16+(i%3),-20+i*4);g.userData.cloud=true;scene.add(g)}

const player={pos:new THREE.Vector3(0,h(0,0)+3,8),vel:new THREE.Vector3(),yaw:0,pitch:0,onGround:false};camera.position.copy(player.pos);
const keys={};let pointer=false,selected=0,clock=new THREE.Clock();
const inventory=[['grass','Grass'],['dirt','Dirt'],['stone','Stone'],['wood','Wood'],['leaves','Leaves']];
const hotbar=document.getElementById('hotbar');inventory.forEach((it,i)=>{const s=document.createElement('div');s.className='slot'+(i===0?' active':'');s.innerHTML=`<div class="cube" style="background:#${colors[it[0]].toString(16).padStart(6,'0')}"></div><small>${i+1}</small>`;hotbar.appendChild(s)});
function select(i){selected=(i+inventory.length)%inventory.length;document.querySelectorAll('.slot').forEach((e,j)=>e.classList.toggle('active',j===selected))}

const ray=new THREE.Raycaster();const down=new THREE.Vector3(0,-1,0);
function solidAt(x,y,z){return blocks.has(key(Math.round(x),Math.round(y),Math.round(z)))}
function collides(pos){for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)for(let y=-1;y<=2;y++)if(solidAt(pos.x+x*.32,pos.y+y*.45,pos.z+z*.32))return true;return false}
function groundHeight(x,z){let max=-3;for(const [k,b] of blocks){const p=k.split(',').map(Number);if(Math.abs(p[0]-x)<.55&&Math.abs(p[2]-z)<.55&&p[1]>max&&p[1]<player.pos.y+3)max=p[1]}return max}

const move={x:0,z:0};document.addEventListener('keydown',e=>{keys[e.code]=true;if(/^Digit[1-5]$/.test(e.code))select(+e.code.slice(5)-1)});document.addEventListener('keyup',e=>keys[e.code]=false);
document.getElementById('play').onclick=()=>{start.style.display='none';renderer.domElement.requestPointerLock?.()};renderer.domElement.onclick=()=>{if(!start.contains(document.activeElement)&&document.pointerLockElement===null&&matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.()};
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement){player.yaw-=e.movementX*.0022;player.pitch-=e.movementY*.0022;player.pitch=Math.max(-1.55,Math.min(1.55,player.pitch))}});

function minePlace(e){if(e.target!==renderer.domElement)return;ray.setFromCamera(new THREE.Vector2(0,0),camera);ray.far=6;const hits=ray.intersectObjects([...blocks.values()],false);if(!hits.length)return;const b=hits[0].object,p=b.position;if(e.button===0){scene.remove(b);blocks.delete(key(p.x,p.y,p.z))}else if(e.button===2){const n=hits[0].face.normal.clone();const pos=p.clone().add(n);const k=key(pos.x,pos.y,pos.z);if(!blocks.has(k)&&pos.distanceTo(camera.position)>1.5)addBlock(pos.x,pos.y,pos.z,inventory[selected][0])}}
renderer.domElement.addEventListener('mousedown',minePlace);renderer.domElement.addContextMenu=e=>e.preventDefault();

// touch joystick and look
const joy=document.getElementById('joystick'),stick=document.getElementById('stick');let joyId=null,joyX=0,joyY=0;joy.addEventListener('touchstart',e=>{joyId=e.changedTouches[0].identifier},{passive:true});joy.addEventListener('touchmove',e=>{for(const t of e.changedTouches)if(t.identifier===joyId){const r=joy.getBoundingClientRect(),x=t.clientX-(r.left+r.width/2),y=t.clientY-(r.top+r.height/2);const d=Math.min(38,Math.hypot(x,y)),a=Math.atan2(y,x);joyX=Math.cos(a)*d/38;joyY=Math.sin(a)*d/38;stick.style.transform=`translate(${Math.cos(a)*d}px,${Math.sin(a)*d}px)`}});joy.addEventListener('touchend',()=>{joyX=joyY=0;stick.style.transform='translate(0,0)'});
let lookId=null,lastX=0,lastY=0;renderer.domElement.addEventListener('touchstart',e=>{const t=e.changedTouches[0];lookId=t.identifier;lastX=t.clientX;lastY=t.clientY},{passive:true});renderer.domElement.addEventListener('touchmove',e=>{for(const t of e.changedTouches)if(t.identifier===lookId){player.yaw-= (t.clientX-lastX)*.005;player.pitch-= (t.clientY-lastY)*.005;player.pitch=Math.max(-1.55,Math.min(1.55,player.pitch));lastX=t.clientX;lastY=t.clientY}},{passive:true});
document.getElementById('jump').addEventListener('touchstart',()=>{if(player.onGround)player.vel.y=7.2},{passive:true});document.getElementById('break').addEventListener('touchstart',()=>{ray.setFromCamera(new THREE.Vector2(0,0),camera);ray.far=6;const hits=ray.intersectObjects([...blocks.values()],false);if(hits.length){const p=hits[0].object.position;scene.remove(hits[0].object);blocks.delete(key(p.x,p.y,p.z))}},{passive:true});

let elapsed=0;function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);elapsed+=dt;
  const forward=(keys.KeyW||keys.ArrowUp?-1:0)+(keys.KeyS||keys.ArrowDown?1:0)-joyY;
  const strafe=(keys.KeyD||keys.ArrowRight?1:0)+(keys.KeyA||keys.ArrowLeft?-1:0)+joyX;
  const len=Math.hypot(forward,strafe)||1, speed=keys.ShiftLeft?8:5.2;const f=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw));const r=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));const wish=f.multiplyScalar(-forward/len).add(r.multiplyScalar(strafe/len)).multiplyScalar(speed);
  player.vel.x=THREE.MathUtils.lerp(player.vel.x,wish.x,Math.min(1,dt*12));player.vel.z=THREE.MathUtils.lerp(player.vel.z,wish.z,Math.min(1,dt*12));
  player.vel.y-=18*dt;if(keys.Space&&player.onGround){player.vel.y=7.2;player.onGround=false}
  const old=player.pos.clone();player.pos.addScaledVector(player.vel,dt);if(collides(player.pos)){player.pos.copy(old);player.vel.x=0;player.vel.z=0;if(player.vel.y<0)player.onGround=true;player.vel.y=0}
  if(player.pos.y<-10)player.pos.set(0,h(0,0)+3,8);
  camera.position.copy(player.pos);camera.rotation.set(player.pitch,player.yaw,0);
  sunDisk.position.copy(camera.position).add(new THREE.Vector3(-32,24,-28));
  scene.children.filter(o=>o.userData.cloud).forEach((c,i)=>{c.position.x+=dt*(.18+i*.01);if(c.position.x>38)c.position.x=-38});
  document.getElementById('coords').textContent=`${Math.round(player.pos.x)} ${Math.round(player.pos.y)} ${Math.round(player.pos.z)}`;document.getElementById('day').textContent=String(1+Math.floor(elapsed/45));
  renderer.render(scene,camera)}animate();
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
