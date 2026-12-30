"use strict";
/* terrain, buildings, forest, collision, sky */
const HALF=300;
const POIS=[
 {name:'Your Trailer',x:0,z:215,r:22,kind:'trailer'},
 {name:'Pine Hollow Village',x:-150,z:80,r:42,kind:'village'},
 {name:'Miller\'s Crossing',x:165,z:-55,r:42,kind:'village'},
 {name:'Old Trapper Cabin',x:110,z:140,r:14,kind:'cabin'},
 {name:'Hermit Shack',x:-205,z:-120,r:14,kind:'cabin'},
 {name:'Logging Camp',x:20,z:20,r:26,kind:'camp'},
 {name:'Howling Cave',x:-70,z:-190,r:20,kind:'cave',door:0.3},
 {name:'Bear Tooth Cave',x:215,z:110,r:20,kind:'cave',door:-1.9},
 {name:'Echo Cave',x:-230,z:185,r:20,kind:'cave',door:2.0},
 {name:'Radio Tower',x:100,z:-215,r:14,kind:'tower'},
];
const LAKE={x:-60,z:120,r:34};
function hash(x,z){const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);}
function noise(x,z){const xi=Math.floor(x),zi=Math.floor(z),u=x-xi,v=z-zi,su=u*u*(3-2*u),sv=v*v*(3-2*v);
 return lerp(lerp(hash(xi,zi),hash(xi+1,zi),su),lerp(hash(xi,zi+1),hash(xi+1,zi+1),su),sv);}
const rawH=(x,z)=>noise(x/90,z/90)*12+noise(x/31,z/31)*3.5+noise(x/11,z/11)*.6-8;
for(const p of POIS)p.y=rawH(p.x,p.z);
function baseH(x,z){let h=rawH(x,z);
 for(const p of POIS){const d=Math.hypot(x-p.x,z-p.z);if(d<p.r*1.8){const t=clamp((d-p.r)/(p.r*0.8),0,1);h=lerp(p.y,h,t*t*(3-2*t));}}
 const l=Math.hypot(x-LAKE.x,z-LAKE.z);if(l<LAKE.r*1.5){const t=clamp((l-LAKE.r*0.6)/(LAKE.r*0.9),0,1);h=lerp(-9,h,t);}
 const e=Math.max(Math.abs(x),Math.abs(z));if(e>HALF-30)h+=(e-HALF+30)*0.9;
 return h;}
const GS=4, GN=HALF*2/GS, HM=new Float32Array((GN+1)*(GN+1));
for(let j=0;j<=GN;j++)for(let i=0;i<=GN;i++)HM[j*(GN+1)+i]=baseH(-HALF+i*GS,-HALF+j*GS);
function groundY(x,z){const fx=clamp((x+HALF)/GS,0,GN-0.001),fz=clamp((z+HALF)/GS,0,GN-0.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,W=GN+1;
 const a=HM[j*W+i],b=HM[j*W+i+1],c=HM[(j+1)*W+i],d=HM[(j+1)*W+i+1];
 return u+v<1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);}
const WATER=-6.4;

const CH=50, chunks=new Map();
function chunkAt(x,z){const i=Math.floor(x/CH),j=Math.floor(z/CH),k=i+','+j;
 if(!chunks.has(k))chunks.set(k,{m:new Mesh(),g:new Mesh(),x:(i+.5)*CH,z:(j+.5)*CH});return chunks.get(k);}
const chunk=(x,z)=>chunkAt(x,z).m;

/* ---------- collision. bot = height the obstacle starts at ---------- */
const CELL=10, grid=new Map();
function addOb(o){const x0=o.r!==undefined?o.x-o.r:o.x0,x1=o.r!==undefined?o.x+o.r:o.x1,z0=o.r!==undefined?o.z-o.r:o.z0,z1=o.r!==undefined?o.z+o.r:o.z1;
 for(let i=Math.floor((x0-2)/CELL);i<=Math.floor((x1+2)/CELL);i++)for(let j=Math.floor((z0-2)/CELL);j<=Math.floor((z1+2)/CELL);j++){
  const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(o);}}
const near=(x,z)=>grid.get(Math.floor(x/CELL)+','+Math.floor(z/CELL))||[];
function collide(p,rad){for(const o of near(p.x,p.z)){
  if(o.walk)continue;
  if(o.r!==undefined){const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz),m=o.r+rad;if(d<m&&d>0.001){p.x=o.x+dx/d*m;p.z=o.z+dz/d*m;}}
  else{const cx=clamp(p.x,o.x0,o.x1),cz=clamp(p.z,o.z0,o.z1),dx=p.x-cx,dz=p.z-cz,d=Math.hypot(dx,dz);
   if(d>0.001){if(d<rad){p.x=cx+dx/d*rad;p.z=cz+dz/d*rad;}}
   else{const e=[p.x-o.x0,o.x1-p.x,p.z-o.z0,o.z1-p.z],m=Math.min(...e);
    if(m===e[0])p.x=o.x0-rad;else if(m===e[1])p.x=o.x1+rad;else if(m===e[2])p.z=o.z0-rad;else p.z=o.z1+rad;}}}
 p.x=clamp(p.x,-HALF+8,HALF-8);p.z=clamp(p.z,-HALF+8,HALF-8);}
function blocked(x,y,z){if(y<groundY(x,z))return true;
 for(const o of near(x,z)){if(y>o.top||(o.bot!==undefined&&y<o.bot))continue;
  if(o.r!==undefined){if(Math.hypot(x-o.x,z-o.z)<o.r)return true;}else if(x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1)return true;}
 return false;}

/* ---------- loot spots ---------- */
const items=[],safes=[];
const addItem=(type,x,z,lift=0.9,extra={})=>items.push({type,x,z,y:groundY(x,z)+lift,taken:false,back:0,...extra});

/* a wall from a to b along one axis, with optional window openings and a door */
function wallRun(m,y,alongX,fix,a,b,h,t,col,holes){
 const seg=(p,q,bot,top,solid=true)=>{if(q-p<.02)return;const x0=alongX?p:fix,x1=alongX?q:fix+t,z0=alongX?fix:p,z1=alongX?fix+t:q;
  m.box((x0+x1)/2,y+(bot+top)/2,(z0+z1)/2,x1-x0,top-bot,z1-z0,col,.9);
  if(solid)addOb({x0,x1,z0,z1,bot:y+bot,top:y+top,walk:bot>1.8});};
 let at=a;
 for(const o of holes){seg(at,o.p,0,h);if(o.door)seg(o.p,o.q,2.3,h);else{seg(o.p,o.q,0,1.05);seg(o.p,o.q,2.05,h);
   const c=(o.p+o.q)/2,f=fix+t/2;if(alongX){m.box(c,y+1.55,f,.07,1,.07,[.2,.15,.1]);}else m.box(f,y+1.55,c,.07,1,.07,[.2,.15,.1]);}
  at=o.q;}
 seg(at,b,0,h);}
function house(cx,cz,w,d,door,col,roofCol){
 const y=groundY(cx,cz),m=chunk(cx,cz),h=3,t=.25;
 for(let i=0;i<w/.6;i++)m.box(cx-w/2+.3+i*.6,y+.03,cz,.57,.08,d,[.28+hash(i,cx)*.1,.19,.11],.8);
 const X0=cx-w/2,X1=cx+w/2,Z0=cz-d/2,Z1=cz+d/2;
 for(let s=0;s<4;s++){const alongX=s%2===0,fix=s===0?Z1-t:s===1?X1-t:s===2?Z0:X0,a=alongX?X0:Z0,b=alongX?X1:Z1,mid=(a+b)/2;
  wallRun(m,y,alongX,fix,a,b,h,t,col,s===door?[{p:mid-1.1,q:mid+1.1,door:true}]:[{p:mid-.7,q:mid+.7}]);
  // log courses on the outside
  const off=(s===0||s===1)?t+.02:-.02;for(let k=.35;k<1.05;k+=.35){const c=col.map(v=>v*.7);
   if(s!==door)alongX?m.box(mid,y+k,fix+off,b-a,.05,.04,c):m.box(fix+off,y+k,mid,.04,.05,b-a,c);}}
 for(const [px,pz] of [[X0,Z0],[X1,Z0],[X0,Z1],[X1,Z1]])m.box(px,y+h/2,pz,.35,h+.1,.35,col.map(v=>v*.65));
 const e=.55,ry=y+h,py=ry+2.1,Aa=[X0-e,ry,Z0-e],B=[X1+e,ry,Z0-e],C=[X1+e,ry,Z1+e],D=[X0-e,ry,Z1+e],Pp=[X0-e,py,cz],Q=[X1+e,py,cz];
 m.quad(D,C,Q,Pp,roofCol);m.quad(B,Aa,Pp,Q,roofCol);m.tri(Aa,D,Pp,col,.9);m.tri(C,B,Q,col,.9);
 m.box(cx+w/4,py-.2,cz-d/4,.5,1.4,.5,[.3,.16,.13]);
 table(cx-w/2+1.4,cz-d/2+1.2);
 m.box(cx,y+2.7,cz,.18,.22,.18,[1,.72,.35],2);
}
function table(x,z){const y=groundY(x,z),m=chunk(x,z);m.box(x,y+.8,z,1.4,.08,.8,[.3,.19,.1]);
 for(const [a,b] of [[-.62,-.32],[.62,-.32],[-.62,.32],[.62,.32]])m.box(x+a,y+.4,z+b,.08,.8,.08,[.22,.14,.08]);
 addOb({x0:x-.7,x1:x+.7,z0:z-.4,z1:z+.4,top:y+.86});}
/* the player's trailer: long axis along x, door on the north side */
function trailer(x,z){const y=groundY(x,z),m=chunk(x,z),col=[.62,.63,.6],w=10,d=4,t=.15,X0=x-w/2,X1=x+w/2,Z0=z-d/2,Z1=z+d/2,h=2.8;
 m.box(x,y+.03,z,w,.08,d,[.3,.22,.15],.8);
 wallRun(m,y,true,Z0,X0,X1,h,t,col,[{p:x-4,q:x-2.6},{p:x-.9,q:x+.9,door:true},{p:x+2.4,q:x+4}]);
 wallRun(m,y,true,Z1-t,X0,X1,h,t,col,[{p:x-3.5,q:x-1.8},{p:x+1,q:x+2.8}]);
 wallRun(m,y,false,X0,Z0,Z1,h,t,col,[{p:z-.6,q:z+.6}]);wallRun(m,y,false,X1-t,Z0,Z1,h,t,col,[]);
 m.box(x,y+h+.08,z,w+.3,.16,d+.3,[.45,.46,.45],.85);
 for(const s of [Z0-.02,Z1+.02]){m.box(x,y+.75,s,w+.02,.18,.03,[.55,.16,.1]);}
 for(const wx of [-3,-1.7])for(const s of [Z0-.12,Z1+.12])m.blob(x+wx,y+.35,s,.42,.42,.14,[.05,.05,.05]);
 m.box(X1+.9,y+.45,z,1.8,.12,.12,[.15,.15,.16]);
 // bed
 m.box(x+3.6,y+.35,z+.8,2.2,.5,1.3,[.2,.13,.08],.85);m.box(x+3.6,y+.66,z+.8,2.1,.16,1.2,[.3,.36,.28],.9);m.blob(x+4.3,y+.82,z+.8,.3,.14,.45,[.75,.73,.68]);
 addOb({x0:x+2.5,x1:x+4.7,z0:z+.15,z1:z+1.45,top:y+.75});
 table(x-3.6,z+1.1);
 m.box(x-4.4,y+.55,z-1.3,.7,1.1,.7,[.35,.36,.38],.85);m.box(x-4.4,y+1.16,z-1.3,.5,.08,.5,[.1,.1,.1]);
 m.box(x-1,y+1.75,Z1-t-.02,.9,.65,.02,[.75,.7,.55],.9);for(let i=0;i<5;i++)m.box(x-1.3+i*.14,y+1.6+hash(i,3)*.35,Z1-t-.04,.05,.07,.01,[.6,.1,.08],2);
 m.box(x,y+2.68,z,.5,.08,.25,[1,.82,.55],2);
 m.box(x,y+.01,Z0-.9,2,.1,1.4,[.25,.18,.11]);
}
function campfire(x,z){const y=groundY(x,z),m=chunk(x,z);for(let i=0;i<8;i++){const a=i/8*6.28;m.blob(x+Math.cos(a)*.8,y+.12,z+Math.sin(a)*.8,.25,.18,.25,[.3,.3,.32],1,6,4);}
 for(let i=0;i<3;i++)m.box(x,y+.2,z,1.2,.16,.16,[.18,.1,.05],1,i*1.05);
 m.cone(x,y+.2,z,.35,0,.8,6,[1,.45,.08],2);m.cone(x,y+.2,z,.2,0,1.15,5,[1,.78,.2],2);addOb({x,z,r:.9,top:y+.5});}
function cave(p){const {x,z,door}=p,y=groundY(x,z),m=chunk(x,z),N=28,R=4;
 const vert=(i,k,rad,hgt)=>{const a=i/N*6.2832,t=k/R*1.5708,j=1+(hash((i%N)*3+x,k*7+z)-.5)*.3;
  return [x+Math.sin(a)*Math.cos(t)*rad*j,y+Math.sin(t)*hgt*(k?j:1),z+Math.cos(a)*Math.cos(t)*rad*j];};
 const open=i=>Math.abs(wrap((i+.5)/N*6.2832-door))<.33;
 for(let i=0;i<N;i++)for(let k=0;k<R;k++){if(open(i)&&k<2)continue;const g=.27+hash(i,k)*.12;
  for(const [rad,hgt,l,c] of [[13,9,1,[g,g,g+.02]],[11.5,7.5,.2,[g+.1,g+.05,g]]])
   m.quad(vert(i,k,rad,hgt),vert(i+1,k,rad,hgt),vert(i+1,k+1,rad,hgt),vert(i,k+1,rad,hgt),c,l);}
 for(let i=0;i<48;i++){const a=i/48*6.2832;if(Math.abs(wrap(a-door))>.34)addOb({x:x+Math.sin(a)*12,z:z+Math.cos(a)*12,r:1.1,top:y+6});}
 for(let i=0;i<9;i++){const a=door+3.14+rr(-1.8,1.8),r=rr(7,9.5),bx=x+Math.sin(a)*r,bz=z+Math.cos(a)*r;
  if(i<4){m.cone(bx,y,bz,.6,0,rr(1,2.5),6,[.4,.37,.34],.4);addOb({x:bx,z:bz,r:.45,top:y+1.2});}
  else m.cone(bx,y,bz,.14,0,.45,4,[.25,.75,.65],2);}
 for(let i=0;i<20;i++)m.box(x+rr(-7,7),y+.1,z+rr(-7,7),rr(.4,1),.07,.09,[.75,.72,.6],.5,rr(0,3));
 m.blob(x+rr(-3,3),y+.2,z+rr(-3,3),.2,.18,.24,[.78,.75,.64],.6);
}
function tree(x,z,k){const y=groundY(x,z),m=chunk(x,z);
 if(k<.66){const h=rr(8,15),g=rr(.14,.24);
  m.cone(x,y-.3,z,.45,.1,h*.75,7,[.23,.15,.09]);
  for(let i=0;i<5;i++){const yy=y+h*(.22+i*.15),r=h*(.23-i*.038),c=[g*.38,g*(.9+i*.05),g*.55];
   for(let j=0;j<8;j++){const a=j/8*6.283+i+hash(x,j),b=a+.95,rj=r*(.75+hash(j,i+z)*.5);
    m.tri([x,yy+h*.17,z],[x+Math.cos(a)*rj,yy,z+Math.sin(a)*rj],[x+Math.cos(b)*r*.55,yy+h*.03,z+Math.sin(b)*r*.55],c);}}
  addOb({x,z,r:.45,top:y+h*.7});}
 else if(k<.73){const h=rr(6,10);m.cone(x,y-.3,z,.35,.12,h,7,[.55,.53,.47]);
  for(let i=0;i<6;i++)m.blob(x+rr(-1.4,1.4),y+h+rr(-1.6,.6),z+rr(-1.4,1.4),rr(.8,1.4),rr(.6,1),rr(.8,1.4),[.2,rr(.24,.32),.08],1,7,4);
  addOb({x,z,r:.35,top:y+h});}
 else if(k<.77){const h=rr(3,7);m.cone(x,y-.3,z,.4,.12,h,6,[.2,.17,.14]);
  for(let i=0;i<3;i++){const a=rr(0,6),by=y+h*rr(.4,.9);m.tri([x,by,z],[x,by+.2,z],[x+Math.cos(a)*1.8,by+1,z+Math.sin(a)*1.8],[.2,.17,.14]);}addOb({x,z,r:.4,top:y+h});}
 else if(k<.83){const s=rr(.6,2);m.blob(x,y+s*.25,z,s,s*.75,s*rr(.7,1.2),[.34,.35,.36],1,8,5);addOb({x,z,r:s*.85,top:y+s});}
 else if(k<.95){for(let i=0;i<3;i++)m.blob(x+rr(-.6,.6),y+.35,z+rr(-.6,.6),rr(.4,.8),rr(.35,.6),rr(.4,.8),[.13,rr(.22,.3),.08],1,7,4);}
 else{m.box(x,y+.3,z,rr(3,5),.55,.55,[.26,.17,.1],1,rr(0,3));}
}
const clearOfPOI=(x,z,pad)=>POIS.every(p=>Math.hypot(x-p.x,z-p.z)>p.r+pad)&&Math.hypot(x-LAKE.x,z-LAKE.z)>LAKE.r+2;
function buildWorld(){
 for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){
  const x=-HALF+i*GS,z=-HALF+j*GS,W=GN+1,m=chunk(x+2,z+2);
  const P4=[[x,HM[j*W+i],z],[x+GS,HM[j*W+i+1],z],[x,HM[(j+1)*W+i],z+GS],[x+GS,HM[(j+1)*W+i+1],z+GS]];
  const colAt=p=>{const n=noise(p[0]/17,p[2]/17),n2=noise(p[0]/5,p[2]/5);let c=[.13+n*.14,.2+n*.1+n2*.04,.08+n*.04];
   if(p[1]<WATER+1.2)c=[.32,.28,.2];
   for(const q of POIS)if(Math.hypot(p[0]-q.x,p[2]-q.z)<q.r*(q.kind==='cave'?.7:.75)*(.8+n2*.4))c=q.kind==='cave'?[.21,.19,.17]:[.27+n*.08,.21+n*.06,.14];
   return c;};
  const nAt=p=>{const a=groundY(p[0]-2,p[2])-groundY(p[0]+2,p[2]),b=groundY(p[0],p[2]-2)-groundY(p[0],p[2]+2),l=Math.hypot(a,4,b);return [a/l,4/l,b/l];};
  for(const k of [0,2,1,1,2,3])m.v(P4[k],nAt(P4[k]),colAt(P4[k]),1);}
 const woods=[[.3,.19,.11],[.36,.26,.16],[.4,.37,.32],[.26,.3,.3],[.36,.17,.12]],roofs=[[.17,.09,.07],[.13,.15,.18],[.12,.2,.13]];
 let vi=0;
 for(const p of POIS){const {x,z,kind}=p,m=chunk(x,z),y=groundY(x,z);
  if(kind==='trailer'){trailer(x,z);campfire(x-9,z-6);
   addItem('revolver',x-3.6,z+1.1,1);addItem('ammo',x-4,z+1.1,1);addItem('trap',x+1,z+1,.15);
   m.box(x+6,y+1,z-8,.2,2,.2,[.28,.18,.1]);m.box(x+6,y+2,z-8,2.4,.8,.12,[.55,.45,.28]);}
  if(kind==='village'){const spots=[[-22,-18,0],[0,-24,0],[22,-16,3],[-24,6,1],[24,10,3],[-12,23,2],[13,24,2]];
   spots.forEach(([dx,dz,door],i)=>{house(x+dx,z+dz,rr(8,10),rr(7,8.5),door,woods[(rnd()*5)|0],roofs[(rnd()*3)|0]);
    addItem(i%3===0?'medkit':'ammo',x+dx+1.5,z+dz+1,.3);});
   campfire(x,z);m.cone(x+7,y,z-3,1.3,1.3,1,12,[.4,.4,.42]);addOb({x:x+7,z:z-3,r:1.4,top:y+1});
   for(const [dx,dz] of [[-7,-7],[8,8],[-8,9]]){m.box(x+dx,y+1.5,z+dz,.18,3,.18,[.13,.1,.08]);m.box(x+dx,y+3.1,z+dz,.4,.4,.4,[1,.75,.35],2);addOb({x:x+dx,z:z+dz,r:.2,top:y+3});}
   safes.push({x:x+(vi?-3:3),z:z+12,name:p.name});vi++;}
  if(kind==='cabin'){house(x,z,8,7,0,[.27,.18,.11],[.14,.11,.08]);campfire(x+2,z+8);safes.push({x:x+2.6,z:z-2.4,name:p.name});}
  if(kind==='camp'){for(const [dx,dz] of [[-10,-6],[9,-9],[11,8]]){const ty=groundY(x+dx,z+dz);m.cone(x+dx,ty,z+dz,2.6,0,2.4,4,[.42,.33,.18]);addOb({x:x+dx,z:z+dz,r:1.7,top:ty+2});}
   campfire(x,z);for(let i=0;i<6;i++)for(let k=0;k<7;k++)m.blob(x-15+k,y+.4+(i>2?.65:0),z+8+(i%3)*.8+(i>2?.4:0),.7,.36,.36,[.3,.2,.11],1,7,4);
   addOb({x0:x-15.5,x1:x-8.5,z0:z+7.5,z1:z+10.5,top:y+1.5});safes.push({x:x+8,z:z+2,name:p.name});}
  if(kind==='cave')cave(p);
  if(kind==='tower'){for(const [dx,dz] of [[-2,-2],[2,-2],[-2,2],[2,2]]){m.box(x+dx,y+12,z+dz,.25,24,.25,[.45,.18,.15]);addOb({x:x+dx,z:z+dz,r:.3,top:y+24});}
   for(let h=3;h<=24;h+=3){for(const s of [-2,2]){m.box(x,y+h,z+s,4,.12,.12,[.5,.5,.5]);m.box(x+s,y+h,z,.12,.12,4,[.5,.5,.5]);}}
   m.box(x,y+25,z,.6,.6,.6,[1,.1,.1],2);house(x+9,z+3,7,6,3,[.36,.38,.38],[.14,.15,.2]);safes.push({x:x+10.5,z:z+4.5,name:p.name});}
 }
 for(const s of safes){s.y=groundY(s.x,s.z);addOb({x:s.x,z:s.z,r:.55,top:s.y+1});}
  safes.push({x:-197,z:-108,name:'Hermit Gun Safe',gun:true});
 safes.push({x:118,z:150,name:'Trapper Gun Safe',gun:true});
 addItem('shotgun',-172,62,.9);addItem('rifle',189,-71);addItem('crossbow',110,141);addItem('rifle',-205,-119);
 addItem('shotgun',100,-212);addItem('crossbow',20,13);
 for(const p of POIS)if(p.kind==='cave'){const a=p.door+3.14,at=(o,r)=>[p.x+Math.sin(a+o)*r,p.z+Math.cos(a+o)*r];
  addItem(p.name==='Howling Cave'?'rifle':p.name==='Echo Cave'?'shotgun':'crossbow',...at(0,4));
  addItem('ammo',...at(.7,5),.3);addItem('medkit',...at(-.7,5),.3);addItem('trap',...at(.2,6),.15);}
 for(const [a,b] of [[-150,88],[165,-45],[22,28],[108,146]])addItem('trap',a,b,.15);
 for(let gx=-HALF+5;gx<HALF-4;gx+=8.6)for(let gz=-HALF+5;gz<HALF-4;gz+=8.6){
  const x=gx+rr(-3.4,3.4),z=gz+rr(-3.4,3.4),k=rnd();if(clearOfPOI(x,z,1))tree(x,z,k);}
 for(let i=0;i<26000;i++){const x=rr(-HALF+10,HALF-10),z=rr(-HALF+10,HALF-10);if(!clearOfPOI(x,z,-4))continue;
  const g=chunkAt(x,z).g,y=groundY(x,z),c=[rr(.2,.3),rr(.27,.34),.1];
  for(let k=0;k<3;k++){const a=rr(0,6.28),h=rr(.25,.6),ox=rr(-.3,.3),oz=rr(-.3,.3);
   g.tri([x+ox-Math.cos(a)*.07,y,z+oz-Math.sin(a)*.07],[x+ox+Math.cos(a)*.07,y,z+oz+Math.sin(a)*.07],[x+ox+rr(-.15,.15),y+h,z+oz+rr(-.15,.15)],c);}}
 for(const c of chunks.values()){c.mesh=c.m.upload();c.grass=c.g.upload();}
}
const sky=mk(m=>{const R=420,N=24,at=(i,j)=>{const a=i/N*6.2832,b=-.25+j/8*(1.5708+.25);return [Math.cos(a)*Math.cos(b)*R,Math.sin(b)*R,Math.sin(a)*Math.cos(b)*R];};
 for(let i=0;i<N;i++)for(let j=0;j<8;j++)m.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),[0,0,0],3);});
const stars=mk(m=>{for(let i=0;i<420;i++){const a=rr(0,6.28),b=rr(.08,1.5),r=390,s=rr(.3,1);m.box(Math.cos(a)*Math.cos(b)*r,Math.sin(b)*r,Math.sin(a)*Math.cos(b)*r,s,s,s,[.85,.88,1],4);}});
const sunM=mk(m=>m.blob(0,0,0,16,16,16,[1,.9,.65],2,14,8));
const moonM=mk(m=>{m.blob(0,0,0,13,13,13,[.88,.9,.95],2,14,8);});
const water=mk(m=>{for(let i=0;i<32;i++){const a=i/32*6.2832,b=(i+1)/32*6.2832,r=LAKE.r+6;
 m.tri([LAKE.x,WATER,LAKE.z],[LAKE.x+Math.cos(b)*r,WATER,LAKE.z+Math.sin(b)*r],[LAKE.x+Math.cos(a)*r,WATER,LAKE.z+Math.sin(a)*r],[.07,.14,.2]);}});

/* ---------- time of day ---------- */
const DAY_LENGTH=600; // seconds for a full day and night
const env={t:.69,night:0,hour:16.5,fog:[0,0,0],zen:[0,0,0],sun:[0,1,0],sunC:[1,1,1],amb:[1,1,1],near:30,far:170};
function updateEnv(){const h=env.t*24;env.hour=h;
 const el=Math.sin((h-6)/12*Math.PI),n=clamp((.18-el)/.42,0,1),dusk=clamp(1-Math.abs(el-.08)/.34,0,1);
 env.night=n;
 env.fog=mix3(mix3([.62,.7,.76],[.025,.035,.06],n),[.5,.27,.2],dusk*.65);
 env.zen=mix3(mix3([.24,.45,.75],[.004,.008,.022],n),[.16,.17,.35],dusk*.5);
 const a=(h-6)/12*Math.PI,up=el>-.05?1:-1,v=[Math.cos(a)*up*.8,Math.max(.25,Math.abs(el)),.45*up],l=Math.hypot(...v);
 env.sun=[v[0]/l,v[1]/l,v[2]/l];
 env.sunC=mix3(mix3([.85,.8,.68],[.09,.12,.2],n),[.95,.48,.22],dusk*.7);
 env.amb=mix3([.55,.6,.68],[.1,.125,.19],n);
 env.near=lerp(40,8,n);env.far=lerp(185,85,n);}
const clockText=()=>{const h=env.hour|0,m=((env.hour%1)*6|0)*10;return `${(h+11)%12+1}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`;};
