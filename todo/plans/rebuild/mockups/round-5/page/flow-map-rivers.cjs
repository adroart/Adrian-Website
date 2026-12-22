// Part one of the flow map: draws Natural Earth 1:10m rivers (public domain) into rivers.png.
// Needs ne_10m_rivers_lake_centerlines.geojson beside it. Run with node, from this folder.
const {chromium}=require('/Users/adrianrasmussen/Documents/Files/4 Coding/Adrian-Website/node_modules/@playwright/test');const fs=require('fs');const D=__dirname;
const sharp=require('/Users/adrianrasmussen/builds/worktrees/Adrian-Website/lit-earth/node_modules/sharp');
(async()=>{const j=JSON.parse(fs.readFileSync(D+'/ne_10m_rivers_lake_centerlines.geojson','utf8'));
const lines=j.features.map(f=>({r:f.properties.scalerank??6,g:f.geometry})).filter(x=>x.g);
console.log(lines.length);
const b=await chromium.launch();const p=await b.newPage();await p.setContent('<canvas id=c></canvas>');
const W=4096,H=2048;
const url=await p.evaluate(([lines,W,H])=>{const c=document.getElementById('c');c.width=W;c.height=H;const x=c.getContext('2d');
x.fillStyle='#000';x.fillRect(0,0,W,H);x.lineCap='round';x.lineJoin='round';
const P=([lo,la])=>[(lo+180)/360*W,(90-la)/180*H];
for(const {r,g} of lines.sort((a,b)=>b.r-a.r)){const parts=g.type==='LineString'?[g.coordinates]:g.coordinates;
 const w=Math.max(0.7,3.2-r*0.28),a=Math.max(0.35,1-r*0.06);x.strokeStyle=`rgba(255,255,255,${a})`;x.lineWidth=w;
 for(const ln of parts){x.beginPath();ln.forEach((pt,i)=>{const [u,v]=P(pt);i?x.lineTo(u,v):x.moveTo(u,v)});x.stroke();}}
return c.toDataURL('image/png');},[lines,W,H]);await b.close();
const raw=Buffer.from(url.split(',')[1],'base64');
const core=await sharp(raw).extractChannel(0).raw().toBuffer();
const soft=await sharp(raw).extractChannel(0).blur(5).raw().toBuffer();
const out=Buffer.alloc(W*H);for(let i=0;i<W*H;i++)out[i]=Math.min(255,core[i]*0.7+soft[i]*1.6);
await sharp(out,{raw:{width:W,height:H,channels:1}}).png({compressionLevel:9}).toFile(D+'/rivers.png');
})();
