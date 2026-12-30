"use strict";
/* Co-op for up to 4. One player hosts and runs the creatures; friends join with a code.
   Uses PeerJS (WebRTC) with its free public connection server. */
const Net=(()=>{
 const LIB='https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js',PREFIX='bigfoothunt-';
 let peer=null,role='solo',hostConn=null,myId='host',acc=0,code='';
 const conns={};
 const isHost=()=>role!=='client';
 const lib=()=>window.Peer?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=ok;s.onerror=()=>no(new Error('library'));document.head.appendChild(s);});
 const safeSend=(c,m)=>{try{if(c&&c.open)c.send(m);}catch(e){}};
 const send=(id,m)=>safeSend(conns[id],m);
 const broadcast=(m,except)=>{if(role==='host')for(const id in conns)if(id!==except)send(id,m);};
 const toHost=m=>safeSend(hostConn,m);
 const num=v=>Number.isFinite(v)?v:0;
 function open(id){return new Promise((ok,no)=>{const p=id?new window.Peer(id):new window.Peer();const timer=setTimeout(()=>no(new Error('timeout')),12000);
  p.on('open',()=>{clearTimeout(timer);ok(p);});p.on('error',e=>{clearTimeout(timer);no(e);});});}
 async function host(status){try{status('Starting a game…');await lib();const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';code=Array.from({length:5},()=>A[Math.random()*A.length|0]).join('');
   peer=await open(PREFIX+code);role='host';
   peer.on('connection',c=>{c.on('open',()=>{if(Object.keys(conns).length>=3){c.send({t:'full'});setTimeout(()=>c.close(),500);return;}
      conns[c.peer]=c;peers[c.peer]={x:START.x+1,z:START.z,yaw:0,w:'knife',down:0};rescale();
      safeSend(c,{t:'welcome',id:c.peer,seed:gameSeed,time:env.t,codes:Object.keys(codes),opened});say('A hunter joined. Bigfoot grows stronger.',4);status(`Team code ${code} · ${teamSize()}/4 hunters`);
      c.on('data',m=>fromClient(c.peer,m));
      const gone=()=>{if(!conns[c.peer])return;delete conns[c.peer];delete peers[c.peer];rescale();say('A hunter left.',3);status(`Team code ${code} · ${teamSize()}/4 hunters`);};
      c.on('close',gone);c.on('error',gone);});});
   status(`Team code ${code} · 1/4 hunters. Give the code to up to 3 friends, then press Play.`);
  }catch(e){role='solo';status(FAIL);}}
 const FAIL='Co-op could not connect from here. It needs the game on your own web link (not the preview) and an internet connection.';
 async function join(c,status){c=c.trim().toUpperCase();if(c.length!==5){status('Enter the 5-letter team code.');return;}
  try{status('Joining…');await lib();peer=await open();role='client';hostConn=peer.connect(PREFIX+c,{reliable:true});code=c;
   const timer=setTimeout(()=>{if(!peers.host){role='solo';status('No game found with that code.');}},12000);
   hostConn.on('data',m=>{if(m.t==='welcome'){clearTimeout(timer);myId=m.id;setupRound(m.seed);env.t=m.time;peers.host={x:START.x,z:START.z,yaw:0,w:'knife',down:0};
      for(const i of m.codes)codes[i]=codeOf[i];m.opened.forEach((v,i)=>opened[i]=v);status(`Joined team ${c}. Press Play.`);}
     else if(m.t==='full'){clearTimeout(timer);role='solo';status('That team already has 4 hunters.');}else fromHost(m);});
   hostConn.on('close',()=>{if(role==='client'){role='solo';for(const k in peers)delete peers[k];rescale();say('Lost the host. You are on your own.',6);status('Disconnected from host.');}});
   peer.on('error',()=>{if(!peers.host){clearTimeout(timer);role='solo';status('No game found with that code.');}});
  }catch(e){role='solo';status(FAIL);}}
 const pose=()=>{const p={x:me.x,z:me.z,yaw:headYaw(),w:me.cur,down:me.down>0?1:0,hp:me.hp,hands:localHands};return p;};
 function takePose(p,m){p.tx=num(m.x);p.tz=num(m.z);p.yaw=num(m.yaw);p.w=WEAPONS[m.w]?m.w:'knife';p.down=m.down?1:0;p.hp=num(m.hp);p.hands=m.hands||null;}
 function fromClient(id,m){if(!m||!peers[id])return;
  if(m.t==='p'){takePose(peers[id],m);peers[id].x=peers[id].tx;peers[id].z=peers[id].tz;}
  else if(m.t==='hit')applyHit(m.id,clamp(num(m.dmg),0,500),!!m.head,!!m.tr);
  else if(m.t==='shot'){hearShot(peers[id].x,peers[id].z);remoteShot(peers[id],m.w);broadcast({t:'shot',id,w:m.w},id);}
  else if(m.t==='trap')addTrap(num(m.x),num(m.z));
  else if(m.t==='snap'){const t=traps.find(t=>!t.shut&&Math.hypot(t.x-m.x,t.z-m.z)<1);if(t)t.shut=12;}
  else if((m.t==='code'||m.t==='open')&&safes[m.i])event({t:m.t,i:m.i});
  else if(m.t==='revive'){if(m.id==='host'){if(me.down)revive(false);}else send(m.id,{t:'revive'});}}
 function fromHost(m){
  if(m.t==='s'){env.t=m.time;bf.tx=m.bf.x;bf.tz=m.bf.z;bf.tyaw=m.bf.yaw;for(const k of ['hp','max','state','dead','swing','roar','trapped','moving'])bf[k]=m.bf[k];
   m.cr.forEach((a,i)=>{const c=creatures[i];if(!c)return;c.tx=a[0];c.tz=a[1];c.tyaw=a[2];c.dead=a[3];c.moving=!!a[4];});
   traps.length=0;for(const t of m.traps)traps.push(t);
   for(const id in m.players){if(id===myId)continue;const q=peers[id]||(peers[id]={x:m.players[id].x,z:m.players[id].z});takePose(q,m.players[id]);}
   for(const id in peers)if(!m.players[id])delete peers[id];}
  else if(m.t==='hurt')hurt(clamp(num(m.n),0,100),m.why);else if(m.t==='revive'){if(me.down)revive(false);}
  else if(m.t==='shot'){if(peers[m.id])remoteShot(peers[m.id],m.w);}
  else applyEvent(m);}
 function smooth(dt){const k=Math.min(1,dt*10);const ease=(o)=>{if(o.tx===undefined)return;if(Math.hypot(o.tx-o.x,o.tz-o.z)>15){o.x=o.tx;o.z=o.tz;}o.x+=(o.tx-o.x)*k;o.z+=(o.tz-o.z)*k;};
  ease(bf);if(bf.tyaw!==undefined)bf.yaw+=wrap(bf.tyaw-bf.yaw)*k;if(bf.moving)bf.walk+=dt*(bf.state==='charge'?11:5);if(bf.dead)bf.dead+=dt;bf.swing=Math.max(0,bf.swing-dt);bf.roar=Math.max(0,bf.roar-dt);
  for(const c of creatures){ease(c);if(c.tyaw!==undefined)c.yaw+=wrap(c.tyaw-c.yaw)*k;if(c.moving)c.walk+=dt*9;}for(const id in peers)ease(peers[id]);}
 function tick(dt){if(role==='solo'||(acc+=dt)<.1)return;acc=0;
  if(role==='client'){toHost({t:'p',...pose()});return;}
  const pl={host:pose()};for(const id in peers){const p=peers[id];pl[id]={x:p.x,z:p.z,yaw:p.yaw,w:p.w,down:p.down,hp:p.hp,hands:p.hands};}
  const r=v=>Math.round(v*100)/100;
  broadcast({t:'s',time:env.t,bf:{x:r(bf.x),z:r(bf.z),yaw:r(bf.yaw),hp:bf.hp,max:bf.max,state:bf.state,dead:bf.dead,swing:bf.swing,roar:bf.roar,trapped:bf.trapped,moving:bf.moving},
   cr:creatures.map(c=>[r(c.x),r(c.z),r(c.yaw),c.dead,c.moving?1:0]),traps,players:pl});}
 const noise=w=>{if(role==='client')toHost({t:'shot',w});else broadcast({t:'shot',id:'host',w});};
 function remoteShot(p,w){boom(.15+loud(p.x,p.z,200)*.6,1600,.35,panTo(p.x,p.z));}
 return {host,join,send,broadcast,toHost,tick,smooth,noise,isHost,get role(){return role;},get code(){return code;}};
})();
