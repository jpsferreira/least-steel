import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BEST} from '../src/best-designs.js';
import {LV,build,solve,grade,applyDesign,designOf,levelById,SECS,chi,G,at,analyse,search,starsFor,cleanLevel,cleanModel,levelFromModel,chainsOf,supsAt,searchGen,working} from '../src/core.js';

const near=(a,b,tol=1e-3)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} vs ${b}`);

test('simply supported beam, point load: PL³/48EI and PL/4',()=>{
 const m=build(levelById('span'));m.nodes[0].sup='pin';m.nodes[2].sup='roller';m.members.forEach(b=>b.sec=3);
 const r=solve(m),S=SECS[3],EI=210e6*S.I;
 near(r.dmax/1000,40*6**3/(48*EI));
 near(r.mmax,40*6/4);
 near(r.smax,40*6/4/S.W/1000);
 assert.deepEqual(r.rx.map(q=>Math.round(q.y*1000)/1000),[20,20]);
});

test('simply supported beam, distributed load + self-weight: 5qL⁴/384EI and qL²/8',()=>{
 const m=build(levelById('continuous'));m.nodes[0].sup='pin';m.nodes[4].sup='roller';m.members.forEach(b=>b.sec=6);
 const r=solve(m),EI=210e6*SECS[6].I,q=12+SECS[6].m*G/1000;
 near(r.dmax/1000,5*q*12**4/(384*EI));
 near(r.mmax,q*144/8);
 near(r.rx.reduce((t,x)=>t+x.y,0),q*12);
});

test('self-weight is off unless the level asks for it',()=>{
 const m=build(levelById('span'));m.nodes[0].sup='pin';m.nodes[2].sup='roller';m.members.forEach(b=>b.sec=3);
 near(solve(m).rx.reduce((t,x)=>t+x.y,0),40);
 m.sw=1;near(solve(m).rx.reduce((t,x)=>t+x.y,0),40+6*SECS[3].m*G/1000);
});

test('Eurocode 3 checks: cross-section and shear utilisation',()=>{
 const m=build(levelById('span'));m.nodes[0].sup='pin';m.nodes[2].sup='roller';m.members.forEach(b=>b.sec=3);
 const r=solve(m),S=SECS[3],ch=r.els[0].checks;
 near(ch.cs.u,60/(S.W*235e3));                    // M = PL/4 = 60 kNm against Mel
 near(ch.v.u,20/(S.Av*235e3/Math.sqrt(3)));        // V = 20 kN against Vpl
});

test('Eurocode 3 flexural buckling: χ from curves a (y-y) and b (z-z)',()=>{
 // hand calculation for IPE 200, L = 3 m
 const S=SECS[2],L=3,l1=Math.PI*Math.sqrt(210e6/235e3);
 const f=(lam,a)=>{const p=0.5*(1+a*(lam-0.2)+lam*lam);return Math.min(1,1/(p+Math.sqrt(p*p-lam*lam)))};
 const ly=L/Math.sqrt(S.I/S.A)/l1,lz=L/Math.sqrt(S.Iz/S.A)/l1;
 const c=chi(S,L);
 assert.equal(c.axis,'z');near(c.chi,f(lz,0.34));
 assert.ok(f(ly,0.21)>c.chi);
 near(lz,3/0.02232/93.91,5e-3);                     // iz = 2.24 cm in tables
 // strut: pinned at one end, roller at the other, pushed along its axis
 const md={sw:0,nodes:[{x:0,y:0,sup:'pin',fx:0,fy:0},{x:3,y:0,sup:'roller',fx:-100,fy:0}],members:[{a:0,b:1,q:0,sec:2}]};
 const r=solve(md);
 near(r.els[0].checks.b.u,100/(c.chi*S.A*235e3));
 assert.equal(r.gov.kind,'b');
});

test('cantilever, distributed + tip load: qL⁴/8EI + PL³/3EI',()=>{
 const m=build(levelById('balcony'));m.nodes[1].sup='fixed';m.members.forEach(b=>b.sec=4);
 const r=solve(m),EI=210e6*SECS[4].I;
 near(r.dmax/1000,(4*4**4/8+6*4**3/3)/EI,2e-3);
});

test('mechanisms are detected',()=>{
 const m=build(levelById('span'));m.nodes[0].sup='roller';m.nodes[2].sup='roller';
 assert.equal(solve(m).mech,true);
 const u=build(levelById('span'));
 assert.equal(solve(u).mech,true);
});

test('applyDesign rejects illegal designs',()=>{
 const L=levelById('span');
 assert.throws(()=>applyDesign(L,{sup:[2,0],sec:[0,0]}));
 assert.throws(()=>applyDesign(L,{sup:[2,2,1],sec:[0,0]}),/not allowed/);
 assert.throws(()=>applyDesign(L,{sup:[2,0,1],sec:[0,9]}));
 assert.throws(()=>applyDesign(L,{sup:[2,0,1],sec:[-1,0]}));
 assert.throws(()=>applyDesign(L,{sup:[2,0,1],sec:[0.5,0]}));
 assert.throws(()=>applyDesign(levelById('sandbox'),{sup:[],sec:[]}));
 const md=applyDesign(L,{sup:[2,0,1],sec:[3,3]});
 assert.deepEqual(designOf(md),{sup:[2,0,1],sec:[3,3]});
});

// Cheapest designs found by tools/tune.mjs (src/best-designs.js); each level must be solvable for three stars.

for(const L of LV.filter(l=>!l.sandbox))test(`${L.id}: three stars are reachable`,()=>{
 assert.ok(BEST[L.id],'add a design for this level: npm run tune -- --write');
 const r=analyse(applyDesign(L,BEST[L.id])),g=grade(r,L);
 assert.equal(g.pass,true);assert.equal(g.st,3,`cost ${r.cost} vs ${L.stars[0]}`);
});

test('every level id is unique, versioned and in a chapter',()=>{
 assert.equal(new Set(LV.map(l=>l.id)).size,LV.length);
 LV.forEach(l=>{assert.ok(Number.isInteger(l.v));assert.ok(l.ch,l.id+' has no chapter')});
});

test('at() matches the sampled points and reaches the ends exactly',()=>{
 const m=build(levelById('span'));m.nodes[0].sup='pin';m.nodes[2].sup='roller';m.members.forEach(b=>b.sec=3);
 const r=solve(m),el=r.els[0];
 el.pts.forEach(p=>{const q=at(el,p.t);near(q.M,p.M);near(q.V,p.V);near(q.N,p.N)});
 near(at(el,0).M,0);near(at(el,1).M,60);near(at(el,0.5).M,30);near(at(el,0.3).V,20);
});

// --- hinges, settlement, load cases ---
const beam=(L,sec,sups,extra={})=>({sw:0,nodes:[{x:0,y:0,sup:sups[0],fx:0,fy:0},{x:L,y:0,sup:sups[1],fx:0,fy:0}],members:[{a:0,b:1,q:0,sec,...extra}]});

test('hinge at one end of a fixed-fixed beam = propped cantilever: 3qL/8 and qL²/8',()=>{
 const md=beam(6,3,['fixed','fixed'],{q:10,rel:[0,1]}),r=solve(md),q=10,L=6;
 near(r.rx[1].y,3*q*L/8);near(r.rx[0].y,5*q*L/8);
 near(Math.abs(r.rx[0].m),q*L*L/8);
 near(r.els[0].pts[20].M,0,1e-6);                 // no moment at the hinge
 near(at(r.els[0],0).M,-q*L*L/8);                 // hogging at the fixed end
});

test('two-bar truss with hinged ends: axial forces only',()=>{
 const md={sw:0,nodes:[{x:0,y:0,sup:'pin',fx:0,fy:0},{x:4,y:0,sup:'pin',fx:0,fy:0},{x:2,y:2,sup:'free',fx:0,fy:-10}],
  members:[{a:0,b:2,q:0,sec:2,rel:[1,1]},{a:1,b:2,q:0,sec:2,rel:[1,1]}]};
 const r=solve(md);assert.ok(!r.mech);
 r.els.forEach(el=>{near(el.pts[10].N,-10/(2*Math.sin(Math.PI/4)));el.pts.forEach(p=>near(p.M,0,1e-6))});
});

test('too many hinges is a mechanism',()=>{
 const md=beam(6,3,['pin','roller'],{rel:[1,1]});md.nodes.splice(1,0,{x:3,y:0,sup:'free',fx:0,fy:-10});
 md.members=[{a:0,b:1,q:0,sec:3,rel:[0,1]},{a:1,b:2,q:0,sec:3}];
 assert.equal(solve(md).mech,true);
});

test('settlement of a propped cantilever: R = 3EIδ/L³, M = 3EIδ/L²',()=>{
 const md=beam(5,2,['fixed','roller']),d=0.01,L=5,EI=210e6*SECS[2].I;
 md.nodes[1].sd=[0,-d];
 const r=solve(md);
 near(Math.abs(r.rx[1].y),3*EI*d/L**3);near(Math.abs(r.rx[0].m),3*EI*d/L**2);
 near(r.D[4],-d);                                  // the support really moved
 md.nodes[1].sup='free';md.nodes[0].sup='fixed';   // settlement of a free node is ignored
 near(solve(md).dmax,0,1e-9);
});

test('load cases: the envelope takes the worst case; def:0 cases skip deflection',()=>{
 const md=beam(6,3,['pin','roller'],{q:5});
 md.cases=[{name:'A'},{name:'B',q:{0:5}},{name:'C',q:{0:20},def:0}];
 const e=analyse(md);
 assert.equal(e.cases.length,3);
 near(e.dmax,e.cases[1].dmax);assert.equal(e.dcase,1);     // C is heavier but not checked for deflection
 assert.equal(e.ucase,2);near(e.umax,e.cases[2].umax);
 near(e.um[0],e.cases[2].els[0].umax);
});

// --- sharing, importing and the level maker ---
test('search finds the cheapest simple-span design from scratch',()=>{
 const b=search(levelById('span'),600);assert.equal(b.cost,473);assert.deepEqual(b.design.sup,[1,0,2]);assert.deepEqual(starsFor(473),[500,640]);
});

test('cleanLevel strips markup and rejects broken input',()=>{
 const ok={name:'<img src=x onerror=alert(1)>Bridge',brief:'"hi" & <b>bye</b>',limit:20,stars:[300,400],
  nodes:[[0,0,1],[4,0,1,0,-10]],members:[[0,1,5]]};
 const L=cleanLevel(ok);
 assert.equal(L.name,'img src=x onerror=alert(1)Bridge');assert.ok(!/[<>&"']/.test(L.name+L.brief));
 assert.equal(L.ch,'Custom');assert.ok(L.custom);assert.match(L.id,/^c-/);
 assert.equal(cleanLevel(ok).id,L.id,'same level, same id');
 assert.throws(()=>cleanLevel({...ok,members:[[0,5]]}),/member end/);
 assert.throws(()=>cleanLevel({...ok,members:[[0,0]]}),/two different/);
 assert.throws(()=>cleanLevel({...ok,limit:-1}),/deflection limit/);
 assert.throws(()=>cleanLevel({...ok,nodes:[[0,0,0],[4,0,0]]}),/allow a support/);
 assert.throws(()=>cleanLevel({...ok,name:'<>'}),/name/);
 assert.throws(()=>cleanLevel({...ok,nodes:[[0,'x',1],[4,0,1]]}),/y must/);
 const bad=cleanLevel({...ok,cases:[{name:'<script>',f:{1:[0,-5]}}]});assert.equal(bad.cases[0].name,'script');
 assert.throws(()=>cleanLevel({...ok,cases:[{name:'a',f:{7:[0,1]}}]}),/case index/);
});

test('cleanModel keeps a valid sandbox build and refuses nonsense',()=>{
 const m=cleanModel({sw:1,nodes:[{x:0,y:0,sup:'pin'},{x:3,y:0,sup:'weird',fy:-20}],members:[{a:0,b:1,sec:9,q:2,rel:[0,1]}]});
 assert.equal(m.nodes[1].sup,'free');assert.equal(m.members[0].sec,2);assert.deepEqual(m.members[0].rel,[0,1]);assert.equal(m.sw,1);
 assert.throws(()=>cleanModel({nodes:Array.from({length:61},(_,i)=>({x:i%10,y:Math.floor(i/10)})),members:[]}),/at most 60 nodes/);
 assert.throws(()=>cleanModel({nodes:[{x:0,y:0},{x:500,y:0}],members:[]}),/x must/);
 assert.throws(()=>cleanModel({nodes:'x',members:[]}));
});

test('levelFromModel: supports allowed where the builder put them, optional members start unbuilt',()=>{
 const md=cleanModel({nodes:[{x:0,y:0,sup:'pin'},{x:3,y:0,fy:-20},{x:6,y:0,sup:'roller'},{x:3,y:2,allow:true}],
  members:[{a:0,b:1},{a:1,b:2},{a:0,b:3,opt:1},{a:3,b:2,opt:1}]});
 const L=levelFromModel(md,{name:'Test',limit:20});
 assert.deepEqual(L.nodes.map(n=>n[2]),[1,0,1,1]);
 const b=build(L);assert.deepEqual(b.members.map(m=>m.sec),[0,0,-1,-1]);
 const best=search(L,300);assert.ok(best&&best.cost>0);
 assert.equal(grade(analyse(applyDesign(L,best.design)),{...L,stars:starsFor(best.cost)}).st,3);
});

test('an unloaded stable structure still has a governing check (the sandbox crashed on gov=null)',()=>{
 const md=cleanModel({nodes:[{x:0,y:0,sup:'pin'},{x:4,y:0,sup:'roller'}],members:[{a:0,b:1}]});
 const r=analyse(md);
 assert.ok(r.gov&&r.gov.el,'gov must name a member');
 assert.equal(r.umax,0);
 assert.ok(grade(r,{limit:20,sandbox:1}).pass);
});

test('a mechanism no support choice can fix has no passing design, so Make a level refuses it',()=>{
 const md=cleanModel({nodes:[{x:0,y:0,sup:'fixed'},{x:3,y:0,fy:-20},{x:6,y:0}],members:[{a:0,b:1,rel:[0,1]},{a:1,b:2}]});
 assert.equal(search(levelFromModel(md,{name:'Hinged cantilever',limit:20}),300),null);
});

test('cleanModel accepts every state the sandbox tools reach, so a reload never discards a build',()=>{
 for(const o of [{nodes:[{x:0,y:0},{x:3,y:0}],members:[]},{nodes:[{x:0,y:0}],members:[]},{nodes:[],members:[]}])
  assert.doesNotThrow(()=>cleanModel(o),JSON.stringify(o));
 const empty=cleanModel({nodes:[],members:[]});assert.ok(analyse(empty).empty);
 assert.throws(()=>levelFromModel(cleanModel({nodes:[{x:0,y:0}],members:[]}),{name:'Too small',limit:20}),/2 to 60 nodes/);
});

// --- physical elements (chains), vertical deflection and column storey drift ---
const built=(id,sup={},sec=3)=>{const m=build(levelById(id));Object.entries(sup).forEach(([i,v])=>m.nodes[i].sup=v);m.members.forEach(b=>{if(b.sec<0||!b.opt)b.sec=sec});return m};
const lens=c=>c.chains.map(k=>+k.L.toFixed(3)).sort((x,y)=>x-y);

test('chains: collinear members through a free node form one element; supports and angled joints end it',()=>{
 assert.deepEqual(lens(chainsOf(built('span',{0:'pin',2:'roller'}))),[6]);            // split at the load point, one 6 m beam
 assert.deepEqual(lens(chainsOf(built('span',{0:'pin',1:'roller',2:'roller'}))),[3,3]); // a support restrains the middle
 assert.deepEqual(lens(chainsOf(built('portal',{0:'pin',3:'pin'}))),[4,4,6]);          // frame corners are angled joints
 assert.deepEqual(lens(chainsOf(built('warren',{0:'pin',4:'roller'}))).every(L=>L<=2.5),true); // panel points restrain the chords
 const st=chainsOf(built('storey',{0:'fixed',3:'fixed'}));
 assert.deepEqual(st.chains.filter(c=>c.col).map(c=>+c.L.toFixed(2)).sort(),[3.5,3.5,3.5,3.5]); // a column per storey, upper ones stand on lower ones
});

test('chains: truss verticals are not columns, so trusses get no sway check',()=>{
 const md=built('bridge',{0:'pin',4:'roller'});
 assert.equal(chainsOf(md).chains.filter(c=>c.col).length,0);
 assert.equal(solve(md).sway,null);
});

test('deflection is vertical only; a cantilever column is judged by storey drift h/300',()=>{
 const P=10,h=4,S=SECS[2],EI=210e6*S.I;
 const md={sw:0,nodes:[{x:0,y:0,sup:'fixed',fx:0,fy:0},{x:0,y:h,sup:'free',fx:P,fy:0}],members:[{a:0,b:1,q:0,sec:2}]};
 const r=solve(md),d=P*h**3/(3*EI);
 near(r.dmax,0,1e-6);                                   // no vertical deflection to speak of
 near(r.sway.d/1000,d);near(r.sway.lim,h/300*1000);near(r.sway.u,d/(h/300));
 assert.ok(r.sway.u>1);                                 // 10 kN on an IPE 200 cantilever sways too much
 assert.equal(grade(r,{limit:20,stars:[1,1]}).pass,false);
 md.nodes[1].fx=1;assert.ok(grade(solve(md),{limit:20,stars:[1,1]}).pass);
});

test('the envelope carries the worst storey drift over load cases, skipping strength-only cases',()=>{
 const md={sw:0,nodes:[{x:0,y:0,sup:'fixed',fx:0,fy:0},{x:0,y:4,sup:'free',fx:0,fy:0}],members:[{a:0,b:1,q:0,sec:2}],
  cases:[{name:'Small',f:{1:[1,0]}},{name:'Big',f:{1:[3,0]}},{name:'Huge',f:{1:[50,0]},def:0}]};
 const e=analyse(md);
 assert.ok(e.sway,'analyse must report drift');assert.equal(e.scase,1);near(e.sway.u,e.cases[1].sway.u);
});

// --- lateral-torsional buckling and buckling lengths over chains ---
const ltb=(S,L,C1)=>{const E=210e6,G=81e6,Mcr=C1*Math.PI**2*E*S.Iz/L**2*Math.sqrt(S.Iw/S.Iz+L**2*G*S.It/(Math.PI**2*E*S.Iz));
 const lam=Math.sqrt(S.W*235e3/Mcr),a=S.h/S.b>2?0.49:0.34,phi=0.5*(1+a*(lam-0.4)+0.75*lam*lam);
 return {Mcr,lam,chi:lam<=0.4?1:Math.min(1,1/lam**2,1/(phi+Math.sqrt(phi*phi-0.75*lam*lam)))}};

test('LTB, EN 1993-1-1 6.3.2.3: simply supported 6 m beam, central point load, both halves checked over the full span',()=>{
 const m=built('span',{0:'pin',2:'roller'}),r=solve(m),S=SECS[3],C1=12.5/(2.5+3*0.5+4+3*0.5);  // triangle: MA=MC=Mmax/2, MB=Mmax
 const h=ltb(S,6,C1),b=r.els[0].checks.b;
 near(b.C1,C1);near(b.Mcr,h.Mcr);near(b.chiLT,h.chi);assert.ok(h.chi<1);
 near(b.u,60/(h.chi*S.W*235e3));near(r.els[1].checks.b.u,b.u);       // M = PL/4 = 60 kNm, no axial force
 assert.equal(r.gov.kind,'b');
});

test('flexural buckling length is the chain length: a strut split into two members buckles over 6 m',()=>{
 const S=SECS[2],md={sw:0,nodes:[{x:0,y:0,sup:'pin',fx:0,fy:0},{x:3,y:0,sup:'free',fx:0,fy:0},{x:6,y:0,sup:'roller',fx:-100,fy:0}],
  members:[{a:0,b:1,q:0,sec:2},{a:1,b:2,q:0,sec:2}]};
 const r=solve(md);
 r.els.forEach(el=>near(el.checks.b.u,100/(chi(S,6).chi*S.A*235e3)));
});

// --- load factors and second-order (P-Δ) analysis ---
const column=(P,H,sec=2,h=4)=>({sw:0,nodes:[{x:0,y:0,sup:'fixed',fx:0,fy:0},{x:0,y:h,sup:'free',fx:H,fy:-P}],members:[{a:0,b:1,q:0,sec}]});

test('second order: cantilever column under P and H matches the exact beam-column solution',()=>{
 const P=200,H=5,L=4,EI=210e6*SECS[2].I,k=Math.sqrt(P/EI);
 const r=solve(column(P,H),{second:true}),el=r.els[0];
 near(r.sway.d/1000,H/P*(Math.tan(k*L)/k-L),1e-2);                // tip drift, amplified about 1.46× over first order
 near(Math.abs(at(el,0).M),H*Math.tan(k*L)/k,1e-2);                 // base moment
 near(Math.abs(at(el,0.5).M),H*Math.sin(k*L/2)/(k*Math.cos(k*L)),1e-2); // P-δ inside the member
 near(solve(column(P,H)).sway.d/1000,H*L**3/(3*EI));               // first order is unchanged by default
});

test('second order: past the critical load the structure is unstable, not just very bendy',()=>{
 const Pcr=Math.PI**2*210e6*SECS[2].I/(4*16);
 assert.ok(!solve(column(0.9*Pcr,1),{second:true}).unstable);
 const r=solve(column(1.1*Pcr,1),{second:true});
 assert.equal(r.unstable,true);assert.equal(grade(r,{limit:20,stars:[1,1]}).pass,false);
 assert.ok(!solve(column(1.1*Pcr,1)).unstable);                    // first order never notices
});

test('load factors: ULS 1.35 self-weight + 1.5 other loads',()=>{
 const m=built('span',{0:'pin',2:'roller'});m.sw=1;
 const r=solve(m,{gG:1.35,gQ:1.5}),w=SECS[3].m*G/1000;
 near(r.rx.reduce((t,x)=>t+x.y,0),1.5*40+1.35*w*6);
});

test('analyse: deflection at SLS (unfactored), strength at ULS (factored)',()=>{
 const m=built('span',{0:'pin',2:'roller'}),e=analyse(m),f=solve(m);
 near(e.dmax,f.dmax);                                                 // no axial force, so second order changes nothing
 near(e.umax,1.5*f.umax);
 near(e.cases[0].els[0].pts[10].gy,f.els[0].pts[10].gy);            // the drawn shape is the SLS one
 near(e.cases[0].els[0].pts[10].M,1.5*f.els[0].pts[10].M);           // the diagrams are ULS
});

test('a chain ending at a free tip is a cantilever: LTB with C1 = 1 over 1.0L (fork root) or 0.8L (built-in root), struts over 2L',()=>{
 const m=built('balcony',{1:'fixed'}),ch=chainsOf(m),c=ch.chains[ch.of[2]];
 assert.ok(c);assert.equal(c.tip,3);near(c.L,4);
 const r=solve(m),b=r.els[2].checks.b,S=SECS[3];
 near(b.C1,1);near(b.Mcr,ltb(S,0.8*4,1).Mcr);
 m.nodes[1].sup='pin';m.nodes[0].sup='pin';                          // fork at the root instead of built-in
 near(solve(m).els[2].checks.b.Mcr,ltb(S,4,1).Mcr);
 const col={sw:0,nodes:[{x:0,y:0,sup:'fixed',fx:0,fy:0},{x:0,y:4,sup:'free',fx:0,fy:-100}],members:[{a:0,b:1,q:0,sec:2}]};
 near(solve(col).els[0].checks.b.u,100/(chi(SECS[2],8).chi*SECS[2].A*235e3));  // flagpole: Lcr = 2h
});

// --- allowed support types per node ---
test('a level can limit the support types at a node; applyDesign, the search and imports respect it',()=>{
 const L=levelById('span');
 assert.deepEqual(supsAt(build(L).nodes[0]),['free','roller','pin']);
 assert.deepEqual(supsAt(build(L).nodes[1]),['free']);
 assert.throws(()=>applyDesign(L,{sup:[3,0,1],sec:[3,3]}),/not allowed/);  // fixed is not on offer
 applyDesign(L,{sup:[2,0,1],sec:[3,3]});
 const b=search(L,300);assert.ok(b.design.sup.every(s=>s<=2),'the search stays within the allowed types');
 const C=cleanLevel({name:'Only pins',limit:20,stars:[1,1],nodes:[[0,0,['pin','bogus']],[4,0,1,0,-10]],members:[[0,1]]});
 assert.deepEqual(C.nodes[0][2],['pin']);assert.equal(C.nodes[1][2],1);
 const md=cleanModel({nodes:[{x:0,y:0,sup:'pin',only:['pin','roller','nope']},{x:4,y:0,fy:-10,allow:true}],members:[{a:0,b:1}]});
 assert.deepEqual(md.nodes[0].only,['roller','pin']);                  // canonical order: roller, pin, fixed
 assert.deepEqual(levelFromModel(md,{name:'T',limit:20}).nodes.map(n=>n[2]),[['roller','pin'],1]);
});

// --- what the UI needs from a design analysis ---
test('the drawing scale uses the total SLS movement, so a frame that only sways is still drawn',()=>{
 const md={sw:0,nodes:[{x:0,y:0,sup:'fixed',fx:0,fy:0},{x:0,y:4,sup:'free',fx:10,fy:0}],members:[{a:0,b:1,q:0,sec:2}]};
 const c=analyse(md).cases[0];
 near(c.dmax,0,1e-6);near(c.tmax,c.sway.d,1e-3);
});

test('an unstable load case is named, so the UI can show it',()=>{
 const L=levelById('wind'),e=analyse(applyDesign(L,{sup:[0,0,0,3],sec:[1,0,5]}));
 assert.equal(e.unstable,true);assert.equal(e.icase,e.cases.findIndex(r=>r.unstable));assert.ok(e.icase>=0);
});

test('a drift failure points at the column member that sways',()=>{
 const md=applyDesign(levelById('portal'),{sup:[2,0,0,2],sec:[5,6,3]}),e=analyse(md);
 assert.ok(e.sway.u>1);const m=md.members[e.sway.m];
 assert.ok(md.nodes[m.a].x===md.nodes[m.b].x,'a vertical member');
});

test('reactions are drawn at SLS so they balance the load arrows; forces stay ULS',()=>{
 const c=analyse(built('span',{0:'pin',2:'roller'},5)).cases[0];
 near(c.rx.reduce((t,x)=>t+x.y,0),40);near(c.mmax,1.5*60);
});

test('the level-maker search yields during the greedy improvement, so the page can stay responsive',()=>{
 let n=0;for(const _ of searchGen(levelById('tutorial'),3))n++;
 assert.ok(n>3,`only ${n} yields for 3 tries`);
});

// --- Show working: the numbers shown must be the numbers checked ---
test('show working for a 5 m IPE 200 under 10 kN/m: hand calculation of each step',()=>{
 const md={sw:0,nodes:[{x:0,y:0,sup:'pin',fx:0,fy:0},{x:5,y:0,sup:'roller',fx:0,fy:0}],members:[{a:0,b:1,q:10,sec:2}]};
 const w=working(analyse(md).cases[0].els[0]);
 near(w.cs.Npl,28.5e-4*235e3);near(w.cs.Mel,194e-6*235e3);near(w.cs.M,1.5*10*25/8,1e-3);   // ULS midspan moment
 near(w.v.Vpl,14.0e-4*235e3/Math.sqrt(3));near(w.v.V,1.5*10*5/2,1e-3);
 // LTB over 5 m, C1 = 1.136 from quarter-point moments (0.75, 1, 0.75 of Mmax); h/b = 2: curve b
 const lt=w.b.lt;near(lt.L,5);near(lt.C1,1.136,1e-3);near(lt.a,0.34);
 near(lt.Mcr,31.67,0.01);near(lt.lam,1.1998,1e-3);near(lt.phi,1.1758,1e-3);near(lt.chi,0.5793,1e-3);
 near(w.b.Mb,0.5793*45.59,0.01);near(w.b.u,1.775,0.002);
 assert.ok(w.notes.length>=5,'the simplifications are listed');
});

test('show working reproduces every stored check, for every member of every best design',()=>{
 let n=0;
 for(const L of LV.filter(l=>BEST[l.id])){
  const e=analyse(applyDesign(L,BEST[L.id]));
  for(const r of e.cases)for(const el of r.els){
   const w=working(el),c=el.checks;n++;
   near(w.cs.u,c.cs.u,1e-9);near(w.v.u,c.v.u,1e-9);near(w.b?w.b.u:0,c.b.u,1e-9);
   if(w.b){const g=w.b[w.b.axis];near(g.chi,c.b.chi,1e-12);near(w.b.chi,Math.min(w.b.y.chi,w.b.z.chi),1e-12);
    if(g.lam>0.2)near(g.chi,Math.min(1,1/(g.phi+Math.sqrt(g.phi**2-g.lam**2))),1e-12)}
  }
 }
 assert.ok(n>100,`only ${n} members checked`);
});
