/** Every path, under the person it is for. */
function all(root){const people=[...new Set(DATA.journeys.map(j=>j.person))];
 root.replaceChildren(h('h1',{style:'margin-bottom:24px'},'What would you like to do?'),...people.map(p=>h('section',{class:'who'},h('h3',{},p),h('ul',{},DATA.journeys.filter(j=>j.person===p).map(j=>h('li',{},h('a',{href:'#walk-'+j.steps[0].id},j.want),h('p',{class:'small soft'},j.purpose)))))))}
function draw(){const j=journeyOf(step);j?renderWalk($('#main'),j):all($('#main'))}
function route(){step=location.hash.startsWith('#walk-')?location.hash.slice(6):null;draw()}
addEventListener('hashchange',()=>{route();scrollTo(0,0)});route();
