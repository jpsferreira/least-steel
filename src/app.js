// Least Steel game UI. The solver and levels live in core.js; the scoreboard client in board.js.
import {E,FY,GM0,GM1,LAM1,SECS,SUPS,RES,SUPC,LV,build,solve,analyse,grade,designOf,at,applyDesign,withCase,searchGen,starsFor,cleanLevel,cleanModel,levelFromModel,FMAX,QMAX,NMAX,MMAX,XYMAX,supsAt,working,SANDBOX_SEC} from './core.js';
import {BEST} from './best-designs.js';
import {nodeAt,addNode,join,moveNode,splitPoint} from './sketch.js';
import * as board from './board.js';
const $=id=>document.getElementById(id),svg=$('svg'),pop=$('pop');
// 'beamlab' is the working title: it stays in storage keys and data types so saved progress and designs keep opening
const store={get(k){try{return JSON.parse(localStorage.getItem('beamlab:'+k))}catch(e){return null}},set(k,v){try{localStorage.setItem('beamlab:'+k,JSON.stringify(v))}catch(e){}}};
// progress is keyed by level id, so adding or reordering levels never mixes up saved stars
const best=Object.fromEntries(Object.entries(store.get('stars')||{}).filter(([k])=>LV.some(l=>l.id===k)));
const bestCost=Object.fromEntries(Object.entries(store.get('cost')||{}).filter(([k])=>LV.some(l=>l.id===k)));
let li=0;
let models=LV.map(build),hist=LV.map(()=>[]),fut=LV.map(()=>[]),sel=null,tool='select',pend=null,res=null,env=null,ci=null,amp=1,anim=0,wasPass=false,wasSt=0,coach=null,lastPts={};
const vw={def:true,dia:'',rxn:false,cmp:false};
// casual and engineer: same rules, different view (CSS hides .eng in casual and .cas in engineer)
let mode=store.get('mode')==='eng'?'eng':'casual';const eng=()=>mode==='eng';
const SBX=LV.findIndex(l=>l.sandbox);
const coarse=matchMedia('(pointer:coarse)'),land=matchMedia('(orientation:landscape) and (max-height:500px)');   // land: a phone on its side, where the play area is the screen
const refOf=L=>L.ref||BEST[L.id];
// selection: sel={t:'n'|'m', i: last picked, p: probe position, many: all picked when more than one}
let multi=false;
// one thing picked shows its menu at the tap point; the panel under the drawing opens only from More (full)
let full=false;
const panel=()=>!!sel&&full;
const selIds=()=>sel?(sel.many||[sel.i]):[];
// what All members and All supports pick: every member, and every node that can take a support (in the sandbox, every node)
const allIds=t=>t==='m'?md().members.map((_,i)=>i):md().nodes.map((_,i)=>i).filter(i=>lv().sandbox||md().nodes[i].can);
const isSelected=(t,i)=>!!sel&&sel.t===t&&selIds().includes(i);
function pick(t,i,ev,p=null){
 const add=multi||!!ev&&(ev.shiftKey||ev.ctrlKey||ev.metaKey);
 if(add&&sel&&sel.t===t){const ids=selIds().slice(),k=ids.indexOf(i);if(k>=0)ids.splice(k,1);else ids.push(i);
  sel=ids.length?{t,i:ids[ids.length-1],p:null,many:ids.length>1?ids:null}:null}
 else sel={t,i,p,many:null};
}
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// custom levels (made in the sandbox or opened from a link) live after the built-in ones
function addCustom(L,save=true){let i=LV.findIndex(l=>l.id===L.id);
 if(i<0){LV.push(L);models.push(build(L));hist.push([]);fut.push([]);i=LV.length-1}
 if(save)store.set('custom',LV.filter(l=>l.custom));return i}
(store.get('custom')||[]).forEach(o=>{try{addCustom(cleanLevel(o),false)}catch(e){}});
li=Math.max(0,LV.findIndex(l=>l.id===store.get('levelId')));
const sb=store.get('sandbox');if(sb&&SBX>=0)try{models[SBX]=cleanModel(sb)}catch(e){store.set('sandbox-unreadable',sb)}// keep it rather than let the default overwrite it
const md=()=>models[li],lv=()=>LV[li];
const DIMS=SECS.map(S=>[S.h,S.b]);
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
// an upright phone, where the edit box takes the lower part of the screen
const phone=matchMedia('(max-width:640px)');

function push(i=li,was=JSON.stringify(models[i])){hist[i].push(was);if(hist[i].length>80)hist[i].shift();fut[i]=[]}
function hasSup(){return md().nodes.some(p=>p.sup!=='free')}
function changed(animate=true){
 if(!eng())ci=null;   // casual has no case row: a case picked by Show me lasts until the next edit
 env=analyse(md());res=env.cases[caseIdx()];
 const g=grade(env,lv()),L=lv(),id=L.id;
 // nb: this change set the level's best cost; the cost box says so until the next change
 const nb=g.pass&&!L.sandbox&&!(bestCost[id]<=env.cost);if(nb){bestCost[id]=env.cost;store.set('cost',bestCost)}
 if(g.st>(best[id]||0)){best[id]=g.st;store.set('stars',best);say(`${g.st} ${g.st>1?'stars':'star'}: a new best on ${L.name}`);if(g.st===3&&refOf(L)&&!L.tut)setTimeout(()=>toast(`Compare unlocked on ${L.name}`),2100)}
 else if(g.pass&&!wasPass&&!L.sandbox)say('It holds');
 if(L.sandbox)store.set('sandbox',md());
 renderNav();renderPanel(g);renderHud(g,nb);renderTools();renderCmp();board.changed(lv(),g,md(),env);renderCases();
 if(animate&&!reduce.matches){
  const t0=performance.now();cancelAnimationFrame(anim);
  const step=now=>{const t=Math.min(1,(now-t0)/650);amp=t>=1?1:1+2.2*Math.pow(t-1,3)+1.2*Math.pow(t-1,2);draw();if(t<1)anim=requestAnimationFrame(step)};
  amp=0;anim=requestAnimationFrame(step);
 }else{amp=1;draw()}
 renderPop();
 // the solve moment, in place of a toast: a new pass inks the Next box, and stars just earned are stamped in
 if(!L.sandbox){if(g.pass&&!wasPass)replay($('hNext'),'win');[...$('stars').children].slice(wasSt,g.st).forEach((e,k)=>{e.querySelector('.f').style.animationDelay=`${150+90*k}ms`;e.classList.add('stamp')})}
 wasPass=g.pass;wasSt=g.st;
}
// for screen readers, news the screen shows another way; emptied first so the same news is read again
function say(s){const e=$('sr');e.textContent='';setTimeout(()=>e.textContent=s,100)}
// re-adding the class restarts its animation; the class goes when the animation ends or is cut short, so showing the element again doesn't replay it
function replay(e,c){e.classList.remove(c);void e.offsetWidth;e.classList.add(c);const done=()=>e.classList.remove(c);e.addEventListener('animationend',done,{once:true});e.addEventListener('animationcancel',done,{once:true})}
let tt;function toast(s){const e=$('toast');e.textContent=s;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2000)}
// an empty sandbox has nothing to select yet
const firstTool=()=>lv().sandbox&&!md().nodes.length?'draw':'select';
function goLevel(i){if(!making)closeIO();multi=false;li=i;store.set('levelId',LV[i].id);vw.cmp=false;ci=null;sel=null;pend=null;tool=firstTool();({pass:wasPass,st:wasSt}=grade(analyse(md()),lv()));renderTools();board.show(lv());changed();
 if($('lvDlg').open)$('lvDlg').close()}

let showTarget=null,ckHtml='',whyOpen=false;
// an earned star is its printed outline with ink on top, so the ink alone can be stamped on
const STAR=on=>{const d='M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z';return `<svg class="st${on?' on':''}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${d}"/>${on?`<path class="f" d="${d}"/>`:''}</svg>`};
const ARROW='<svg class="ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const XB='<button class="x" data-close aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
// puzzles are numbered in play order; the sandbox has no number
const puzzleNo=i=>LV[i].sandbox?'':LV.slice(0,i+1).filter(l=>!l.sandbox).length;
function renderNav(){
 const L=lv();$('lvNo').textContent=L.sandbox?'':`No. ${puzzleNo(li)}`;$('runCh').textContent=L.ch;
 const meta=L=>L.sandbox?'Build anything':best[L.id]?`<span role="img" aria-label="${best[L.id]} of 3 stars">${[1,2,3].map(k=>STAR(k<=best[L.id])).join('')}</span>${bestCost[L.id]!=null?`Best ${bestCost[L.id]}`:''}`:'<span class="vh">Not solved</span>';
 $('levels').innerHTML=[...new Set(LV.map(l=>l.ch))].map(c=>{const sc=LV.filter(l=>l.ch===c&&!l.sandbox),done=sc.filter(l=>best[l.id]).length;
  return `<section><h3>${esc(c)}${sc.length?`<span>${done} of ${sc.length} solved</span>`:''}</h3><div class="row">${LV.map((l,i)=>l.ch===c?`<button data-l="${i}" aria-current="${i===li}"><span class="no">${puzzleNo(i)}</span><span class="nm">${esc(l.name)}</span><small>${meta(l)}</small></button>`:'').join('')}</div></section>`}).join('');
}
function meter(el,label,val,lim,unit,note='',dp=1){
 const r=val/lim,w=Math.min(100,r*66.7),col=r>1?'var(--bad)':'var(--ink)';
 const v=unit==='%'?(eng()?`<b>${val.toFixed(dp)}%</b>`:`<b class="w">${Use(val/100)}</b>`):`<b>${val.toFixed(dp)}</b><span>of ${+lim.toFixed(dp)} ${unit}</span>`;
 el.innerHTML=`<span class="lab">${label}</span><div class="t">${v}</div><div class="tr" role="img" aria-label="${label} ${Math.round(r*100)}% of the limit"><div class="fl" style="width:${w}%;background:${col}"></div><div class="lim" style="left:66.7%"></div></div>`;
}
// plain-language names for members and checks
function mname(b){
 const m=md(),A=m.nodes[b.a],B=m.nodes[b.b],f=v=>+v.toFixed(2);
 if(Math.abs(B.y-A.y)<1e-9){const[x0,x1]=[A.x,B.x].sort((p,q)=>p-q);return `horizontal member x ${f(x0)}–${f(x1)} m${A.y?` at y ${f(A.y)} m`:''}`}
 if(Math.abs(B.x-A.x)<1e-9)return `vertical member at x ${f(A.x)} m`;
 return `inclined member (${f(A.x)}, ${f(A.y)})–(${f(B.x)}, ${f(B.y)})`;
}
// the buckling check includes the bending term; call it buckling only when compression is a real share of it
const axialShare=el=>el.checks.b.ua/el.checks.b.u;
function cname(el,k){return k==='b'?(axialShare(el)<0.25?'lateral-torsional buckling (twisting sideways)':`buckling ${el.checks.b.axis==='z'?'out of plane (weak axis)':'in plane (strong axis)'}`):k==='v'?'shear':'bending and axial stress'}
// Casual names a member by its role and, among several, its place: "the left column", "the right part of the beam"
function cmName(b){
 const N=md().nodes,mid=x=>[(N[x.a].x+N[x.b].x)/2,(N[x.a].y+N[x.b].y)/2],near=(u,v)=>Math.abs(u-v)<1e-9;
 const kind=x=>{const A=N[x.a],B=N[x.b];return near(A.y,B.y)?'beam':near(A.x,B.x)?'column':'sloping member'};
 const k=kind(b),same=md().members.filter(x=>x.sec>=0&&kind(x)===k);
 if(k==='sloping member')return (same.length>1?'a ':'the ')+k;
 const pos=(v,vs,lo,hi)=>Math.min(...vs)===Math.max(...vs)?'':near(v,Math.min(...vs))?lo:near(v,Math.max(...vs))?hi:'middle';
 const col=k==='column',across=col?0:1,along=col?1:0;   // columns: left/right, then lower/upper in a stack; beams: bottom/top level, then parts along it
 const desc=x=>{const c=mid(x),lv=pos(c[across],same.map(y=>mid(y)[across]),col?'left':'bottom',col?'right':'top'),grp=same.filter(y=>near(mid(y)[across],c[across])),pt=pos(c[along],grp.map(y=>mid(y)[along]),col?'lower':'left',col?'upper':'right');
  return col?[pt,lv,k].filter(Boolean).join(' '):pt?`${pt} part of the ${lv?lv+' ':''}beam`:[lv,k].filter(Boolean).join(' ')};
 const d=desc(b);return (same.filter(x=>desc(x)===d).length>1?'a ':'the ')+d;
}
const cfail=(el,k)=>k==='b'?(axialShare(el)<0.25?'twists sideways':'buckles'):k==='v'?'fails in shear':'is overstressed';
const climit=(el,k)=>k==='b'?(axialShare(el)<0.25?'twisting sideways':'buckling'):k==='v'?'shear':'stress';
const advice=(el,k)=>k==='b'?(axialShare(el)>=0.25?'A stockier section, or less compression, keeps it from buckling.':'A heavier section, or a support part-way along its length, stops it twisting sideways.'):'Use a heavier section there, or add support to reduce the force.';
const cap=s=>s[0].toUpperCase()+s.slice(1);
// every failing limit, worst ratio first; govCase ranks cases the same way, so the drawing shows the lead failure
function ranked(){const r=env,L=lv(),f=[];if(r.umax>1)f.push({k:'u',x:r.umax});if(r.dmax>L.limit)f.push({k:'d',x:r.dmax/L.limit});if(r.sway&&r.sway.u>1)f.push({k:'s',x:r.sway.u});return f.sort((a,b)=>b.x-a.x)}
const pct=u=>Math.round(u*100)+'%';
const FIT='<svg class="fitm" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="vh">, passes</span>';
const use=u=>eng()?pct(u):u>1?'overloaded':u>0.85?'near its limit':u>0.5?'well used':'lightly used',Use=u=>{const w=use(u);return w[0].toUpperCase()+w.slice(1)};
function verdict(){
 const r=env,L=lv();
 if(r.empty)return ['Nothing built yet','Add nodes and members with the tools above.','var(--mut)'];
 if(!hasSup())return ['Unsupported','Tap a node with a dashed ring and give it a support.','var(--mut)'];
 const e=eng();
 if(r.mech)return ['Can still move',`It can still slide or swing freely.${e?' A plane structure needs at least three independent restraints, plus one more for each hinge.':' Add a support, or swap one for a stronger type: pin or fixed.'}`,'var(--bad)'];
 const inC=i=>r.cases.length>1?(e?` in case “${r.names[i]}”`:` under “${r.names[i]}”`):'';
 const N=md().nodes,col=md().members.some(b=>{const A=N[b.a],B=N[b.b];return b.sec>=0&&Math.abs(A.x-B.x)<1e-9&&(A.y<B.y?A:B).sup!=='free'});   // a vertical member standing on a support
 const fixU=col?'Use stiffer columns, fix their bases, or brace it.':'Use stiffer sections where it is compressed, or add support.';
 if(r.unstable)return ['Unstable',e?`The compression is past the buckling load${inC(r.icase)}, so it would collapse sideways. ${fixU}`:`It would fold sideways${inC(r.icase)}: there is more compression than it can take. ${fixU}`,'var(--bad)'];
 const f=ranked();
 if(f.length){const g=r.gov,el=g.el,sw=r.sway;
  const lead={u:()=>`${cap(e?'the '+mname(el.m):cmName(el.m))} ${e?`fails in ${cname(el,g.kind)} at ${pct(el.umax)}`:cfail(el,g.kind)}${inC(r.ucase)}. ${advice(el,g.kind)}`,
   d:()=>`It sags ${r.dmax.toFixed(1)} mm${inC(r.dcase)}, more than the ${L.limit} mm allowed. Stiffen the members near the ring marker, or shorten spans.`,
   s:()=>`A column top moves ${sw.d.toFixed(1)} mm sideways${inC(r.scase)}, more than ${e?'h/300 = ':'the '}${sw.lim.toFixed(1)} mm${e?'':' allowed'}. Stiffen the columns, fix their bases, or brace the frame.`};
  const also={u:()=>e?`It is also overloaded: ${pct(r.umax)} in the ${mname(el.m)}${inC(r.ucase)}.`:'Some members are also overloaded.',
   d:()=>e?`It also sags ${r.dmax.toFixed(1)} mm${inC(r.dcase)}.`:'It also sags too much.',
   s:()=>e?`It also sways ${sw.d.toFixed(1)} mm${inC(r.scase)}.`:'It also sways too much.'};
  return [{u:'Overloaded',d:'Sags too much',s:'Sways too much'}[f[0].k],[lead[f[0].k](),...f.slice(1).map(x=>also[x.k]())].join(' '),'var(--bad)'];
 }
 const st=grade(r,L).st;return [L.sandbox?'Holds':'Passes',L.sandbox?'Within the limits.':st>=3?'It holds for about the cost of the cheapest design we know of.':'It holds. Trim steel where members are pale (lightly used) for more stars.','var(--spot)'];
}
function renderPanel(g){
 const L=lv(),r=env,[st,why,col]=verdict();
 $('lvName').textContent=L.name;$('lvBrief').textContent=L.brief;$('lvConcept').textContent=L.concept||'';$('ideaB').hidden=!L.concept;$('lvConcept').hidden=!L.concept||$('ideaB').getAttribute('aria-expanded')!=='true';
 if(md().sw){const t=document.createElement('span');t.className='chip';t.textContent='Self-weight included';$('lvBrief').append(' ',t)}
 $('status').textContent=st;$('status').style.color=col;$('hDot').style.background=col;$('why').textContent=why;
 $('hud').classList.toggle('pass',g.pass);$('hud').classList.toggle('sbx',!!L.sandbox);document.body.classList.toggle('sbx',!!L.sandbox);
 // "Show me" jumps to whatever decides the result
 const sm=$('showMe');showTarget=null;
 if(!r.mech&&!r.empty&&!r.unstable&&hasSup()){const f=ranked(),k=f.length?f[0].k:r.umax>=r.dmax/L.limit?'u':'d';
  if(k==='u')showTarget={i:r.gov.el.i,c:r.ucase,p:r.gov.j/20};else if(k==='s'){const sm=md().members[r.sway.m];showTarget={i:r.sway.m,c:r.scase,p:sm.b===r.sway.hi?1:0}}
  else if(r.dloc||r.cases[r.dcase].dloc){const dl=r.cases[r.dcase].dloc;showTarget={i:dl.el.i,c:r.dcase,p:dl.j/20}}}
 sm.hidden=!showTarget;sm.textContent=g.pass?'Show the most loaded member':'Show me where';
 if(r.mech||r.empty||r.unstable){$('mDef').innerHTML=`<span class="lab">Sag</span><div class="t"><b>–</b></div><div class="tr"></div>`;$('mStr').innerHTML=`<span class="lab">Strength</span><div class="t"><b>–</b></div><div class="tr"></div>`;$('notes').innerHTML=''}
 else{const sw=r.sway&&r.sway.u>r.dmax/L.limit;sw?meter($('mDef'),'Sway',r.sway.d,r.sway.lim,'mm'):meter($('mDef'),'Sag',r.dmax,L.limit,'mm');meter($('mStr'),'Strength',r.umax*100,100,'%','',0);
  // only add what the verdict sentence didn't already say
  const over=r.umax>1,flex=r.dmax>L.limit;
  $('notes').innerHTML=(r.sway&&!sw?`<div>Column drift ${r.sway.d.toFixed(1)} of ${r.sway.lim.toFixed(1)} mm (h/300).</div>`:'')+(r.cases.length>1&&!flex?`<div>Largest deflection ${r.dmax.toFixed(1)} mm, in case “${esc(r.names[r.dcase])}”.</div>`:'')+(r.gov&&!over?`<div>Most loaded: the ${mname(r.gov.el.m)}, ${eng()?pct(r.umax)+' in':'governed by'} ${cname(r.gov.el,r.gov.kind)}${r.cases.length>1?`, case “${esc(r.names[r.ucase])}”`:''}.</div>`:'')}
 $('cost').textContent=r.cost;
 $('costSplit').textContent=`Cost ${r.cost}: steel ${Math.round(r.mass)} kg plus supports ${r.supc}`;
 if(L.sandbox)$('starnote').textContent='';
 else{
  $('stars').innerHTML=[1,2,3].map(i=>STAR(i<=g.st)).join('');$('stars').setAttribute('role','img');$('stars').setAttribute('aria-label',`${g.st} of 3 stars`);
  const cmp=!L.tut&&refOf(L);
  $('starnote').textContent=g.pass?(g.st<3?`Bring the cost to ${L.stars[g.st===2?0:1]} or less for the next star.${cmp?' Three stars unlock Compare.':''}`:`Three stars: as efficient as it gets.${cmp?' Compare shows the cheapest known design.':''}`):`Pass for one star. Cost ${L.stars[1]} or less for two, ${L.stars[0]} or less for three.`;
 }
}
function renderHud(g,nb){const cl=$('costL'),was=cl.classList.contains('nb');cl.textContent=nb?'New best':'Cost';cl.classList.toggle('nb',nb);if(nb&&!was&&!reduce.matches)replay(cl,'fresh');const n=LV[li+1],b=$('hNext');b.hidden=!n;b.classList.toggle('solved',g.pass);if(n)b.innerHTML=`<small>Next puzzle${ARROW}</small><b>${n.sandbox?'':puzzleNo(li+1)+' '}${esc(n.name)}</b>`}
function renderTools(){
 const sbx=lv().sandbox;
 $('tools').innerHTML=sbx?`<span class="gr"><span class="dl">Tool</span><span class="dseg" role="group" aria-label="Tool">${['draw','select','delete'].map(t=>`<button data-tool="${t}" aria-pressed="${tool===t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join('')}</span></span><button class="tog" data-sw aria-pressed="${!!md().sw}">Self-weight</button>`:'';
 const L=lv(),cb=$('vCmp'),can=!sbx&&!L.tut&&refOf(L);
 const ok=can&&(best[L.id]||0)>=3;cb.hidden=!ok;if(!ok)vw.cmp=false;cb.setAttribute('aria-pressed',!!vw.cmp);
 $('makeBtn').hidden=!sbx;$('reset').textContent=sbx?'Clear the sandbox':'Reset level';$('pickG').hidden=sbx&&tool!=='select';$('vMulti').setAttribute('aria-pressed',multi);$('selB').classList.toggle('on',multi);
 [['m','All members'],['n',sbx?'All nodes':'All supports']].forEach(([t,s])=>{const b=$('selP').querySelector(`[data-all=${t}]`);b.textContent=s;b.hidden=allIds(t).length<2});$('delLvl').hidden=!L.custom;
}

// which load case is drawn: the one the player picked, or else the one closest to failing
function govCase(){if(!env||env.mech||env.empty)return 0;if(env.unstable)return env.icase;const L=lv(),cs=md().cases||[];let bi=0,bv=-1;
 env.cases.forEach((r,i)=>{const sv=cs[i]&&cs[i].def===0,v=Math.max(r.umax,sv?0:r.dmax/L.limit,sv||!r.sway?0:r.sway.u);if(v>bv){bv=v;bi=i}});return bi}
function caseIdx(){const n=env?env.cases.length:1;return ci!=null&&ci<n?ci:govCase()}
function renderCases(){
 const e=$('cases'),n=env.cases.length;$('keyU').textContent=n>1?'Strength used, worst case':'Strength used';
 if(n<2){e.hidden=true;return}
 const cur=caseIdx(),gv=govCase();
 e.innerHTML=`<span class="cl">Load case</span>${env.names.map((nm,i)=>`<button data-c="${i}" aria-pressed="${i===cur}">${nm}${i===gv&&!env.mech?'<small>governs</small>':''}</button>`).join('')}${ci==null?'':'<button data-c="auto" class="auto">Show governing</button>'}`;
 e.hidden=false;
}
function renderProbe(){
 const e=document.getElementById('probe');if(!e)return;
 const m=md(),b=sel&&sel.t==='m'&&m.members[sel.i],el=b&&res.els&&res.els.find(x=>x.i===sel.i);
 if(!el||sel.p==null){e.innerHTML='<span class="ph">Tap or drag along the member to read values at any point.</span>';return}
 const q=at(el,sel.p),A=m.nodes[b.a],f=v=>+v.toFixed(2);
 e.innerHTML=`<div class="pt">At ${q.X.toFixed(2)} m from (${f(A.x)}, ${f(A.y)})${env.cases.length>1?` · ${env.names[caseIdx()]}`:''}</div><div class="pv"><span>N <b>${Math.abs(q.N).toFixed(1)}</b> kN ${Math.abs(q.N)<0.05?'':q.N<0?'comp.':'tens.'}</span><span>V <b>${Math.abs(q.V).toFixed(1)}</b> kN</span><span>M <b>${Math.abs(q.M).toFixed(1)}</b> kNm</span><span>δ <b>${(Math.hypot(q.gx,q.gy)*1000).toFixed(1)}</b> mm</span></div><div class="pt">N, V, M at factored loads; δ unfactored.</div>`;
}
// the tutorial. A first visit gets the flyover: three things to do, then a look round the screen; after that, only the hints
const LOOK=[
 [['#hud .hs','#hud .hs .lab'],'It holds! <b>Result</b> says so, and <b>Why?</b> explains what is going on, or what to fix.'],
 [['#mDef','#mStr','#mDef .lab'],'<b>Sag</b> is how far the beam bends. <b>Strength</b> is how hard the steel works. Keep both bars short of their tick.'],
 [['.hc','.hst','#costL'],'<b>Cost</b> is the steel plus the supports. The less you spend, the more <b>stars</b> you earn.'],
 [['#selB','#selP'],'Bigger puzzles have many members. <b>Select</b> picks several, or all of them, to change together.']];
let tour=store.get('tour')||(best[LV.find(l=>l.tut).id]?'done':'on'),look=-1,fly=null,flyT=0;
function renderCoach(){
 const e=$('coach'),g=grade(env,lv());coach=null;fly=null;
 if(!g.pass)look=-1;
 if(!lv().tut||tour==='skip'){e.hidden=true;look=-1;placeFly();return}
 const m=md(),r=env,at=(t,i)=>sel&&!sel.many&&sel.t===t&&sel.i===i;let step,t,to;
 const end=(i,s)=>{to=[at('n',i)?`:is(#pop,#quick) [data-sup=${s}]`:`circle.hit[data-n="${i}"]`];coach={n:i}};
 if(m.nodes[0].sup==='free'){step=1;end(0,'pin');t=at('n',0)?'Choose <b>Pin</b>. It holds this end in place but lets it turn.':'Hold up this beam. Tap its left end, the dashed ring.'}
 else if(m.nodes[1].sup==='free'){step=2;end(1,'roller');t=at('n',1)?'Choose <b>Roller</b>. A pin plus a roller holds the beam without locking it.':'Now tap the right end.'}
 else if(r.mech){step=2;end(0,'pin');t='Two rollers let the beam slide sideways. Make this end a <b>Pin</b>.'}
 else if(!g.pass){step=3;coach={m:0};to=[at('m',0)?panel()?'#pop .opts button':'#quick':'line.hit[data-m="0"]'];
  t=`${r.umax>1?`The steel is overloaded${eng()?` (${pct(r.umax)})`:''}.`:`It sags ${r.dmax.toFixed(0)} mm, more than 20.`} ${at('m',0)?panel()?'Pick a section with a <b>check mark</b>.':'Press <b>+</b> for heavier steel until a <b>check mark</b> shows.':'Tap the beam.'}`}
 else if(g.st<3)t='It holds! Lighter steel earns more stars: try the lightest section with a check mark, and cheaper supports.';
 else t='Three stars. Press <b>Next puzzle</b> to start the real levels.';
 const flying=tour==='on',n=3+LOOK.length;
 if(flying&&g.pass){
  // the solve moment plays first
  if(look<0){look=0;clearTimeout(flyT);flyT=setTimeout(()=>{flyT=0;renderCoach();const b=e.querySelector('[data-fly=next]');if(b)b.focus()},reduce.matches?300:1000)}
  if(flyT){e.hidden=true;placeFly();return}
  step=4+look;[to,t]=LOOK[look]}
 const h=(step?`<small>Step ${step} of ${flying?n:3}</small> `:'')+t+(flying?`<div class="fb"><button class="lk" data-fly="skip">Skip tutorial</button>${g.pass?`${look?'<button class="lk" data-fly="back">Back</button>':''}<button data-fly="next">${look===LOOK.length-1?'Done':'Next'}</button>`:''}</div>`:'');
 // unchanged text stays put, so it isn't read out again and its buttons keep the focus
 if(e.dataset.h!==h){e.innerHTML=h;e.dataset.h=h}
 e.hidden=false;if(flying)fly=to;placeFly();
}
// puts the spotlight on its target and the note below it, or above it, or beside it
function placeFly(){
 const s=$('spot'),e=$('coach'),R=(fly||[]).flatMap(q=>[...document.querySelectorAll(q)]).filter(x=>x.getClientRects().length).map(x=>x.getBoundingClientRect());
 s.hidden=!R.length;e.classList.toggle('fly',!!R.length);if(!R.length){e.style.left=e.style.top='';return}
 const P=8,l=Math.max(3,Math.min(...R.map(r=>r.left))-P),t=Math.max(3,Math.min(...R.map(r=>r.top))-P),r=Math.min(innerWidth-3,Math.max(...R.map(r=>r.right))+P),b=Math.min(innerHeight-3,Math.max(...R.map(r=>r.bottom))+P);
 Object.assign(s.style,{left:l+'px',top:t+'px',width:r-l+'px',height:b-t+'px'});
 const w=e.offsetWidth,h=e.offsetHeight,G=12,mid=(lo,hi,v)=>Math.max(lo,Math.min(hi,v));let x=mid(12,innerWidth-w-12,(l+r-w)/2),y;
 if(b+G+h<=innerHeight-8)y=b+G;else if(t-G-h>=8)y=t-G-h;
 else{y=mid(8,innerHeight-h-8,(t+b-h)/2);x=l-G-w>=8?l-G-w:mid(8,innerWidth-w-8,r+G)}
 e.style.left=x+'px';e.style.top=y+'px';
}
function renderCmp(){
 const e=$('cmp'),L=lv(),ref=refOf(L);
 if(!vw.cmp||!ref){e.hidden=true;return}
 const m=md(),rc=solve(applyDesign(L,ref)).cost,d=[];
 m.nodes.forEach((p,i)=>{const rs=SUPS[ref.sup[i]];if(rs!==p.sup)d.push(`Node (${p.x}, ${p.y}): <b>${rs[0].toUpperCase()+rs.slice(1)}</b> (yours ${p.sup})`)});
 m.members.forEach((b,i)=>{const rs=ref.sec[i];if(rs!==b.sec)d.push(`${mname(b)[0].toUpperCase()+mname(b).slice(1)}: <b>${rs<0?'none':SECS[rs].n}</b> (yours ${b.sec<0?'none':SECS[b.sec].n})`)});
 e.innerHTML=`<b>Cheapest known design: ${rc}</b> (yours ${env.cost}). ${d.length?'Shown in teal on the drawing. Differences:':'Yours matches it.'}${d.length?`<ul>${d.slice(0,8).map(x=>`<li>${x}</li>`).join('')}</ul>${d.length>8?`<span>and ${d.length-8} more</span>`:''}`:''}`;
 e.hidden=false;
}
// icons
function supIcon(s){
 const k='currentColor';let g='';
 if(s==='free')g=`<circle cx="22" cy="12" r="4" fill="none" stroke="${k}" stroke-width="1.6"/><line x1="8" y1="12" x2="18" y2="12" stroke="${k}" stroke-width="2.5"/><line x1="26" y1="12" x2="36" y2="12" stroke="${k}" stroke-width="2.5"/>`;
 if(s==='pin')g=`<path d="M22 8L13 22H31Z" fill="none" stroke="${k}" stroke-width="1.6"/><line x1="9" y1="22" x2="35" y2="22" stroke="${k}" stroke-width="2"/>`;
 if(s==='roller')g=`<path d="M22 8L14 19H30Z" fill="none" stroke="${k}" stroke-width="1.6"/><circle cx="18" cy="22.5" r="2.6" fill="none" stroke="${k}" stroke-width="1.4"/><circle cx="26" cy="22.5" r="2.6" fill="none" stroke="${k}" stroke-width="1.4"/><line x1="9" y1="26" x2="35" y2="26" stroke="${k}" stroke-width="2"/>`;
 if(s==='fixed'){g=`<line x1="12" y1="6" x2="12" y2="26" stroke="${k}" stroke-width="3"/><line x1="12" y1="14" x2="36" y2="14" stroke="${k}" stroke-width="2.5"/>`;for(let y=6;y<26;y+=5)g+=`<line x1="11" y1="${y+5}" x2="6" y2="${y}" stroke="${k}" stroke-width="1"/>`}
 return `<svg width="44" height="30" viewBox="0 0 44 30" aria-hidden="true">${g}</svg>`;
}
function secIcon(i){
 if(i<0)return `<svg width="44" height="40" viewBox="0 0 44 40" aria-hidden="true"><line x1="10" y1="30" x2="34" y2="10" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3"/></svg>`;
 const [h,b]=DIMS[i],s=.09,H=h*s,B=b*s,tf=Math.max(1.6,H*.09),tw=Math.max(1.2,B*.07),x=22-B/2,y=20-H/2;
 return `<svg width="44" height="40" viewBox="0 0 44 40" aria-hidden="true"><path d="M${x} ${y}h${B}v${tf}h${-(B-tw)/2}v${H-2*tf}h${(B-tw)/2}v${tf}h${-B}v${-tf}h${(B-tw)/2}v${-(H-2*tf)}h${-(B-tw)/2}Z" fill="currentColor"/></svg>`;
}

function bounds(){
 const m=md();if(lv().sandbox)return {x0:-1.5,x1:12.5,y0:-2,y1:7};
 const xs=m.nodes.map(n=>n.x),ys=m.nodes.map(n=>n.y);return {x0:Math.min(...xs)-1.2,x1:Math.max(...xs)+1.2,y0:Math.min(...ys)-1.9,y1:Math.max(...ys)+2.2};
}
// the band at the bottom of the drawing holds the note and the colour key, and the toast while it shows; the drawing fits above it
const BAND=()=>Math.max(land.matches?34:44,$('band').offsetHeight+(land.matches?7:14));
let refit=false;
// the lowest node, and in any load case the lowest node with a load or a settlement drawn under it and the highest load drawn above the structure
function loadYs(){
 const m=md();if(lv().sandbox)return {};let yh=null,yt=null,yb=Math.min(...m.nodes.map(n=>n.y));const lo=(a,y)=>a==null?y:Math.min(a,y),hi=(a,y)=>a==null?y:Math.max(a,y);
 for(const dm of [m,...(m.cases||[]).filter(c=>c.f||c.q).map(c=>withCase(m,c))]){
  dm.nodes.forEach((pl,i)=>{const n=m.nodes[i];if(!(pl.fy<0))return;if(m.members.some(b=>b.sec>=0&&(b.a===i||b.b===i)&&m.nodes[b.a===i?b.b:b.a].y>n.y))yh=lo(yh,n.y);else yt=hi(yt,n.y)});
  dm.members.forEach(b=>{if(b.q)yt=hi(yt,Math.max(m.nodes[b.a].y,m.nodes[b.b].y))});
 }
 for(const c of m.cases||[])for(const i in c.s||{})if(m.nodes[i])yh=lo(yh,m.nodes[i].y);
 return {yh,yt,yb};
}
function view(W,H){
 const band=BAND(),b=bounds(),h=H-band,{yh,yt,yb}=loadYs(),top=!eng()&&env&&env.cases.length>1;let s,ox,oy;
 // fixed pixel sizes outgrow the bounds' margins on a small drawing: a support symbol takes 27 px under its node; load arrows and labels take 60 px beyond theirs, under a hanging load or a settling support (which also sag by up to the drawn deflection, 7% of the drawing's size) and above the top loads, below the "Load shown" line when Casual view names the case
 for(let k=0;k<4;k++){
  s=Math.min(W/(b.x1-b.x0),h/(b.y1-b.y0));ox=(W-(b.x1-b.x0)*s)/2-b.x0*s;oy=(h+(b.y1-b.y0)*s)/2+b.y0*s+14;
  const below=Math.max(yb==null?0:oy-yb*s+27-h,yh==null?0:oy-yh*s+60+.07*Math.max(b.x1-b.x0,b.y1-b.y0)*s-h),above=yt==null?0:60+(top?26:0)-(oy-yt*s);
  if(below<=.5&&above<=.5)break;if(below>.5)b.y0-=below/s;if(above>.5)b.y1+=above/s;
 }
 return {s,b,band,X:x=>ox+x*s,Y:y=>oy-y*s,ix:p=>(p-ox)/s,iy:p=>(oy-p)/s};
}
function nodeLabel(p){const md0=md();return `Node at ${+p.x.toFixed(2)}, ${+p.y.toFixed(2)} m, ${p.sup==='free'?'no support':p.sup+' support'}${!p.can&&!lv().sandbox?', supports not allowed':''}${p.fx||p.fy?', loaded':''}`}
function memberLabel(b,i){const el=res&&res.els&&res.els.find(e=>e.i===i);return `${mname(b)[0].toUpperCase()+mname(b).slice(1)}, ${b.sec<0?'not built':SECS[b.sec].n}${el?`, ${use(env.um?env.um[i]:el.umax)}${eng()?' utilised':''}`:''}`}
// strength used: pale (lightly used) to ink (fully used), red when overloaded
function ucol(u){return u>1?'var(--bad)':`color-mix(in oklab,var(--ink) ${Math.round(100*Math.max(0,u))}%,var(--pale))`}
function arrow(x1,y1,x2,y2,col,w=2){
 const a=Math.atan2(y2-y1,x2-x1),h=8;
 return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}"/><path d="M${x2},${y2}L${x2-h*Math.cos(a-.45)},${y2-h*Math.sin(a-.45)}L${x2-h*Math.cos(a+.45)},${y2-h*Math.sin(a+.45)}Z" fill="${col}"/>`;
}
// estimated label widths a character: Libre Franklin runs 6.9 px at 12.5 px semibold and 6.4 px at 12 px; 15% slack on top
const CW=7.9,CWS=7.4;
// the governing check's name at its marker, with its utilisation in Engineer view
function govLabel(r){const gl=r.gov.kind==='b'?(axialShare(r.gov.el)>=0.25?'Buckling':r.gov.el.checks.b.chiLT<1?'Twisting':'Bending'):{cs:'Stress',v:'Shear'}[r.gov.kind];return eng()?`${gl} ${pct(r.umax)}`:gl}
function label(x,y,t,col,anchor='start',bg=true){
 const w=t.length*CW+10,x0=anchor==='end'?x-w+5:anchor==='middle'?x-w/2:x-5;
 return (bg?`<rect x="${x0}" y="${y-13}" width="${w}" height="18" rx="4" fill="var(--bg)" opacity=".85"/>`:'')+`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="12.5" fill="${col}" font-weight="600">${t}</text>`;
}
function supportSvg(p,i,x,y){
 const ink='var(--ink)',hatch=(x0,y0,len,vert,dir=1)=>{let s='';for(let k=0;k<len;k+=6)s+=vert?`<line x1="${x0}" y1="${y0+k}" x2="${x0+dir*6}" y2="${y0+k+6}" stroke="${ink}" stroke-width="1"/>`:`<line x1="${x0+k}" y1="${y0}" x2="${x0+k-6}" y2="${y0+6}" stroke="${ink}" stroke-width="1"/>`;return s};
 if(p.sup==='pin')return `<path d="M${x},${y}L${x-11},${y+18}L${x+11},${y+18}Z" fill="var(--bg)" stroke="${ink}" stroke-width="1.6"/><line x1="${x-18}" y1="${y+18}" x2="${x+18}" y2="${y+18}" stroke="${ink}" stroke-width="2"/>${hatch(x-14,y+19,32)}`;
 if(p.sup==='roller')return `<path d="M${x},${y}L${x-10},${y+14}L${x+10},${y+14}Z" fill="var(--bg)" stroke="${ink}" stroke-width="1.6"/><circle cx="${x-5}" cy="${y+18}" r="3.5" fill="var(--bg)" stroke="${ink}" stroke-width="1.4"/><circle cx="${x+5}" cy="${y+18}" r="3.5" fill="var(--bg)" stroke="${ink}" stroke-width="1.4"/><line x1="${x-18}" y1="${y+22}" x2="${x+18}" y2="${y+22}" stroke="${ink}" stroke-width="2"/>${hatch(x-14,y+23,32)}`;
 if(p.sup==='fixed'){
  const m=md(),dirs=m.members.filter(b=>b.sec>=0&&(b.a===i||b.b===i)).map(b=>{const o=m.nodes[b.a===i?b.b:b.a];return [o.x-p.x,o.y-p.y]});
  const horiz=dirs.length&&dirs.every(d=>Math.abs(d[1])<1e-9);
  if(horiz&&(dirs.every(d=>d[0]>0)||dirs.every(d=>d[0]<0))){const sd=dirs[0][0]>0?-1:1,wx=x+sd*3;return `<line x1="${wx}" y1="${y-20}" x2="${wx}" y2="${y+20}" stroke="${ink}" stroke-width="3"/>${hatch(wx+sd,y-20,40,1,sd)}`}
  return `<line x1="${x-20}" y1="${y+3}" x2="${x+20}" y2="${y+3}" stroke="${ink}" stroke-width="3"/>${hatch(x-16,y+4,36)}`;
 }
 return '';
}
let V=null;
function draw(){
 // the select buttons fold into a menu where the tool row has no room for them
 $('pickG').classList.toggle('tight',phone.matches||land.matches||eng()&&env.cases.length>1&&innerWidth<1560);
 const W=svg.clientWidth;if(!W)return;
 const H=svg.clientHeight;
 svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
 const m=md(),L=lv(),v=view(W,H),r=res;V=v;let o='';
 // while nodes are being placed the structure is drawn unbent, so what is on screen lines up with the grid
 const flat=L.sandbox&&(tool==='draw'||!!(gest&&gest.was));
 // loads are drawn for the load case on show
 const cs=m.cases&&m.cases[caseIdx()],dm=cs&&(cs.f||cs.q)?withCase(m,cs):m;
 // a joint where at most one member stays rigid is drawn as a hinge (open circle)
 const hinged=m.nodes.map(()=>0),rigid=m.nodes.map(()=>0);
 m.members.forEach(b=>{if(b.sec<0)return;[b.a,b.b].forEach((n,k)=>{if(b.rel&&b.rel[k])hinged[n]++;else rigid[n]++})});
 const hingeNode=i=>hinged[i]>0&&rigid[i]<=1;
 if(L.sandbox){for(let x=Math.ceil(v.b.x0);x<=v.b.x1;x++)for(let y=Math.ceil(v.b.y0);y<=v.b.y1;y++)o+=`<circle cx="${v.X(x)}" cy="${v.Y(y)}" r="${x===0&&y===0?2.6:1.6}" fill="var(--mut)" opacity=".45"/>`;
  o+=`<line x1="${v.X(v.b.x0)}" y1="${v.Y(0)}" x2="${v.X(v.b.x1)}" y2="${v.Y(0)}" stroke="var(--line)" stroke-width="1"/>`}
 const size=Math.max(v.b.x1-v.b.x0,v.b.y1-v.b.y0);
 const ok=r&&!r.mech&&!r.empty&&!r.unstable&&r.tmax>1e-6;   // scale by total movement: a frame may only sway
 const k=ok?(0.07*size)/(r.tmax/1000):0,a=vw.def&&ok&&!vw.dia&&!flat?amp*k:0;
 $('note').textContent=L.sandbox&&tool!=='select'?tool==='delete'?'Tap a node or member to remove it':pend!=null?'Tap the next point, or the same one to stop':'Drag from point to point to draw a member, or tap the points in turn':ok&&vw.dia?`Diagram at factored loads (1.35 × self-weight + 1.5 × other loads)${vw.def?'; shape drawn undeformed':''}`:ok&&vw.def&&!flat?`Deformation exaggerated ×${k>=100?Math.round(k/10)*10:k.toFixed(0)}`:'';
 const D=r&&r.D;
 const np=i=>{const p=m.nodes[i];const dx=D&&a?D[3*i]*a:0,dy=D&&a?D[3*i+1]*a:0;return [v.X(p.x+dx),v.Y(p.y+dy)]};
 const epos=(el,j)=>{const b=el.m,A=m.nodes[b.a],B=m.nodes[b.b],p=el.pts[j];return [v.X(A.x+(B.x-A.x)*p.t+p.gx*a),v.Y(A.y+(B.y-A.y)*p.t+p.gy*a)]};
 m.members.forEach(b=>{const A=m.nodes[b.a],B=m.nodes[b.b];
  if(b.sec<0&&isSelected('m',m.members.indexOf(b)))o+=`<line x1="${v.X(A.x)}" y1="${v.Y(A.y)}" x2="${v.X(B.x)}" y2="${v.Y(B.y)}" stroke="var(--spot)" stroke-opacity=".28" stroke-width="14" stroke-linecap="round"/>`;
  if(b.sec<0)o+=`<line x1="${v.X(A.x)}" y1="${v.Y(A.y)}" x2="${v.X(B.x)}" y2="${v.Y(B.y)}" stroke="var(--mut)" stroke-width="2" stroke-dasharray="5 6" opacity=".75"/>`;
  else if(a)o+=`<line x1="${v.X(A.x)}" y1="${v.Y(A.y)}" x2="${v.X(B.x)}" y2="${v.Y(B.y)}" stroke="var(--line)" stroke-width="2"/>`});
 if(vw.cmp&&refOf(L)){const ref=refOf(L);
  m.members.forEach((b,i)=>{const rs=ref.sec[i];if(rs==null||rs<0)return;const A=m.nodes[b.a],B=m.nodes[b.b];
   o+=`<line x1="${v.X(A.x)}" y1="${v.Y(A.y)}" x2="${v.X(B.x)}" y2="${v.Y(B.y)}" stroke="var(--spot)" stroke-opacity=".28" stroke-width="${11+rs*1.6}" stroke-linecap="round"/>`;
   if(rs!==b.sec){const vert=Math.abs(B.x-A.x)<1e-9;o+=label(v.X((A.x+B.x)/2)+(vert?-14:0),v.Y((A.y+B.y)/2)+(vert?4:22),SECS[rs].n,'var(--spot)',vert?'end':'middle')}});
  m.nodes.forEach((p,i)=>{const rs=SUPS[ref.sup[i]];if(!rs||rs==='free'||rs===p.sup)return;o+=`<g style="--ink:var(--spot)" opacity=".75">${supportSvg({...p,sup:rs},i,v.X(p.x),v.Y(p.y))}</g>`});
 }
 dm.members.forEach(b=>{if(!b.q)return;const A=m.nodes[b.a],B=m.nodes[b.b];const x1=v.X(A.x),y1=v.Y(A.y),x2=v.X(B.x),y2=v.Y(B.y),len=Math.hypot(x2-x1,y2-y1),n=Math.max(2,Math.round(len/26)),hh=26;
  o+=`<line x1="${x1}" y1="${y1-hh-8}" x2="${x2}" y2="${y2-hh-8}" stroke="var(--ink)" stroke-width="1.5"/>`;
  for(let j=0;j<=n;j++){const t=j/n,x=x1+(x2-x1)*t,y=y1+(y2-y1)*t;o+=arrow(x,y-hh-8,x,y-6,'var(--ink)',1.4)}
  o+=label((x1+x2)/2,(y1+y2)/2-hh-14,`${b.q} kN/m`,'var(--ink)','middle')});
 if(r&&r.els&&r.els.length){r.els.forEach(el=>{const b=m.members[el.i],idx=el.i;
  const pts=el.pts.map((p,j)=>epos(el,j).map(q=>q.toFixed(1)).join(',')).join(' ');
  if(isSelected('m',idx))o+=`<polyline points="${pts}" fill="none" stroke="var(--spot)" stroke-opacity=".28" stroke-width="${14+b.sec*1.3}" stroke-linecap="round"/>`;
  o+=`<polyline points="${pts}" fill="none" stroke="${ucol(env.um?env.um[el.i]:el.umax)}" stroke-width="${3+b.sec*1.1}" stroke-linecap="round" stroke-linejoin="round"/>`;
 })}
 else m.members.forEach((b,idx)=>{if(b.sec<0)return;const A=m.nodes[b.a],B=m.nodes[b.b];
  if(isSelected('m',idx))o+=`<line x1="${v.X(A.x)}" y1="${v.Y(A.y)}" x2="${v.X(B.x)}" y2="${v.Y(B.y)}" stroke="var(--spot)" stroke-opacity=".28" stroke-width="${14+b.sec*1.3}" stroke-linecap="round"/>`;
  o+=`<line x1="${v.X(A.x)}" y1="${v.Y(A.y)}" x2="${v.X(B.x)}" y2="${v.Y(B.y)}" stroke="${r&&r.mech&&hasSup()?'var(--bad)':'var(--ink)'}" stroke-width="${3+b.sec*1.1}" stroke-linecap="round" ${r&&r.mech&&hasSup()?'stroke-dasharray="8 5"':''}/>`});
 $('keyM').textContent='';
 if(vw.dia&&r&&r.els&&r.els.length){
  const D={N:{f:p=>p.N,s:1,t:'Axial force N, kN: <b style="color:var(--spot)">tension</b>, <b>compression</b>'},V:{f:p=>p.V,s:1,t:'Shear force V, kN'},M:{f:p=>p.M,s:-1,t:'<span style="color:var(--spot)">Bending moment M, kNm, on the tension side</span>'}}[vw.dia];
  let mx=0;r.els.forEach(el=>el.pts.forEach(p=>mx=Math.max(mx,Math.abs(D.f(p)))));
  if(mx>1e-6){const ks=(vw.dia==='N'?16:42)/mx;r.els.forEach(el=>{const b=el.m,A=m.nodes[b.a],B=m.nodes[b.b],c=el.c,s=el.s;
   const base=el.pts.map(p=>[v.X(A.x+(B.x-A.x)*p.t),v.Y(A.y+(B.y-A.y)*p.t)]);
   const off=el.pts.map((p,j)=>{const d=D.s*D.f(p)*ks;return [base[j][0]-s*d,base[j][1]-c*d]});
   const col=vw.dia==='N'?(el.pts[10].N>=0?'var(--spot)':'var(--ink)'):vw.dia==='V'?'var(--ink)':'var(--spot)';
   o+=`<path d="M${base[0][0]},${base[0][1]}L${off.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L')}L${base[20][0]},${base[20][1]}Z" fill="${col}" fill-opacity=".13" stroke="${col}" stroke-width="1.2"/>`;
   let jm=0;el.pts.forEach((p,j)=>{if(Math.abs(D.f(p))>Math.abs(D.f(el.pts[jm])))jm=j});
   const val=D.f(el.pts[jm]);
   if(Math.abs(val)>mx*.12){const dx=off[jm][0]-base[jm][0],dy=off[jm][1]-base[jm][1],l=Math.hypot(dx,dy)||1;
    o+=label(off[jm][0]+dx/l*14,off[jm][1]+dy/l*14+4,vw.dia==='N'?(val<0?'−':'')+Math.abs(val).toFixed(1):Math.abs(val).toFixed(1),col,'middle')}
  })}
  $('keyM').innerHTML=mx>1e-6?D.t:'This diagram is zero everywhere'}
 lastPts={};if(r&&r.els)r.els.forEach(el=>{lastPts[el.i]=el.pts.map((p,j)=>epos(el,j))});
 m.members.forEach((b,i)=>{const A=m.nodes[b.a],B=m.nodes[b.b],el=a&&r.els&&r.els.find(e=>e.i===i);
  o+=`<line class="hit" data-m="${i}" tabindex="0" role="button" aria-label="${esc(memberLabel(b,i))}" x1="${v.X(A.x)}" y1="${v.Y(A.y)}" x2="${v.X(B.x)}" y2="${v.Y(B.y)}" stroke="transparent" stroke-width="${el?14:24}" stroke-linecap="round"/>`;
  if(el)o+=`<polyline class="hit" data-m="${i}" points="${el.pts.map((p,j)=>epos(el,j).map(q=>q.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="transparent" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>`});
 // sandbox: members marked optional for players get a dashed stripe
 if(L.sandbox)m.members.forEach((b,i)=>{if(!b.opt||b.sec<0)return;const P=lastPts[i]||[[v.X(m.nodes[b.a].x),v.Y(m.nodes[b.a].y)],[v.X(m.nodes[b.b].x),v.Y(m.nodes[b.b].y)]];o+=`<polyline points="${P.map(q=>q.join(',')).join(' ')}" fill="none" stroke="var(--bg)" stroke-width="2" stroke-dasharray="6 6" pointer-events="none"/>`});
 // on a phone the drawing is small while editing and the edit box names the section, so section labels give way
 if(m.members.length<=6&&!vw.dia&&!(sel&&(phone.matches||land.matches))){const bc=bounds(),cx=v.X((bc.x0+bc.x1)/2);
  // each section label takes the first spot clear of the δ label (shown once the shape settles) and of labels already placed; boxes are estimated from text length
  const dq=ok&&!flat&&amp>.98&&r.dloc?epos(r.dloc.el,r.dloc.j):null,placed=dq?[[dq[0]+8,dq[1]+7,dq[0]+13+`δ ${r.dmax.toFixed(1)} mm`.length*CW,dq[1]+25]]:[];
  // the governing check's label is drawn with the δ marker; its box comes first too
  if(dq&&(eng()||r.umax>0.85)){const [sx,sy]=epos(r.gov.el,r.gov.j),w=govLabel(r).length*CW+10;placed.push([sx-8-w,sy-25,sx-8,sy-7])}
  m.members.forEach((b,i)=>{if(b.sec<0)return;const A=m.nodes[b.a],B=m.nodes[b.b],vert=Math.abs(B.x-A.x)<1e-9,P=lastPts[i],n=SECS[b.sec].n,w=n.length*CWS;
   const left=vert&&v.X(A.x)>cx+1;   // a column right of centre is labelled on its inner (left) side, clear of the edge
   const pt=f=>P?P[Math.round(f*(P.length-1))]:[v.X(A.x+(B.x-A.x)*f),v.Y(A.y+(B.y-A.y)*f)],spots=[];
   for(const alt of [false,true])for(const f of [.3,.7,.5]){const [x,y]=pt(f),l=left!==alt;spots.push(vert?{x:x+(l?-12:12),y:y+4,a:l?'end':'start'}:{x,y:alt?y-9:y+22,a:'middle'})}
   const box=s=>{const x0=s.a==='end'?s.x-w:s.a==='middle'?s.x-w/2:s.x;return [x0,s.y-12,x0+w,s.y+4]};
   const q=spots.find(s=>{const k=box(s);return placed.every(p=>k[0]>p[2]||k[2]<p[0]||k[1]>p[3]||k[3]<p[1])});
   if(!q)return;   // no clear spot: the edit box still names the section
   placed.push(box(q));
   o+=`<text x="${q.x}" y="${q.y}" text-anchor="${q.a}" font-size="12" fill="var(--mut)" stroke="var(--paper)" stroke-width="3" stroke-linejoin="round" paint-order="stroke" pointer-events="none">${n}</text>`})}
 m.nodes.forEach((p,i)=>{const [x,y]=np(i);
  if(r&&r.used[i]||L.sandbox)o+=supportSvg(p,i,x,y);
  if((L.sandbox?p.allow===true:p.can)&&p.sup==='free')o+=`<circle cx="${x}" cy="${y}" r="12" fill="var(--tint)" fill-opacity=".6" stroke="var(--spot)" stroke-width="1.4" stroke-dasharray="3 3"/>`;
  const isSel=isSelected('n',i),isP=pend===i;
  if(isSel||isP)o+=`<circle cx="${x}" cy="${y}" r="14" fill="var(--spot)" fill-opacity=".2"/>`;
  const pl=dm.nodes[i];
  o+=`<circle cx="${x}" cy="${y}" r="${hingeNode(i)?6.5:isSel||isP?6:4.5}" fill="${isSel||isP?'var(--spot)':'var(--bg)'}" stroke="var(--ink)" stroke-width="${hingeNode(i)?2:1.6}"/>`;
  if(pl.fy){const d=pl.fy<0?1:-1,up=m.members.some(b=>b.sec>=0&&(b.a===i||b.b===i)&&m.nodes[b.a===i?b.b:b.a].y>p.y);
   if(up&&d>0)o+=arrow(x,y+8,x,y+52,'var(--ink)',2.4)+label(x+8,y+46,`${Math.abs(pl.fy)} kN`,'var(--ink)');
   else o+=arrow(x,y-d*56,x,y-d*8,'var(--ink)',2.4)+label(x+8,y-d*44,`${Math.abs(pl.fy)} kN`,'var(--ink)')}
  if(pl.fx){const d=pl.fx>0?1:-1;o+=arrow(x-d*56,y,x-d*8,y,'var(--ink)',2.4)+label(x-d*54,y-9,`${Math.abs(pl.fx)} kN`,'var(--ink)',d>0?'start':'end')}
 });
 // peak markers
 if(ok&&!flat&&amp>.98&&r.dloc){   // no vertical movement (a column that only sways): no sag marker
  const [dx,dy]=epos(r.dloc.el,r.dloc.j);
  o+=`<circle cx="${dx}" cy="${dy}" r="9" fill="none" stroke="${r.dmax>L.limit?'var(--bad)':'var(--ink)'}" stroke-width="2"/>`+(vw.dia?'':label(dx+13,dy+20,`δ ${r.dmax.toFixed(1)} mm`,r.dmax>L.limit?'var(--bad)':'var(--ink)'));
  if(eng()||r.umax>0.85){const [sx,sy]=epos(r.gov.el,r.gov.j),sc=r.umax>1?'var(--bad)':'var(--ink)';
  o+=`<path d="M${sx},${sy-9}L${sx+9},${sy}L${sx},${sy+9}L${sx-9},${sy}Z" fill="none" stroke="${sc}" stroke-width="2"/>`+(vw.dia?'':label(sx-13,sy-12,govLabel(r),sc,'end'))}
 }
 // Casual has no load-case row, so the drawing says which case it shows
 if(ok&&!eng()&&env.cases.length>1)o+=`<text x="14" y="24" font-size="12.5" font-weight="600" fill="var(--mut)" stroke="var(--paper)" stroke-width="3" paint-order="stroke">Load shown: ${esc(env.names[caseIdx()])}</text>`;
 if(vw.rxn&&r&&r.rx)r.rx.forEach(q=>{const [x,y]=np(q.i),col='var(--spot)',lab=[],rt=x>W/2;
  if(Math.abs(q.y)>.05){const d=q.y>0?1:-1;o+=arrow(x,y+(d>0?78:32),x,y+(d>0?32:78),col,2);lab.push(`V ${Math.abs(q.y).toFixed(1)} kN`)}
  if(Math.abs(q.x)>.05){const d=q.x>0?1:-1;o+=arrow(x-d*48,y+30,x-d*6,y+30,col,2);lab.push(`H ${Math.abs(q.x).toFixed(1)} kN`)}
  if(Math.abs(q.m)>.05)lab.push(`M ${Math.abs(q.m).toFixed(1)} kNm`);
  lab.forEach((t,j)=>o+=label(rt?x-10:x+10,y+96+j*17,t,col,rt?'end':'start'));
 });
 // hinges: open circles just inside each released member end
 m.members.forEach((b,i)=>{if(!b.rel||b.sec<0||(!b.rel[0]||hingeNode(b.a))&&(!b.rel[1]||hingeNode(b.b)))return;const P=lastPts[i]||[[v.X(m.nodes[b.a].x),v.Y(m.nodes[b.a].y)],[v.X(m.nodes[b.b].x),v.Y(m.nodes[b.b].y)]];
  [0,1].forEach(k=>{if(!b.rel[k]||hingeNode(k?b.b:b.a))return;const p0=k?P[P.length-1]:P[0],p1=k?P[P.length-2]:P[1],dx=p1[0]-p0[0],dy=p1[1]-p0[1],l=Math.hypot(dx,dy)||1;
   o+=`<circle cx="${p0[0]+dx/l*10}" cy="${p0[1]+dy/l*10}" r="5" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.8" pointer-events="none"/>`})});
 // support settlement in the case being shown
 if(cs&&cs.s)Object.entries(cs.s).forEach(([i,d])=>{const p=m.nodes[i];if(!p||p.sup==='free'||!(r&&r.used&&r.used[i]))return;const [x,y]=np(+i);
  o+=arrow(x-26,y+6,x-26,y+30,'var(--ink)',2)+label(x-32,y+46,`settles ${Math.hypot(d[0],d[1])} mm`,'var(--ink)','end')});
 // probe marker
 // the probe marker goes with the engineer-only readout
 if(eng()&&sel&&sel.t==='m'&&sel.p!=null&&r&&r.els){const b=m.members[sel.i],el=b&&r.els.find(e=>e.i===sel.i);
  if(el){const A=m.nodes[b.a],B=m.nodes[b.b],q=at(el,sel.p),x=v.X(A.x+(B.x-A.x)*sel.p+q.gx*a),y=v.Y(A.y+(B.y-A.y)*sel.p+q.gy*a);
   o+=`<g pointer-events="none"><line x1="${x+el.s*16}" y1="${y+el.c*16}" x2="${x-el.s*16}" y2="${y-el.c*16}" stroke="var(--spot)" stroke-width="2"/><circle cx="${x}" cy="${y}" r="5.5" fill="var(--spot)" stroke="var(--bg)" stroke-width="2"/></g>`}}
 // tutorial hint
 if(coach&&coach.n!=null&&m.nodes[coach.n]){const [x,y]=np(coach.n);o+=`<circle class="pulse" cx="${x}" cy="${y}" r="15"/>`}
 if(coach&&coach.m!=null&&m.members[coach.m]){const b=m.members[coach.m],A=m.nodes[b.a],B=m.nodes[b.b];o+=`<line class="pulseL" x1="${v.X(A.x)}" y1="${v.Y(A.y)}" x2="${v.X(B.x)}" y2="${v.Y(B.y)}"/>`}
 // the point about to be used, and the member it would draw
 if(aim){const x=v.X(aim.x),y=v.Y(aim.y),A=gest&&gest.from||pend!=null&&m.nodes[pend];
  if(A&&(A.x!==aim.x||A.y!==aim.y)){const X=v.X(A.x),Y=v.Y(A.y);
   o+=`<line x1="${X}" y1="${Y}" x2="${x}" y2="${y}" stroke="var(--spot)" stroke-width="5" stroke-linecap="round" opacity=".6"/><circle cx="${X}" cy="${Y}" r="6" fill="var(--spot)"/>`+label(x,y-34<18?y+48:y-34,`${+Math.hypot(aim.x-A.x,aim.y-A.y).toFixed(2)} m`,'var(--spot)','middle')}
  o+=`<circle cx="${x}" cy="${y}" r="10" fill="var(--spot)" fill-opacity=".2" stroke="var(--spot)" stroke-width="2"/>`}
 // node hits last
 m.nodes.forEach((p,i)=>{const [x,y]=np(i);o+=`<circle class="hit" data-n="${i}" tabindex="0" role="button" aria-label="${esc(nodeLabel(p))}" cx="${x}" cy="${y}" r="${coarse.matches?Math.min(22,Math.max(17,0.45*v.s)).toFixed(1):17}" fill="transparent"/>`});
 const ae=document.activeElement,fk=ae&&svg.contains(ae)&&ae.dataset?(ae.dataset.n!=null?`circle.hit[data-n="${ae.dataset.n}"]`:ae.dataset.m!=null?`line.hit[data-m="${ae.dataset.m}"]`:null):null;
 svg.innerHTML=o;
 svg.setAttribute('aria-label',`${L.name}: ${m.nodes.length} nodes and ${m.members.length} members. Tab to a node or member and press Enter to edit it.`);
 if(fk){const f=svg.querySelector(fk);if(f)f.focus({preventScroll:true})}
 // the note and key are written during the draw, so a band that grew or shrank needs one more pass
 if(!refit&&BAND()!==v.band){refit=true;draw();refit=false}
 placeQuick();placeFly();
}

// popover editor
// engineer view: each check as formula → numbers → result, with its EN 1993-1-1 clause
function workHtml(el){
 const w=working(el),S=el.S,b=w.b,f=(v,d=1)=>(+v).toFixed(d),A=x=>f(Math.abs(x)),ol='<span class="ol">λ</span>',fy=`f<sub>y</sub>`;
 const sec=(t,cl,ls)=>`<div class="ws"><h3>${t}<span>${cl}</span></h3>${ls.filter(Boolean).map(l=>`<p>${l}</p>`).join('')}</div>`;
 let h=`<p class="wh">${S.n}, S235: ${fy} = ${w.fy} MPa, γ<sub>M0</sub> = ${GM0.toFixed(1)}, γ<sub>M1</sub> = ${GM1.toFixed(1)}. Forces at ULS (1.35 × self-weight + 1.5 × other loads), from a second-order analysis.</p><div class="wcols">`;
 h+=sec('Bending + axial','6.2.1(7)',[`At x = ${f(w.cs.x,2)} m: N = ${A(w.cs.N)} kN, M = ${A(w.cs.M)} kNm`,
  `N<sub>pl</sub> = A ${fy}/γ<sub>M0</sub> = ${f(S.A*1e4)} cm² × ${w.fy} MPa = ${f(w.cs.Npl,0)} kN`,
  `M<sub>el</sub> = W<sub>el,y</sub> ${fy}/γ<sub>M0</sub> = ${f(S.W*1e6)} cm³ × ${w.fy} MPa = ${f(w.cs.Mel)} kNm`,
  `|N|/N<sub>pl</sub> + |M|/M<sub>el</sub> = ${A(w.cs.N)}/${f(w.cs.Npl,0)} + ${A(w.cs.M)}/${f(w.cs.Mel)} = <b>${f(w.cs.u,3)}</b>`]);
 h+=sec('Shear','6.2.6',[`At x = ${f(w.v.x,2)} m: V = ${A(w.v.V)} kN`,
  `V<sub>pl</sub> = A<sub>v,z</sub> ${fy}/(√3 γ<sub>M0</sub>) = ${f(S.Av*1e4,2)} cm² × ${w.fy} MPa/√3 = ${f(w.v.Vpl,0)} kN`,
  `|V|/V<sub>pl</sub> = ${A(w.v.V)}/${f(w.v.Vpl,0)} = <b>${f(w.v.u,3)}</b>`]);
 if(b){
  if(b.Nc>1e-6){const ax=k=>{const a=b[k];return `${k}-${k}, curve ${k==='y'?'a':'b'} (α = ${a.a}): ${ol} = ${f(b.Lcr*100,0)}/(${f(a.i*100,2)} × ${f(LAM1,1)}) = ${f(a.lam,3)}, `+(a.lam<=0.2?`χ = 1 (${ol} ≤ 0.2)`:`Φ = ${f(a.phi,3)}, χ = ${f(a.chi,3)}`)+(k===b.axis?' ← governs':'')};
   h+=sec('Flexural buckling','6.3.1',[`N<sub>c</sub> = ${f(b.Nc)} kN, L<sub>cr</sub> = ${f(b.Lcr,2)} m; ${ol} = L<sub>cr</sub>/(i λ<sub>1</sub>), Φ = 0.5[1 + α(${ol} − 0.2) + ${ol}²], χ = 1/(Φ + √(Φ² − ${ol}²))`,
    ax('y'),ax('z'),`N<sub>b,Rd</sub> = χ A ${fy}/γ<sub>M1</sub> = ${f(b.chi,3)} × ${f(w.cs.Npl,0)} = ${f(b.Nb,0)} kN`])}
  if(b.Mm>1e-6){const t=b.lt,lL=`${ol}<sub>LT</sub>`;
   h+=sec('Lateral-torsional buckling','6.3.2.3',[`M<sub>max</sub> = ${f(b.Mm)} kNm, unrestrained length L = ${f(t.L,2)} m, C<sub>1</sub> = ${f(t.C1,3)}`,
    `M<sub>cr</sub> = C<sub>1</sub> π²EI<sub>z</sub>/L² · √(I<sub>w</sub>/I<sub>z</sub> + L²GI<sub>t</sub>/(π²EI<sub>z</sub>)) = ${f(t.Mcr)} kNm`,
    `${lL} = √(W<sub>el,y</sub> ${fy}/M<sub>cr</sub>) = √(${f(w.cs.Mel)}/${f(t.Mcr)}) = ${f(t.lam,3)}`,
    t.phi==null?`χ<sub>LT</sub> = 1 (${lL} ≤ 0.4)`:`Curve ${t.a===0.34?'b':'c'} (h/b ${S.h/S.b>2?'>':'≤'} 2, α<sub>LT</sub> = ${t.a}): Φ<sub>LT</sub> = 0.5[1 + α<sub>LT</sub>(${lL} − 0.4) + 0.75 ${lL}²] = ${f(t.phi,3)}`,
    t.phi==null?'':`χ<sub>LT</sub> = min(1/(Φ<sub>LT</sub> + √(Φ<sub>LT</sub>² − 0.75 ${lL}²)), 1, 1/${lL}²) = ${f(t.chi,3)}`,
    `M<sub>b,Rd</sub> = χ<sub>LT</sub> W<sub>el,y</sub> ${fy}/γ<sub>M1</sub> = ${f(t.chi,3)} × ${f(w.cs.Mel)} = ${f(b.Mb)} kNm`])}
  h+=sec('Buckling interaction','6.3.3, k = 1',[`N<sub>c</sub>/N<sub>b,Rd</sub> + M<sub>max</sub>/M<sub>b,Rd</sub> = ${f(b.Nc)}/${f(b.Nb,0)} + ${f(b.Mm)}/${f(b.Mb)} = <b>${f(b.u,3)}</b>`]);
 }
 h+=`<h3 class="wsn">Simplifications</h3><ul>${w.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul></div>`;
 return `<div class="wk">${h}</div>`;
}
const ARR={down:'M12 5v14M6 13l6 6 6-6',up:'M12 19V5M6 11l6-6 6 6',left:'M19 12H5M11 6l-6 6 6 6',right:'M5 12h14M13 6l6 6-6 6'};
// a load: its direction as arrows, its size with − and + or typed
function stepper(name,id,v,unit,by,dirs){
 return `<div class="ld" role="group" aria-label="${name}"><span>${name}</span>${dirs.length?`<span class="dseg">${dirs.map(([s,w])=>`<button data-dir="${id}${s}" aria-label="${w[0].toUpperCase()+w.slice(1)}" aria-pressed="${v*s>0}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ARR[w]}"/></svg></button>`).join('')}</span>`:''}<span class="st"><button data-by="${id}-${by}" aria-label="Less">−</button><label><input id="${id}" type="number" min="0" step="${by}" value="${Math.abs(v)}" aria-label="${name}, ${unit}">${unit}</label><button data-by="${id}${by}" aria-label="More">+</button></span></div>`}
let popKey='';
function renderPop(){
 const m=md(),L=lv();let h='';
 const ids=selIds(),key=sel?sel.t+ids:'',top=$('deck').scrollTop;
 if(!sel)full=false;
 if(!panel());else if(sel.many&&sel.t==='n'){
  const ns=ids.map(i=>m.nodes[i]).filter(Boolean),cn=ns.filter(p=>p.can),same=s=>cn.length&&cn.every(p=>p.sup===s);
  h=`<div class="hd"><div><h2>${ns.length} nodes selected</h2><span>${cn.length?`Choose a support for ${cn.length===ns.length?'all of them':`the ${cn.length} that can take one`}`:'None of them can take a support'}</span></div>${XB}</div>`;
  if(cn.length)h+=`<div class="opts">${SUPS.filter(s=>cn.every(p=>supsAt(p).includes(s))).map(s=>`<button data-sup="${s}" aria-pressed="${same(s)}">${supIcon(s)}${s[0].toUpperCase()+s.slice(1)}<small>${SUPC[s]?'+'+SUPC[s]*cn.length:'free'}</small></button>`).join('')}</div>`;
  if(L.sandbox)h+=`<div class="hg"><button data-allow aria-pressed="${ns.every(p=>p.allow??p.sup!=='free')}">Players may place a support here</button></div>`;
  h+=`<p class="ky">To add or remove nodes, turn on <b>Several</b> under Select<span class="kb"> or Shift-click. Keys 1–4 set the support</span>.</p>`;
 }else if(sel&&sel.many&&sel.t==='m'){
  const bs=ids.map(i=>m.members[i]).filter(Boolean),len=b=>Math.hypot(m.nodes[b.b].x-m.nodes[b.a].x,m.nodes[b.b].y-m.nodes[b.a].y),Lt=bs.reduce((t,b)=>t+len(b),0),allOpt=bs.every(b=>b.opt);
  const fits=new Set();if(!L.sandbox&&!env.mech&&hasSup()){const o=bs.map(b=>b.sec);for(let i=allOpt?-1:0;i<SECS.length;i++){bs.forEach(b=>b.sec=i);if(grade(analyse(m),L).pass)fits.add(i)}bs.forEach((b,k)=>b.sec=o[k])}
  const cur=bs.every(b=>b.sec===bs[0].sec)?bs[0].sec:null;
  h=`<div class="hd"><div><h2>${bs.length} members selected</h2><span>${Lt.toFixed(2)} m in total · ${cur==null?'mixed sections':cur<0?'not built':SECS[cur].n}</span></div>${XB}</div>`;
  if(L.sandbox)h+=`<div class="hg"><button data-opt aria-pressed="${allOpt}">Optional for players</button></div>`;
  h+=`<div class="opts">`+(allOpt?`<button data-sec="-1" aria-pressed="${cur===-1}" class="${fits.has(-1)?'fit':''}">${secIcon(-1)}None<small>0 kg</small>${fits.has(-1)?FIT:''}</button>`:'')+SECS.map((x,i)=>`<button data-sec="${i}" aria-pressed="${cur===i}" class="${fits.has(i)?'fit':''}">${secIcon(i)}${x.n}<small>${Math.round(x.m*Lt)} kg</small>${fits.has(i)?FIT:''}</button>`).join('')+'</div>';
  h+=`<p class="ky">${fits.size?'A check mark means the structure passes if all of them get that section. ':''}To add or remove members, turn on <b>Several</b> under Select<span class="kb"> or Shift-click. Arrow keys step each one lighter or heavier</span>.</p>`;
 }else if(sel&&sel.t==='n'&&m.nodes[sel.i]){
  const p=m.nodes[sel.i];
  h=`<div class="hd"><div><h2>Node at (${+p.x.toFixed(2)}, ${+p.y.toFixed(2)}) m</h2><span>${p.can?'Choose a support':'No support allowed here'}${p.fx||p.fy?` · load ${[p.fx?Math.abs(p.fx)+' kN '+(p.fx>0?'right':'left'):'',p.fy?Math.abs(p.fy)+' kN '+(p.fy<0?'down':'up'):''].filter(Boolean).join(', ')}`:''}</span></div>${XB}</div>`;
  if(L.sandbox)h+='<div class="cols two"><div>';
  if(p.can)h+=`<div class="opts">${supsAt(p).map(s=>`<button data-sup="${s}" aria-pressed="${p.sup===s}">${supIcon(s)}${s[0].toUpperCase()+s.slice(1)}<small>${SUPC[s]?'+'+SUPC[s]:'free'}</small></button>`).join('')}</div><p class="ky">Roller holds vertical, pin holds both directions, fixed also holds rotation.<span class="kb"> Keys 1–4.</span></p>`;
  if(L.sandbox)h+='</div><div>'+stepper('Load up or down','fy',p.fy,'kN',5,[['-1','down'],['1','up']])+stepper('Load sideways','fx',p.fx,'kN',5,[['-1','left'],['1','right']]);
  if(L.sandbox)h+=`<div class="fld"><label>Position x (m)<input id="nx" type="number" step="1" value="${+p.x.toFixed(2)}"></label><label>Position y (m)<input id="ny" type="number" step="1" value="${+p.y.toFixed(2)}"></label></div></div><div>`;
  if(L.sandbox)h+=`<div class="hg"><button data-allow aria-pressed="${!!(p.allow??p.sup!=='free')}">Players may place a support here</button></div>`;
  if(L.sandbox&&(p.allow??p.sup!=='free'))h+=`<div class="hg" role="group" aria-label="Support types players may use here">${SUPS.slice(1).map(s=>`<button data-only="${s}" aria-pressed="${!p.only||p.only.includes(s)}">${s[0].toUpperCase()+s.slice(1)} allowed</button>`).join('')}</div>`;
  if(L.sandbox)h+='</div></div>';
 }else if(sel&&sel.t==='m'&&m.members[sel.i]){
  const b=m.members[sel.i],A=m.nodes[b.a],B=m.nodes[b.b],Lm=Math.hypot(B.x-A.x,B.y-A.y);
  const el=res.els&&res.els.find(x=>x.i===sel.i);
  // which sections would pass on their own
  const fits=new Set();if(!L.sandbox&&!env.mech&&hasSup()){const o=b.sec;for(let i=b.opt?-1:0;i<SECS.length;i++){b.sec=i;if(grade(analyse(m),L).pass)fits.add(i)}b.sec=o}
  h=`<div class="hd"><div><h2>Member, ${Lm.toFixed(2)} m${b.q?` · ${b.q} kN/m`:''}</h2><span>${el?(eng()?`${pct(el.umax)} utilised${env.cases.length>1?` in “${env.names[caseIdx()]}”`:''} · ${cname(el,el.gov)} governs`:`${Use(el.umax)}${env.cases.length>1?` under “${env.names[caseIdx()]}”`:''} · limited by ${climit(el,el.gov)}`):b.sec<0?'Not built':'Choose a section'}</span></div>${el?'<button class="eng" data-ck>Checks</button>':''}${XB}</div><div class="cols"><div>`;
  const fp=v=>+v.toFixed(2),endTxt=k=>{const p=m.nodes[k?b.b:b.a];return `(${fp(p.x)}, ${fp(p.y)})`};
  if(L.sandbox)h+=`<div class="hg"><button data-opt aria-pressed="${!!b.opt}">Optional for players</button></div>`;
  if(L.sandbox)h+=`<div class="hg">${[0,1].map(k=>`<button data-rel="${k}" aria-pressed="${!!(b.rel&&b.rel[k])}">Hinge at ${endTxt(k)}</button>`).join('')}</div>`;
  else if(b.rel)h+=`<p class="ky" style="margin:-4px 0 8px">Hinged at ${[0,1].filter(k=>b.rel[k]).map(endTxt).join(' and ')}: no moment passes through.</p>`;
  h+=`<div class="opts">`;
  if(b.opt)h+=`<button data-sec="-1" aria-pressed="${b.sec<0}" class="${fits.has(-1)?'fit':''}">${secIcon(-1)}None<small>0 kg</small>${fits.has(-1)?FIT:''}</button>`;
  h+=SECS.map((s,i)=>`<button data-sec="${i}" aria-pressed="${b.sec===i}" class="${fits.has(i)?'fit':''}">${secIcon(i)}${s.n}<small>${Math.round(s.m*Lm)} kg</small>${fits.has(i)?FIT:''}</button>`).join('')+'</div>';
  h+=`<p class="ky">${fits.size?'A check mark means the whole structure passes with that choice. ':''}<span class="kb">Arrow keys step lighter or heavier.</span></p>`;
  if(L.sandbox)h+=stepper('Distributed load, down','q',b.q,'kN/m',1,[]);
  h+='</div>';
  if(el)h+=`<div class="side eng"><div id="probe" class="probe"></div>`;
  if(el){const c=el.checks,mx=k=>Math.max(...el.pts.map(p=>Math.abs(p[k]))),nm=Math.max(...el.pts.map(p=>-p.N)),nt=Math.max(...el.pts.map(p=>p.N));
   const row=(n,u,d)=>`<div class="ck"><span>${n}</span><span class="cb"><i style="width:${Math.min(100,u*100)}%;background:${ucol(u)}"></i></span><b>${pct(u)}</b><small>${d}</small></div>`;
   h+=`<div class="ckd"><span>Bending <b>${pct(c.cs.u)}</b>, shear <b>${pct(c.v.u)}</b>, buckling <b>${c.b.u>1e-9?pct(c.b.u):'none'}</b></span></div></div>`;
   ckHtml=`<div class="cks">${row('Bending + axial',c.cs.u,`M ${mx('M').toFixed(1)} kNm, N ${Math.max(nm,nt,0).toFixed(1)} kN ${nm>nt?'compression':'tension'}`)}${row('Shear',c.v.u,`V ${mx('V').toFixed(1)} kN`)}${c.b.u>1e-9?row('Buckling',c.b.u,[c.b.Nc>1e-6?`χ ${c.b.chi.toFixed(2)} about ${c.b.axis}-${c.b.axis} over ${c.b.Lcr.toFixed(1)} m, ${c.b.Nc.toFixed(1)} kN compression`:'',`χ<sub>LT</sub> ${c.b.chiLT.toFixed(2)} over ${c.b.LcrLT.toFixed(1)} m, C<sub>1</sub> ${c.b.C1.toFixed(2)}`].filter(Boolean).join('; ')):`<div class="ck"><span>Buckling</span><span class="na">no compression or bending</span></div>`}</div>${workHtml(el)}`}
  h+='</div>';
 }
 pop.innerHTML=h;if(sel)whyOpen=false;renderQuick();renderDeck();renderProbe();
 const on=pop.querySelector('.opts [aria-pressed=true]');if(on)on.scrollIntoView({block:'nearest',inline:'nearest'});
 // an edit keeps the button just pressed under the finger
 if(key&&key===popKey)$('deck').scrollTop=top;popKey=key;
 renderCoach();
}
// ---------- the menu at the tap point: a ring of supports round a node, a lighter/heavier bar by a member ----------
// the picked members' sections one step lighter or heavier, or null when none of them can go further
function stepped(d){const m=md(),nx=selIds().map(i=>{const b=m.members[i];return b&&Math.max(b.opt?-1:0,Math.min(SECS.length-1,b.sec+d))});return selIds().some((i,k)=>m.members[i]&&nx[k]!==m.members[i].sec)?nx:null}
function stepSel(d){const nx=stepped(d);if(!nx)return;push();selIds().forEach((i,k)=>{if(md().members[i])md().members[i].sec=nx[k]});changed()}
const quick=$('quick'),RB=64;   // RB: a ring button's diameter
const DOTS='<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
function renderQuick(){
 const m=md(),L=lv(),its=sel&&!panel()?selIds().map(i=>(sel.t==='n'?m.nodes:m.members)[i]).filter(Boolean):[],k=its.length,it=its[0];
 quick.hidden=!k;if(!k){quick.innerHTML='';return}
 // the message that said to tap has done its job, and would lie over the bar
 if(multi)$('toast').classList.remove('on');
 const n=allIds(sel.t).length,every=k<n;
 if(sel.t==='n'){
  const cn=its.filter(p=>p.can),own=cn.length?SUPS.filter(s=>cn.every(p=>supsAt(p).includes(s))):[];
  const bs=['pin','fixed','roller','free'].filter(s=>own.includes(s)).map(s=>`<button data-sup="${s}" aria-pressed="${cn.every(p=>p.sup===s)}">${supIcon(s)}${s[0].toUpperCase()+s.slice(1)}<small>${SUPC[s]?'+'+SUPC[s]*cn.length:'0'}</small></button>`);
  quickKey='';quick.setAttribute('aria-label',k>1?`Support for ${k} nodes`:`Support at (${+it.x.toFixed(2)}, ${+it.y.toFixed(2)})`);
  // while things are added one by one, a ring could catch the next tap, so the same choices stand in a bar
  if(own.length&&!multi&&(k===1||sel.all)){
   if(L.sandbox&&k===1)bs.push(`<button data-load><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ARR.down}"/></svg>Load</button>`);
   if(every)bs.push(`<button data-every aria-label="Select all ${n} nodes">All<small>${n} nodes</small></button>`);
   quick.className='ring';quick.innerHTML=bs.join('')+`<button data-more>${DOTS}More</button>`;return}
  quick.className='qb';
  quick.innerHTML=own.length?`<div class="qr qp">${bs.join('')}</div><div class="qr"><span class="qn">${k} node${k>1?'s':''}</span>${every?`<button data-every>All ${n}</button>`:''}<button data-more>${DOTS}More</button></div>`:'<span class="qn">No support allowed here</span>';
 }else{
  const same=its.every(b=>b.sec===it.sec),name=i=>i<0?'None':SECS[i].n,kg=its.reduce((t,b)=>{const A=m.nodes[b.a],B=m.nodes[b.b];return t+(b.sec<0?0:SECS[b.sec].m*Math.hypot(B.x-A.x,B.y-A.y))},0);
  const step=(d,w,g)=>{const off=!stepped(d);return `<button data-step="${d}" aria-label="${w}${off||k>1?'':': '+name(it.sec+d)}"${off?' disabled':''}>${g}</button>`};
  quick.className='qb';quick.setAttribute('aria-label',k>1?`Section for ${k} members`:memberLabel(it,sel.i));
  quick.innerHTML=`<div class="qr">${step(-1,'Lighter','−')}<span class="qs"><b>${same?name(it.sec):'Mixed'}</b><small>${k>1?`${k} members, `:''}${Math.round(kg)} kg</small>${!L.sandbox&&grade(env,L).pass?FIT:''}</span>${step(1,'Heavier','+')}</div>${k===1&&res.els&&res.els.some(e=>e.i===sel.i)?'<div id="probe" class="probe eng"></div>':''}<div class="qr">${every?`<button data-every>All ${n} members</button>`:''}<button data-more>${DOTS}More</button></div>`}
}
// round the node, or fanned out to the free side where an edge is too near for a full ring
function placeRing(ax,ay,W,H){
 const bs=[...quick.children],n=bs.length,S=RB+2,pad=RB/2+4,cl=(v,r,hi)=>hi<2*(r+pad)?hi/2:Math.max(r+pad,Math.min(hi-r-pad,v));
 const ring=Math.max(68,S/2/Math.sin(Math.PI/n)),fan=S/2/Math.sin(Math.PI/2/(n-1)),side=ax<ring+pad?1:ax>W-ring-pad?-1:0;
 const f=side&&H>=2*(fan+pad)&&Math.min(ax,W-ax)>=pad&&(side>0?W-ax:ax)>=fan+pad,R=f?fan:ring,x=f?ax:cl(ax,R,W),y=cl(ay,R,H);
 bs.forEach((b,k)=>{const a=(f?Math.PI*k/(n-1):2*Math.PI*k/n)-Math.PI/2;b.style.left=(x+(f?side:1)*R*Math.cos(a)-RB/2).toFixed(1)+'px';b.style.top=(y+R*Math.sin(a)-RB/2).toFixed(1)+'px'});
 // the opening animation grows from the node
 quick.style.transformOrigin=`${ax}px ${ay}px`;quick.style.left=quick.style.top=0}
// placed when it opens, and then left alone, so − and + stay under the finger while the drawing moves
let quickKey='';
function placeQuick(){
 if(quick.hidden){quickKey='';return}
 const m=md(),W=svg.clientWidth,H=svg.clientHeight,p=sel.t==='n'?m.nodes[sel.i]:null,key=[sel.t,sel.i,W,mode,p?p.x+','+p.y:''].join();
 quick.style.visibility=gest&&gest.on?'hidden':'';if(key===quickKey)return;quickKey=key;
 const w=quick.offsetWidth,h=quick.offsetHeight,G=26,cl=(v,hi)=>Math.max(4,Math.min(hi-4,v));let ax,ay;
 if(p){const e=svg.querySelector(`circle.hit[data-n="${sel.i}"]`);ax=+e.getAttribute('cx');ay=+e.getAttribute('cy')}
 else{const P=lastPts[sel.i]||[m.members[sel.i].a,m.members[sel.i].b].map(i=>[V.X(m.nodes[i].x),V.Y(m.nodes[i].y)]),t=(sel.p??.5)*(P.length-1),j=Math.min(P.length-2,Math.floor(t)),f=t-j;ax=P[j][0]+(P[j+1][0]-P[j][0])*f;ay=P[j][1]+(P[j+1][1]-P[j][1])*f}
 quick.style.transformOrigin='';let x,y;
 if(quick.className==='ring'){placeRing(ax,ay,W,H);return}
 // the side that hides least of the structure, and never the spot tapped
 const pts=m.nodes.map(q=>[V.X(q.x),V.Y(q.y),3]);
 m.members.forEach((b,i)=>{const A=m.nodes[b.a],B=m.nodes[b.b];for(let k=0;k<=20;k++){const q=lastPts[i]?lastPts[i][k]:[V.X(A.x+(B.x-A.x)*k/20),V.Y(A.y+(B.y-A.y)*k/20)];pts.push([...q,1])}});
 pts.push([ax,ay,1000]);let best=1e9;
 // where every side hides a node, it may hang a little over the results instead
 for(const over of [0,48])if(best>2)for(const [u,v] of [[ax-w/2,ay+G],[ax-w/2,ay-G-h],[ax+G,ay-h/2],[ax-G-w,ay-h/2]]){const X=cl(u,W-w),Y=cl(v,H-h+over),s=pts.reduce((s,q)=>s+(q[0]>X-6&&q[0]<X+w+6&&q[1]>Y-6&&q[1]<Y+h+6?q[2]:0),0);if(s<best){best=s;x=X;y=Y}}
 quick.style.left=x+'px';quick.style.top=y+'px';
}
quick.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b||!sel)return;const m=md();
 if(b.dataset.sup){push();selIds().forEach(i=>{const p=m.nodes[i];if(p&&p.can)p.sup=b.dataset.sup});sel=null;changed();backToItem();return}
 if(b.dataset.step){stepSel(+b.dataset.step);
  // at the end of the range the button switches off, so the focus moves to the other one
  const f=quick.querySelector(`[data-step="${b.dataset.step}"]:not(:disabled)`)||quick.querySelector('[data-step]:not(:disabled)');if(f)f.focus({preventScroll:true});return}
 if(b.dataset.every!==undefined){sel={t:sel.t,i:sel.i,p:null,many:allIds(sel.t),all:1};renderPop();draw();const f=quick.querySelector('[aria-pressed=true],[data-step]:not(:disabled)')||quick.querySelector('button');if(f)f.focus({preventScroll:true});return}
 full=true;renderPop();draw();
 const f=b.dataset.load!==undefined?pop.querySelector('.ld [data-dir]'):pop.querySelector('.opts [aria-pressed=true]')||pop.querySelector('.opts button,button');
 if(f){f.focus({preventScroll:true});f.scrollIntoView({block:b.dataset.load!==undefined?'center':'nearest'})}
});
quick.addEventListener('animationend',()=>placeFly());
// after a choice made from the keyboard, back to the node or member it was for
function backToItem(){if(returnFocus){const f=svg.querySelector(returnFocus);if(f)f.focus();returnFocus=null}}
// the deck under the drawing holds the editor or, when asked, the explanation; the drawing re-fits above it
function renderDeck(){const ed=!!pop.innerHTML;$('res').hidden=ed||!whyOpen;$('deck').hidden=!ed&&!whyOpen;$('whyB').setAttribute('aria-expanded',!ed&&whyOpen)}

// events
let drag=false,skipClick=false;
// nearest point (0..1) along member i to a screen point, using the shape as last drawn
function projP(i,px,py){const P=lastPts[i];if(!P)return null;let bd=1e9,bp=null;
 for(let j=0;j<P.length-1;j++){const[x0,y0]=P[j],[x1,y1]=P[j+1],dx=x1-x0,dy=y1-y0,l2=dx*dx+dy*dy||1,u=Math.max(0,Math.min(1,((px-x0)*dx+(py-y0)*dy)/l2)),d=Math.hypot(x0+u*dx-px,y0+u*dy-py);if(d<bd){bd=d;bp=(j+u)/(P.length-1)}}
 return bp}
// ---------- drawing in the sandbox ----------
// gest: the press under way, a line being drawn (from) or a node being moved (n, and was: the build before it); aim: the point it would use
let gest=null,aim=null;
const TAKEN='A node or member is in the way there';
// the point a press means: a node, a spot on a member, or the nearest grid point, whichever is closest
function snap(ev){const rc=svg.getBoundingClientRect(),m=md(),px=Math.max(0,Math.min(rc.width,ev.clientX-rc.left)),py=Math.max(0,Math.min(rc.height,ev.clientY-rc.top)),far=p=>Math.hypot(V.X(p.x)-px,V.Y(p.y)-py);
 const cl=q=>Math.max(-XYMAX,Math.min(XYMAX,Math.round(q))),grid={x:cl(V.ix(px)),y:cl(V.iy(py))};
 if(gest&&gest.n!=null)return grid;
 const near=m.nodes.reduce((b,p)=>far(p)<far(b)?p:b,grid);if(near!==grid||nodeAt(m,grid.x,grid.y)>=0)return {x:near.x,y:near.y};
 let on=null,d=Math.min(16,far(grid)+.5);
 m.members.forEach((b,i)=>{const A=m.nodes[b.a],B=m.nodes[b.b],ax=V.X(A.x),ay=V.Y(A.y),dx=V.X(B.x)-ax,dy=V.Y(B.y)-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy))),e=Math.hypot(ax+t*dx-px,ay+t*dy-py);if(e<=d){d=e;on=splitPoint(m,i,t)}});
 return on||grid}
// makes the point, and the member from A if there is one; refused past the size limits
function sketch(A,P){const m=structuredClone(md()),a=A?addNode(m,A.x,A.y):-1,p=addNode(m,P.x,P.y);if(A)join(m,a,p,SANDBOX_SEC);
 if(m.nodes.length>NMAX||m.members.length>MMAX){toast(m.nodes.length>NMAX?`Up to ${NMAX} nodes`:`Up to ${MMAX} members`);return false}
 if(JSON.stringify(m)!==JSON.stringify(md())){push();models[li]=m}
 return true}
function tapPoint(P){const m=md(),A=pend!=null?m.nodes[pend]:null;
 if(A&&A.x===P.x&&A.y===P.y)pend=null;else if(sketch(A,P))pend=nodeAt(md(),P.x,P.y);
 changed(false)}
function dropGest(){if(gest&&gest.was&&gest.moved)models[li]=JSON.parse(gest.was);gest=null;aim=null}
svg.addEventListener('pointerdown',ev=>{
 if(!lv().sandbox||tool==='delete')return;
 // a second finger means a pinch, not a line
 if(gest){dropGest();changed(false);return}
 if(ev.button||!ev.isPrimary)return;
 const n=ev.target.dataset.n;
 if(tool==='draw'){svg.setPointerCapture(ev.pointerId);aim=snap(ev);gest={from:aim,x:ev.clientX,y:ev.clientY};draw()}
 else if(n!==undefined&&!multi&&!ev.shiftKey&&!ev.ctrlKey&&!ev.metaKey)gest={n:+n,x:ev.clientX,y:ev.clientY};
});
svg.addEventListener('pointermove',ev=>{
 if(!lv().sandbox||!gest&&(tool!=='draw'||ev.pointerType==='touch'))return;
 if(gest&&!ev.buttons){dropGest();return}   // the release happened outside the drawing
 if(gest&&!gest.on){if(Math.hypot(ev.clientX-gest.x,ev.clientY-gest.y)<8)return;gest.on=true;
  if(gest.n!=null){svg.setPointerCapture(ev.pointerId);cancelAnimationFrame(anim);amp=1;gest.was=JSON.stringify(md())}}
 const P=snap(ev);if(aim&&P.x===aim.x&&P.y===aim.y)return;aim=P;
 if(gest&&gest.n!=null&&moveNode(md(),gest.n,P.x,P.y)){gest.moved=true;changed(false)}else draw();
});
svg.addEventListener('pointerup',ev=>{
 if(!gest)return;const g=gest;gest=null;
 if(g.n!=null){aim=null;if(!g.on)return;skipClick=true;const now=JSON.stringify(md()),p=md().nodes[g.n],P=snap(ev);if(now!==g.was)push(li,g.was);if(p.x!==P.x||p.y!==P.y)toast(TAKEN);changed();return}
 aim=ev.pointerType==='touch'?null:aim;
 if(g.on){const P=snap(ev);pend=null;if(P.x!==g.from.x||P.y!==g.from.y)sketch(g.from,P);changed(false)}else tapPoint(g.from);
});
svg.addEventListener('pointercancel',()=>{if(gest){dropGest();changed(false)}});
svg.addEventListener('pointerleave',()=>{if(aim&&!gest){aim=null;draw()}});

svg.addEventListener('pointerdown',ev=>{
 skipClick=false;const t=ev.target;if(lv().sandbox&&tool!=='select')return;if(t.dataset.m===undefined)return;
 const i=+t.dataset.m;skipClick=true;
 if(multi||ev.shiftKey||ev.ctrlKey||ev.metaKey){pick('m',i,ev);drag=false;renderPop();draw();return}
 const rc=svg.getBoundingClientRect(),p=projP(i,ev.clientX-rc.left,ev.clientY-rc.top),same=sel&&sel.t==='m'&&sel.i===i&&!sel.many;
 sel={t:'m',i,p,many:null};drag=p!=null;
 if(same)renderProbe();else renderPop();draw();
});
addEventListener('pointermove',ev=>{if(!drag||!sel||sel.t!=='m')return;const rc=svg.getBoundingClientRect(),p=projP(sel.i,ev.clientX-rc.left,ev.clientY-rc.top);if(p!=null){sel.p=p;renderProbe();draw()}});
addEventListener('pointerup',()=>{drag=false;setTimeout(()=>{skipClick=false},0)});addEventListener('pointercancel',()=>{drag=false});
let returnFocus=null;
svg.addEventListener('keydown',ev=>{
 const t=ev.target;if(!(ev.key==='Enter'||ev.key===' ')||!t.classList||!t.classList.contains('hit'))return;
 ev.preventDefault();returnFocus=t.dataset.n!=null?`circle.hit[data-n="${t.dataset.n}"]`:`line.hit[data-m="${t.dataset.m}"]`;
 if(lv().sandbox&&tool!=='select'){const n=t.dataset.n!=null?+t.dataset.n:null,mi=n===null?+t.dataset.m:null;
  if(tool==='delete')remove(n,mi);else tapPoint(n!==null?{x:md().nodes[n].x,y:md().nodes[n].y}:splitPoint(md(),mi,.5));
  const f=svg.querySelector(tool==='draw'&&pend!=null?`circle.hit[data-n="${pend}"]`:returnFocus)||svg.querySelector('.hit');if(f)f.focus();return}
 if(t.dataset.n!=null)pick('n',+t.dataset.n,ev);else pick('m',+t.dataset.m,ev,ev.shiftKey?null:0.5);
 renderPop();draw();const box=panel()?pop:quick,f=box.querySelector('[aria-pressed=true]:not(.hg *),[data-step]:not(:disabled)')||box.querySelector('.opts button,button');if(f)f.focus();
});
function remove(n,mi){const m=md();if(n===null&&mi===null)return;push();
 if(n===null)m.members.splice(mi,1);else{m.members=m.members.filter(b=>b.a!==n&&b.b!==n).map(b=>({...b,a:b.a>n?b.a-1:b.a,b:b.b>n?b.b-1:b.b}));m.nodes.splice(n,1)}
 sel=null;changed()}
svg.addEventListener('click',ev=>{
 if(skipClick){skipClick=false;return}
 const t=ev.target,m=md(),L=lv(),n=t.dataset.n!==undefined?+t.dataset.n:null,mi=t.dataset.m!==undefined?+t.dataset.m:null;
 if(L.sandbox&&tool!=='select'){if(tool==='delete')remove(n,mi);return}
 returnFocus=null;if(n!==null)pick('n',n,ev);else if(mi!==null)pick('m',mi,ev);else if(!multi)sel=null;
 renderPop();draw();
});
function setMode(m){mode=m;store.set('mode',m);document.body.dataset.mode=m;
 $('mode').querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m));
 if(!eng()){vw.dia='';vw.rxn=false;ci=null;$('vRxn').setAttribute('aria-pressed',false);$('dia').querySelectorAll('[data-d]').forEach(x=>x.setAttribute('aria-pressed',false))}
 changed(false)}
$('mode').addEventListener('click',ev=>{const b=ev.target.closest('[data-mode]');if(b&&b.dataset.mode!==mode)setMode(b.dataset.mode)});
// sets a load by its size; the direction stays, and a load that had none points down or right
function setLoad(id,size,dir){const m=md(),it=id==='q'?m.members[sel.i]:m.nodes[sel.i],top=id==='q'?QMAX:FMAX,s=dir||Math.sign(it[id])||(id==='fy'?-1:1);
 const v=Math.min(top,Math.max(0,size))*s||0;if(v===it[id])return;push();it[id]=v;changed()}
pop.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;const m=md();
 if(b.dataset.close!==undefined){sel=null;renderPop();draw();return}
 if(b.dataset.ck!==undefined){const hd=pop.querySelector('.hd div');$('ckT').textContent=hd.querySelector('h2').textContent;$('ckS').textContent=hd.querySelector('span').textContent;$('ckB').innerHTML=ckHtml;$('ckDlg').showModal();$('ckDlg').scrollTop=0;return}
 if(!sel)return;const ids=selIds();
 const [,id,n]=/^(fx|fy|q)(-?\d+)$/.exec(b.dataset.dir||b.dataset.by||'')||[];
 if(id){const was=(id==='q'?m.members:m.nodes)[sel.i][id],how=b.dataset.dir?'dir':'by',val=b.dataset[how];
  if(how==='by')setLoad(id,Math.abs(was)+ +n);else setLoad(id,was*n>0?0:Math.abs(was)||10,+n);
  const f=pop.querySelector(`[data-${how}="${val}"]`);if(f)f.focus({preventScroll:true});return}
 if(b.dataset.sup){push();ids.forEach(i=>{const p=m.nodes[i];if(p&&supsAt(p).includes(b.dataset.sup))p.sup=b.dataset.sup});changed()}
 if(b.dataset.only){const p=m.nodes[sel.i],cur=p.only||SUPS.slice(1),s=b.dataset.only,nx=SUPS.slice(1).filter(x=>x===s?!cur.includes(x):cur.includes(x));
  if(!nx.length){toast('Leave at least one support type, or switch off "Players may place a support here"');return}push();if(nx.length===3)delete p.only;else p.only=nx;changed()}
 if(b.dataset.allow!==undefined){push();const v=!ids.every(i=>m.nodes[i].allow??m.nodes[i].sup!=='free');ids.forEach(i=>m.nodes[i].allow=v);changed()}
 if(b.dataset.opt!==undefined){push();const v=ids.every(i=>m.members[i].opt)?0:1;ids.forEach(i=>m.members[i].opt=v);changed()}
 if(b.dataset.rel!==undefined){push();const mm=m.members[sel.i],k=+b.dataset.rel;mm.rel=mm.rel?mm.rel.slice():[0,0];mm.rel[k]=mm.rel[k]?0:1;if(!mm.rel[0]&&!mm.rel[1])delete mm.rel;changed()}
 if(b.dataset.sec!==undefined){push();const v=+b.dataset.sec;ids.forEach(i=>{const mm=m.members[i];if(mm&&(v>=0||mm.opt))mm.sec=v});changed()}
});
pop.addEventListener('change',ev=>{
 const t=ev.target,m=md();if(!sel)return;const v=parseFloat(t.value);
 if(t.id==='nx'||t.id==='ny'){const p=m.nodes[sel.i],was=JSON.stringify(m),to=Number.isFinite(v)?Math.min(XYMAX,Math.max(-XYMAX,v)):p[t.id[1]];
  if(!moveNode(m,sel.i,t.id==='nx'?to:p.x,t.id==='ny'?to:p.y))toast(TAKEN);else if(was!==JSON.stringify(m)){push(li,was);changed();return}
  renderPop();return}
 // a minus sign typed in front still turns the load around
 const now=(t.id==='q'?m.members:m.nodes)[sel.i][t.id];setLoad(t.id,t.id==='q'?v||0:Math.abs(v||0),v<0&&t.id!=='q'?-(Math.sign(now)||(t.id==='fy'?-1:1)):0);renderPop();
});
$('ideaB').addEventListener('click',()=>{const o=$('ideaB').getAttribute('aria-expanded')!=='true';$('ideaB').setAttribute('aria-expanded',o);$('lvConcept').hidden=!o});
$('levels').addEventListener('click',ev=>{const b=ev.target.closest('[data-l]');if(b)goLevel(+b.dataset.l)});
const dlg=$('lvDlg'),more=$('moreP');
$('lvBtn').addEventListener('click',()=>{renderNav();dlg.showModal();const c=dlg.querySelector('[aria-current=true]');if(c)c.focus()});
$('lvX').addEventListener('click',()=>dlg.close());
// a click on the backdrop closes the list
dlg.addEventListener('click',ev=>{if(ev.target===dlg)dlg.close()});
dlg.addEventListener('close',()=>$('lvBtn').focus());
$('moreB').addEventListener('click',()=>more.togglePopover());
more.addEventListener('toggle',ev=>$('moreB').setAttribute('aria-expanded',ev.newState==='open'));
// the menu closes after a choice, except delete, which asks for a second tap
more.addEventListener('click',ev=>{const b=ev.target.closest('.grp button');if(b&&b.id!=='delLvl')more.hidePopover()});
$('whyB').addEventListener('click',()=>{whyOpen=!whyOpen;if(whyOpen){sel=null;pend=null}renderPop();draw()});
$('resX').addEventListener('click',()=>{whyOpen=false;renderDeck();$('whyB').focus()});
$('selP').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if($('selP').matches(':popover-open'))$('selP').hidePopover();if(!b.dataset.all)return;
 const t=b.dataset.all,ids=allIds(t);sel={t,i:ids[ids.length-1],p:null,many:ids,all:1};pend=null;renderPop();draw()});
$('selB').addEventListener('click',()=>{const r=$('selB').getBoundingClientRect(),s=$('selP').style;s.setProperty('--mx',Math.max(8,Math.min(r.left,innerWidth-222))+'px');s.setProperty('--my',r.bottom+6+'px')});
$('vMulti').addEventListener('click',()=>{multi=!multi;renderTools();toast(multi?'Tap members or nodes to add them':'Single selection')});
$('hNext').addEventListener('click',()=>goLevel(li+1));
// text opened by an arrow scrolls into view instead of opening past the edge
document.querySelectorAll('.foot').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)d.scrollIntoView({block:'nearest',behavior:reduce.matches?'auto':'smooth'})}));
$('ckX').addEventListener('click',()=>$('ckDlg').close());
$('ckDlg').addEventListener('click',ev=>{if(ev.target===$('ckDlg'))$('ckDlg').close()});
$('coach').addEventListener('click',ev=>{const b=ev.target.closest('[data-fly]');if(!b)return;const f=b.dataset.fly;
 if(f==='skip'||f==='next'&&look===LOOK.length-1){tour=f==='skip'?'skip':'done';store.set('tour',tour)}else look+=f==='next'?1:-1;
 renderCoach();draw();const n=$('coach').querySelector('[data-fly=next]');if(n)n.focus()});
$('tourB').addEventListener('click',()=>{const i=LV.findIndex(l=>l.tut);push(i);models[i]=build(LV[i]);tour='on';look=-1;store.set('tour',tour);goLevel(i)});
$('skip').addEventListener('click',ev=>{ev.preventDefault();const f=svg.querySelector('line.hit,circle.hit');if(f)f.focus()});
$('showMe').addEventListener('click',()=>{const t=showTarget;if(!t)return;ci=t.c;res=env.cases[caseIdx()];sel={t:'m',i:t.i,p:t.p,many:null};renderCases();renderPop();draw();
 const f=svg.querySelector(`line.hit[data-m="${t.i}"]`);if(f)f.focus({preventScroll:true})});
$('tools').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.sw!==undefined){push();md().sw=md().sw?0:1;renderTools();changed();return}tool=b.dataset.tool;pend=null;aim=null;sel=null;renderPop();renderTools();draw()});
['def','rxn'].forEach(k=>{const b=$('v'+k[0].toUpperCase()+k.slice(1));b.addEventListener('click',()=>{vw[k]=!vw[k];b.setAttribute('aria-pressed',vw[k]);draw()})});
$('dia').addEventListener('click',ev=>{const b=ev.target.closest('[data-d]');if(!b)return;vw.dia=vw.dia===b.dataset.d?'':b.dataset.d;
 $('dia').querySelectorAll('[data-d]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.d===vw.dia));draw()});
// Compare lists its differences in the Why deck, so turning it on opens the deck
$('vCmp').addEventListener('click',()=>{vw.cmp=!vw.cmp;if(vw.cmp){whyOpen=true;sel=null;pend=null}renderTools();renderCmp();renderPop();draw()});
function undo(){const h=hist[li];if(!h.length){toast('Nothing to undo');return}fut[li].push(JSON.stringify(md()));models[li]=JSON.parse(h.pop());sel=null;pend=null;changed(false)}
function redo(){const f=fut[li];if(!f.length){toast('Nothing to redo');return}hist[li].push(JSON.stringify(md()));models[li]=JSON.parse(f.pop());sel=null;pend=null;changed(false)}
$('cases').addEventListener('click',ev=>{const b=ev.target.closest('[data-c]');if(!b)return;
 ci=b.dataset.c==='auto'?null:+b.dataset.c;res=env.cases[caseIdx()];renderCases();renderPop();cancelAnimationFrame(anim);amp=1;draw()});
$('undo').addEventListener('click',undo);$('redo').addEventListener('click',redo);
// the sandbox resets to an empty grid with the Draw tool in hand, since there is nothing yet to select
$('reset').addEventListener('click',()=>{const L=lv(),m=build(L);push();if(L.sandbox){m.nodes=[];m.members=[];tool='draw'}models[li]=m;sel=null;pend=null;changed();toast(`${L.sandbox?'Sandbox cleared':'Level reset'} (Undo restores it)`)});
addEventListener('keydown',e=>{
 if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable)return;
 // an open dialog has the keys: arrows scroll it and Esc closes only it
 if(document.querySelector('dialog[open]'))return;
 // mid-drag the keys wait; Esc drops the drag
 if(gest&&(gest.on||gest.from)){e.preventDefault();if(e.key==='Escape'){dropGest();changed(false)}return}
 const m=md();
 const k=e.key.toLowerCase(),r=(k==='z'&&e.shiftKey)||(k==='y'&&e.ctrlKey);// Cmd+Y stays the browser's History on Mac
 if((e.ctrlKey||e.metaKey)&&(k==='z'||r)){e.preventDefault();r?redo():undo();return}
 if(e.key==='Escape'){sel=null;pend=null;if(multi){multi=false;renderTools()}renderPop();draw();backToItem();return}
 if(sel&&sel.t==='n'&&'1234'.includes(e.key)&&e.key.length===1&&selIds().some(i=>m.nodes[i]&&m.nodes[i].can)){push();selIds().forEach(i=>{if(m.nodes[i]&&supsAt(m.nodes[i]).includes(SUPS[+e.key-1]))m.nodes[i].sup=SUPS[+e.key-1]});changed();return}
 if(sel&&sel.t==='m'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();stepSel(e.key==='ArrowUp'||e.key==='ArrowRight'?1:-1);return}
 if(lv().sandbox&&sel&&(e.key==='Delete'||e.key==='Backspace')){push();
  const ids=selIds().slice().sort((a,b)=>b-a);
  if(sel.t==='m')ids.forEach(i=>m.members.splice(i,1));
  else ids.forEach(n=>{m.members=m.members.filter(b=>b.a!==n&&b.b!==n).map(b=>({...b,a:b.a>n?b.a-1:b.a,b:b.b>n?b.b-1:b.b}));m.nodes.splice(n,1)});
  sel=null;changed()}
});

// ---------- sharing: links, export and import ----------
const b64u=bytes=>{let t='';for(let i=0;i<bytes.length;i+=0x8000)t+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));return btoa(t).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function pack(o){const t=JSON.stringify(o);
 if(typeof CompressionStream==='function'){try{const z=new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'));return 'z'+b64u(new Uint8Array(await new Response(z).arrayBuffer()))}catch(e){}}
 return 'j'+b64u(new TextEncoder().encode(t))}
async function unpack(t){const bytes=unb64u(t.slice(1));
 if(t[0]==='z'){const z=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return JSON.parse(await new Response(z).text())}
 return JSON.parse(new TextDecoder().decode(bytes))}
const levelData=L=>{const o={name:L.name,brief:L.brief,concept:L.concept,limit:L.limit,stars:L.stars,nodes:L.nodes,members:L.members};if(L.sw)o.sw=1;if(L.cases)o.cases=L.cases;if(L.ref)o.ref=L.ref;return o};
function payload(){const L=lv(),m=md();
 if(L.sandbox)return {type:'beamlab-model',model:{sw:m.sw||0,nodes:m.nodes.map(({x,y,sup,fx,fy,allow})=>({x,y,sup,fx,fy,...(allow!=null?{allow}:{})})),members:m.members.map(({a,b,q,opt,sec,rel})=>({a,b,q,opt,sec,...(rel?{rel}:{})}))}};
 if(L.custom)return {type:'beamlab-level',level:levelData(L),design:designOf(m)};
 return {type:'beamlab-design',level:L.id,v:L.v,design:designOf(m)}}
const what=d=>d.type==='beamlab-model'?'your sandbox build':d.type==='beamlab-level'?`your level “${d.level.name}” with your current design`:`your design for “${lv().name}”`;
// open anything shared (link or JSON); throws a readable error if it can't
function openShared(d){
 if(!d||typeof d!=='object')throw new Error('this is not Least Steel data');
 if(d.type==='beamlab-design'){const i=LV.findIndex(l=>l.id===d.level&&!l.custom&&!l.sandbox);if(i<0)throw new Error('it is for a level this version of the game does not have');
  const m=applyDesign(LV[i],d.design);push(i);models[i]=m;goLevel(i);
  toast(d.v===LV[i].v?`Opened a shared design for ${LV[i].name}`:`Opened a design made for an older version of ${LV[i].name}`);return}
 if(d.type==='beamlab-model'){const m=cleanModel(d.model);push(SBX);models[SBX]=m;goLevel(SBX);toast('Opened a shared sandbox build');return}
 if(d.type==='beamlab-level'){const L=cleanLevel(d.level),i=addCustom(L);if(d.design){try{const m=applyDesign(LV[i],d.design);push(i);models[i]=m}catch(e){}}goLevel(i);toast(`Opened the level “${LV[i].name}”`);return}
 throw new Error('this is not Least Steel data')}
// set by the Claude artifact build: links and downloads don't work inside an embedded page
const EMBED=!!window.BEAMLAB_EMBED;if(EMBED)$('share').hidden=true;
const io=$('io');
function closeIO(){if(io.open)io.close();io.innerHTML=''}
async function showShare(){
 const d=payload(),url=location.href.split('#')[0]+'#share='+await pack(d),local=location.protocol==='file:';
 io.innerHTML=`<div class="ioh"><h2>Share link</h2>${XB}</div><p>Opens ${esc(what(d))}.</p>
  <div class="row"><input id="ioUrl" readonly value="${esc(url)}" aria-label="Share link"><button id="ioCopy">Copy</button></div>
  ${local?'<p class="warn">This copy of the game runs from a file on your computer, so the link only works on this computer. Once the game is online, links work for anyone.</p>':''}`;
 io.showModal();
}
function showIO(){
 const d=payload(),txt=JSON.stringify(d,null,1);
 io.innerHTML=`<div class="ioh"><h2>Export or import</h2>${XB}</div>
  <h3>Export ${esc(what(d))}</h3><textarea id="ioOut" readonly rows="5" aria-label="Exported JSON">${esc(txt)}</textarea>
  <div class="row"><button id="ioCopyJ">Copy</button>${EMBED?'':'<button id="ioDown">Download .json</button>'}</div>
  <h3>Import</h3><textarea id="ioIn" rows="4" placeholder="Paste Least Steel JSON here" aria-label="JSON to import"></textarea>
  <div class="row"><label class="file">Choose a file<input id="ioFile" type="file" accept=".json,application/json"></label><button id="ioImp">Import</button></div><p id="ioErr" class="warn" hidden></p>`;
 io.showModal();
}
function importText(t){try{openShared(JSON.parse(t));closeIO()}catch(e){const er=$('ioErr');er.textContent=`Couldn't import: ${e.message}.`;er.hidden=false}}
let making=false;
function showMaker(){
 const m=md(),allowed=m.nodes.filter(p=>p.allow??p.sup!=='free').length,opt=m.members.filter(b=>b.opt).length;
 io.innerHTML=`<div class="ioh"><h2>Make a level</h2>${XB}</div>
  <p>Players get your nodes, members, loads and hinges${m.sw?' and self-weight':''}. They choose supports at the allowed nodes and a section for every member.</p>
  <p class="sum"><b>${allowed}</b> ${allowed===1?'node allows':'nodes allow'} supports · <b>${opt}</b> optional ${opt===1?'member':'members'}</p>
  <p class="hint">Supports are allowed where you placed one, unless you change it: tap a node for <i>Players may place a support here</i>, and a member for <i>Optional for players</i>.</p>
  <label>Name<input id="mkName" maxlength="40" placeholder="e.g. Footbridge"></label>
  <label>Brief for players<textarea id="mkBrief" rows="3" maxlength="400" placeholder="What carries what, and the limit"></textarea></label>
  <label>Idea it teaches (optional)<textarea id="mkConcept" rows="2" maxlength="400"></textarea></label>
  <label>Deflection limit (mm)<input id="mkLimit" type="number" min="1" max="1000" step="1" value="20"></label>
  <div class="row"><button id="mkGo" class="pri">Create level</button></div><p id="mkMsg" class="hint" aria-live="polite"></p>`;
 io.showModal();
}
async function makeLevel(){
 if(making)return;const msg=$('mkMsg');
 let L;try{L=levelFromModel(md(),{name:$('mkName').value,brief:$('mkBrief').value,concept:$('mkConcept').value,limit:+$('mkLimit').value})}
 catch(e){msg.textContent=`Can't make a level yet: ${e.message}.`;return}
 making=true;$('mkGo').disabled=true;
 const g=searchGen(L,1500);let st;
 await new Promise(done=>{const step=()=>{const t0=performance.now();while(performance.now()-t0<30){st=g.next();if(st.done)break}
  if(st.done){done();return}msg.textContent=`Searching for the cheapest design: ${Math.round(100*st.value.t/st.value.of)}%`;setTimeout(step,0)};step()});
 making=false;
 const b=st.value;
 if(!b){$('mkGo').disabled=false;msg.textContent='No design passes, so players could not win. Raise the deflection limit, reduce the loads, or allow supports at more nodes.';return}
 L.stars=starsFor(b.cost);L.ref=b.design;
 const i=addCustom(L);closeIO();goLevel(i);
 toast(`Level created: best known cost ${b.cost}`);
}
io.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
 if(b.dataset.close!==undefined)return closeIO();
 if(b.id==='ioCopy'){const inp=$('ioUrl');navigator.clipboard.writeText(inp.value).then(()=>toast('Link copied'),()=>{inp.select();toast('Select the link and copy it')})}
 if(b.id==='ioCopyJ'){const t=$('ioOut');navigator.clipboard.writeText(t.value).then(()=>toast('Copied'),()=>{t.select();toast('Select the text and copy it')})}
 if(b.id==='ioDown'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('ioOut').value],{type:'application/json'}));a.download=`least-steel-${lv().id}.json`;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
 if(b.id==='ioImp')importText($('ioIn').value);
 if(b.id==='mkGo')makeLevel();
});
io.addEventListener('change',ev=>{if(ev.target.id==='ioFile'&&ev.target.files[0])ev.target.files[0].text().then(importText)});
$('share').addEventListener('click',showShare);
$('ioBtn').addEventListener('click',showIO);
$('makeBtn').addEventListener('click',showMaker);
$('delLvl').addEventListener('click',()=>{const L=lv();if(!L.custom)return;
 if($('delLvl').dataset.confirm!=='1'){$('delLvl').dataset.confirm='1';$('delLvl').textContent='Tap again to delete';setTimeout(()=>{$('delLvl').dataset.confirm='';$('delLvl').textContent='Delete this level'},3000);return}
 LV.splice(li,1);models.splice(li,1);hist.splice(li,1);fut.splice(li,1);store.set('custom',LV.filter(l=>l.custom));more.hidePopover();goLevel(SBX);toast(`Deleted “${L.name}”`)});
async function openHash(){const h=location.hash;if(!h.startsWith('#share='))return;
 try{openShared(await unpack(h.slice(7)))}catch(e){toast(`Couldn't open the shared link: ${e.message||'it is damaged'}`)}
 history.replaceState(null,'',location.href.split('#')[0])}
addEventListener('hashchange',openHash);
// the deck slides in, so the spotlight settles once it has stopped
$('deck').addEventListener('animationend',()=>placeFly());
const ro=new ResizeObserver(()=>requestAnimationFrame(draw));ro.observe(svg);   // a frame later: draw() may resize the svg it observes
({pass:wasPass,st:wasSt}=grade(analyse(md()),lv()));
board.init({toast,recheck:()=>changed(false)});board.show(lv());
document.body.dataset.mode=mode;$('mode').querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
tool=firstTool();renderTools();changed();openHash();
