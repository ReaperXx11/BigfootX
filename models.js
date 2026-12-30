Here's the full **models.js** for Phase 2. Since you haven't answered the two questions, I've used these defaults, and we can change them later:

- **Gun safes** look like a steel locker with a red stripe, so they're easy to tell apart from house safes. They hold the **M4** and **rifle**.
- **M4** uses its own **5.56 ammo** pool, separate from the rifle.

This file adds a detailed M4 and includes the earlier shotgun and dead-Bigfoot fixes, so **replace the whole file** rather than editing it. Back up your current copy first.

```js
"use strict";
/* creature, hunter, weapon and prop models */
const FUR=[.17,.11,.07],FUR2=[.24,.16,.1],SKIN=[.3,.22,.17];
function tufts(m,cx,cy,cz,rx,ry,rz,col,n){for(let i=0;i<n;i++){const a=rr(0,6.283),b=rr(-1.2,1.2),p=[cx+Math.cos(a)*Math.cos(b)*rx,cy+Math.sin(b)*ry,cz+Math.sin(a)*Math.cos(b)*rz];
 const c=col.map(v=>v*rr(.7,1.3));m.tri([p[0]-.04,p[1],p[2]],[p[0]+.04,p[1],p[2]],[p[0]*1.06-cx*.06,p[1]-rr(.1,.22),p[2]*1.06-cz*.06],c);}}
const BF={
 torso:mk(m=>{m.blob(0,1.45,0,.42,.45,.32,FUR2);m.blob(0,1.95,.02,.62,.55,.4,FUR,1,12,8);m.blob(0,2.25,.12,.66,.34,.38,FUR,1,12,7);
  m.blob(0,1.98,-.2,.46,.34,.19,FUR2,1,11,7);tufts(m,0,1.98,-.2,.46,.34,.2,FUR2,110);tufts(m,0,1.95,.02,.62,.55,.4,FUR,260);tufts(m,0,1.4,0,.44,.45,.33,FUR2,90);}),
 head:mk(m=>{m.blob(0,2.66,-.14,.27,.3,.27,FUR,1,11,8);m.blob(0,2.9,-.08,.17,.2,.2,FUR);m.blob(0,2.6,-.34,.19,.2,.11,SKIN);m.blob(0,2.73,-.39,.23,.06,.08,FUR);
  m.blob(0,2.61,-.45,.08,.055,.05,SKIN);m.blob(0,2.49,-.4,.13,.05,.06,[.07,.03,.02]);
  for(const s of [-1,1]){m.blob(s*.085,2.675,-.435,.032,.022,.015,[1,.3,.03],2,7,4);m.cone(s*.055,2.47,-.455,.014,0,.06,4,[.85,.8,.65],1);}
  tufts(m,0,2.72,-.06,.27,.3,.24,FUR,90);}),
 arm:mk(m=>{m.blob(0,-.05,0,.25,.26,.25,FUR);m.blob(0,-.45,0,.18,.45,.19,FUR);m.blob(0,-1.1,-.05,.15,.46,.17,FUR2);m.blob(0,-1.62,-.09,.15,.2,.13,SKIN);
  for(let i=0;i<4;i++)m.blob(-.09+i*.06,-1.83,-.12,.028,.11,.035,SKIN,1,5,3);tufts(m,0,-.85,0,.17,.6,.18,FUR,80);}),
 leg:mk(m=>{m.blob(0,-.32,0,.25,.45,.27,FUR);m.blob(0,-.84,.03,.17,.38,.19,FUR2);m.blob(0,-1.14,-.15,.19,.11,.38,SKIN);tufts(m,0,-.5,0,.24,.5,.26,FUR,70);}),
};
const legM=(c,len,r)=>mk(m=>{m.blob(0,-len*.28,0,r*1.3,len*.34,r*1.4,c,1,7,5);m.blob(0,-len*.72,0,r*.8,len*.3,r*.8,c,1,7,4);m.blob(0,-len+.04,-.03,r,.05,r*1.4,[.08,.06,.05],1,6,3);});
function beast(o){return {
 body:mk(m=>{const c=o.col;m.blob(0,o.h,0,o.w,o.w*1.05,o.len,c,1,12,8);m.blob(0,o.h+.03,-o.len*.6,o.w*1.08,o.w*1.15,o.len*.5,c,1,10,7);
  const hz=-o.len-o.neck,hy=o.h+o.rise;m.blob(0,(o.h+hy)/2,-o.len*.95-o.neck*.4,o.w*.55,o.w*.55+o.rise*.4,o.neck*.8+.1,c,1,8,6);
  m.blob(0,hy,hz,o.hr,o.hr,o.hr*1.1,c,1,9,6);m.blob(0,hy-o.hr*.25,hz-o.hr*1.1,o.hr*.5,o.hr*.45,o.hr*.8,o.snout,1,8,5);m.blob(0,hy-o.hr*.15,hz-o.hr*1.85,o.hr*.17,o.hr*.14,o.hr*.14,[.04,.03,.03],1,6,3);
  for(const s of [-1,1]){m.cone(s*o.hr*.6,hy+o.hr*.6,hz+.04,o.hr*.3,0,o.hr*o.ear,6,c,1);m.blob(s*o.hr*.48,hy+o.hr*.18,hz-o.hr*.88,.025,.022,.015,o.eye,o.glow,6,3);
   if(o.antlers){let p=[s*.07,hy+.12,hz];for(const [q,r] of [[[.3,.55,.05],[.06,.28,-.18]],[[.45,.9,.15],[.2,.78,-.12]]]){const t=[s*q[0],hy+q[1],hz+q[2]];
     m.tri(p,[p[0]+.05,p[1],p[2]],t,[.55,.45,.3]);m.tri(t,[t[0]+.02,t[1],t[2]],[s*(q[0]+r[0]),hy+r[1]+.3,hz+r[2]],[.55,.45,.3]);p=t;}}}
  m.blob(0,o.h+o.tail[1],o.len+o.tail[2]*.5,o.tail[0],o.tail[0],o.tail[2],o.tc,1,7,5);}),
 leg:legM(o.col.map(v=>v*.8),o.h,o.lr),o};}
const BEASTS={
 deer:beast({col:[.4,.25,.13],snout:[.3,.2,.13],h:1.05,w:.25,len:.6,neck:.3,rise:.55,hr:.16,ear:1.3,lr:.07,antlers:true,eye:[.03,.02,.02],glow:1,tail:[.07,.1,.14],tc:[.85,.82,.75]}),
 wolf:beast({col:[.24,.23,.23],snout:[.18,.17,.17],h:.72,w:.22,len:.55,neck:.18,rise:.22,hr:.17,ear:1.1,lr:.065,eye:[.95,.85,.2],glow:2,tail:[.09,0,.42],tc:[.2,.19,.19]}),
 bear:beast({col:[.14,.09,.06],snout:[.33,.23,.15],h:.98,w:.52,len:.8,neck:.2,rise:.14,hr:.3,ear:.6,lr:.17,eye:[.7,.35,.1],glow:2,tail:[.1,.1,.1],tc:[.14,.09,.06]}),
};
const HUNTER={
 body:mk(m=>{m.blob(0,1.18,0,.25,.38,.17,[.62,.28,.05]);m.blob(-.11,.45,0,.11,.46,.12,[.18,.2,.15]);m.blob(.11,.45,0,.11,.46,.12,[.18,.2,.15]);m.box(0,1.22,.2,.34,.4,.16,[.22,.2,.12]);}),
 head:mk(m=>{m.blob(0,0,0,.14,.16,.14,[.65,.47,.36]);m.blob(0,.11,0,.16,.09,.16,[.7,.3,.05]);m.box(0,.08,-.16,.17,.02,.1,[.7,.3,.05]);
  for(const s of [-1,1])m.blob(s*.045,.015,-.13,.018,.014,.01,[.05,.04,.03]);}),
 hand:mk(m=>m.blob(0,0,0,.05,.045,.08,[.2,.15,.1])),
};
/* weapons point down -z with the grip at the origin. sy = height of the sight line */
const STEEL=[.3,.31,.35],DARK=[.09,.09,.1],WOOD=[.34,.19,.09],OD=[.2,.22,.14];
const SIGHT={knife:0,revolver:.088,shotgun:.082,rifle:.125,m4:.095,crossbow:.118};
function irons(m,sy,rz,fz,base){m.box(-.017,sy-.008,rz,.01,.018,.01,DARK);m.box(.017,sy-.008,rz,.01,.018,.01,DARK);m.box(0,sy-.02,rz,.04,.007,.012,DARK);
 m.box(0,(sy+base)/2,fz,.005,sy-base,.008,DARK);m.box(0,sy-.003,fz,.006,.006,.008,[1,.45,.05],2);}
const WM={
 knife:mk(m=>{m.box(0,0,.02,.035,.045,.13,WOOD);m.box(0,0,-.05,.09,.04,.02,DARK);m.box(0,.005,-.17,.01,.05,.22,[.7,.73,.78]);m.tri([0,.03,-.28],[0,-.02,-.28],[0,.02,-.34],[.75,.78,.82]);}),
 revolver:mk(m=>{m.box(0,-.055,.035,.036,.11,.05,WOOD);m.box(0,.028,-.005,.034,.055,.09,DARK);m.box(0,.043,-.17,.026,.03,.22,STEEL);m.box(0,.02,-.17,.014,.016,.2,DARK);
  m.box(0,-.012,-.02,.008,.035,.06,DARK);irons(m,.088,0,-.27,.056);}),
 shotgun:mk(m=>{m.box(0,-.035,.18,.05,.1,.28,WOOD);m.box(0,-.01,.02,.035,.09,.07,WOOD);m.box(0,.02,-.07,.062,.075,.14,DARK);
  m.box(-.017,.074,-.02,.01,.018,.01,DARK);m.box(.017,.074,-.02,.01,.018,.01,DARK);m.box(0,.062,-.02,.04,.007,.012,DARK);
  m.box(0,.074,-.71,.005,.024,.008,DARK);}),
 rifle:mk(m=>{m.box(0,-.035,.22,.045,.1,.32,WOOD);m.box(0,-.005,.01,.04,.06,.14,WOOD);m.box(0,.02,-.1,.052,.065,.24,DARK);m.box(0,0,-.32,.05,.05,.24,WOOD);m.box(0,.036,-.55,.022,.022,.5,STEEL);
  m.box(0,.072,-.05,.014,.04,.02,DARK);m.box(0,.072,-.17,.014,.04,.02,DARK);m.ring(0,.125,-.005,-.22,.033,DARK);m.ring(0,.125,-.005,-.035,.037,DARK);m.ring(0,.125,-.2,-.24,.04,DARK);}),
 /* M4: stock, receiver with carry handle, handguard, barrel and flash hider, magazine, grip, rail and sights */
 m4:mk(m=>{
  m.box(0,-.03,.3,.035,.08,.22,OD);m.box(0,-.02,.44,.04,.1,.05,DARK);            // stock and buttpad
  m.box(0,-.02,.1,.05,.09,.44,DARK);                                              // receiver
  m.box(0,.035,.05,.052,.035,.3,DARK);                                            // top rail
  m.box(0,.06,.09,.02,.04,.14,DARK);                                              // carry handle
  m.box(0,-.02,-.2,.058,.06,.3,OD);                                               // handguard
  m.box(0,.0,-.42,.018,.018,.25,STEEL);m.box(0,.0,-.58,.026,.026,.05,DARK);       // barrel and flash hider
  m.box(0,-.1,.02,.035,.12,.05,DARK);m.box(0,-.09,.13,.034,.1,.04,DARK,1,.3);     // pistol grip and trigger guard
  m.box(0,-.12,-.22,.03,.08,.04,DARK);                                            // foregrip
  m.box(0,-.13,-.02,.04,.14,.07,DARK,1,-.12);                                     // magazine
  irons(m,.095,.09,-.5,.058);}),
 crossbow:mk(m=>{m.box(0,0,-.02,.05,.06,.55,WOOD);m.box(0,-.05,.1,.035,.1,.05,DARK);m.box(-.17,0,-.28,.3,.03,.035,DARK,1,-.35);m.box(.17,0,-.28,.3,.03,.035,DARK,1,.35);
  m.ring(0,.118,-.02,-.06,.03,DARK);m.box(0,.062,-.04,.012,.052,.02,DARK);}),
};
/* moving parts for reloading */
const PART={
 barrels:mk(m=>{for(const s of [-.017,.017])m.box(s,.04,-.43,.03,.034,.56,STEEL);m.box(0,.064,-.43,.01,.006,.56,DARK);m.box(0,0,-.34,.06,.045,.22,WOOD);
  m.box(0,.07,-.71,.005,.024,.008,DARK);m.box(0,.079,-.71,.006,.006,.008,[1,.45,.05],2);}),
 cylinder:mk(m=>{m.ring(0,0,-.03,.03,.033,STEEL,6);for(let i=0;i<6;i++){const a=i*1.047;m.box(Math.cos(a)*.019,Math.sin(a)*.019,.029,.012,.012,.004,[.8,.6,.2]);}}),
 mag:mk(m=>{m.box(0,0,0,.032,.085,.06,DARK);m.box(0,.048,0,.014,.012,.045,[.8,.6,.2]);}),
 m4mag:mk(m=>{m.box(0,0,0,.04,.14,.07,DARK,1,-.12);m.box(0,-.07,.01,.036,.01,.06,[.8,.6,.2]);}),
 shell:mk(m=>{m.ring(0,0,-.03,.025,.012,[.7,.1,.08],8);m.ring(0,0,.025,.038,.013,[.8,.62,.22],8);}),
 loader:mk(m=>{m.ring(0,0,.01,.04,.026,DARK,8);for(let i=0;i<6;i++){const a=i*1.047;m.box(Math.cos(a)*.018,Math.sin(a)*.018,-.012,.01,.01,.045,[.8,.6,.2]);}}),
 bolt:mk(m=>{m.box(0,0,0,.008,.008,.34,[.55,.45,.3]);m.cone(0,0,-.17,.0,0,0,3,STEEL,1);m.box(0,0,-.18,.018,.018,.035,STEEL);m.box(0,.01,.15,.002,.024,.05,[.8,.1,.1]);}),
 handle:mk(m=>{m.box(.035,0,0,.05,.012,.012,STEEL);m.blob(.064,0,0,.016,.016,.016,DARK,1,6,4);}),
 string:mk(m=>m.box(0,0,0,.005,.005,1,[.85,.82,.7],1)),
};
const torch=mk(m=>{m.ring(0,0,-.09,.09,.022,DARK);m.ring(0,0,-.12,-.09,.033,DARK);m.blob(0,0,-.112,.028,.028,.008,[1,.95,.7],2,8,3);});
const MK={ammo:mk(m=>{m.box(0,0,0,.34,.2,.2,[.2,.28,.13]);m.box(0,.105,0,.34,.015,.2,[.85,.68,.2],1);for(let i=0;i<5;i++)m.cone(-.12+i*.06,.11,0,.018,.012,.06,6,[.8,.6,.2],1);}),
 medkit:mk(m=>{m.box(0,0,0,.36,.22,.24,[.8,.8,.8]);m.box(0,.115,0,.2,.012,.06,[.85,.08,.08],2);m.box(0,.116,0,.06,.012,.18,[.85,.08,.08],2);}),
 trap:mk(m=>{for(let i=0;i<14;i++){const a=i/14*6.283,x=Math.cos(a)*.42,z=Math.sin(a)*.42;m.box(x,0,z,.2,.04,.05,[.24,.2,.17],1,-a+1.571);m.cone(x,.01,z,.035,0,.17,4,[.55,.52,.5],1);}
  m.box(0,-.01,0,.2,.02,.2,[.35,.2,.12]);m.box(.65,-.01,0,.45,.015,.02,DARK);}),
 shut:mk(m=>{for(let i=0;i<8;i++){const x=-.35+i*.1;m.cone(x,0,.07,.04,0,.36,4,[.55,.52,.5],1);m.cone(x+.05,0,-.07,.04,0,.36,4,[.55,.52,.5],1);}m.box(0,.02,0,.85,.05,.18,[.24,.2,.17]);}),
 note:mk(m=>{m.box(0,0,0,.24,.01,.3,[.92,.86,.66],2);for(let i=0;i<4;i++)m.box(0,.008,-.08+i*.05,.17,.004,.012,[.25,.15,.1],1);}),
 beam:mk(m=>{m.cone(0,0,0,.015,.015,1.1,4,[1,.82,.35],2);}),
 /* gun safe: steel locker with a red stripe so it stands apart from house safes */
 gunsafe:mk(m=>{m.box(0,.7,0,1.1,1.4,.9,[.22,.24,.22]);m.box(0,.7,.46,1.0,1.3,.03,[.28,.3,.28]);m.box(0,1.42,0,1.12,.04,.92,[.3,.32,.3]);
  m.box(0,.25,.48,1.1,.08,.02,[.7,.08,.06],2);m.ring(-.25,.75,.48,.5,.14,STEEL);m.box(-.25,.75,.51,.22,.03,.02,STEEL);m.box(.35,.8,.48,.06,.25,.04,[.75,.6,.2]);m.box(.3,1.1,.48,.12,.07,.02,[1,.15,.1],2);}),
};
const safeM=mk(m=>{m.box(0,.5,0,.9,1,.8,[.16,.2,.19]);m.box(0,.5,.41,.74,.84,.03,[.23,.28,.27]);m.ring(-.12,.55,.42,.47,.13,STEEL);m.box(-.12,.55,.46,.2,.025,.02,STEEL);m.box(.22,.52,.45,.05,.2,.04,[.75,.6,.2]);m.box(.2,.82,.43,.1,.06,.02,[1,.15,.1],2);});
const safeOpenM=mk(m=>{m.box(0,.5,-.35,.9,1,.1,[.16,.2,.19]);for(const s of [-.4,.4])m.box(s,.5,0,.1,1,.8,[.16,.2,.19]);m.box(0,.05,0,.9,.1,.8,[.16,.2,.19]);m.box(0,.95,0,.9,.1,.8,[.16,.2,.19]);
 m.box(.5,.5,.7,.08,.84,.64,[.23,.28,.27]);m.box(.05,.14,0,.3,.08,.3,[.95,.75,.2]);m.box(.2,.82,.43,.1,.06,.02,[.2,1,.3],2);});
const printM=mk(m=>{m.blob(0,0,.06,.13,.008,.2,[.03,.02,.01],.4,8,3);for(let i=0;i<5;i++)m.blob(-.11+i*.055,0,-.19-(i===2?.03:i%2*.02),.028,.008,.04,[.03,.02,.01],.4,6,3);});
const tracerM=mk(m=>m.box(0,0,-.5,.01,.01,1,[1,.85,.45],2));
const boltFly=mk(m=>{m.box(0,0,0,.012,.012,.5,[.6,.5,.3]);m.box(0,.01,.22,.003,.03,.07,[.8,.1,.1]);});
const bitM=mk(m=>m.box(0,0,0,.06,.06,.06,[.45,.04,.02],1));
const dotM=mk(m=>m.blob(0,0,0,1,1,1,[1,.12,.08],2,6,4));
const redM=mk(m=>m.quad([-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0],[.45,0,0],2));

function drawBigfoot(b){const y=groundY(b.x,b.z),fall=b.dead?Math.min(1,b.dead*1.4):0,s=1.12;
 const base=mul(trs(b.x,y+fall*.45,b.z,b.yaw,0,s),trs(0,0,0,0,fall*1.5));
 const running=b.state==='charge'||b.state==='flee',sw=b.moving?Math.sin(b.walk)*(running?.95:.5):Math.sin(clock*1.3)*.04;
 const atk=b.swing>0&&!b.dead?Math.sin(b.swing*5)*2.2:0,crouch=b.state==='stalk'?.16:running?.22:.07,roar=b.roar>0&&!b.dead;
 const up=mul(base,trs(0,(b.moving?Math.abs(Math.cos(b.walk))*.09:Math.sin(clock*2)*.012)-crouch*.5,0,Math.sin(b.walk)*.1*(b.moving?1:0),roar?.12:-crouch));
 draw(BF.torso,up);
 draw(BF.head,mul(up,mul(trs(0,2.4,0,b.state==='roam'?Math.sin(clock*.7)*.5:0,roar?.4:crouch*.8),trs(0,-2.4,0))));
 const trap=b.trapped>0&&!b.dead?Math.sin(clock*11)*.5:0;
 draw(BF.arm,mul(up,mul(trs(-.72,2.22,0,0,-sw*.8+atk+(roar?2.3:.1)+trap),rollM(-.14))));
 draw(BF.arm,mul(up,mul(trs(.72,2.22,0,0,sw*.8+atk*1.1+(roar?2.3:.1)-trap),rollM(.14))));
 draw(BF.leg,mul(base,trs(-.26,1.24,0,0,sw)));draw(BF.leg,mul(base,trs(.26,1.24,0,0,-sw)));
 if(b.trapped>0)draw(MK.shut,trs(b.x,y+.05,b.z,b.yaw));}
function drawBeast(c){const B=BEASTS[c.type],o=B.o,y=groundY(c.x,c.z),fall=c.dead?Math.min(1,c.dead*3):0;
 let base=trs(c.x,y,c.z,c.yaw);if(fall)base=mul(base,mul(trs(0,o.w*fall*.9,0),rollM(1.5*fall)));
 draw(B.body,base);const sw=c.moving?Math.sin(c.walk)*.7:0;
 [[-1,-1,1],[1,-1,-1],[-1,1,-1],[1,1,1]].forEach(([sx,sz,p])=>draw(B.leg,mul(base,trs(sx*o.w*.75,o.h,sz*o.len*.68,0,sw*p))));}
```

**What changed**
- **M4:** added to `WM` with a stock, carry handle, handguard, flash hider, magazine and foregrip. Its sight height is in `SIGHT`.
- **Magazine part:** `PART.m4mag` is ready for the reload animation.
- **Gun safe:** `PART.gunsafe` is a steel locker with a red stripe.
- **Shotgun and dead-Bigfoot fixes:** included, so you don't need to apply them separately.

**Not yet working:** the M4 won't appear in your hands or in the game until **game.js**, **world.js** and **main.js** are updated. Those come next, in that order.

Test this file on its own first. Commit it, open the link in a private tab, and start the game. If the menu shows red text, send it to me.
