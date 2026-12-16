// soft cast relief: land mask plus a gentle dome away from the coast. Natural Earth data (public domain)
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const M='/Users/adrianrasmussen/Documents/Files/4 Coding/mandalacodes/',r=createRequire(M+'package.json'),sharp=createRequire('/Users/adrianrasmussen/Documents/Files/4 Coding/Adrian-Website/package.json')('sharp');
const {feature}=r('topojson-client');const w=JSON.parse(readFileSync(M+'node_modules/world-atlas/land-50m.json'));
const f=feature(w,w.objects.land),W=4096,H=2048;let d='';
const {geoEquirectangular,geoPath}=await import(M+'node_modules/d3-geo/src/index.js');d=geoPath(geoEquirectangular().scale(W/(2*Math.PI)).translate([W/2,H/2]).precision(.1))(f);
const land=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><path d="${d}" fill="#fff" fill-rule="evenodd"/></svg>`)).greyscale().raw().toBuffer();
const bl=async s=>sharp(land,{raw:{width:W,height:H,channels:1}}).blur(s).greyscale().raw().toBuffer();
const a=await bl(2.5),b=await bl(14),c=await bl(46),o=Buffer.alloc(W*H*3);
for(let i=0;i<W*H;i++){const m=land[i]/255;o[i*3]=land[i];o[i*3+1]=Math.round(255*(a[i]/255*.45+m*Math.max(0,b[i]/255-.5)*.6+m*Math.max(0,c[i]/255-.45)*.45));o[i*3+2]=b[i]}
await sharp(o,{raw:{width:W,height:H,channels:3}}).jpeg({quality:88,chromaSubsampling:'4:4:4'}).toFile('site/img/earth.jpg');
const D='/Users/adrianrasmussen/Documents/Codex/2026-12-05/mandala-blender-wood-stack/';
await sharp(D+'work/soft-center-led-off.png').resize(1300).jpeg({quality:86}).toFile('site/img/led-off.jpg');
await sharp(D+'outputs/Mandala - soft center light front.png').resize(1300).jpeg({quality:86}).toFile('site/img/led-on.jpg');
const A='/Users/adrianrasmussen/builds/worktrees/Adrian-Website/earlier-references/todo/plans/rebuild/revamp-art/';
for(const n of ['UL-102','UL-100','SIG-107']) await sharp(A+n+'.jpg').resize(900).jpeg({quality:86}).toFile(`site/img/${n}.jpg`);
