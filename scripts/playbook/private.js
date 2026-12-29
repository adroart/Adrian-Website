const P=new Map(DATA.parts.map(p=>[p.id,p]));
let db=null,why='Opening your notes.',marks={},notes={},part=null,find='';
const drafts={};let said={};
const MARK={works:'Works',confusing:'Confusing',broken:'Broken'};
const STATE={new:'Waiting for Claude to read it',understood:'Claude has read it',building:'Being made',ready:'Changed. Try it again',done:'Done'};
const YES='Yes, change what you noticed here.';
const near=p=>new Set([...p.touches,...DATA.parts.filter(x=>x.touches.includes(p.id)).map(x=>x.id)]);
const put=(root,...kids)=>root.replaceChildren(...kids.flat(9));
const view=()=>(location.hash.slice(1)||'people').split('-')[0];

async function pickMark(s,m){if(!db)return;const same=marks[s.id]?.mark===m&&marks[s.id]?.rev===s.rev;said[s.id]='Saving';draw();
 try{const d=db.doc('marks/'+s.id);if(same)await d.delete();else await d.set({mark:m,rev:s.rev,at:new Date().toISOString()});said[s.id]=same?'Taken off':'Saved'}catch{said[s.id]='That did not save. Try again.'}draw()}
async function addNote(on,yes){const text=yes||(drafts[on]||'').trim();if(!db||!text)return;said[on]='Saving';draw();
 try{await db.collection('notes').doc().set({on,text,status:'new',at:new Date().toISOString()});if(!yes)drafts[on]='';said[on]='Saved. Claude reads it the next time you write in the chat.'}catch{said[on]='That did not save. Your words are still here. Try again.'}draw()}
async function dropNote(n){try{await db.doc('notes/'+n.id).delete()}catch{said[n.on]='That did not come off. Try again.';draw()}}
function noteBox(on,ask){const list=Object.values(notes).filter(n=>n.on===on).sort((a,b)=>a.at<b.at?-1:1);
 const save=h('button',{class:'btn main',disabled:!db||!(drafts[on]||'').trim(),onclick:()=>addNote(on)},'Save this');
 const box=h('textarea',{id:'t-'+on,'data-on':on,placeholder:'For example: this should come later',oninput:e=>{drafts[on]=e.target.value;save.disabled=!db||!drafts[on].trim()}});box.value=drafts[on]||'';
 return[h('label',{class:'lab',for:'t-'+on},ask),box,h('div',{class:'go',style:'margin-top:12px!important;align-items:center'},save,h('span',{class:'small soft',role:'status'},said[on]||(db?'':why))),
  list.map(n=>h('div',{class:'note'},h('p',{},n.text),n.reply&&h('p',{class:'soft'},'Claude: ',n.reply),h('p',{class:'small soft'},STATE[n.status]||'',n.status==='new'&&[' · ',h('button',{class:'small',style:'text-decoration:underline',onclick:()=>dropNote(n)},'Take it back')])))]}

/** Where a step or a part leads into another project's playbook, or is reached from one. */
const LEADS={out:'This path goes on in ',in:'People also arrive here from '};
const across=list=>(list||[]).map(x=>h('div',{class:'panel'},h('h3',{},LEADS[x.way],x.name),h('p',{},x.say),x.gap&&h('p',{class:'soft'},x.gap),h('p',{},link(x.url,x.words?`Open it there: ${x.words}`:`Open the ${x.name} playbook`))));
/** The same moment, seen by the other person in it. */
const beside=s=>(DATA.pairs||[]).filter(p=>p.includes(s.id)).map(p=>{const id=p.find(x=>x!==s.id),j=journeyOf(id),t=j.steps.find(x=>x.id===id),mine=/^You,/.test(j.person);
 return h('a',{class:'beside',href:'#walk-'+id},t.screen&&h('img',{src:t.screen,alt:'',width:52,height:112,loading:'lazy'}),h('span',{},h('span',{class:'lab'},mine?'On your side':'On their side'),h('span',{},t.title),h('span',{class:'small soft'},t.line)))});
/** Paths nobody has walked yet, and the step each one follows. */
const unwalked=()=>DATA.missing?.length>0&&h('section',{class:'who',id:'unwalked'},h('div',{},h('h3',{},'Not walked yet'),h('p',{class:'soft small'},'Paths people will need that this playbook does not show.')),h('ul',{},DATA.missing.map(m=>h('li',{},h('p',{},m.want),h('p',{class:'small'},m.why),h('p',{class:'small soft'},m.now),h('p',{class:'small'},h('a',{href:'#walk-'+m.after},'It follows this step: '+DATA.journeys.flatMap(j=>j.steps).find(s=>s.id===m.after).title))))));
function more(s){const m=marks[s.id],old=m&&m.rev!==s.rev;
 return[beside(s),h('div',{class:'panel'},h('h3',{},'How does this step feel?'),old&&h('p',{class:'small soft'},'This step has changed since you marked it.'),
   h('div',{class:'pick'},Object.entries(MARK).map(([k,t])=>h('button',{class:'btn','aria-pressed':String(!old&&m?.mark===k),disabled:!db,onclick:()=>pickMark(s,k)},t))),
   noteBox(s.id,'What should it be instead?')),
  s.eyes&&h('div',{class:'panel'},h('h3',{},'Seen through two people’s eyes'),h('dl',{},
   h('div',{},h('dt',{},'Someone who has never been here'),h('dd',{},s.eyes.first)),
   h('div',{},h('dt',{},'An expert marketer'),h('dd',{},s.eyes.market)),
   s.eyes.changed&&h('div',{},h('dt',{},'What I changed because of it'),h('dd',{},s.eyes.changed))),h('p',{class:'small soft',style:'margin-top:12px'},'Claude read this step twice, once as each of them. No real visitor was asked.')),
  s.idea&&h('div',{class:'idea'},h('span',{class:'lab'},'What I noticed'),h('p',{},s.idea),!Object.values(notes).some(n=>n.on===s.id&&n.text===YES)&&h('button',{class:'btn',style:'margin-top:12px',disabled:!db,onclick:()=>addNote(s.id,YES)},'Yes, change that')),
  across(DATA.onward?.steps[s.id]),
  h('div',{class:'panel'},h('dl',{},h('div',{},h('dt',{},'What happens behind it'),h('dd',{},s.behind)),
   h('div',{},h('dt',{},s.check==='walked'?`Claude walked it on ${journeyOf(s.id).walked} and it worked`:'Not checked yet'),h('dd',{},[s.how,s.check==='walked'&&DATA.blocked].filter(Boolean).join(' '))),
   h('div',{},h('dt',{},'What this step touches'),h('dd',{class:'chips',style:'margin-top:8px'},s.parts.map(id=>h('button',{class:'btn',onclick:()=>{part=id;location.hash='map-'+id}},P.get(id).name))))))]}
const mark=s=>{const m=marks[s.id];return m&&m.rev===s.rev?{id:m.mark,text:m.mark==='works'?null:MARK[m.mark]}:m?{text:'Changed'}:null};

const path=id=>{const j=DATA.journeys.find(x=>x.id===id),done=j.steps.filter(s=>marks[s.id]?.rev===s.rev).length,ideas=j.steps.filter(s=>s.idea).length;
 return[h('a',{href:'#walk-'+j.steps[0].id},j.want),h('p',{class:'small'},j.purpose),h('p',{class:'small soft'},[count(j),done&&`${done} marked by you`,ideas&&`${ideas} ${ideas===1?'thing':'things'} I noticed`].filter(Boolean).join(', '))]};
function people(root){put(root,h('h1',{},'Who comes here, and what they want'),h('p',{class:'soft',style:'margin:8px 0 28px;max-width:62ch'},'Each line is one path. Open it to see what it is for, walk it screen by screen, and say what should be different.'),
 DATA.people.map(p=>h('section',{class:'who'},h('div',{},h('h3',{},p.name),h('p',{class:'soft small'},p.arrives)),h('ul',{},p.wants.map(w=>h('li',{},w.journey?path(w.journey):w.link?link(w.link,w.want):w.want,w.note&&h('p',{class:'small soft'},w.note)))))),
 unwalked(),
 h('div',{class:'panel'},noteBox('people','Is someone missing, or something they want?')))}
function about(root){const F=DATA.foundation,said=(l)=>h('div',{class:'said'},l.map(x=>h('div',{},h('h3',{},x.title),h('blockquote',{},x.words),h('p',{class:'small soft'},x.source))));
 put(root,h('h1',{},'What it is for'),F.purpose.map(x=>[h('p',{class:'big'},x.words),h('p',{class:'small soft'},x.source)]),
 h('h2',{style:'margin-top:44px'},'The pillars: what it stands on'),said(F.pillars),h('h2',{},'The principles: how choices get made'),said(F.principles),
 h('div',{class:'panel'},h('p',{class:'soft small'},'The quotes are your own words. The short titles, and which quotes are pillars, are my sorting.'),noteBox('foundation','What is missing, or in the wrong place?')))}

const KIND={page:'Page',item:'Thing',feature:'What it does',studio:'Your side'};
const X=p=>78+p.at[0]*121+(p.at[1]%2?26:0),Y=p=>44+p.at[1]*112+(p.at[0]%2?26:0);
function web(){const NS='http://www.w3.org/2000/svg',el=(t,a,...k)=>{const n=document.createElementNS(NS,t);for(const[q,v]of Object.entries(a))n.setAttribute(q,v);n.append(...k);return n};
 const p=P.get(part),n=p?near(p):null,svg=el('svg',{viewBox:`0 0 900 ${130+Math.max(...DATA.parts.map(p=>p.at[1]))*112}`,class:'web'+(p?' chosen':''),role:'group','aria-label':'The map'}),seen=new Set();
 for(const a of DATA.parts)for(const t of a.touches){const b=P.get(t),k=[a.id,t].sort().join();if(seen.has(k))continue;seen.add(k);svg.append(el('line',{x1:X(a),y1:Y(a),x2:X(b),y2:Y(b),class:p&&(a===p||b===p)?'on':''}))}
 for(const a of DATA.parts){const g=el('g',{tabindex:0,role:'button','aria-label':a.name,'data-id':a.id,class:p&&(a===p||n.has(a.id))?'near':''},el('circle',{cx:X(a),cy:Y(a),r:24,fill:'transparent'}),el('circle',{cx:X(a),cy:Y(a),r:a===p?11:7,class:a.kind==='page'?'n':a.kind}),el('text',{x:X(a),y:Y(a)+27},a.name));
  g.addEventListener('click',()=>choose(a.id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(a.id);document.querySelector(`[data-id="${a.id}"]`)?.focus()}});svg.append(g)}
 return svg}
function choose(id,see){part=part===id&&!see?null:id;history.replaceState(null,'','#map'+(part?'-'+part:''));draw();if(see||innerWidth<=720)$('#chosen')?.scrollIntoView({block:'start'})}
function map(root){const p=P.get(part);
 const list=h('ul',{class:'list'}),fill=()=>list.replaceChildren(...DATA.parts.filter(x=>(x.name+' '+x.for).toLowerCase().includes(find.toLowerCase())).map(x=>h('li',{},h('button',{onclick:()=>choose(x.id,true)},x.name,h('small',{},x.for)))));fill();
 const search=h('input',{type:'search','aria-label':'Find something','placeholder':'Find a page or a thing',oninput:e=>{find=e.target.value;fill()}});search.value=find;
 const gaps=DATA.parts.filter(x=>x.gap),on=p?DATA.journeys.map(j=>[j,j.steps.filter(s=>s.parts.includes(p.id))]).filter(([,s])=>s.length):[];
 const side=p?h('div',{id:'chosen'},h('p',{class:'lab'},KIND[p.kind]),h('h2',{},p.name),h('p',{style:'margin:8px 0 18px'},p.for),
   h('dl',{},h('div',{},h('dt',{},'Who uses it'),h('dd',{},p.who.join(', '))),h('div',{},h('dt',{},'What it touches'),h('dd',{class:'chips',style:'margin-top:8px'},[...near(p)].map(id=>h('button',{class:'btn',onclick:()=>choose(id,true)},P.get(id).name)))),
   on.map(([j,steps])=>h('div',{},h('dt',{},`Steps in "${j.want}"`),h('dd',{class:'chips',style:'margin-top:8px'},steps.map(s=>h('button',{class:'btn',onclick:()=>{step=s.id;location.hash='walk-'+s.id}},s.title))))),
   p.link&&h('div',{},h('dd',{},link(p.link,'Open the real page')))),
   p.gap&&h('div',{class:'idea',style:'margin-top:18px'},h('span',{class:'lab'},'What I noticed'),h('p',{},p.gap)),
   across(DATA.onward?.parts[p.id]),
   h('div',{class:'panel'},noteBox('part-'+p.id,'What should change here?')),h('p',{style:'margin-top:20px'},h('button',{class:'btn',onclick:()=>choose(p.id)},'Show everything')))
  :h('div',{},h('h3',{},'Choose anything'),h('p',{class:'soft',style:'margin:6px 0 20px'},'You see what it is for, who uses it and what it touches.'),gaps.length>0&&h('div',{class:'idea'},h('span',{class:'lab'},'Pages nothing leads to'),h('p',{},'I followed the links on version 2. Nothing leads to these.'),h('div',{class:'chips',style:'margin-top:12px'},gaps.map(g=>h('button',{class:'btn',onclick:()=>choose(g.id,true)},g.name)))));
 root.replaceChildren(h('h1',{},'How everything connects'),h('p',{class:'soft small',style:'margin:8px 0 18px;max-width:80ch'},DATA.mapNote),h('div',{class:'map'},h('div',{},web(),h('div',{class:'key small soft'},h('span',{class:'page'},'Pages'),h('span',{class:'item'},'Things'),h('span',{class:'feature'},'What it does'),h('span',{},'Your side')),h('div',{class:'find'},p?null:[search,list])),side));
 if(p&&innerWidth<=720)root.querySelector('.map').prepend(side)}

function draw(){const v=view(),root=$('#main'),a=document.activeElement,on=a?.dataset?.on,sel=on&&[a.selectionStart,a.selectionEnd],label=a?.tagName==='BUTTON'&&a.textContent;
 document.querySelectorAll('.bar nav a').forEach(x=>x.toggleAttribute('aria-current',x.hash==='#'+(v==='walk'?'people':v)));
 v==='map'?map(root):v==='why'?about(root):v==='walk'&&journeyOf(step)?renderWalk(root,journeyOf(step),{more,mark,every:'#people'}):people(root);
 if(on){const t=root.querySelector(`[data-on="${on}"]`);if(t){t.focus({preventScroll:true});t.setSelectionRange(...sel)}}else if(label&&document.activeElement===document.body)[...root.querySelectorAll('button')].find(b=>b.textContent===label)?.focus({preventScroll:true})}
function route(){const at=location.hash.slice(1),v=view(),id=at.slice(v.length+1);if(v==='walk')step=id;if(v==='map')part=P.has(id)?id:null;draw()}
addEventListener('hashchange',()=>{route();scrollTo(0,0)});route();
(async()=>{const slow=setTimeout(()=>{if(!db){why='Your notes could not open yet. You can still look around.';draw()}},10000);
 try{const got=await claude.use('db');if(!got)throw 0;
  const need=new Set(['marks','notes']);
  for(const name of ['marks','notes'])got.collection(name).limit(500).onSnapshot(s=>{const o={};s.docs.forEach(d=>{o[d.id]={...d.data(),id:d.id}});if(name==='marks')marks=o;else notes=o;need.delete(name);if(!need.size){db=got;clearTimeout(slow)}draw()},()=>{why='Your notes could not open. Reload the page to try again.';db=null;draw()});
 }catch{clearTimeout(slow);why='Sign in to Claude and open this page again to save notes.';draw()}})();
