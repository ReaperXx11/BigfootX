"use strict";
/* math, WebGL, shaders, mesh building */
const $=id=>document.getElementById(id);
const canvas=$('gl');
const gl=canvas.getContext('webgl',{antialias:true,xrCompatible:true,powerPreference:'high-performance'});
if(!gl){$('card').textContent='This device or browser does not support WebGL.';throw new Error('no webgl');}

const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
let seed=1337; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const rr=(a,b)=>a+rnd()*(b-a);
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
function trs(x,y,z,yaw=0,pitch=0,s=1){const c=Math.cos(yaw),n=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 return new Float32Array([c*s,0,-n*s,0, n*sp*s,cp*s,c*sp*s,0, n*cp*s,-sp*s,c*cp*s,0, x,y,z,1]);}
const scaleM=(x,y,z)=>new Float32Array([x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]);
const rollM=a=>{const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]);};
const xf=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
const dist3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function rigidInv(m){return new Float32Array([m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0,
 -(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]),-(m[4]*m[12]+m[5]*m[13]+m[6]*m[14]),-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14]),1]);}
function persp(f,a,n,fa){const t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]);}
const IDENT=trs(0,0,0);

const SHADOWS=true; // change to false if VR stutters

/* ---------- shaders ---------- */
function prog(vs,fs){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
 const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;}
const PREC='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
/* light value: <=1 lit, 1.25 shiny metal, 2 glowing, 3 sky dome, 4 star */
const P=prog(`attribute vec3 aP,aN,aC;attribute float aL;uniform mat4 uVP,uM;varying vec3 vW,vN,vC,vP;varying float vL;
void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vP=aP;vN=mat3(uM[0].xyz,uM[1].xyz,uM[2].xyz)*aN;vC=aC;vL=aL;gl_Position=uVP*w;}`,
PREC+`varying vec3 vW,vN,vC,vP;varying float vL;
uniform vec3 uEye,uFP,uFD,uFlashAt,uFog,uZen,uSun,uSunC,uAmb;uniform float uOn,uMuzzle,uAlpha,uNear,uFar,uNight,uTime,uShade;
uniform mat4 uLight;uniform sampler2D uMap;uniform vec4 uFire,uLampA,uLampB;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float tap(vec2 uv,float z){return step(z,dot(texture2D(uMap,uv),vec4(1.,1./255.,1./65025.,1./16581375.)));}
float shade(vec3 n){
 if(uShade<.5)return 1.;
 vec3 s=(uLight*vec4(vW+n*.15,1.)).xyz;
 float edge=max(abs(s.x),abs(s.y));if(edge>=1.)return 1.;
 s=s*.5+.5;float z=min(s.z-.0004,1.),t=.7/2048.;
 float lit=.25*(tap(s.xy+vec2(-t,-t),z)+tap(s.xy+vec2(t,-t),z)+tap(s.xy+vec2(-t,t),z)+tap(s.xy+vec2(t,t),z));
 return mix(lit,1.,smoothstep(.8,1.,edge));}
vec3 lamp(vec4 l,vec3 n){vec3 d=l.xyz-vW;float r=length(d),k=clamp(1.-r/l.w,0.,1.);
 return vec3(1.6,.82,.32)*k*k*(.4+.6*abs(dot(n,d/max(r,.01))));}
void main(){
 if(vL>3.5){gl_FragColor=vec4(vC,uNight*uAlpha);return;}
 if(vL>2.5){vec3 d=normalize(vP);float s=max(dot(d,uSun),0.);
  vec3 c=mix(uFog,uZen,clamp(d.y*2.2,0.,1.))+uSunC*(pow(s,8.)*.18+pow(s,40.)*.25)*(1.-uNight);
  if(d.y>.02){vec2 q=d.xz/(d.y+.15)*1.4+uTime*vec2(.012,.005);
   float k=n2(q)*.55+n2(q*2.3)*.3+n2(q*5.1)*.15;
   c=mix(c,uFog*.75+uSunC*(.38+.2*s),smoothstep(.48,.78,k)*smoothstep(.02,.22,d.y)*.85);}
  gl_FragColor=vec4(c,1.);return;}
 vec3 n=normalize(vN);if(dot(n,uEye-vW)<0.)n=-n;
 float dist=length(vW-uEye);vec3 V=(uEye-vW)/dist,c;
 if(vL>1.5)c=vC;
 else if(distance(vC,vec3(.07,.14,.2))<.004){
  vec3 w=normalize(vec3(sin(vW.x*1.7+uTime*1.3)*.035+sin((vW.x+vW.z)*3.1-uTime*2.)*.02,1.,
   sin(vW.z*1.4+uTime*1.1)*.035+sin((vW.x-vW.z)*2.6+uTime*1.7)*.02));
  vec3 R=reflect(-V,w);
  c=mix(vC*(uAmb+uSunC*.4),mix(uFog,uZen,clamp(R.y*2.2,0.,1.)),.03+.97*pow(1.-max(dot(V,w),0.),4.))
   +uSunC*pow(max(dot(R,uSun),0.),150.)*1.5;
 }else{
  float g=.99;if(dist<45.)g=.72+.36*ns(vP*3.7)+.22*ns(vP*17.)*clamp(1.-dist/18.,0.,1.);
  float metal=step(1.1,vL),sh=shade(n);
  vec3 base=vC*mix(g,1.,metal),L=vW-uFP;
  float d=length(L),k=dot(L/d,uFD);
  float beam=uOn*(smoothstep(.82,.95,k)+.5*smoothstep(.96,.999,k))*clamp(1.-d/42.,0.,1.)*(.25+.75*uNight);
  c=base*min(vL,1.)*(uAmb*(.78+.32*n.y)+uSunC*max(dot(n,uSun),0.)*sh*1.3);
  c+=base*beam*vec3(1.5,1.38,1.1)*(.3+.7*abs(dot(n,L/d)));
  c+=base*uMuzzle*vec3(3.,2.,.8)*clamp(1.-length(vW-uFlashAt)/14.,0.,1.);
  float flick=.86+.14*sin(uTime*11.)*sin(uTime*6.7);
  c+=base*(lamp(uFire,n)*flick+(lamp(uLampA,n)+lamp(uLampB,n))*.7)*(.25+.75*uNight);
  if(metal>.5){vec3 R=reflect(-V,n);
   c+=uSunC*pow(max(dot(R,uSun),0.),18.)*sh*.7+mix(uFog,uZen,clamp(R.y*2.,0.,1.))*.1;}
  c=1.-exp(-c*1.45);c=mix(c,c*c*(3.-2.*c),.35);
 }
 float f=clamp((dist-uNear)/(uFar-uNear),0.,1.);
 if(vL>1.5)f*=.55;else f=max(f,uNight*.45*clamp((-3.-vW.y)*.3,0.,1.)*clamp(dist/25.,0.,1.));
 gl_FragColor=vec4(mix(c,uFog+uSunC*pow(max(dot(-V,uSun),0.),8.)*.18*(1.-uNight),f),uAlpha);}`);
const T=prog(`attribute vec3 aP;attribute vec2 aU;uniform mat4 uVP,uM;varying vec2 vU;void main(){vU=aU;gl_Position=uVP*uM*vec4(aP,1.);}`,
PREC+`varying vec2 vU;uniform sampler2D uT;uniform float uScope;void main(){vec4 c=texture2D(uT,vU);
 if(uScope>.5){vec2 p=vU-.5;float r=length(p);if(r>.5)discard;
  c.rgb*=1.-smoothstep(.36,.5,r);if((abs(p.x)<.004||abs(p.y)<.004)&&r>.025)c.rgb=vec3(0.);if(r<.01)c.rgb=vec3(1.,.1,.05);c.a=1.;}
 if(c.a<.05)discard;gl_FragColor=c;}`);
const U={};for(const n of ['uVP','uM','uEye','uFP','uFD','uFlashAt','uOn','uMuzzle','uAlpha','uFog','uZen','uSun','uSunC','uAmb','uNear','uFar','uNight','uTime','uShade','uLight','uMap','uFire','uLampA','uLampB'])U[n]=gl.getUniformLocation(P,n);
const A=['aP','aN','aC','aL'].map(n=>gl.getAttribLocation(P,n));
const TU={vp:gl.getUniformLocation(T,'uVP'),m:gl.getUniformLocation(T,'uM'),scope:gl.getUniformLocation(T,'uScope')},TA=[gl.getAttribLocation(T,'aP'),gl.getAttribLocation(T,'aU')];
function draw(mesh,m){if(!mesh)return;gl.uniformMatrix4fv(U.uM,false,m);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);
 for(let i=0;i<4;i++){gl.enableVertexAttribArray(A[i]);gl.vertexAttribPointer(A[i],i===3?1:3,gl.FLOAT,false,40,i*12);}
 gl.drawArrays(gl.TRIANGLES,0,mesh.n);}

/* ---------- meshes ---------- */
class Mesh{constructor(){this.d=[];this.n=0;this.buf=null;}
 v(p,n,c,l){this.d.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],l);}
 tri(a,b,c,col,light=1){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];const l=Math.hypot(...n)||1;n=[n[0]/l,n[1]/l,n[2]/l];
  this.v(a,n,col,light);this.v(b,n,col,light);this.v(c,n,col,light);}
 quad(a,b,c,d,col,l){this.tri(a,b,c,col,l);this.tri(a,c,d,col,l);}
 box(x,y,z,sx,sy,sz,col,l,yaw=0){const c=Math.cos(yaw),s=Math.sin(yaw),p=[];
  for(let i=0;i<8;i++){const dx=(i&1?.5:-.5)*sx,dy=(i&2?.5:-.5)*sy,dz=(i&4?.5:-.5)*sz;p.push([x+dx*c+dz*s,y+dy,z-dx*s+dz*c]);}
  for(const f of [[4,5,7,6],[1,0,2,3],[5,1,3,7],[0,4,6,2],[6,7,3,2],[0,1,5,4]])this.quad(p[f[0]],p[f[1]],p[f[2]],p[f[3]],col,l);}
 cone(x,y,z,r0,r1,h,n,col,l){for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832;
  const p=[x+Math.cos(a)*r0,y,z+Math.sin(a)*r0],q=[x+Math.cos(b)*r0,y,z+Math.sin(b)*r0],
   s=[x+Math.cos(b)*r1,y+h,z+Math.sin(b)*r1],t=[x+Math.cos(a)*r1,y+h,z+Math.sin(a)*r1];
  this.tri(p,t,s,col,l);if(r0>0)this.tri(p,s,q,col,l);}}
 /* smooth ellipsoid for organic shapes */
 blob(x,y,z,rx,ry,rz,col,l=1,nu=9,nv=6){const at=(i,j)=>{const a=i/nu*6.2832,b=j/nv*3.1416-1.5708,u=[Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a)];
   const n=[u[0]/rx,u[1]/ry,u[2]/rz],m=Math.hypot(...n)||1;return [[x+u[0]*rx,y+u[1]*ry,z+u[2]*rz],[n[0]/m,n[1]/m,n[2]/m]];};
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);
   for(const q of [a,b,c,a,c,d])this.v(q[0],q[1],col,l);}}
 /* tube along z (open ended) */
 ring(x,y,z0,z1,r,col,n=14,l=1){for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832;
  this.quad([x+Math.cos(a)*r,y+Math.sin(a)*r,z0],[x+Math.cos(b)*r,y+Math.sin(b)*r,z0],[x+Math.cos(b)*r,y+Math.sin(b)*r,z1],[x+Math.cos(a)*r,y+Math.sin(a)*r,z1],col,l);}}
 upload(){this.n=this.d.length/10;this.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.d),gl.STATIC_DRAW);this.d=null;return this;}}
const mk=f=>{const m=new Mesh();f(m);return m.upload();};

/* ---------- shadows, campfires and lamps ---------- */
const SM=2048,SR=55,SD=200;
const canShadow=SHADOWS&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT).precision>0;
const depthProg=prog(`attribute vec3 aP;uniform mat4 uLight;void main(){gl_Position=uLight*vec4(aP,1.);}`,
PREC+`void main(){vec4 e=fract(gl_FragCoord.z*vec4(1.,255.,65025.,16581375.));e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);gl_FragColor=e;}`);
const depthPos=gl.getAttribLocation(depthProg,'aP'),depthMat=gl.getUniformLocation(depthProg,'uLight');
const shadowTex=gl.createTexture(),shadowFB=gl.createFramebuffer(),shadowRB=gl.createRenderbuffer();
gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadowTex);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SM,SM,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
gl.activeTexture(gl.TEXTURE0);
gl.bindRenderbuffer(gl.RENDERBUFFER,shadowRB);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,SM,SM);
gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFB);
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadowTex,0);
gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,shadowRB);
gl.bindFramebuffer(gl.FRAMEBUFFER,null);
gl.useProgram(P);gl.uniform1i(U.uMap,1);
for(const u of [U.uFire,U.uLampA,U.uLampB])gl.uniform4f(u,0,-999,0,1);

let lights=null,shadeX=1e9,shadeZ=1e9,shadeSun=[0,0,0];
function lightSpots(){
 const fires=[],lamps=[],at=(x,z,up,r)=>({x,z,y:groundY(x,z)+up,r});
 for(const {x,z,kind} of POIS){
  if(kind==='trailer'){fires.push(at(x-9,z-6,.9,16));lamps.push(at(x,z,2.4,8));}
  if(kind==='village'){fires.push(at(x,z,.9,16));
   for(const [dx,dz] of [[-7,-7],[8,8],[-8,9]])lamps.push(at(x+dx,z+dz,2.8,11));
   for(const [dx,dz] of [[-22,-18],[0,-24],[22,-16],[-24,6],[24,10],[-12,23],[13,24]])lamps.push(at(x+dx,z+dz,2.5,8));}
  if(kind==='cabin'){fires.push(at(x+2,z+8,.9,16));lamps.push(at(x,z,2.5,8));}
  if(kind==='camp')fires.push(at(x,z,.9,16));
  if(kind==='tower')lamps.push(at(x+9,z+3,2.5,8));
 }
 return {fires,lamps};}
function updateLighting(){
 if(!lights)lights=lightSpots();
 gl.useProgram(P);gl.uniform1f(U.uTime,performance.now()/1000%3600);
 const far=l=>Math.hypot(l.x-me.x,l.z-me.z),byDist=(a,b)=>far(a)-far(b);
 lights.fires.sort(byDist);lights.lamps.sort(byDist);
 const set=(u,l)=>gl.uniform4f(u,l.x,l.y,l.z,l.r);
 set(U.uFire,lights.fires[0]);set(U.uLampA,lights.lamps[0]);set(U.uLampB,lights.lamps[1]);
 const f=env.sun;
 if(!canShadow||(Math.hypot(me.x-shadeX,me.z-shadeZ)<6&&f[0]*shadeSun[0]+f[1]*shadeSun[1]+f[2]*shadeSun[2]>.99996))return;
 shadeX=me.x;shadeZ=me.z;shadeSun=[...f];
 const len=Math.hypot(f[0],f[2])||1,r=[f[2]/len,0,-f[0]/len],u=[f[1]*r[2]-f[2]*r[1],f[2]*r[0]-f[0]*r[2],f[0]*r[1]-f[1]*r[0]];
 const c=[me.x,groundY(me.x,me.z),me.z],dot=a=>a[0]*c[0]+a[1]*c[1]+a[2]*c[2],texel=2*SR/SM,snap=v=>Math.round(v/texel)*texel;
 const m=new Float32Array([r[0]/SR,u[0]/SR,-f[0]/SD,0, r[1]/SR,u[1]/SR,-f[1]/SD,0, r[2]/SR,u[2]/SR,-f[2]/SD,0,
  -snap(dot(r))/SR,-snap(dot(u))/SR,dot(f)/SD,1]);
 gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFB);gl.viewport(0,0,SM,SM);gl.enable(gl.DEPTH_TEST);
 gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.useProgram(depthProg);gl.uniformMatrix4fv(depthMat,false,m);
 for(const a of A)gl.disableVertexAttribArray(a);
 gl.enableVertexAttribArray(depthPos);
 for(const k of chunks.values())if(Math.hypot(k.x-me.x,k.z-me.z)<SR+80){
  gl.bindBuffer(gl.ARRAY_BUFFER,k.mesh.buf);gl.vertexAttribPointer(depthPos,3,gl.FLOAT,false,40,0);gl.drawArrays(gl.TRIANGLES,0,k.mesh.n);}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.useProgram(P);gl.uniformMatrix4fv(U.uLight,false,m);gl.uniform1f(U.uShade,1);
}
