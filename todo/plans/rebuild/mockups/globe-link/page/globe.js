// the globe: one ray traced sphere, real sun position, lights and arcs drawn on top
function Globe(gl0,ov,src,view,onframe){const gl=gl0.getContext('webgl',{antialias:false,alpha:false});if(!gl)return null;
const V='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}',F=`precision highp float;uniform vec2 R;uniform vec3 C;uniform mat3 M;uniform vec3 S;uniform sampler2D T;
const float PI=3.14159265;vec2 uv(vec3 n){return vec2(atan(n.x,n.z)/(2.*PI)+.5,acos(clamp(n.y,-1.,1.))/PI);}
vec3 tx(vec3 n){vec2 u=uv(n);return texture2D(T,u).rgb;}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float ht(vec3 n){float g=tx(n).g;vec3 p=n*9.+20.;return g*1.25+smoothstep(.2,.8,g)*(ns(p)*.5+ns(p*2.3)*.26+ns(p*5.1)*.12);}
void main(){vec2 q=(gl_FragCoord.xy-C.xy)/C.z;float r=dot(q,q);vec3 col=vec3(.043,.031,.024);
if(r<1.){vec3 v=vec3(q,sqrt(1.-r)),n=M*v;vec3 e=normalize(cross(vec3(0,1,0),n)+1e-5),k=cross(n,e);vec3 t=tx(n);float d=.0026;
float hx=ht(normalize(n+e*d))-ht(normalize(n-e*d)),hy=ht(normalize(n+k*d))-ht(normalize(n-k*d));
vec3 b=normalize(n-(e*hx+k*hy)*2.6);float land=smoothstep(.35,.65,t.r);
float day=dot(n,S),lit=smoothstep(-.18,.35,day);vec3 key=normalize(M*vec3(-.55,.6,.62)),eye=M*vec3(0,0,1);
float dk=max(dot(b,key),0.),sp=pow(max(dot(b,normalize(key+eye)),0.),14.);
vec3 br=mix(vec3(.26,.14,.07),vec3(.72,.44,.23),t.g);
vec3 L=br*(.1+.95*pow(dk,1.4)*mix(.6,1.,lit)+.7*lit*max(dot(b,S),0.))+vec3(1.,.72,.42)*sp*.5*mix(.55,1.,lit);
vec3 O=vec3(.014,.011,.01)+vec3(.05,.034,.022)*(dk*.35+lit*.4)+vec3(.9,.62,.36)*pow(max(dot(n,normalize(key+eye)),0.),60.)*.06;
O*=1.-.35*smoothstep(.02,.4,t.b)*(1.-land);col=mix(O,L,land);float rim=pow(1.-v.z,3.2);col+=vec3(.85,.5,.24)*rim*(.16+.5*lit);
col=mix(vec3(.043,.031,.024),col,smoothstep(1.,1.-3./C.z,sqrt(r)));}
else{float g=exp(-(sqrt(r)-1.)*13.);col+=vec3(.32,.18,.08)*g*.3;}
gl_FragColor=vec4(pow(col,vec3(.8)),1.);}`;
const P=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,V],[gl.FRAGMENT_SHADER,F]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(P,h)}
gl.linkProgram(P);gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(P,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(P,'p'),2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(P,n),uR=U('R'),uC=U('C'),uM=U('M'),uS=U('S');
const xyz=(la,lo)=>{la*=Math.PI/180;lo*=Math.PI/180;return[Math.cos(la)*Math.sin(lo),Math.sin(la),Math.cos(la)*Math.cos(lo)]};
let lon=128,lat=6,vel=0,drag=null,count=24,lights=[],dpr=1,ready=false,seen=true,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const im=new Image();im.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);ready=true;kick()};im.src=src;
const x=ov.getContext('2d');let raf=0,last=0;
const sun=()=>{const d=new Date(),n=(d-Date.UTC(d.getUTCFullYear(),0,0))/864e5,h=d.getUTCHours()+d.getUTCMinutes()/60;return xyz(-23.44*Math.cos(2*Math.PI*(n+10)/365.25),(12-h)*15)};
function frame(t){raf=0;const dt=Math.min(50,t-last||16);last=t;if(!drag){lon+=vel;vel*=.94;if(!still&&view(1,1).spin)lon-=dt*.0022}
dpr=Math.min(devicePixelRatio||1,2);const w=ov.clientWidth,h=ov.clientHeight;for(const c of [gl0,ov])if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
const O=view(w,h),{r,cx,cy}=O;if(!O.spin){lon=O.lon;lat=O.lat}
const a=lon*Math.PI/180,b=lat*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
const X=[ca,0,-sa],Y=[-sb*sa,cb,-sb*ca],Z=[cb*sa,sb,cb*ca];
if(ready){gl.viewport(0,0,gl0.width,gl0.height);gl.uniform2f(uR,gl0.width,gl0.height);gl.uniform3f(uC,cx*dpr,(h-cy)*dpr,r*dpr);gl.uniformMatrix3fv(uM,false,[...X,...Y,...Z]);gl.uniform3fv(uS,sun());gl.drawArrays(gl.TRIANGLES,0,3)}
x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2],pr=p=>[cx+dot(p,X)*r,cy-dot(p,Y)*r,dot(p,Z)];
const B=xyz(-8.65,115.13);x.lineWidth=1;
lights.slice(0,count).forEach((l,i)=>{const e=xyz(l[0],l[1]);if(i&&l[2]){const om=Math.acos(Math.min(1,dot(B,e)));x.beginPath();let on=false;for(let k=0;k<=48;k++){const s=k/48,p=[0,1,2].map(j=>(Math.sin((1-s)*om)*B[j]+Math.sin(s*om)*e[j])/Math.sin(om)*(1+.3*om/Math.PI*Math.sin(Math.PI*s))),c=pr(p),hid=c[2]<0&&Math.hypot(c[0]-cx,c[1]-cy)<r;if(hid){on=false;continue}on?x.lineTo(c[0],c[1]):x.moveTo(c[0],c[1]);on=true}x.strokeStyle='rgba(226,172,104,.5)';x.stroke()}
const c=pr(e);if(c[2]<.02)return;const z=(i?2.1:3.4)*(i?1:(O.big||1))*(still?1:1+.16*Math.sin(t/900+i*1.7)),g=x.createRadialGradient(c[0],c[1],0,c[0],c[1],z*6);g.addColorStop(0,'rgba(255,206,132,.75)');g.addColorStop(.3,'rgba(240,160,80,.26)');g.addColorStop(1,'rgba(240,160,80,0)');x.fillStyle=g;x.beginPath();x.arc(c[0],c[1],z*6,0,7);x.fill();x.fillStyle='#ffe9c4';x.beginPath();x.arc(c[0],c[1],z*.75,0,7);x.fill();
if(!i&&O.label){x.fillStyle='#f0e4d2';x.font='400 16px Jost,sans-serif';x.fillText(O.label,c[0]+14,c[1]+5)}});
if(onframe)onframe(pr(B),w,h);if(seen&&(!still||drag||Math.abs(vel)>.01))kick()}
const kick=()=>{if(!raf)raf=requestAnimationFrame(frame)};
if(view(1,1).spin)ov.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];ov.setPointerCapture(e.pointerId);vel=0;kick()});
ov.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=[e.clientX,e.clientY];lon-=dx*.28;vel=-dx*.28;if(e.pointerType==='mouse')lat=Math.max(-60,Math.min(60,lat+dy*.22));kick()});
for(const n of ['pointerup','pointercancel'])ov.addEventListener(n,()=>{drag=null;kick()});
ov.addEventListener('keydown',e=>{const k={ArrowLeft:-6,ArrowRight:6}[e.key];if(k){lon+=k;e.preventDefault();kick()}});
new IntersectionObserver(([e])=>{seen=e.isIntersecting;if(seen)kick()}).observe(ov);new ResizeObserver(kick).observe(ov);
return{kick,set(l,c){lights=l;count=c;kick()},count(c){count=c;kick()}}}
