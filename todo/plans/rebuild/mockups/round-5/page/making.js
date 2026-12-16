// Coming into form: invented shapes only, never Adrian's art. Five stations: drawn, cut, painted, assembled, lit
function Making(host,bar,labels){const N=7,P=Math.PI*2,pt=(r,a)=>(300+r*Math.cos(a)).toFixed(1)+' '+(300+r*Math.sin(a)).toFixed(1);
const poly=(n,f)=>'M'+Array.from({length:n},(_,i)=>f(i/n*P,i)).join('L')+'Z',circ=(r,a=0,d=0)=>{const x=300+d*Math.cos(a),y=300+d*Math.sin(a);return`M${(x-r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`},ring=(n,f)=>Array.from({length:n},(_,i)=>f(i/n*P,i)).join('');
const petal=(a,r0,r1,w)=>{const m=(r0+r1)/2;return`M${pt(r0,a)}Q${pt(m,a-w)} ${pt(r1,a)}Q${pt(m,a+w)} ${pt(r0,a)}Z`};
const edge=(k,n,amp)=>poly(240,a=>pt(k+amp*Math.cos(n*a),a));
const S=[edge(276,12,9),edge(276,12,9)+ring(12,a=>petal(a+P/24,196,250,.11))+circ(34),edge(270,12,10)+ring(12,a=>petal(a,112,228,.2))+circ(58),edge(262,12,12)+ring(12,a=>petal(a+P/24,128,226,.19))+circ(84)+'',edge(250,12,14)+edge(206,12,12)+edge(192,12,12)+ring(12,a=>circ(13,a,226))+ring(12,a=>petal(a,104,178,.17))+circ(88),edge(240,6,16)+edge(222,6,16)+edge(150,6,12)+edge(138,6,12)+circ(96)+circ(0.1),edge(112,12,6)+edge(96,12,6)+edge(62,6,8)+circ(34)];
// the two open rings are joined by spokes so nothing floats
S[5]=edge(240,6,16)+ring(6,a=>{const q=(r,d)=>pt(r,a+d);return'M'+Array.from({length:21},(_,i)=>{const d=.06+(P/6-.12)*i/20;return q(222+16*Math.cos(6*(a+d)),d)}).join('L')+'L'+Array.from({length:21},(_,i)=>{const d=P/6-.06-(P/6-.12)*i/20;return q(150+12*Math.cos(6*(a+d)),d)}).join('L')+'Z'})+circ(112);
const raw=['#b98d5c','#c29766','#caa172','#d2ac7e','#d9b68a','#e0c098','#e7caa6'],col=['#1c0f08','#4a2412','#6f3517','#8d4d1e','#b0702c','#cf9440','#e9c784'];
host.innerHTML=S.map((d,i)=>`<svg viewBox="0 0 600 600" aria-hidden=true><path class=e d="${d}" fill="#2a1409" fill-rule=evenodd transform="translate(0 5)"/><path class=f d="${d}" fill-rule=evenodd fill="${raw[i]}"/><path class=c d="${d}" fill-rule=evenodd fill="${col[i]}"/><path class=l d="${d}" fill=none pathLength=1 stroke="#f0d9b0" stroke-width=1.4 stroke-dasharray=1 stroke-dashoffset=1 /></svg>${i===3?'<div class=glow></div>':''}`).join('');
const L=[...host.querySelectorAll('svg')],Q=L.map(s=>[...s.querySelectorAll('path')]),glow=host.querySelector('.glow'),c=(v,a=0,b=1)=>Math.max(0,Math.min(1,(v-a)/(b-a))),s=v=>v*v*(3-2*v);let t=0,play=false,last=0,raf=0;
const draw=()=>{const open=s(c(t,1,1.7))*(1-s(c(t,3,3.8))),lit=s(c(t,4,4.7));const sz=host.clientWidth;
L.forEach((v,i)=>{const z=(i-3)*open*sz*.115,k=c(t,i/N*.8,i/N*.8+.28),f=s(c(t,1+i*.05,1.35+i*.05)),p=s(c(t,2+i*.09,2.4+i*.09));
v.style.transform=`perspective(${sz*2.4}px) scale(${1-open*.24}) rotateX(${open*54}deg) rotateZ(${open*-32}deg) translateZ(${z+i*1.5}px)`;v.style.filter=t>1?`drop-shadow(0 ${2+open*9}px ${3+open*12}px rgba(0,0,0,${.6*f}))`:'none';
Q[i][0].style.opacity=f;Q[i][1].style.opacity=f;Q[i][2].style.opacity=p;Q[i][3].style.strokeDashoffset=1-k;Q[i][3].style.opacity=1-f*.92;if(lit)v.style.filter+=` brightness(${1-.5*lit+i*.03*lit})`});
glow.style.opacity=lit;glow.style.transform=`perspective(${sz*2.4}px) translateZ(5px)`;bar.value=t;const n=Math.min(4,Math.floor(t+.001));labels.forEach((b,i)=>b.setAttribute('aria-pressed',i===n))};
const tick=x=>{raf=0;if(!play)return;t+=Math.min(50,x-last||16)/2300;last=x;if(t>=5){t=4.999;play=false}draw();if(play)raf=requestAnimationFrame(tick)};
const go=()=>{play=true;last=performance.now();if(!raf)raf=requestAnimationFrame(tick)},to=v=>{play=false;t=v;draw()};
bar.oninput=()=>to(+bar.value);labels.forEach((b,i)=>b.onclick=()=>to(i===4?4.999:i+.95));draw();return{go(){t=0;go()},to}}
