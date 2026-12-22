// Part two: adds the valleys of NASA's Blue Marble elevation map (gebco_08_rev_elev_21600x10800.jpg,
// public domain) to rivers.png, keeps only land, and writes public/v2/globe/flow.png (copy flow4.png there).
const sharp=require('/Users/adrianrasmussen/builds/worktrees/Adrian-Website/lit-earth/node_modules/sharp');sharp.cache(false);
const R=(b,w,h,s)=>sharp(b,{raw:{width:w,height:h,channels:1}}).blur(s).raw().toBuffer();
(async()=>{const W=4096,H=2048,W2=8192,H2=4096,N=W2*H2;
const e0=await sharp('elev21600.jpg',{limitInputPixels:false}).greyscale().resize(W2,H2).raw().toBuffer();
const ep=Buffer.alloc(N);for(let i=0;i<N;i++)ep[i]=Math.round(Math.pow(e0[i]/255,0.7)*255);
// The elevation map carries faint east-west banding in its flat deserts. A short
// north-south smear removes the bands; real valleys are wider than them and stay.
const e=Buffer.alloc(N);for(let y=0;y<H2;y++)for(let x=0;x<W2;x++){let t=0,c=0;for(let k=-4;k<=4;k++){const yy=y+k;if(yy<0||yy>=H2)continue;t+=ep[yy*W2+x];c++;}e[y*W2+x]=Math.round(t/c);}
const b1=await R(e,W2,H2,1.2),b5=await R(e,W2,H2,4),b12=await R(e,W2,H2,12);
// local relief: how much the land actually rises and falls nearby. Flat plains have none,
// and there the valley finder only sees the map's own banding, so it is switched off.
const d=Buffer.alloc(N);for(let i=0;i<N;i++)d[i]=Math.min(255,Math.abs(e[i]-b12[i])*6);
const rel=await R(d,W2,H2,10);
const v=Buffer.alloc(N);for(let i=0;i<N;i++){const k=Math.min(1,Math.max(0,(rel[i]-14)/30));v[i]=Math.min(255,Math.max(0,b5[i]-b1[i]-3.5)*16*k);}
const vs=await sharp(v,{raw:{width:W2,height:H2,channels:1}}).resize(W,H).raw().toBuffer();
const m=await sharp('earth4096.jpg').extractChannel(0).raw().toBuffer();
const rv=await sharp('rivers.png').extractChannel(0).raw().toBuffer();
const out=Buffer.alloc(W*H);for(let i=0;i<W*H;i++){out[i]=m[i]>128?Math.min(255,Math.max(rv[i],vs[i])):0;}
await sharp(out,{raw:{width:W,height:H,channels:1}}).png({compressionLevel:9}).toFile('flow4.png');
await sharp('flow4.png').extract({left:2000,top:300,width:2000,height:1200}).resize(1200,720).toFile('flow4-wide.png');
})();
