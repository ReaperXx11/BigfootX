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

/* ---------- shaders ---------- */
function prog(vs,fs){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
 const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;}
const PREC='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
/* light value: <=1 lit, 2 glowing, 3 sky dome, 4 star */
const P=prog(`attribute vec3 aP,aN,aC;attribute float aL;uniform mat4 uVP,uM;varying vec3 vW,vN,vC,vP;varying float vL;
void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vP=aP;vN=mat3(uM[0].xyz,uM[1].xyz,uM[2].xyz)*aN;vC=aC;vL=aL;gl_Position=uVP*w;}`,
PREC+`varying vec3 vW,vN,vC,vP;varying float vL;
uniform vec3 uEye,uFP,uFD,uFlashAt,uFog,uZen,uSun,uSunC,uAmb;uniform float uOn,uMuzzle,uAlpha,uNear,uFar,uNight;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
 if(vL>3.5){gl_FragColor=vec4(vC,uNight*uAlpha);return;}
 if(vL>2.5){float t=clamp(normalize(vP).y*2.2,0.,1.);vec3 c=mix(uFog,uZen,t);
  c+=uSunC*pow(max(dot(normalize(vP),uSun),0.),40.)*.35*(1.-uNight);gl_FragColor=vec4(c,1.);return;}
 vec3 n=normalize(vN);if(dot(n,uEye-vW)<0.)n=-n;float dist=length(vW-uEye);vec3 c;
 if(vL>1.5)c=vC;else{
  float g=1.;if(dist<45.){g=.72+.36*ns(vP*3.7)+.22*ns(vP*17.)*clamp(1.-dist/18.,0.,1.);}else g=.99;
  vec3 base=vC*g;
  c=base*vL*(uAmb*(.8+.3*n.y)+uSunC*max(dot(n,uSun),0.));
  vec3 L=vW-uFP;float d=length(L);float cone=smoothstep(.83,.95,dot(L/d,uFD));
  c+=base*uOn*cone*vec3(1.5,1.38,1.1)*clamp(1.-d/42.,0.,1.)*(.3+.7*abs(dot(n,L/d)))*(.25+.75*uNight);
  c+=base*uMuzzle*vec3(3.,2.,.8)*clamp(1.-length(vW-uFlashAt)/14.,0.,1.);}
 float f=clamp((dist-uNear)/(uFar-uNear),0.,1.);if(vL>1.5)f*=.55;
 gl_FragColor=vec4(mix(c,uFog,f),uAlpha);}`);
const T=prog(`attribute vec3 aP;attribute vec2 aU;uniform mat4 uVP,uM;varying vec2 vU;void main(){vU=aU;gl_Position=uVP*uM*vec4(aP,1.);}`,
PREC+`varying vec2 vU;uniform sampler2D uT;uniform float uScope;void main(){vec4 c=texture2D(uT,vU);
 if(uScope>.5){vec2 p=vU-.5;float r=length(p);if(r>.5)discard;
  c.rgb*=smoothstep(.5,.36,r);if((abs(p.x)<.004||abs(p.y)<.004)&&r>.025)c.rgb=vec3(0.);if(r<.01)c.rgb=vec3(1.,.1,.05);c.a=1.;}
 if(c.a<.05)discard;gl_FragColor=c;}`);
const U={};for(const n of ['uVP','uM','uEye','uFP','uFD','uFlashAt','uOn','uMuzzle','uAlpha','uFog','uZen','uSun','uSunC','uAmb','uNear','uFar','uNight'])U[n]=gl.getUniformLocation(P,n);
const A=['aP','aN','aC','aL'].map(n=>gl.getAttribLocation(P,n));
const TU={vp:gl.getUniformLocation(T,'uVP'),m:gl.getUniformLocation(T,'uM'),scope:gl.getUniformLocation(T,'uScope')},TA=[gl.getAttribLocation(T,'aP'),gl.getAttribLocation(T,'aU')];
function draw(mesh,m){gl.uniformMatrix4fv(U.uM,false,m);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);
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
 ring(x,y,z0,z1,r,col,n=14){for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832;
  this.quad([x+Math.cos(a)*r,y+Math.sin(a)*r,z0],[x+Math.cos(b)*r,y+Math.sin(b)*r,z0],[x+Math.cos(b)*r,y+Math.sin(b)*r,z1],[x+Math.cos(a)*r,y+Math.sin(a)*r,z1],col,1);}}
 upload(){this.n=this.d.length/10;this.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.d),gl.STATIC_DRAW);this.d=null;return this;}}
const mk=f=>{const m=new Mesh();f(m);return m.upload();};
