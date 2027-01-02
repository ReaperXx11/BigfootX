
"use strict";
/* rendering, HUD, screen + VR input */
let playing=false,xr=null,refSpace=null,xrLast=0,snapReady=true,trapReady=true,head={x:0,y:1.6,z:0,yaw:0},localHands=null;
const inVR=()=>!!xr;
function headYaw(){return xr?me.yaw+head.yaw:me.yaw;}
let hapticHands={};
function pulseAll(v,ms){for(const h of Object.values(hapticHands))h.pulse&&h.pulse(v,ms);}

/* ---------- scope: a second, zoomed render shown on the lens ---------- */
const SC=384,scopeTex=gl.createTexture(),scopeFB=gl.createFramebuffer(),scopeRB=gl.createRenderbuffer();
gl.bindTexture(gl.TEXTURE_2D,scopeTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SC,SC,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
gl.bindRenderbuffer(gl.RENDERBUFFER,scopeRB);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,SC,SC);
gl.bindFramebuffer(gl.FRAMEBUFFER,scopeFB);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,scopeTex,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,scopeRB);gl.bindFramebuffer(gl.FRAMEBUFFER,null);

/* ---------- textured panels ---------- */
const quadBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quadBuf);
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,0,0,1, .5,-.5,0,1,1, .5,.5,0,1,0, -.5,-.5,0,0,1, .5,.5,0,1,0, -.5,.5,0,0,0]),gl.STATIC_DRAW);
const quadBuf2=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quadBuf2); // flipped V for framebuffer textures
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,0,0,0, .5,-.5,0,1,0, .5,.5,0,1,1, -.5,-.5,0,0,0, .5,.5,0,1,1, -.5,.5,0,0,1]),gl.STATIC_DRAW);
function panel(vp,m,t,w,h,scope){gl.useProgram(T);for(let i=0;i<4;i++)gl.disableVertexAttribArray(i);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 gl.uniformMatrix4fv(TU.vp,false,vp);gl.uniformMatrix4fv(TU.m,false,mul(m,scaleM(w,h,1)));gl.uniform1f(TU.scope,scope?1:0);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.bindBuffer(gl.ARRAY_BUFFER,scope?quadBuf2:quadBuf);
 gl.enableVertexAttribArray(TA[0]);gl.vertexAttribPointer(TA[0],3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(TA[1]);gl.vertexAttribPointer(TA[1],2,gl.FLOAT,false,20,12);
 gl.drawArrays(gl.TRIANGLES,0,6);gl.disable(gl.BLEND);gl.disableVertexAttribArray(TA[0]);gl.disableVertexAttribArray(TA[1]);gl.useProgram(P);}
function canv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 return {c,t,g:c.getContext('2d'),push(){gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);}};}
const wrist=canv(512,760),msgP=canv(1024,128),padP=canv(384,512);

/* ---------- map + HUD ---------- */
const mapC=$('map'),mc=mapC.getContext('2d');
function paintMap(c,ox,oy,size){const s=size/(HALF*2),px=x=>ox+(x+HALF)*s,pz=z=>oy+(z+HALF)*s;
 c.fillStyle='#1d3320';c.fillRect(ox,oy,size,size);c.fillStyle='#24445e';c.beginPath();c.arc(px(LAKE.x),pz(LAKE.z),LAKE.r*s,0,7);c.fill();
 c.font=`${Math.round(size/28)}px system-ui`;c.textAlign='center';
 for(const p of POIS){c.fillStyle=p.kind==='cave'?'#aaa':p.kind==='village'?'#e7b25a':'#cfd8a0';c.beginPath();c.arc(px(p.x),pz(p.z),size/60,0,7);c.fill();c.fillText(p.name,clamp(px(p.x),ox+size*.17,ox+size*.83),pz(p.z)-size/40);}
 safes.forEach((sf,i)=>{c.fillStyle=opened[i]?'#5c5':codes[i]?'#ff5':'#999';c.fillRect(px(sf.x)-3,pz(sf.z)+2,6,6);});
 if(bf.tracked>0){c.fillStyle='#ff8a3d';for(const f of prints.slice(-25))c.fillRect(px(f.x)-1,pz(f.z)-1,3,3);}
 for(const p of Object.values(peers)){c.fillStyle=p.down?'#f44':'#4cf';c.beginPath();c.arc(px(p.x),pz(p.z),size/60,0,7);c.fill();}
 if(!bf.dead&&bf.tracked>0&&Math.floor(clock*3)%2===0){c.fillStyle='#f22';c.beginPath();c.arc(px(bf.x),pz(bf.z),size/30,0,7);c.fill();}
 c.save();c.translate(px(me.x),pz(me.z));c.rotate(-headYaw());c.fillStyle='#fff';c.beginPath();c.moveTo(0,-size/30);c.lineTo(size/48,size/48);c.lineTo(-size/48,size/48);c.fill();c.restore();
 c.fillStyle='#fff';c.fillText('N',ox+size/2,oy+size/20);}
function weaponLine(){const w=WEAPONS[me.cur];return w.name+(w.clip?`  ${me.clip[me.cur]} / ${me.ammo[me.cur]}  ${ammoType==='fmj'?'FMJ':'Tracer'}`:'');}
const infoLine=()=>`${clockText()}   Traps: ${me.traps}${me.silver?'   Silver':''}${teamSize()>1?'   Team '+teamSize()+'/4':''}   GS:${safes.filter(s=>s.gun).map(s=>Math.round(Math.hypot(s.x-me.x,s.z-me.z))+'m').join(' ')}`;
const codeLines=()=>Object.keys(codes).filter(i=>!opened[i]).map(i=>`${safes[i].name}: ${codes[i]}`);
function prompt2(){const r=reloadPrompt();if(r)return r;const t=target();return t?(inVR()?'Squeeze grip':'Press E')+' to '+t.label:'';}
function statusText(){if(over)return (xr?'Victory! ':'')+`You hunted down Bigfoot in ${Math.floor(over.time/60)}m ${over.time%60}s with ${over.team} hunter${over.team>1?'s':''}.`;
 if(me.down)return 'DOWN '+Math.ceil(me.down)+'s';return messageT>0?message:prompt2();}
function paintPad(){const g=padP.g;g.fillStyle='#161d1c';g.fillRect(0,0,384,512);g.textAlign='center';g.fillStyle='#e7a13d';g.font='bold 24px system-ui';g.fillText(safes[keypad.i].name,192,34,370);
 g.fillStyle='#ddd';g.font='22px system-ui';g.fillText(keypad.msg,192,66,370);g.font='bold 46px monospace';g.fillStyle='#7f7';g.fillText((keypad.entry+'____').slice(0,4).split('').join(' '),192,122);
 PAD.forEach((k,i)=>{const x=(i%3)*120+16,y=140+((i/3)|0)*91;g.fillStyle=keypad.hover===i?'#e7a13d':'#2f3c3a';g.fillRect(x,y,112,83);g.fillStyle=keypad.hover===i?'#111':'#fff';g.font='bold 36px system-ui';g.fillText(k,x+56,y+54);});padP.push();}
let domPad=null;
function updateHud(){
 if(xr){const g=wrist.g;g.fillStyle='#10171e';g.fillRect(0,0,512,760);paintMap(g,0,0,512);g.textAlign='left';g.fillStyle='#f2ead8';g.font='bold 30px system-ui';g.fillText(weaponLine(),16,550);
  g.fillStyle='#400';g.fillRect(16,568,480,22);g.fillStyle='#d8503a';g.fillRect(16,568,4.8*me.hp,22);
  g.font='24px system-ui';g.fillStyle='#f2ead8';g.fillText(infoLine(),16,628,480);
  g.fillStyle='#d99a2b';if(bf.hp<bf.max){g.fillText('BIGFOOT',16,662);g.fillRect(140,645,356*bf.hp/bf.max,18);}
  g.fillStyle='#ff8';codeLines().slice(0,3).forEach((s,i)=>g.fillText(s,16,696+i*28,480));wrist.push();
  const s=statusText(),m=msgP.g;m.clearRect(0,0,1024,128);
  if(s){m.font='bold 40px system-ui';m.textAlign='center';m.lineWidth=7;m.strokeStyle='#000';m.strokeText(s,512,75,1000);m.fillStyle='#fff';m.fillText(s,512,75,1000);}msgP.push();
  if(keypad)paintPad();
 }else{mc.clearRect(0,0,256,256);paintMap(mc,0,0,256);$('wpn').textContent=weaponLine();$('info').textContent=infoLine();$('codes').textContent=codeLines().join('\n');$('hp').style.width=me.hp+'%';
  $('msg').textContent=over?'':statusText();$('boss').style.display=bf.hp<bf.max&&!over?'block':'none';$('bosshp').style.width=100*bf.hp/bf.max+'%';
  const key=keypad?keypad.i+keypad.entry+keypad.msg:null;
  if(key!==domPad){domPad=key;$('pad').style.display=keypad?'block':'none';if(keypad){$('padname').textContent=safes[keypad.i].name;$('padmsg').textContent=keypad.msg;$('padentry').textContent=(keypad.entry+'____').slice(0,4);}}
  if(over&&$('win').style.display!=='flex'){$('win').style.display='flex';$('wintext').textContent=statusText();if(document.pointerLockElement)document.exitPointerLock();}}
}

/* ---------- world rendering ---------- */
function drawWorld(vp,eye,flashP,flashD,isScope){
 gl.useProgram(P);gl.uniformMatrix4fv(U.uVP,false,vp);gl.uniform3fv(U.uEye,eye);gl.uniform3fv(U.uFP,flashP);gl.uniform3fv(U.uFD,flashD);
 const near=Math.hypot(bf.x-me.x,bf.z-me.z),flick=!bf.dead&&near<22&&env.night>.4&&Math.sin(clock*31)+Math.sin(clock*47)>1.1;
 gl.uniform1f(U.uOn,me.flash&&!flick?1:0);gl.uniform1f(U.uMuzzle,muzzle>0?1:0);gl.uniform3fv(U.uFlashAt,muzzleAt);gl.uniform1f(U.uAlpha,1);
 gl.uniform3fv(U.uFog,env.fog);gl.uniform3fv(U.uZen,env.zen);gl.uniform3fv(U.uSun,env.sun);gl.uniform3fv(U.uSunC,env.sunC);gl.uniform3fv(U.uAmb,env.amb);
 gl.uniform1f(U.uNear,isScope?env.near*3:env.near);gl.uniform1f(U.uFar,isScope?env.far*2.2:env.far);gl.uniform1f(U.uNight,env.night);
 gl.disable(gl.DEPTH_TEST);const sm=trs(eye[0],eye[1],eye[2]);draw(sky,sm);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);if(env.night>.05)draw(stars,sm);gl.disable(gl.BLEND);
 const a=(env.hour-6)/12*Math.PI,el=Math.sin(a);
 if(el>-.1)draw(sunM,trs(eye[0]+Math.cos(a)*330,eye[1]+el*240,eye[2]+170));
 if(el<.1)draw(moonM,trs(eye[0]-Math.cos(a)*300,eye[1]-el*220+20,eye[2]+200));
 gl.enable(gl.DEPTH_TEST);
 const reach=Math.min(200,(isScope?260:env.far+CH*.7));
 for(const c of chunks.values()){const dx=c.x-eye[0],dz=c.z-eye[2],d=Math.hypot(dx,dz);if(d>reach)continue;
  if(d>CH&&vp[3]*c.x+vp[7]*eye[1]+vp[11]*c.z+vp[15]<-CH*.8)continue;
  draw(c.mesh,IDENT);if(d<(xr?45:65)&&!isScope)draw(c.grass,IDENT);}
 draw(water,IDENT);
 const seen=(x,z,r)=>Math.abs(x-eye[0])<r&&Math.abs(z-eye[2])<r;
 for(const f of prints)if(seen(f.x,f.z,45))draw(printM,trs(f.x,groundY(f.x,f.z)+.05,f.z,f.yaw,0,1.15));
 for(const t of traps)if(seen(t.x,t.z,60))draw(t.shut?MK.shut:MK.trap,trs(t.x,groundY(t.x,t.z)+.04,t.z));
 safes.forEach((s,i)=>{if(seen(s.x,s.z,120))draw(s.gun?GUNSAFE:opened[i]?safeOpenM:safeM,trs(s.x,s.y+(s.gun?.15:0),s.z));});
safes.forEach(s=>{if(s.gun&&seen(s.x,s.z,250))draw(GUNBEACON,trs(s.x,s.y,s.z));});
 for(const it of items){if(it.taken||!seen(it.x,it.z,70))continue;const gun=!MK[it.type];
  const spin=gun||it.type==='note';
  draw(gun?WM[it.type]:MK[it.type],gun?trs(it.x,it.y+Math.sin(clock*2+it.x)*.03,it.z,clock*.8,0,1.4):trs(it.x,it.y+(spin?Math.sin(clock*2)*.03:0),it.z,spin?clock*.8:it.x));
  if(it.type==='shotgun')draw(PART.barrels,trs(it.x,it.y+Math.sin(clock*2+it.x)*.03,it.z,clock*.8,0,1.4));
  if(spin){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.uniform1f(U.uAlpha,.18);gl.depthMask(false);draw(MK.beam,trs(it.x,it.y+.25,it.z));gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(U.uAlpha,1);}}
 if(Math.hypot(bf.x-eye[0],bf.z-eye[2])<230)drawBigfoot(bf);
 for(const c of creatures)if(seen(c.x,c.z,isScope?200:110))drawBeast(c);
 for(const p of Object.values(peers))drawHunter(p);
 for(const b of bits)draw(bitM,trs(b.x,b.y,b.z,b.t*9,b.t*7));
 const aim=d=>[Math.atan2(-d[0],-d[2]),Math.asin(d[1])];
 for(const t of tracers)draw(tracerM,mul(trs(t.o[0],t.o[1],t.o[2],...aim(t.d)),scaleM(1,1,t.len)));
 for(const t of arrows)draw(boltFly,trs(t.o[0]+t.d[0]*t.at,t.o[1]+t.d[1]*t.at,t.o[2]+t.d[2]*t.at,...aim(t.d)));
}
function drawHunter(p){const y=groundY(p.x,p.z),base=p.down?mul(trs(p.x,y+.2,p.z,p.yaw),trs(0,0,0,0,1.5)):trs(p.x,y,p.z,p.yaw);
 draw(HUNTER.body,base);draw(HUNTER.head,mul(base,trs(0,1.66,0)));
 const h=!p.down&&Array.isArray(p.hands)&&p.hands.length===2?p.hands:null;
 const R=h&&h[1]&&h[1].length===16?mul(trs(p.x,y,p.z),new Float32Array(h[1])):mul(base,trs(.22,1.2,-.35));
 const L=h&&h[0]&&h[0].length===16?mul(trs(p.x,y,p.z),new Float32Array(h[0])):mul(base,trs(-.2,1.15,-.25));
 draw(HUNTER.hand,R);draw(HUNTER.hand,L);drawGun(R,p.w,null);}
/* a weapon with its moving parts. rl = reload state, or null */
function drawGun(g,k,rl){draw(WM[k],g);const st=rl&&rl.stage;
 if(k==='shotgun'){const open=rl?.75:0,brk=mul(g,mul(trs(0,.01,-.15,0,-open),trs(0,-.01,.15)));draw(PART.barrels,brk);
  if(rl)for(let i=0;i<me.clip.shotgun;i++)draw(PART.shell,mul(brk,trs(i?.017:-.017,.04,-.14)));}
 if(k==='revolver')draw(PART.cylinder,mul(g,rl?trs(-.055,.0,-.07):trs(0,.028,-.07)));
 if(k==='m4'){if(!rl||st!=='ammo')draw(PART.m4mag,mul(g,trs(0,-.13,-.02)));}
 if(k==='rifle'){if(!rl||st!=='ammo')draw(PART.mag,mul(g,trs(0,-.045,-.1)));
  draw(PART.handle,mul(g,trs(.015,.045,-.01+(st==='rack'||rl?rl.pull*.08:0))));}
 if(k==='crossbow'){const pull=rl?rl.pull:1,z=-.2+pull*.18;
  for(const s of [-1,1]){const x0=s*.31,z0=-.23,dx=-x0,dz=z-z0,l=Math.hypot(dx,dz);draw(PART.string,mul(g,mul(trs(x0/2,.035,(z0+z)/2,Math.atan2(dx,dz)),scaleM(1,1,l))));}
  if(!rl&&(rl!==null||me.clip.crossbow))draw(PART.bolt,mul(g,trs(0,.04,-.17)));}
}
function drawDot(g){ // collimated red dot: placed far along the sight line so it stays on target
 draw(dotM,mul(g,mul(trs(0,SIGHT.crossbow,-12),scaleM(.028,.028,.028))));}

/* ---------- screen input ---------- */
const keys={};let dragging=false,fireHeld=false;
const touch={move:null,look:null,mx:0,my:0},isTouch=matchMedia('(pointer:coarse)').matches;
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;keys[e.code]=true;if(!playing||xr||e.repeat)return;
 if(keypad){const d=e.key;if(/^[0-9]$/.test(d))pressKey(d);else if(d==='Backspace')pressKey('⌫');else if(d==='Escape'||e.code==='KeyE')pressKey('X');else if(d==='Enter')pressKey('OK');return;}
 if(e.code==='KeyE'){use();if(keypad&&document.pointerLockElement)document.exitPointerLock();}
 if(e.code==='KeyR')startReload(false);if(e.code==='KeyQ')cycle();if(e.code==='KeyF')me.flash=!me.flash;if(e.code==='KeyT')placeTrap();if(e.code==='KeyC')me.aim=!me.aim;
 if(e.code==='KeyG')toggleAmmo();
 if(/^Digit[1-5]$/.test(e.code))equip(ORDER[+e.code[5]-1]);
 if(e.code==='Escape'&&!document.pointerLockElement){playing=false;$('menu').style.display='flex';$('playFlat').textContent='Resume';}});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;fireHeld=false;});
addEventListener('contextmenu',e=>{if(playing)e.preventDefault();});
let everLocked=false;
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)everLocked=true;});
canvas.addEventListener('pointerdown',e=>{if(!playing||xr)return;
 if(e.pointerType==='touch'){if(e.clientX<innerWidth*.45&&touch.move===null){touch.move=e.pointerId;touch.sx=e.clientX;touch.sy=e.clientY;}else{touch.look=e.pointerId;touch.lx=e.clientX;touch.ly=e.clientY;}return;}
 dragging=true;if(document.pointerLockElement!==canvas){try{const p=canvas.requestPointerLock();if(p)p.catch(()=>{});}catch(_){}}
 if(e.button===2)me.aim=true;else if(document.pointerLockElement===canvas||!everLocked)fireHeld=true;});
function release(e){if(e.button===2)me.aim=false;else{dragging=false;fireHeld=false;}if(e.pointerId===touch.move){touch.move=null;touch.mx=touch.my=0;}if(e.pointerId===touch.look)touch.look=null;}
addEventListener('pointerup',release);addEventListener('pointercancel',release);
const look=(dx,dy,k)=>{if(me.aim&&me.cur==='rifle')k*=.25;me.yaw-=dx*k;me.pitch=clamp(me.pitch-dy*k,-1.4,1.4);};
addEventListener('pointermove',e=>{if(!playing||xr||keypad)return;
 if(e.pointerType==='touch'){if(e.pointerId===touch.move){touch.mx=clamp((e.clientX-touch.sx)/55,-1,1);touch.my=clamp((e.clientY-touch.sy)/55,-1,1);}
  if(e.pointerId===touch.look){look(e.clientX-touch.lx,e.clientY-touch.ly,.006);touch.lx=e.clientX;touch.ly=e.clientY;}return;}
 if(document.pointerLockElement===canvas||dragging)look(e.movementX,e.movementY,.0023);});
for(const [id,f] of [['tFire',()=>fireHeld=true],['tUse',()=>use()],['tSwap',cycle],['tReload',()=>startReload(false)],['tAim',()=>me.aim=!me.aim],['tTrap',placeTrap]])$(id).addEventListener('pointerdown',e=>{e.preventDefault();f();});
for(const k of PAD){const b=document.createElement('button');b.textContent=k;b.onclick=()=>{pressKey(k);b.blur();};$('padkeys').appendChild(b);}

/* ---------- VR ---------- */
const prevBtn={};let lastGunF=null,hands={};
function rigMatrix(){const c=Math.cos(me.yaw),s=Math.sin(me.yaw);
 return trs(me.x-(head.x*c+head.z*s),groundY(me.x,me.z),me.z-(-head.x*s+head.z*c),me.yaw);}
/* physical reload gestures, using world positions of both hands */
function vrReload(dt,L,R,gripL,gripHit,headPos){
 const r=me.rl;if(!r||r.auto!==undefined||!L||!R)return false;
 const g=R.ray,lp=[L.grip[12],L.grip[13],L.grip[14]];
 const fwdY=-g[9];if(lastGunF!==null&&dt>0&&r.stage==='close'&&(fwdY-lastGunF)/dt>3.2){closeAction();lastGunF=fwdY;return false;}lastGunF=fwdY;
 const belt=lp[1]<headPos[1]-.5&&Math.hypot(lp[0]-headPos[0],lp[2]-headPos[2])<.55;
 if(r.stage==='ammo'){
  if(!r.hold&&gripHit&&belt){r.hold=true;click(.3,1200);L.pulse(.4,40);return true;}
  if(r.hold){const port={revolver:[-.055,0,-.07],shotgun:[0,.03,-.13],rifle:[0,-.05,-.1],crossbow:[0,.05,-.15],m4:[0,-.13,-.02]}[r.w];
   if(dist3(lp,xf(g,port))<.13){insertAmmo();L.pulse(.8,60);R.pulse(.5,40);}
   else if(!gripL)r.hold=false;return true;}}
 else if(r.stage==='rack'||r.stage==='string'){const rack=r.stage==='rack';
  const at=xf(g,rack?[.075,.045,-.01]:[0,.04,-.2]);
  if(!r.hold&&gripHit&&dist3(lp,at)<.16){r.hold=true;const d=[lp[0]-g[12],lp[1]-g[13],lp[2]-g[14]];r.from=d[0]*g[8]+d[1]*g[9]+d[2]*g[10];L.pulse(.3,30);return true;}
  if(r.hold){if(!gripL){r.hold=false;if(r.stage==='rack')r.pull=0;return true;}
   const d=[lp[0]-g[12],lp[1]-g[13],lp[2]-g[14]],back=d[0]*g[8]+d[1]*g[9]+d[2]*g[10]-r.from;
   r.pull=clamp(back/(rack?.07:.15),0,1);
   if(r.pull>=1){L.pulse(.9,80);R.pulse(.5,40);if(rack){r.pull=0;finishReload();}else{r.stage='ammo';r.hold=false;click(.5,1500);}}return true;}}
 return false;}
function xrControls(frame,dt){
 let moveX=0,moveZ=0,run=false;hands={};const rig=rigMatrix(),btn={};
 for(const src of xr.inputSources){const gp=src.gamepad,h=src.handedness;if(h!=='left'&&h!=='right')continue;
  const ray=frame.getPose(src.targetRaySpace,refSpace),grip=src.gripSpace&&frame.getPose(src.gripSpace,refSpace);
  if(ray)hands[h]={ray:mul(rig,ray.transform.matrix),grip:mul(rig,(grip||ray).transform.matrix),
   pulse:(v,ms)=>{const a=gp&&gp.hapticActuators&&gp.hapticActuators[0];if(a&&a.pulse)a.pulse(v,ms);}};
  if(!gp)continue;
  const down=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed);
  const hit={};for(const i of [0,1,3,4,5]){const k=h+i,now=down(i);hit[i]=now&&!prevBtn[k];prevBtn[k]=now;}
  btn[h]={down,hit,ax:gp.axes.length>=4?gp.axes[2]:gp.axes[0]||0,ay:gp.axes.length>=4?gp.axes[3]:gp.axes[1]||0};}
 hapticHands=hands;
 const L=btn.left,R=btn.right,hw=mul(rig,head.m),headPos=[hw[12],hw[13],hw[14]];
 const atHead=h=>h&&h.grip[13]>headPos[1]-.06&&Math.hypot(h.grip[12]-headPos[0],h.grip[13]-headPos[1],h.grip[14]-headPos[2])<.3;
 for(const s of ['left','right'])if(btn[s]&&btn[s].hit[0]&&atHead(hands[s])){me.flash=!me.flash;click(.4,4000);hands[s].pulse(.6,40);}
 let used=false;
 if(L){if(Math.hypot(L.ax,L.ay)>.15){moveX=L.ax;moveZ=L.ay;}run=L.down(3);if(L.hit[4])cycle();if(L.hit[5]){me.yaw+=0;use();}}
 used=vrReload(dt,hands.left,hands.right,L&&L.down(1),L&&L.hit[1],headPos);
 if(L&&L.hit[1]&&!used)use();
 if(R){if(Math.abs(R.ax)>.7&&snapReady){me.yaw-=Math.sign(R.ax)*Math.PI/6;snapReady=false;}if(Math.abs(R.ax)<.3)snapReady=true;
  if(R.ay>.8&&Math.abs(R.ax)<.4&&trapReady){placeTrap();trapReady=false;}if(R.ay<.3)trapReady=true;
  const m=hands.right&&hands.right.ray;
  if(keypad&&m){keypadRay(m,R.hit[0]);if(R.hit[5])pressKey('X');me.cool=.5;}
  else{if(R.down(0)&&m&&!atHead(hands.right)){const sy=SIGHT[me.cur];attack(xf(m,[0,sy,-.02]),[-m[8],-m[9],-m[10]],hands.right);}
   if(R.hit[5])reloadButton();}
  if(R.hit[1])use();if(R.hit[4])cycle();if(R.hit[3])toggleAmmo();}
 me.aim=false;
 move(moveX,moveZ,headYaw(),run,dt);
 return hands;
}
/* keypad floats in front of the safe; point the right controller at it */
function keypadRay(m,press){const k=keypad;if(!k.place){const hw=mul(rigMatrix(),head.m),yaw=Math.atan2(hw[8],hw[10]);
  k.place=trs(hw[12]-Math.sin(yaw)*.8,hw[13]-.15,hw[14]-Math.cos(yaw)*.8,yaw);}
 const inv=rigidInv(k.place),o=xf(inv,[m[12],m[13],m[14]]),p=xf(inv,[m[12]-m[8],m[13]-m[9],m[14]-m[10]]),d=[p[0]-o[0],p[1]-o[1],p[2]-o[2]];
 k.hover=-1;if(d[2]<-.01){const t=-o[2]/d[2],u=(o[0]+d[0]*t)/.39+.5,v=.5-(o[1]+d[1]*t)/.52;
  if(u>=0&&u<1&&v>=0&&v<1){const col=Math.floor((u*384-16)/120),row=Math.floor((v*512-140)/91);if(col>=0&&col<3&&row>=0&&row<4)k.hover=row*3+col;}}
 if(press&&k.hover>=0)pressKey(PAD[k.hover]);
 if(keypad&&Math.hypot(safes[keypad.i].x-me.x,safes[keypad.i].z-me.z)>3)keypad=null;}
function xrFrame(time,frame){
 const s=frame.session;s.requestAnimationFrame(xrFrame);
 const dt=clamp((time-xrLast)/1000,0,.05);xrLast=time;
 const pose=frame.getViewerPose(refSpace);if(!pose)return;
 const hm=pose.transform.matrix,nx=hm[12],nz=hm[14];
 if(head.tracked&&!me.down&&!me.rooted){const c=Math.cos(me.yaw),si=Math.sin(me.yaw),dx=nx-head.x,dz=nz-head.z;me.x+=dx*c+dz*si;me.z+=-dx*si+dz*c;collide(me,.22);}
 head={x:nx,y:hm[13],z:nz,yaw:Math.atan2(hm[8],hm[10]),tracked:true,m:hm};
 xrControls(frame,dt);update(dt);
 // hands relative to the player, for teammates to see
 const gy=groundY(me.x,me.z),rel=h=>h?Array.from(mul(trs(-me.x,-gy,-me.z),h.grip),v=>Math.round(v*1000)/1000):null;localHands=[rel(hands.left),rel(hands.right)];
 if((hudDirty-=dt)<0){updateHud();hudDirty=keypad?.03:.12;}
 const rig=rigMatrix(),hw=mul(rig,hm),lh=hands.left,rh=hands.right,src=hw;
 const fp=[src[12],src[13],src[14]],fd=[-src[8],-src[9],-src[10]];
 const gunOn=rh&&!me.down&&!keypad;
 if(gunOn&&me.cur==='rifle'&&!me.rl){const g=rh.ray,o=xf(g,[0,SIGHT.rifle,-.25]),world=new Float32Array(g);world[12]=o[0];world[13]=o[1];world[14]=o[2];
  gl.bindFramebuffer(gl.FRAMEBUFFER,scopeFB);gl.viewport(0,0,SC,SC);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawWorld(mul(persp(.16,1,.3,600),rigidInv(world)),o,fp,fd,true);}
 const layer=s.renderState.baseLayer;gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
 gl.clearColor(...env.fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 for(const view of pose.views){const vpd=layer.getViewport(view);gl.viewport(vpd.x,vpd.y,vpd.width,vpd.height);
  const world=mul(rig,view.transform.matrix),vp=mul(view.projectionMatrix,rigidInv(world));
  drawWorld(vp,[world[12],world[13],world[14]],fp,fd);
  if(gunOn){const kick=me.cur==='knife'?-1.2:me.cur==='shotgun'?.35:.18,g=mul(rh.ray,trs(0,0,recoil*.05,0,recoil*kick));
   drawGun(g,me.cur,me.rl);if(me.cur==='crossbow')drawDot(g);
   if(me.cur==='rifle'&&!me.rl)panel(vp,mul(g,trs(0,SIGHT.rifle,-.022)),scopeTex,.064,.064,true);}
  if(lh){
   const r=me.rl;if(r&&r.hold&&r.stage==='ammo')draw({revolver:PART.loader,shotgun:PART.shell,rifle:PART.mag,crossbow:PART.bolt,m4:PART.m4mag}[r.w],lh.grip);
   else draw(HUNTER.hand,mul(lh.grip,trs(0,-.01,.03)));
   panel(vp,mul(lh.grip,trs(-.04,.14,.02,0,-.75)),wrist.t,.17,.252);}
  if(!keypad){gl.disable(gl.DEPTH_TEST);panel(vp,mul(hw,trs(0,-.24,-1.3)),msgP.t,1.1,.1375);gl.enable(gl.DEPTH_TEST);}
  else if(rh)draw(tracerM,mul(rh.ray,scaleM(.4,.4,1.5)));
  if(keypad&&keypad.place)panel(vp,keypad.place,padP.t,.39,.52);
  if(hurtFlash>0||me.down){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);gl.uniform1f(U.uAlpha,me.down?.55:hurtFlash*.6);
   draw(redM,mul(hw,trs(0,0,-.2)));gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.uniform1f(U.uAlpha,1);}
 }
}
async function enterVR(){audioInit();
 try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});
  await gl.makeXRCompatible();s.updateRenderState({baseLayer:new XRWebGLLayer(s,gl,{framebufferScaleFactor:.9}),depthFar:600});
  try{s.renderState.baseLayer.fixedFoveation=.7;}catch(_){}
  try{refSpace=await s.requestReferenceSpace('local-floor');}
  catch(_){const l=await s.requestReferenceSpace('local');refSpace=l.getOffsetReferenceSpace(new XRRigidTransform({x:0,y:-1.6,z:0}));}
  xr=s;head.tracked=false;xrLast=performance.now();begin();
  s.addEventListener('end',()=>{xr=null;playing=false;localHands=null;hapticHands={};gl.bindFramebuffer(gl.FRAMEBUFFER,null);$('menu').style.display='flex';if(over){$('menu').style.display='none';playing=true;}requestAnimationFrame(frame2d);});
  s.requestAnimationFrame(xrFrame);
 }catch(e){$('playVR').textContent='VR could not start here';$('playVR').disabled=true;}}

/* ---------- screen frame ---------- */
let last=performance.now(),hudT=0;
function frame2d(now){
 if(xr||now===last)return;requestAnimationFrame(frame2d);
 const dt=clamp((now-last)/1000,0,.05);last=now;
 const dpr=Math.min(devicePixelRatio||1,1.5),w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 if(playing){
  let fx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+touch.mx,fz=(keys.KeyS?1:0)-(keys.KeyW?1:0)+touch.my;
  if(keys.ArrowLeft)me.yaw+=2*dt;if(keys.ArrowRight)me.yaw-=2*dt;if(keys.ArrowUp)fz-=1;if(keys.ArrowDown)fz+=1;
  move(fx,fz,me.yaw,(keys.ShiftLeft||keys.ShiftRight||Math.hypot(touch.mx,touch.my)>.95)&&!me.aim,dt);
 }else if(Net.role!=='solo'){update(dt);} // keep the team game running behind the menu
 const eye=[me.x,groundY(me.x,me.z)+(me.down?.4:1.7),me.z],world=trs(eye[0],eye[1],eye[2],me.yaw,me.pitch+recoil*.03);
 const d=[-world[8],-world[9],-world[10]];
 if(playing){if((fireHeld||keys.Space)&&!keypad)attack(eye,d);if(isTouch)fireHeld=false;update(dt);
  if(keypad&&Math.hypot(safes[keypad.i].x-me.x,safes[keypad.i].z-me.z)>3)keypad=null;
  if((hudT-=dt)<0){updateHud();hudT=.08;}$('hurt').style.opacity=me.down?.55:hurtFlash*.6;}
 const scoped=me.aim&&me.cur==='rifle'&&!me.rl&&!me.down;
 $('scope').style.display=scoped?'block':'none';$('cross').style.display=me.aim?'none':'block';
 gl.viewport(0,0,w,h);gl.clearColor(...env.fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const asp=w/h,fov=scoped?.22:me.aim?.95:asp<1?1.45:1.2;
 drawWorld(mul(persp(fov,asp,.05,600),rigidInv(world)),eye,eye,d,scoped);
 if(playing&&!scoped&&!me.down){gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(U.uVP,false,mul(persp(me.aim?.95:1.1,asp,.02,50),rigidInv(world)));
  const sy=SIGHT[me.cur],off=Math.min(.24,asp*.2),swing=me.cur==='knife'?recoil:0,reload=me.rl?1:0,kick=me.cur==='shotgun'?.3:.15;
  const local=me.aim&&!me.rl&&me.cur!=='knife'?trs(0,-sy,-.34+recoil*.05,0,recoil*.06)
   :trs(off-swing*.15-reload*.1,-.2+reload*.04,-.5+recoil*.07-swing*.2,.04+swing*.5+reload*.5,recoil*kick);
  const g=mul(world,local);drawGun(g,me.cur,me.rl);if(me.cur==='crossbow')drawDot(g);
  if(me.rl&&me.rl.stage==='ammo'&&me.rl.auto!==undefined){const f=(me.rl.auto/RL_TIME[me.rl.w]*3)%1;
   draw({revolver:PART.loader,shotgun:PART.shell,rifle:PART.mag,crossbow:PART.bolt,m4:PART.m4mag}[me.rl.w],mul(g,trs(-.12*(1-f),-.2*(1-f),-.08)));}}
}

/* ---------- start ---------- */
function begin(){const first=!playing&&!stats.begun;playing=true;$('menu').style.display='none';hudDirty=0;
 if(first){stats.begun=true;stats.start=clock;
  say(inVR()?'Your map is on your left wrist. The revolver is on the table.':isTouch?'Left side to move, right side to look. Grab the revolver off the table.':'Click to look around. Grab the revolver off the table (E).',8);}}
function start(s){
 gl.enable(gl.DEPTH_TEST);buildWorld();setupRound(gameSeed);
 if(s&&s.me){Object.assign(me,s.me,{rl:null});Object.assign(bf,s.bf);env.t=s.time;setupRound(s.seed);Object.assign(codes,s.codes);s.opened.forEach((v,i)=>opened[i]=v);if(bf.dead)over=s.over;}
 pickTarget();updateEnv();
 $('playFlat').onclick=()=>{audioInit();begin();
  if(isTouch){for(const b of document.querySelectorAll('.tb'))b.style.display='block';$('stats').style.bottom='auto';$('stats').style.top='12px';}};
 $('host').onclick=()=>{audioInit();$('host').disabled=$('join').disabled=true;Net.host(t=>{$('net').textContent=t;if(Net.role==='solo'&&!t.endsWith('…'))$('host').disabled=$('join').disabled=false;});};
 $('join').onclick=()=>{audioInit();$('host').disabled=$('join').disabled=true;Net.join($('code').value,t=>{$('net').textContent=t;if(Net.role==='solo'&&!t.endsWith('…'))$('host').disabled=$('join').disabled=false;});};
 $('again').onclick=()=>{over=null;bf.dead=0;location.reload();};
 (async()=>{let ok=false;try{ok=!!navigator.xr&&await Promise.race([navigator.xr.isSessionSupported('immersive-vr'),new Promise(r=>setTimeout(()=>r(false),3000))]);}catch(_){}
  const b=$('playVR');b.disabled=!ok;b.textContent=ok?'Enter VR':'VR not available here';if(ok)b.onclick=enterVR;})();
 requestAnimationFrame(frame2d);
}
const hot=window.claude&&window.claude.hot;
if(hot&&hot.snapshot)hot.snapshot(()=>({me,bf,time:env.t,seed:gameSeed,codes,opened,over}));
if(hot&&hot.ready)hot.ready(start);else start(hot&&hot.data);
