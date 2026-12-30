"use strict";
/* sound, weapons, reloading, creatures, safes, rules */

/* ---------- audio ---------- */
let ac=null,noiseBuf=null,windG=null;
function audioInit(){if(ac){ac.resume();return;}try{ac=new (window.AudioContext||window.webkitAudioContext)();
 noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const s=ac.createBufferSource(),f=ac.createBiquadFilter();windG=ac.createGain();s.buffer=noiseBuf;s.loop=true;f.type='bandpass';f.frequency.value=320;f.Q.value=.8;windG.gain.value=.03;s.connect(f).connect(windG).connect(ac.destination);s.start();}catch(e){ac=null;}}
function out(vol,pan){const g=ac.createGain();g.gain.value=vol;if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=pan;g.connect(p).connect(ac.destination);}else g.connect(ac.destination);return g;}
function boom(vol,freq,dur,pan=0,delay=0){if(!ac)return;const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=out(vol,pan),t=ac.currentTime+delay;
 s.buffer=noiseBuf;f.type='lowpass';f.frequency.value=freq;g.gain.setValueAtTime(Math.max(.002,vol),t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f).connect(g);s.start(t,Math.random());s.stop(t+dur);}
function tone(f0,f1,dur,vol,type='sawtooth',pan=0,cut=900,delay=0){if(!ac||vol<=.001)return;const o=ac.createOscillator(),g=out(.001,pan),f=ac.createBiquadFilter(),t=ac.currentTime+delay;
 o.type=type;f.type='lowpass';f.frequency.value=cut;o.frequency.setValueAtTime(f0,t);o.frequency.linearRampToValueAtTime(f1,t+dur*.4);o.frequency.linearRampToValueAtTime(f0*.7,t+dur);
 g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(vol,t+dur*.2);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(f).connect(g);o.start(t);o.stop(t+dur);}
const click=(v=.3,f=3500)=>boom(v,f,.05);

/* ---------- state ---------- */
const WEAPONS={
 knife:{name:'Hunting Knife',dmg:40,rate:.55,range:3,clip:0},
 revolver:{name:'Revolver',dmg:34,rate:.38,range:90,clip:6,spread:.006,give:24},
 shotgun:{name:'Shotgun',dmg:17,rate:.55,range:40,clip:2,spread:.065,pellets:9,give:16},
 rifle:{name:'Scoped Rifle',dmg:95,rate:1,range:240,clip:5,spread:.001,give:20},
 crossbow:{name:'Crossbow',dmg:130,rate:.5,range:80,clip:1,spread:.003,give:10,quiet:true},
  m4:{name:'M4 Carbine',dmg:55,rate:.09,range:200,clip:30,spread:.012,give:60},
};
const ORDER=Object.keys(WEAPONS);
const START={x:0,z:215,yaw:0};
const me={x:START.x,z:START.z,yaw:0,pitch:0,hp:100,have:{knife:true},cur:'knife',clip:{},ammo:{},cool:0,rl:null,flash:true,down:0,rooted:0,traps:1,silver:false,looted:{},aim:false};
const BF_BASE=5000;
const bf={x:-70,z:-160,yaw:0,hp:BF_BASE,max:BF_BASE,state:'roam',tx:0,tz:0,t:0,atk:0,walk:0,step:0,dead:0,howl:9,swing:0,roar:0,trapped:0,flees:0,moving:false,knock:20};
const codes={};            // safe index -> code the team has read
const codeOf=[],opened=safes.map(()=>false);
const traps=[];            // armed traps in the world {x,z,shut}
const creatures=[];
const peers={};            // teammates by id
const prints=[],bits=[],tracers=[],arrows=[];
let gameSeed=1+(Math.random()*1e9|0),over=null,clock=0,message='',messageT=0,muzzle=0,muzzleAt=[0,0,0],recoil=0,hurtFlash=0,hudDirty=0,keypad=null,heart=0,stats={shots:0,start:0};
const say=(s,t=4)=>{message=s;messageT=t;hudDirty=0;};
const compass=(dx,dz)=>['north','northeast','east','southeast','south','southwest','west','northwest'][(Math.round(Math.atan2(dx,-dz)/.7854)+8)%8];
function panTo(x,z){const dx=x-me.x,dz=z-me.z,d=Math.hypot(dx,dz)||1,yaw=headYaw();return clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/d,-1,1);}
const loud=(x,z,range)=>clamp(1-Math.hypot(x-me.x,z-me.z)/range,0,1);

/* codes, note places and wildlife come from the shared seed so every player agrees */
function setupRound(s){gameSeed=s;let r=s%2147483646+1;const R=()=>(r=(r*48271)%2147483647)/2147483647;
 for(let i=items.length-1;i>=0;i--)if(items[i].type==='note')items.splice(i,1);
 const spots=POIS.map((p,i)=>i).filter(i=>i>0).sort(()=>R()-.5);
 safes.forEach((sf,i)=>{codeOf[i]=String(1000+(R()*9000|0));let k=spots.findIndex(j=>POIS[j].name!==sf.name);const p=POIS[spots.splice(k,1)[0]];
  let x=p.x+2,z=p.z+3;if(p.kind==='cave'){x=p.x+Math.sin(p.door+3.14)*3;z=p.z+Math.cos(p.door+3.14)*3;}if(p.kind==='village'){x=p.x-2;z=p.z+2;}if(p.kind==='tower'){x=p.x;z=p.z;}
  addItem('note',x,z,.45,{safe:i});});
 creatures.length=0;
 const add=(type,x,z,hp)=>creatures.push({id:creatures.length,type,x,z,hx:x,hz:z,yaw:R()*6,hp,max:hp,state:'idle',t:0,atk:0,walk:0,dead:0,moving:false,tx:x,tz:z});
 const spot=()=>{for(;;){const x=R()*500-250,z=R()*500-250;if(Math.hypot(x,z-215)>60&&clearOfPOI(x,z,2))return [x,z];}};
 for(let i=0;i<14;i++)add('deer',...spot(),60);
 for(let k=0;k<3;k++){const [x,z]=spot();for(let i=0;i<3;i++)add('wolf',x+i*2.5,z+(i%2)*3,80);}
 for(let i=0;i<4;i++)add('bear',...spot(),320);
}
const players=()=>[{x:me.x,z:me.z,down:me.down,id:'me'},...Object.entries(peers).map(([id,p])=>({x:p.x,z:p.z,down:p.down,id}))];
const teamSize=()=>1+Object.keys(peers).length;
function rescale(){const max=Math.round(BF_BASE*(1+.8*(teamSize()-1))),f=bf.hp/bf.max;bf.max=max;bf.hp=max*f;}

/* ---------- creature AI (only the host or solo player runs this) ---------- */
function stepToward(c,gx,gz,speed,rad,dt){const ex=gx-c.x,ez=gz-c.z,el=Math.hypot(ex,ez);c.moving=false;
 const face=Math.atan2(-ex,-ez);c.yaw+=wrap(face-c.yaw)*Math.min(1,dt*6);
 if(!speed||el<.4)return 0;const ox=c.x,oz=c.z,s=Math.min(el,speed*dt),p={x:c.x+ex/el*s,z:c.z+ez/el*s};collide(p,rad);
 if(Math.hypot(p.x-ox,p.z-oz)<s*.35){p.x=ox-ez/el*s;p.z=oz+ex/el*s;collide(p,rad);}
 c.x=p.x;c.z=p.z;const moved=Math.hypot(p.x-ox,p.z-oz);c.moving=moved>dt*.3;c.walk+=moved*(c.type?3.4:1.9);return moved;}
function nearestPlayer(x,z){let best=null,bd=1e9;for(const p of players()){if(p.down)continue;const d=Math.hypot(p.x-x,p.z-z);if(d<bd){bd=d;best=p;}}return [best,bd];}
function hurtPlayer(id,n,why){if(id==='me')hurt(n,why);else Net.send(id,{t:'hurt',n,why});}
function trapCheck(x,z){for(let i=0;i<traps.length;i++){const t=traps[i];if(!t.shut&&Math.hypot(t.x-x,t.z-z)<.75){t.shut=12;tone(1800,200,.18,loud(t.x,t.z,80)*.8,'square',panTo(t.x,t.z),5000);return t;}}return null;}
function updateCreature(c,dt){
 if(c.dead){c.dead+=dt;if(c.dead>100){const [,d]=nearestPlayer(c.hx,c.hz);if(d>60){c.dead=0;c.hp=c.max;c.x=c.hx;c.z=c.hz;c.state='idle';}}return;}
 const [p,d]=nearestPlayer(c.x,c.z);c.t-=dt;c.atk-=dt;const n=env.night;
 if(d>150){c.moving=false;return;}
 if(c.rooted>0){c.rooted-=dt;c.moving=false;return;}
 let speed=1,gx=c.tx,gz=c.tz,rad=c.type==='bear'?.7:.4;
 if(c.type==='deer'){if(p&&d<(n>.5?12:18)){c.state='flee';c.t=4;}
  if(c.state==='flee'){speed=8;gx=c.x+(c.x-(p?p.x:0));gz=c.z+(c.z-(p?p.z:0));if(c.t<0)c.state='idle';}}
 else if(c.type==='wolf'){if(p&&d<(n>.5?34:20)&&c.hp>c.max*.3){if(c.state!=='hunt')tone(300,520,1.4,loud(c.x,c.z,70)*.4,'triangle',panTo(c.x,c.z),1500);c.state='hunt';c.t=5;}
  if(c.state==='hunt'&&p){speed=5.4+n;gx=p.x;gz=p.z;if(d<1.5){speed=0;if(c.atk<0){c.atk=1.2;hurtPlayer(p.id,7+n*4,'A wolf');}}if(c.t<0||d>50)c.state='idle';}
  if(c.hp<=c.max*.3){speed=6;gx=c.x+(c.x-(p?p.x:0));gz=c.z+(c.z-(p?p.z:0));}}
 else{if(p&&d<(n>.5?17:12)){if(c.state!=='hunt')tone(90,150,1.3,loud(c.x,c.z,60)*.7,'sawtooth',panTo(c.x,c.z),600);c.state='hunt';c.t=7;}
  if(c.state==='hunt'&&p){speed=4.8;gx=p.x;gz=p.z;if(d<2.2){speed=0;if(c.atk<0){c.atk=1.8;hurtPlayer(p.id,22,'A bear');}}if(c.t<0||d>35)c.state='idle';}}
 if(c.state==='idle'){if(c.t<0){c.t=5+Math.random()*9;c.tx=c.hx+(Math.random()-.5)*30;c.tz=c.hz+(Math.random()-.5)*30;}speed=Math.hypot(c.tx-c.x,c.tz-c.z)>1?.9:0;gx=c.tx;gz=c.tz;}
 stepToward(c,gx,gz,speed,rad,dt);
 if(c.moving&&trapCheck(c.x,c.z)){c.rooted=8;damageCreature(c,45);}
}
function pickTarget(){const list=players().filter(p=>!p.down),q=list[Math.random()*list.length|0];
 if(Math.random()<(env.night>.5?.25:.55)||!q){const p=POIS[1+(Math.random()*(POIS.length-1)|0)];bf.tx=p.x+(Math.random()-.5)*40;bf.tz=p.z+(Math.random()-.5)*40;}
 else{const r=env.night>.5?45:120;bf.tx=clamp(q.x+(Math.random()-.5)*r,-260,260);bf.tz=clamp(q.z+(Math.random()-.5)*r,-260,260);}}
function updateBigfoot(dt){
 bf.swing=Math.max(0,bf.swing-dt);bf.roar=Math.max(0,bf.roar-dt);
  bf.tracked=Math.max(0,(bf.tracked||0)-dt);
 if(bf.dead){bf.dead+=dt;bf.moving=false;return;}
 const n=env.night,[p,d]=nearestPlayer(bf.x,bf.z),team=teamSize(),rage=bf.hp<bf.max*.25;
 bf.t-=dt;bf.atk-=dt;bf.howl-=dt;bf.knock-=dt;
 if(bf.howl<0){bf.howl=(n>.5?16:28)+Math.random()*18;event({t:'howl',x:bf.x,z:bf.z});}
 if(bf.knock<0){bf.knock=14+Math.random()*25;if(n>.4)event({t:'knock',x:bf.x,z:bf.z});}
 if(bf.trapped>0){bf.trapped-=dt;bf.moving=false;if(bf.trapped<=0){bf.state='charge';bf.t=15;roar();}return;}
 if(bf.roar>0){bf.moving=false;if(p)stepToward(bf,p.x,p.z,0,.7,dt);return;}
 let speed=2.1+n,gx=bf.tx,gz=bf.tz;
 const sense=30+n*22+(team-1)*3;
 if(!p&&bf.state!=='flee')bf.state='roam';
 if(bf.state==='roam'){if(Math.hypot(bf.tx-bf.x,bf.tz-bf.z)<4||bf.t<0){pickTarget();bf.t=45;}
  if(p&&d<sense){bf.state='stalk';bf.t=8-n*4;event({t:'say',s:'Something is watching you…'});}}
 else if(bf.state==='investigate'){speed=4+n*1.5;if(p&&d<sense){bf.state='stalk';bf.t=3;}else if(Math.hypot(bf.tx-bf.x,bf.tz-bf.z)<5||bf.t<0){bf.state='roam';bf.t=0;}}
 else if(bf.state==='stalk'&&p){speed=d>24?2.4:1.1;gx=p.x;gz=p.z;if(d<14+n*6||bf.t<0){bf.state='charge';bf.t=16;roar();}if(d>sense+25){bf.state='roam';bf.t=0;}}
 else if(bf.state==='charge'&&p){speed=(5.3+n*1.5+(rage?.6:0))*(1+(team-1)*.04);gx=p.x;gz=p.z;
  if(d<2.5){speed=0;if(bf.atk<0){bf.atk=(rage?1.1:1.5)-(team-1)*.1;bf.swing=.6;hurtPlayer(p.id,(22+(team-1)*3)*(1+n*.8),'Bigfoot');}}if(d>60||bf.t<0){bf.state='roam';bf.t=0;}}
 else if(bf.state==='flee'){speed=10.5;gx=bf.tx;gz=bf.tz;if(bf.t<0||Math.hypot(bf.tx-bf.x,bf.tz-bf.z)<5){bf.state='roam';bf.t=0;bf.hp=Math.min(bf.max,bf.hp+bf.max*.03);}}
 else{bf.state='roam';}
 const moved=stepToward(bf,gx,gz,speed,.7,dt);bf.step+=moved;
 if(bf.step>1.6){bf.step=0;event({t:'step',x:bf.x,z:bf.z,yaw:bf.yaw});}
 if(bf.moving&&trapCheck(bf.x,bf.z)){bf.trapped=Math.max(3,7-(team-1));damageBigfoot(220,false);event({t:'say',s:'Bigfoot is caught in a trap! Shoot!'});}
}
function roar(){bf.roar=1.1;event({t:'roar',x:bf.x,z:bf.z});}

/* things everyone should hear or see */
function event(e){applyEvent(e);Net.broadcast(e);}
function applyEvent(e){
 if(e.t==='say')say(e.s,3);
 else if(e.t==='howl'){const v=clamp(1-Math.hypot(e.x-me.x,e.z-me.z)/400,.1,.8),pan=panTo(e.x,e.z);tone(170,390,3.2,v*.45,'sawtooth',pan,1100);tone(113,255,3.2,v*.4,'square',pan,700);tone(166,380,2.6,v*.12,'sawtooth',-pan,500,1.6);
  if(!me.down&&!over)say('A howl echoes from the '+compass(e.x-me.x,e.z-me.z)+(Math.hypot(e.x-me.x,e.z-me.z)<60?'. It is CLOSE.':'.'),4);}
 else if(e.t==='knock'){const v=loud(e.x,e.z,220),pan=panTo(e.x,e.z);for(let i=0;i<3;i++)boom(v,420,.13,pan,i*.42);}
 else if(e.t==='roar'){const v=Math.max(.12,loud(e.x,e.z,110)),pan=panTo(e.x,e.z);tone(95,210,1.6,v*.8,'sawtooth',pan,1400);tone(140,330,1.4,v*.5,'square',pan,1800);boom(v*.6,900,1.4,pan);if(v>.4)say('IT\'S CHARGING!',2);}
 else if(e.t==='step'){const side=prints.length%2?1:-1;prints.push({x:e.x+Math.cos(e.yaw)*.32*side,z:e.z-Math.sin(e.yaw)*.32*side,yaw:e.yaw});if(prints.length>260)prints.shift();
  const v=loud(e.x,e.z,50);if(v>0){boom(v*.8,130,.25,panTo(e.x,e.z));if(v>.6)pulseAll(v*.4,50);}}
 else if(e.t==='code'){if(!codes[e.i]){codes[e.i]=codeOf[e.i];say(`Note: safe at ${safes[e.i].name}, code ${codeOf[e.i]}`,6);click(.3,6000);}}
 else if(e.t==='open'){if(!opened[e.i]){opened[e.i]=true;say(`The safe at ${safes[e.i].name} is open!`,4);tone(300,600,.4,loud(safes[e.i].x,safes[e.i].z,60)*.3,'square');}}
 else if(e.t==='win'){over=e;tone(220,70,3,.6);say('BIGFOOT IS DEAD.',30);}
}

/* ---------- damage ---------- */
function hurt(n,why){if(me.down||over)return;me.hp-=n;hurtFlash=.7;boom(.7,500,.35);pulseAll(1,200);
 if(me.hp<=0){me.hp=0;me.down=teamSize()>1?30:7;me.rl=null;keypad=null;say(why+' took you down.'+(teamSize()>1?' A teammate can revive you.':' Waking up in the trailer…'),6);}}
function revive(full){me.down=0;me.hp=full?100:45;if(full){me.x=START.x;me.z=START.z;}me.rooted=0;}
function damageCreature(c,dmg){if(c.dead)return;c.hp-=dmg;if(c.type==='deer')c.state='flee',c.t=6;else c.state='hunt',c.t=8;if(c.hp<=0){c.dead=.001;c.moving=false;}}
function damageBigfoot(dmg,head,tr){if(bf.dead)return;if(tr)bf.tracked=20;const before=bf.hp;
 bf.hp-=dmg*(1-.35*env.night)*(bf.trapped>0?1.5:1);
 if(bf.hp<=0){bf.hp=0;bf.dead=.001;bf.moving=false;event({t:'win',time:Math.round(clock-stats.start),team:teamSize()});return;}
 const third=bf.max/3;
 if(bf.flees<2&&before>=bf.max-third*(bf.flees+1)&&bf.hp<bf.max-third*(bf.flees+1)&&bf.trapped<=0){bf.flees++;bf.state='flee';bf.t=13;
  const [p]=nearestPlayer(bf.x,bf.z),a=p?Math.atan2(bf.x-p.x,bf.z-p.z):Math.random()*6;bf.tx=clamp(bf.x+Math.sin(a)*100,-260,260);bf.tz=clamp(bf.z+Math.cos(a)*100,-260,260);event({t:'say',s:'It\'s wounded and running! Follow the tracks.'});}
 else if(bf.state!=='flee'&&bf.state!=='charge'){bf.state='charge';bf.t=16;roar();}
}
/* a hit reported by any player */
function applyHit(target,dmg,head,tr){if(target==='bf')damageBigfoot(dmg,head,tr);else if(creatures[target])damageCreature(creatures[target],dmg);}

/* ---------- shooting ---------- */
function raySphere(o,d,c,r){const x=c[0]-o[0],y=c[1]-o[1],z=c[2]-o[2],t=x*d[0]+y*d[1]+z*d[2];if(t<0)return Infinity;
 const q=x*x+y*y+z*z-t*t;return q<r*r?Math.max(0,t-Math.sqrt(r*r-q)):Infinity;}
function hitSpheres(){const list=[];if(!bf.dead){const y=groundY(bf.x,bf.z),f=[-Math.sin(bf.yaw),-Math.cos(bf.yaw)];
  list.push({id:'bf',head:true,c:[bf.x+f[0]*.2,y+2.96,bf.z+f[1]*.2],r:.34},{id:'bf',c:[bf.x,y+2.15,bf.z],r:.72},{id:'bf',c:[bf.x,y+1.45,bf.z],r:.55},{id:'bf',c:[bf.x,y+.65,bf.z],r:.5});}
 for(const c of creatures){if(c.dead||Math.hypot(c.x-me.x,c.z-me.z)>250)continue;const o=BEASTS[c.type].o,y=groundY(c.x,c.z),f=[-Math.sin(c.yaw),-Math.cos(c.yaw)],hz=o.len+o.neck;
  list.push({id:c.id,head:true,c:[c.x+f[0]*hz,y+o.h+o.rise,c.z+f[1]*hz],r:o.hr*1.2},{id:c.id,c:[c.x,y+o.h,c.z],r:o.w*1.5},
   {id:c.id,c:[c.x+f[0]*o.len*.7,y+o.h,c.z+f[1]*o.len*.7],r:o.w*1.3},{id:c.id,c:[c.x-f[0]*o.len*.7,y+o.h,c.z-f[1]*o.len*.7],r:o.w*1.3});}
 return list;}
function attack(o,d,hand){
 const w=WEAPONS[me.cur];if(me.cool>0||me.down||over||keypad)return;
 if(w.clip){if(me.rl){if(hand||me.rl.auto===undefined){click(.2);me.cool=.3;}return;}
  if(!(me.clip[me.cur]>0)){click(.25);me.cool=.35;say(hand?'Empty! Press B to reload.':'Empty. Press R to reload.',1.5);if(!hand)startReload(false);return;}}
 me.cool=w.rate;recoil=1;stats.shots++;
 if(w.clip){me.clip[me.cur]--;muzzle=w.quiet?0:.08;muzzleAt=[o[0]+d[0],o[1]+d[1],o[2]+d[2]];
  if(w.quiet)tone(500,90,.15,.3,'triangle');else{const f=me.cur==='rifle'?3000:me.cur==='shotgun'?1400:2000;boom(1,f,me.cur==='revolver'?.25:.5);boom(.35,500,1.4,0,.05);
   Net.noise(me.cur);if(Net.isHost())hearShot(me.x,me.z);}
 }else boom(.15,3000,.12);
 if(hand&&hand.pulse)hand.pulse(w.quiet?.35:1,me.cur==='shotgun'?150:80);
 const spheres=hitSpheres(),hits={},mult=(me.silver&&w.clip?1.4:1);
 for(let p=0;p<(w.pellets||1);p++){const s=(w.spread||0)*(me.aim?.6:1),v=[d[0]+(Math.random()-.5)*s,d[1]+(Math.random()-.5)*s,d[2]+(Math.random()-.5)*s],l=Math.hypot(...v);v[0]/=l;v[1]/=l;v[2]/=l;
  let best=null,t=w.range;for(const sp of spheres){let k=raySphere(o,v,sp.c,sp.r);if(k<t){t=k;best=sp;}}
  if(!w.clip){best=null;t=w.range;for(const sp of spheres){const k=raySphere(o,v,sp.c,sp.r+.35);if(k<t){t=k;best=sp;}}}
  for(let k=.3;k<t;k+=.3)if(blocked(o[0]+v[0]*k,o[1]+v[1]*k,o[2]+v[2]*k)){t=k;best=null;break;}
  if(best){const h=hits[best.id]||(hits[best.id]={dmg:0,head:false});h.dmg+=w.dmg*mult*(best.head?2:1);h.head=h.head||best.head;
   for(let i=0;i<3;i++)bits.push({x:o[0]+v[0]*t,y:o[1]+v[1]*t,z:o[2]+v[2]*t,vx:(Math.random()-.5)*3,vy:Math.random()*2.5,vz:(Math.random()-.5)*3,t:.6});}
  if(me.cur==='crossbow')arrows.push({o:[o[0],o[1],o[2]],d:v,at:0,end:t,t:8});
  else if(w.clip)tracers.push({o:[o[0]+v[0]*1.2,o[1]+v[1]*1.2,o[2]+v[2]*1.2],d:v,len:Math.max(0,t-1.2),t:.2});}
 for(const [id,h] of Object.entries(hits)){const target=id==='bf'?'bf':+id;
      const tr=ammoType==='tracer';
  if(target==='bf'){say(h.head?'HEADSHOT!':'Hit!',1);tone(260,120,.5,.25,'sawtooth',panTo(bf.x,bf.z));}
  if(Net.isHost())applyHit(target,h.dmg,h.head,tr);else Net.toHost({t:'hit',id:target,dmg:h.dmg,head:h.head,tr});}
}
function hearShot(x,z){if(!bf.dead&&bf.state==='roam'&&Math.hypot(bf.x-x,bf.z-z)<200){bf.state='investigate';bf.tx=x;bf.tz=z;bf.t=35;}}

/* ---------- reloading ----------
   VR steps are physical: open, take ammo from your belt, load it, close or rack.
   Desktop plays the same steps on a timer. */
const RL_TIME={revolver:2.2,shotgun:2,rifle:2.4,crossbow:2,m4:2.2};
function startReload(manual){const k=me.cur,w=WEAPONS[k];if(!w.clip||me.rl||me.down)return false;
 if(me.clip[k]>=w.clip){return false;}
 if(!(me.ammo[k]>0)){say('No ammo. Search houses, caves and safes.',2.5);click();return false;}
 me.rl={w:k,stage:k==='crossbow'?'string':'ammo',hold:false,pull:0};
 if(!manual){me.rl.auto=0;}
 if(k==='rifle'){me.clip[k]&&(me.ammo[k]+=me.clip[k]);me.clip[k]=0;}
 if(k==='revolver'){me.ammo[k]+=me.clip[k]||0;me.clip[k]=0;}
 click(.4,2200);boom(.15,1200,.12,0,.12);return true;}
function loadRounds(){const k=me.rl.w,w=WEAPONS[k],n=Math.min(k==='shotgun'?1:w.clip-me.clip[k],me.ammo[k],w.clip-me.clip[k]);me.clip[k]+=n;me.ammo[k]-=n;}
function insertAmmo(){const r=me.rl;if(!r||r.stage!=='ammo')return;r.hold=false;click(.45,3000);
 loadRounds();
 if(r.w==='shotgun'){if(me.clip.shotgun>=2||!me.ammo.shotgun)r.stage='close';}
 else if(r.w==='revolver')r.stage='close';
 else if(r.w==='rifle')r.stage='rack';
 else finishReload();}
function finishReload(){me.rl=null;click(.5,1800);boom(.2,900,.1,0,.07);me.cool=.25;}
function closeAction(){if(me.rl&&me.rl.stage==='close')finishReload();}
function reloadButton(){ // B in VR
 if(!me.rl)startReload(true);else if(me.rl.stage==='close')finishReload();else if(me.rl.w==='shotgun'&&me.clip.shotgun>0)finishReload();}
function autoReload(dt){const r=me.rl;if(!r||r.auto===undefined)return;const total=RL_TIME[r.w],before=r.auto/total;r.auto+=dt;const f=r.auto/total;
 if(r.w==='crossbow'){r.pull=clamp(f*2,0,1);if(before<.5&&f>=.5){r.stage='ammo';click(.4,1500);}if(f>=1){loadRounds();finishReload();}return;}
 if(r.w==='shotgun'){for(const at of [.33,.62])if(before<at&&f>=at&&r.stage==='ammo'){insertAmmo();}if(f>=1)finishReload();return;}
 if(before<.55&&f>=.55)insertAmmo();if(r.w==='rifle'&&me.rl)r.pull=f>.65?Math.sin(clamp((f-.65)/.35,0,1)*3.14):0;if(f>=1&&me.rl)finishReload();}
function reloadPrompt(){const r=me.rl;if(!r)return'';if(r.auto!==undefined)return'Reloading…';
 if(r.stage==='string')return'Left hand: grip the string and pull it back';
 if(r.stage==='ammo')return r.hold?({revolver:'Push the speed loader into the cylinder',shotgun:'Push the shell into the breech',rifle:'Push the magazine into the rifle',crossbow:'Lay the bolt on the rail',m4:'Push the magazine into the carbine'})[r.w]:'Left hand: grip at your hip to grab '+({revolver:'a speed loader',shotgun:'a shell',rifle:'a magazine',crossbow:'a bolt',m4:'a magazine'})[r.w];
 if(r.stage==='rack')return'Left hand: grip the bolt and pull it back';
 return r.w==='shotgun'?'Flick up or press B to snap it shut':'Flick or press B to close the cylinder';}

/* ---------- weapons switching, items, safes, traps ---------- */
let ammoType='fmj';
function toggleAmmo(){ammoType=ammoType==='fmj'?'tracer':'fmj';say(ammoType==='fmj'?'FMJ rounds: more damage, punch through cover.':'Tracking rounds: hits mark Bigfoot on the map for 20 seconds.',3);}
function cycle(){const own=ORDER.filter(k=>me.have[k]);me.cur=own[(own.indexOf(me.cur)+1)%own.length];me.rl=null;say(WEAPONS[me.cur].name,1.5);}
function equip(k){if(me.have[k]){me.cur=k;me.rl=null;}}
function placeTrap(){if(me.down||over)return;if(!me.traps){say('No bear traps. Find more around the map.',2);return;}
 me.traps--;const yaw=headYaw(),x=me.x-Math.sin(yaw)*1.5,z=me.z-Math.cos(yaw)*1.5;
 if(Net.isHost())addTrap(x,z);else Net.toHost({t:'trap',x,z});click(.6,900);say('Bear trap set.',2);}
function addTrap(x,z){traps.push({x,z,shut:0});if(traps.length>30)traps.shift();}
/* what would the use button do right now */
function target(){
 for(const [id,p] of Object.entries(peers))if(p.down&&Math.hypot(p.x-me.x,p.z-me.z)<2.4)return {kind:'revive',id,label:'revive your teammate'};
 let best=null,bd=2.4;for(const it of items){if(it.taken)continue;const d=Math.hypot(it.x-me.x,it.z-me.z);if(d<bd){bd=d;best=it;}}
 for(let i=0;i<safes.length;i++){const s=safes[i],d=Math.hypot(s.x-me.x,s.z-me.z);
  if(d<2.2&&d-.4<bd){if(!opened[i])return {kind:'safe',i,label:'use the safe'};if(!me.looted[i])return {kind:'loot',i,label:'loot the safe'};}}
 if(best)return {kind:'item',it:best,label:best.type==='note'?'read the note':'take '+({ammo:'ammo',medkit:'the medkit',trap:'the bear trap'}[best.type]||WEAPONS[best.type].name)};
 return null;}
function giveAmmo(k){for(const g of ORDER)if(g!=='knife'&&me.have[g])me.ammo[g]=(me.ammo[g]||0)+Math.ceil(WEAPONS[g].give*k);}
function use(){if(me.down||over)return;const t=target();if(!t)return;
 if(t.kind==='revive'){if(Net.isHost())Net.send(t.id,{t:'revive'});else Net.toHost({t:'revive',id:t.id});say('Teammate revived.',2);peers[t.id].down=0;return;}
 if(t.kind==='safe'){keypad={i:t.i,entry:'',msg:codes[t.i]?'Code: '+codes[t.i]:'Find the note with the code',place:null};click(.3);return;}
if(t.kind==='loot'){me.looted[t.i]=true;if(safes[t.i].gun){me.have.m4=true;me.clip.m4=WEAPONS.m4.clip;me.ammo.m4=(me.ammo.m4||0)+60;me.cur='m4';me.rl=null;say('Gun safe: M4 carbine and 60 rounds of 5.56.',7);tone(500,1000,.5,.3,'triangle');return;}me.hp=100;me.traps+=2;giveAmmo(1);let extra='';if(!me.silver){me.silver=true;extra=' Silver rounds: your guns hit 40% harder.';}
  say('Loot: ammo, full health, 2 bear traps.'+extra,6);tone(500,1000,.5,.3,'triangle');return;}
 const it=t.it,w=WEAPONS[it.type];
 if(it.type==='note'){event({t:'code',i:it.safe});if(!Net.isHost())Net.toHost({t:'code',i:it.safe});say(`Note: safe at ${safes[it.safe].name}, code ${codeOf[it.safe]}`,6);return;}
 if(it.type==='medkit'){if(me.hp>=100){say('Health is already full.',1.5);return;}me.hp=Math.min(100,me.hp+60);say('Medkit: +60 health',2);}
 else if(it.type==='trap'){me.traps++;say('Bear trap. Press '+(inVR()?'the right stick down':'T')+' to set it.',3);}
 else if(it.type==='ammo'){if(ORDER.every(k=>k==='knife'||!me.have[k])){say('Ammo. Find a gun first.',2);return;}giveAmmo(.6);say('Ammo for all your guns',2);}
 else{const fresh=!me.have[it.type];me.have[it.type]=true;if(fresh){me.clip[it.type]=w.clip;me.ammo[it.type]=w.give;me.cur=it.type;me.rl=null;}else me.ammo[it.type]+=w.give;
  say((fresh?'Found: ':'More ammo: ')+w.name,3);}
 it.taken=true;it.back=it.type==='ammo'?75:it.type==='medkit'?100:it.type==='trap'?150:200;tone(500,900,.25,.2,'triangle');}
const PAD=['1','2','3','4','5','6','7','8','9','X','0','OK'];
function pressKey(k){if(!keypad)return;if(k==='X'){keypad=null;return;}
 if(k==='⌫'){keypad.entry=keypad.entry.slice(0,-1);return;}
 if(k!=='OK'){if(keypad.entry.length<4){keypad.entry+=k;tone(700+ +k*60,700+ +k*60,.08,.2,'square',0,3000);}if(keypad.entry.length<4)return;}
 if(keypad.entry===codeOf[keypad.i]){const i=keypad.i;keypad=null;event({t:'open',i});if(!Net.isHost())Net.toHost({t:'open',i});}
 else{keypad.entry='';keypad.msg='Wrong code';tone(150,100,.4,.3,'square');}}

/* ---------- per-frame ---------- */
function update(dt){
 clock+=dt;me.cool-=dt;me.rooted=Math.max(0,me.rooted-dt);muzzle=Math.max(0,muzzle-dt);recoil=Math.max(0,recoil-dt*(me.cur==='shotgun'?3.5:6));hurtFlash=Math.max(0,hurtFlash-dt);messageT-=dt;
 env.t=(env.t+dt/DAY_LENGTH*(env.night>.9?1.35:1))%1;const wasNight=env.night;updateEnv();
 if(wasNight<.5&&env.night>=.5){say('Night has fallen. Bigfoot is stronger now.',6);tone(80,60,3,.4,'sawtooth',0,300);}
 if(wasNight>.5&&env.night<=.5)say('The sun is coming up.',4);
 if(me.cur!==((me.rl&&me.rl.w)||me.cur))me.rl=null;
 autoReload(dt);
 if(me.down){me.down-=dt;const allDown=teamSize()>1&&players().every(p=>p.down);if(me.down<=0||allDown){revive(true);say('Back at the trailer.',3);}}
 for(const it of items)if(it.taken&&(it.back-=dt)<0&&Math.hypot(it.x-me.x,it.z-me.z)>30)it.taken=false;
 if(!me.down&&!me.rooted){const t=traps.find(t=>!t.shut&&Math.hypot(t.x-me.x,t.z-me.z)<.55);if(t){if(Net.isHost())t.shut=12;else{t.shut=12;Net.toHost({t:'snap',x:t.x,z:t.z});}me.rooted=3;hurt(15,'A bear trap');say('You stepped in a bear trap!',2.5);tone(1800,200,.2,.7,'square',0,5000);}}
 if(Net.isHost()){
  for(let i=traps.length-1;i>=0;i--)if(traps[i].shut&&(traps[i].shut-=dt)<=0)traps.splice(i,1);
  if(!over){updateBigfoot(dt);for(const c of creatures)updateCreature(c,dt);}else if(bf.dead)bf.dead+=dt;
 }else Net.smooth(dt);
 Net.tick(dt);
 /* dread: heartbeat, flickering light, night insects */
 const d=bf.dead?999:Math.hypot(bf.x-me.x,bf.z-me.z);heart-=dt;
 if(d<45&&heart<0&&!over){const v=1-d/45;heart=.45+d/55;tone(62,45,.14,.3+v*.6,'sine',0,200);tone(55,40,.14,.2+v*.45,'sine',0,200,.18);}
 if(windG)windG.gain.value=.02+env.night*.05;
 if(ac&&Math.random()<dt*env.night*.9)tone(4200,4100,.09,.015,'sine',Math.random()*2-1,6000);
 if(ac&&Math.random()<dt*env.night*.04){const pan=Math.random()*2-1;tone(390,370,.5,.07,'sine',pan,900);tone(330,300,.8,.07,'sine',pan,900,.6);}
 for(let i=bits.length-1;i>=0;i--){const b=bits[i];b.t-=dt;b.vy-=9*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;if(b.t<0)bits.splice(i,1);}
 for(let i=tracers.length-1;i>=0;i--)if((tracers[i].t-=dt)<0)tracers.splice(i,1);
 for(let i=arrows.length-1;i>=0;i--){const a=arrows[i];a.at=Math.min(a.end,a.at+dt*90);if((a.t-=dt)<0)arrows.splice(i,1);}
}
function move(fx,fz,yaw,run,dt){if(me.down||me.rooted>0||keypad)return;const l=Math.hypot(fx,fz);if(l<.12)return;const k=(run?6.6:3.6)*(me.aim?.55:1)*dt*Math.min(1,l)/l;
 const c=Math.cos(yaw),s=Math.sin(yaw),dx=(fx*c+fz*s)*k,dz=(-fx*s+fz*c)*k;
 for(let i=0;i<2;i++){me.x+=dx/2;me.z+=dz/2;collide(me,.33);}}
