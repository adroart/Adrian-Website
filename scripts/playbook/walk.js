const DATA=JSON.parse(document.getElementById('data').textContent);
const $=(s,r=document)=>r.querySelector(s);
/** Text only ever goes in as text. */
function h(tag,props={},...kids){const n=document.createElement(tag);for(const[k,v]of Object.entries(props||{})){if(v==null||v===false)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?'':v)}n.append(...kids.flat(9).filter(k=>k!=null&&k!==false));return n}
const link=(href,text)=>h('a',{href,target:'_blank',rel:'noopener'},text);
const DRAW={
scan:'<svg viewBox="0 0 200 220" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><rect x="16" y="22" width="112" height="112" rx="2"/><rect x="27" y="33" width="90" height="90"/><path d="M72 40l37 38-37 38-37-38zM72 56l22 22-22 22-22-22z"/><rect x="58" y="142" width="28" height="18" rx="2"/><path d="M64 148h4m4 0h4m-12 6h8"/><g transform="rotate(-14 142 160)"><rect x="112" y="112" width="58" height="98" rx="9" fill="var(--raised)"/><path d="M124 140v-9h9M158 140v-9h-9M124 168v9h9M158 168v9h-9M135 203h12"/></g><path d="M90 151l20-3" stroke-dasharray="3 6"/></svg>',
letter:'<svg viewBox="0 0 200 160" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M24 34h152v98H24z"/><path d="M24 34l76 58 76-58"/><path d="M24 132l56-54m96 54l-56-54"/></svg>',
parcel:'<svg viewBox="0 0 200 180" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M30 56l70-30 70 30v72l-70 32-70-32z"/><path d="M30 56l70 30 70-30M100 86v74"/><path d="M65 41l70 30v24"/></svg>',
 hand:'<svg viewBox="0 0 200 180" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M34 30h132v96H34z"/><path d="M46 42h34v34H46zM92 46h60M92 60h44M46 94h106M46 108h70"/><path d="M128 150l38-38 12 12-38 38-16 4z" fill="var(--raised)"/></svg>',
bulb:'<svg viewBox="0 0 200 180" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M52 40h96v96H52z"/><path d="M100 58l30 30-30 30-30-30z"/><path d="M100 22V10M156 50l12-8M156 126l12 8M100 154v12M44 50l-12-8M44 126l-12 8"/></svg>',
speak:'<svg viewBox="0 0 200 180" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M30 34h110v70H78l-26 24v-24H30z"/><path d="M48 58h74M48 76h50"/><path d="M152 62h20v58h-16v20l-22-20h-30"/></svg>',
turn:'<svg viewBox="0 0 220 200" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M22 62l60-14v104l-60 14z"/><path d="M52 72l16 32-16 38-16-32z"/><path d="M96 34c24-16 50-10 62 10m0-16v17h-17"/><path d="M122 62h78v90h-78z"/><path d="M134 74h54v66h-54z"/><path d="M142 98h6m5 0h6m5 0h6m5 0h6M142 112h6m5 0h6m5 0h6m5 0h6"/></svg>'};
let step=null;
/** The journey a step belongs to. */
const journeyOf=id=>DATA.journeys.find(j=>j.steps.some(s=>s.id===id));
const count=j=>`${j.steps.length} steps`;
/** Where someone goes from the end of a path: the paths that follow it, and when. */
function after(journey,every){const on=(journey.next||[]).map(n=>({...n,j:DATA.journeys.find(j=>j.id===n.journey)}));
 return h('div',{class:'after'},on.length>0&&h('h3',{},'What comes next'),on.map(({j,when})=>h('p',{},when,' ',h('a',{href:'#walk-'+j.steps[0].id},j.want))),h('p',{class:'small'},h('a',{href:every},'See every path')))}
/** One journey, one step at a time. */
function renderWalk(root,journey,{more,mark,every='#all'}={}){
 const steps=journey.steps,i=Math.max(0,steps.findIndex(s=>s.id===step)),s=steps[i];
 const path=h('ol',{class:'path'},steps.map((x,k)=>{const m=mark?.(x);return h('li',{},h('button',{'aria-current':k===i?'step':null,'data-m':m?.id,onclick:()=>open(x.id)},h('i'),h('span',{},x.title,m?.text&&h('em',{},m.text))))}));
 const stage=h('div',{class:'stage'});
 if(s.screen){
  const phone=h('div',{class:'phone'},h('img',{src:s.screen,alt:`The screen "${s.title}" on a phone`,width:390,height:844}));stage.append(phone);
  s.marks.forEach((m,k)=>{const pc=v=>(v*100).toFixed(2)+'%';
   phone.append(h('span',{class:'box',style:`left:${pc(m.x)};top:${pc(m.y)};width:${pc(m.w)};height:${pc(m.h)}`}));
   stage.append(h('span',{class:'thread',style:`top:${pc(m.y+m.h/2)};width:calc(10px + (100% - 36px)*${m.x.toFixed(4)})`}),h('span',{class:'dot',style:`top:${pc(m.y+m.h/2)}`},String(k+1)))});
 }else{const d=h('div',{class:'draw',role:'img','aria-label':s.title});d.innerHTML=DRAW[s.icon]||'';stage.append(d)}
 const go=n=>h('button',{class:'btn'+(n>0?' main':''),disabled:!steps[i+n],onclick:()=>open(steps[i+n].id,true)},n>0?(steps[i+1]?'Next step':'That is the whole path'):'Back');
 const tell=h('div',{class:'tell'},h('h2',{id:'step-title',tabindex:'-1'},s.title),h('p',{class:'line'},s.line),
  s.screen&&h('ol',{class:'marks'},s.marks.map((m,k)=>h('li',{},h('b',{},String(k+1)),h('span',{},m.text)))),
  (s.why||s.stuck)&&h('dl',{class:'say'},s.why&&h('div',{},h('dt',{},'Why this step'),h('dd',{},s.why)),s.stuck&&h('div',{},h('dt',{},'If you get stuck'),h('dd',{},s.stuck))),
  h('div',{class:'go'},go(-1),go(1)),i===steps.length-1&&after(journey,every),more?.(s));
 root.replaceChildren(h('div',{class:'head'},journey.picture&&h('img',{src:journey.picture,alt:journey.piece}),h('div',{},h('h1',{},journey.want),h('p',{},journey.purpose),h('p',{class:'soft small'},journey.start,' ',journey.done),journey.link&&h('p',{class:'small'},link(journey.link,journey.linkText)))),h('div',{class:'walk'},path,stage,tell));
 const now=path.querySelector('[aria-current]');if(path.scrollWidth>path.clientWidth)path.scrollLeft=now.parentElement.offsetLeft-8;
}
function open(id,move){step=id;const to='#walk-'+id;if(location.hash!==to)history.replaceState(null,'',to);draw();if(move){const t=$('#step-title');t.focus({preventScroll:true});if(innerWidth<=720)$('.walk').scrollIntoView({block:'start'})}}
