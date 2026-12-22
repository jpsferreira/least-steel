// Least Steel core: section catalogue, levels and a 2D frame solver (stiffness method).
// Shared by the browser game (src/app.js) and the scoreboard Worker (worker/src/index.js),
// so the server re-checks every submitted design with exactly the same code.
// Units: m, kN, kN/m, kNm; E in kN/m²; stresses reported in MPa.
// Once a level is online, a change to its geometry, loads, limit or stars must bump its v so old scores stay separate.
//
// Analysis (analyse): second order (geometric stiffness, iterated); deflection and column drift at SLS (unfactored),
// member checks at ULS (1.35 self-weight + 1.5 other loads). Member checks follow EN 1993-1-1 with γM0 = γM1 = 1.0:
//  cross-section  |N|/Npl + |M|/Mel ≤ 1             (elastic, at 21 points per member)
//  shear          |V| / (Av fy/√3) ≤ 1
//  buckling       Nc/(χ Npl) + Mmax/(χLT Mel) ≤ 1    (flexural χ = min of y-y curve a and z-z curve b; LTB χLT; k = 1)
// Buckling and LTB lengths run over chains of collinear members between restraints (see chainsOf).
// Not included: global sway imperfections (5.3.2), shear–moment interaction, ψ0 combinations, load height and warping fixity in Mcr.
export const E=210e6, GS=81e6, FY=235, G=9.81, GM0=1.0, GM1=1.0;   // GS: shear modulus, EN 1993-1-1 3.2.6
export const LAM1=Math.PI*Math.sqrt(E/(FY*1000));
// name, A cm², Iy cm⁴, Wel,y cm³, mass kg/m, Av,z cm², Iz cm⁴, h mm, b mm, It cm⁴, Iw cm⁶
// It, Iw: eurocodeapplied.com/design/en1993/ipe-hea-heb-hem-design-properties (ArcelorMittal's table agrees within 2.3%)
export const SECS=[['IPE 100',10.3,171,34.2,8.1,5.08,15.9,100,55,1.153,342.1],['IPE 140',16.4,541,77.3,12.9,7.64,44.9,140,73,2.401,1951],
 ['IPE 200',28.5,1943,194,22.4,14.0,142,200,100,6.846,12746],['IPE 240',39.1,3892,324,30.7,19.1,284,240,120,12.74,36680],
 ['IPE 300',53.8,8356,557,42.2,25.7,604,300,150,19.75,124260],['IPE 360',72.7,16270,904,57.1,35.1,1043,360,170,37.08,309370],
 ['IPE 400',84.5,23130,1156,66.3,42.7,1318,400,180,50.41,482890]]
 .map(([n,A,I,W,m,Av,Iz,h,b,It,Iw])=>({n,A:A*1e-4,I:I*1e-8,W:W*1e-6,m,Av:Av*1e-4,Iz:Iz*1e-8,h,b,It:It*1e-8,Iw:Iw*1e-12}));
export const CHECKS={cs:'cross-section',v:'shear',b:'buckling'};
// Eurocode 3 flexural buckling reduction factor (EN 1993-1-1, 6.3.1.2)
export function chiOf(lam,alpha){
 if(lam<=0.2)return 1;
 const phi=0.5*(1+alpha*(lam-0.2)+lam*lam);
 return Math.min(1,1/(phi+Math.sqrt(phi*phi-lam*lam)));
}
// Governing χ for a member of length L: the lower of in-plane (y-y, curve a) and out-of-plane (z-z, curve b)
export function chi(S,L){
 const ly=L/(Math.sqrt(S.I/S.A)*LAM1),lz=L/(Math.sqrt(S.Iz/S.A)*LAM1);
 const cy=chiOf(ly,0.21),cz=chiOf(lz,0.34);
 return cz<cy?{chi:cz,lam:lz,axis:'z'}:{chi:cy,lam:ly,axis:'y'};
}
// Lateral-torsional buckling, EN 1993-1-1 6.3.2.3 (rolled I-sections, curve b for h/b ≤ 2, c above): Mcr of a doubly
// symmetric section loaded at the shear centre over the unrestrained length L, C1 from the moment shape.
export function ltb(S,L,C1=1){
 const Mcr=C1*Math.PI**2*E*S.Iz/L**2*Math.sqrt(S.Iw/S.Iz+L*L*GS*S.It/(Math.PI**2*E*S.Iz));
 const lam=Math.sqrt(S.W*FY*1000/Mcr),a=S.h/S.b>2?0.49:0.34;
 if(lam<=0.4)return {chi:1,lam,Mcr,a,phi:null};
 const phi=0.5*(1+a*(lam-0.4)+0.75*lam*lam);
 return {chi:Math.min(1,1/(lam*lam),1/(phi+Math.sqrt(phi*phi-0.75*lam*lam))),lam,Mcr,a,phi};
}
// What the member checks leave out, listed with the engineer view's working
export const SIMPLIFICATIONS=[
 'Elastic section resistance with a linear N + M sum, 6.2.1(7): conservative for Class 1 and 2 sections.',
 'No shear–moment interaction (6.2.8) and no shear buckling.',
 'Buckling interaction (6.3.3) with k = 1 in place of the Annex A or B factors.',
 'Members buckle over their length between restraints; a cantilever buckles as a strut over twice its length, and twists sideways over 1.0 or 0.8 times it. The forces come from a second-order (P-Δ) analysis, but without the global sway imperfection (5.3.2) that EN 1993-1-1 pairs with that buckling length.',
 'Mcr with the load at the shear centre and no warping restraint. C1 comes from the moment shape; a cantilever takes C1 = 1.',
 'Out-of-plane restraint only at supports and at joints where members meet at an angle or three or more meet: a straight run of members through a node buckles as one length.',
 'Each load case is one leading action: no ψ0 combination factors.'];
// The engineer view's "Show working": every check rebuilt step by step from the same inputs and helpers as solve()
export function working(el){
 const {S,checks:c,pts,L,Nc,Mm}=el,fy=FY*1000,Npl=S.A*fy/GM0,Mel=S.W*fy/GM0,Vpl=S.Av*fy/Math.sqrt(3)/GM0,x=j=>j/20*L;
 const p=pts[c.cs.j],q=pts[c.v.j];
 const w={fy:FY,cs:{x:x(c.cs.j),N:p.N,M:p.M,Npl,Mel,u:Math.abs(p.N)/Npl+Math.abs(p.M)/Mel},v:{x:x(c.v.j),V:q.V,Vpl,u:Math.abs(q.V)/Vpl},b:null,notes:SIMPLIFICATIONS};
 if(c.b.u>0){const {Lcr,LcrLT,C1}=c.b;
  const ax=(I,a)=>{const lam=Lcr/(Math.sqrt(I/S.A)*LAM1);return {i:Math.sqrt(I/S.A),lam,a,phi:0.5*(1+a*(lam-0.2)+lam*lam),chi:chiOf(lam,a)}};
  const y=ax(S.I,0.21),z=ax(S.Iz,0.34),axis=z.chi<y.chi?'z':'y',chi=Math.min(y.chi,z.chi),lt={L:LcrLT,C1,...ltb(S,LcrLT,C1)};
  const Nb=chi*S.A*fy/GM1,Mb=lt.chi*S.W*fy/GM1;
  w.b={x:x(c.b.j),Nc,Mm,Lcr,y,z,axis,chi,Nb,lt,Mb,u:Nc/Nb+Mm/Mb}}
 return w;
}
// C1 from |M| at the quarter points of an unrestrained length (Kirby & Nethercot 1979, as AISC 360 Eq. F1-1), capped at 3
export const c1Of=(Mmax,MA,MB,MC)=>Mmax<1e-9?1:Math.min(3,12.5*Mmax/(2.5*Mmax+3*MA+4*MB+3*MC));
export const SUPS=['free','roller','pin','fixed'];
export const RES={free:[0,0,0],roller:[0,1,0],pin:[1,1,0],fixed:[1,1,1]};
export const SUPC={free:0,roller:50,pin:80,fixed:150};
// support types a node may take: 'free' always; a level may limit a node to some types, e.g. ['pin','roller']
export const supsAt=p=>!p.can?['free']:Array.isArray(p.can)?['free',...SUPS.filter(s=>p.can.includes(s))]:SUPS;
// allowed types from untrusted data: 1 = any, 0 = none, or a list of some of roller, pin, fixed
const canOf=v=>{if(!Array.isArray(v))return v?1:0;const o=SUPS.slice(1).filter(s=>v.includes(s));return o.length===3?1:o.length?o:0};
export const LV=[
{id:'tutorial',v:1,ch:'Beams',name:'Tutorial',tut:1,limit:20,stars:[300,380],
 brief:'Hold up the beam: sag ≤ 20 mm, and don’t overload the steel.',
 concept:'Follow the hints on the drawing. A pin stops movement in both directions; a roller only vertically, so the beam can expand freely.',
 nodes:[[0,0,1],[5,0,1]],members:[[0,1,10]]},
{id:'span',v:1,ch:'Beams',name:'Simple span',limit:24,stars:[500,640],
 brief:'Support the beam at its ends: sag ≤ 24 mm.',
 concept:'A rigid body in a plane has three degrees of freedom; supports must remove all three. Two rollers let the beam slide away.',
 nodes:[[0,0,['roller','pin']],[3,0,0,0,-40],[6,0,['roller','pin']]],members:[[0,1],[1,2]]},
{id:'balcony',v:1,ch:'Beams',name:'Balcony',limit:20,stars:[310,400],
 brief:'Hold the 4 m overhang from its 2 m back span: sag ≤ 20 mm.',
 concept:'Cantilever tip deflection grows with L⁴ for distributed load. The root carries the largest moment, the tip almost none.',
 nodes:[[-2,0,1],[0,0,1],[2,0,0],[4,0,0,0,-6]],members:[[0,1],[1,2,4],[2,3,4]]},
{id:'continuous',v:1,ch:'Beams',name:'Continuous beam',limit:12,sw:1,stars:[520,660],
 brief:'Support the 12 m beam on any grid points: sag ≤ 12 mm.',
 concept:'Intermediate supports turn one long span into short ones. The largest moment falls from qL²/8 on one 12 m span to about qL²/9, over the first inner support, on four 3 m spans: nearly 19 times smaller.',
 nodes:[[0,0,1],[3,0,1],[6,0,1],[9,0,1],[12,0,1]],members:[[0,1,12],[1,2,12],[2,3,12],[3,4,12]]},
{id:'crane',v:1,ch:'Beams',name:'Moving crane',limit:8,stars:[540,690],
 brief:'A crane wheel stands at x = 2, 4 or 6 m, or two at 2 and 6 m: sag ≤ 8 mm in every position.',
 concept:'Supports go only at x = 0, 4 and 8 m. A moving load is checked in every position it can take. Each point of the beam is governed by a different position: that is the idea behind influence lines.',
 nodes:[[0,0,1],[2,0],[4,0,1],[6,0],[8,0,1]],members:[[0,1],[1,2],[2,3],[3,4]],
 cases:[{name:'Crane at 2 m',f:{1:[0,-60]}},{name:'Crane at 4 m',f:{2:[0,-60]}},{name:'Crane at 6 m',f:{3:[0,-60]}},{name:'Two cranes',f:{1:[0,-60],3:[0,-60]}}]},
{id:'gerber',v:1,ch:'Beams',name:'Gerber beam',limit:14,stars:[460,590],
 brief:'A beam with two hinges (open circles): make it stand, sag ≤ 14 mm.',
 concept:'Each hinge releases one restraint, so the beam needs 3 + 2 = 5 support restraints to stand. Placed where a continuous beam has zero moment, hinges keep its efficiency but make it statically determinate.',
 nodes:[[0,0,1],[3,0,1],[4,0],[6,0],[7,0,1],[10,0,1]],
 members:[[0,1,10],[1,2,10,0,[0,1]],[2,3,10,0,[0,1]],[3,4,10],[4,5,10]]},
{id:'settle',v:1,ch:'Beams',name:'Settling support',limit:16,stars:[380,480],
 brief:'Two spans: sag ≤ 16 mm, and the steel must survive the middle support settling 40 mm.',
 concept:'The settlement case is checked for strength only: the settlement itself would count as sag. A statically indeterminate beam resists settlement by bending, and the stiffer the beam, the larger the forces it attracts: here a deeper section can fail where a lighter one survives. A statically determinate beam simply follows the support down.',
 nodes:[[0,0,1],[4,0,1],[8,0,1]],members:[[0,1,8],[1,2,8]],
 cases:[{name:'Loads'},{name:'Middle support settles 40 mm',s:{1:[0,-40]},def:0}]},
{id:'portal',v:1,ch:'Frames',name:'Portal frame',limit:20,stars:[700,890],
 brief:'Hold the roof and the wind from the bases: sag ≤ 20 mm, sway ≤ height/300.',
 concept:'With pinned bases the columns resist sway only through the rigid knees. Fixing the bases puts a point of contraflexure halfway up each column. Columns carry compression, so check buckling about the weak axis.',
 nodes:[[0,0,1],[0,4,0,15,0],[6,4,0],[6,0,1]],members:[[0,1],[1,2,10],[2,3]]},
{id:'wind',v:1,ch:'Frames',name:'Wind and snow',limit:20,stars:[820,1050],
 brief:'Roof weight plus snow, or wind from either side: sag ≤ 20 mm, sway ≤ height/300.',
 concept:'Real structures must survive several load cases. Each is checked separately and the worst one governs. A design tuned to wind from the left may fail with wind from the right.',
 nodes:[[0,0,1],[0,4],[6,4],[6,0,1]],members:[[0,1],[1,2,6],[2,3]],
 cases:[{name:'Snow',q:{1:8}},{name:'Wind from left',f:{1:[20,0]}},{name:'Wind from right',f:{2:[-20,0]}}]},
{id:'threehinge',v:1,ch:'Frames',name:'Three-hinged frame',limit:25,stars:[980,1250],
 brief:'A pitched frame hinged at the ridge: sag ≤ 25 mm, sway ≤ height/300.',
 concept:'8 kN/m on the rafters, and a second case with 12 kN of wind at the eaves. Two pinned bases plus the ridge hinge make three hinges: the frame is statically determinate, so settlement or temperature cause no stress. Fixing the bases makes it stiffer but indeterminate.',
 nodes:[[0,0,1],[0,4],[4,5.5],[8,4],[8,0,1]],members:[[0,1],[1,2,8,0,[0,1]],[2,3,8],[3,4]],
 cases:[{name:'Roof load'},{name:'Roof load + wind',f:{1:[12,0]}}]},
{id:'storey',v:1,ch:'Frames',name:'Two-storey frame',limit:20,stars:[1150,1470],
 brief:'Two floors in wind from either side, dashed braces optional: sag ≤ 20 mm, sway ≤ height/300 per floor.',
 concept:'Each floor is 3.5 m high, with 10 kN of wind per floor. Braces are hinged at both ends. A rigid frame resists sway by bending its columns; a braced frame by axial force in diagonals, which is far stiffer. In an X brace one diagonal is in tension and the other in compression, and the compressed one must not buckle.',
 nodes:[[0,0,1],[0,3.5],[0,7],[6,0,1],[6,3.5],[6,7]],
 members:[[0,1],[1,2],[3,4],[4,5],[1,4,10],[2,5,6],[0,4,0,1,[1,1]],[3,1,0,1,[1,1]],[1,5,0,1,[1,1]],[4,2,0,1,[1,1]]],
 cases:[{name:'Wind from left',f:{1:[10,0],2:[10,0]}},{name:'Wind from right',f:{4:[-10,0],5:[-10,0]}}]},
{id:'rooftruss',v:1,ch:'Trusses and arches',name:'Roof truss',limit:12,stars:[400,510],
 brief:'Each four-sided panel needs one of its two dashed diagonals: sag ≤ 12 mm.',
 concept:'Every member is hinged at both ends. A truss is made of triangles: a four-sided panel without a diagonal folds up. The diagonal you choose decides which members are pulled and which are pushed, the diagonal itself and the vertical beside it. Compare both options with the N diagram (Engineer view): pushed members must resist buckling.',
 nodes:[[0,0,1],[2,0],[4,0],[6,0],[8,0,1],[2,1],[4,2],[6,1]],
 members:[[0,1,0,0,[1,1]],[1,2,0,0,[1,1]],[2,3,0,0,[1,1]],[3,4,0,0,[1,1]],[0,5,0,0,[1,1]],[5,6,0,0,[1,1]],[6,7,0,0,[1,1]],[7,4,0,0,[1,1]],
  [1,5,0,0,[1,1]],[2,6,0,0,[1,1]],[3,7,0,0,[1,1]],[5,2,0,1,[1,1]],[1,6,0,1,[1,1]],[7,2,0,1,[1,1]],[3,6,0,1,[1,1]]],
 cases:[{name:'Roof load',f:{5:[0,-20],6:[0,-20],7:[0,-20]}}]},
{id:'warren',v:1,ch:'Trusses and arches',name:'Warren truss',limit:10,stars:[550,700],
 brief:'A truss hinged at every joint: sag ≤ 10 mm.',
 concept:'Diagonals alternate between tension and compression. In Engineer view, turn on the N diagram: the end diagonals carry the same force, but the compressed one must resist buckling while the tensioned one only needs enough area.',
 nodes:[[0,0,1],[2,0,0,0,-80],[4,0,0,0,-80],[6,0,0,0,-80],[8,0,1],[1,1.5],[3,1.5],[5,1.5],[7,1.5]],
 members:[[0,1,0,0,[1,1]],[1,2,0,0,[1,1]],[2,3,0,0,[1,1]],[3,4,0,0,[1,1]],[5,6,0,0,[1,1]],[6,7,0,0,[1,1]],[7,8,0,0,[1,1]],
  [0,5,0,0,[1,1]],[5,1,0,0,[1,1]],[1,6,0,0,[1,1]],[6,2,0,0,[1,1]],[2,7,0,0,[1,1]],[7,3,0,0,[1,1]],[3,8,0,0,[1,1]],[8,4,0,0,[1,1]]]},
{id:'bridge',v:1,ch:'Trusses and arches',name:'Bridge',limit:8,sw:1,stars:[500,640],
 brief:'A rail bridge, dashed diagonals optional: sag ≤ 8 mm (L/1000).',
 concept:'Give a dashed diagonal a section to build it. Without diagonals the panels resist shear by bending (a Vierendeel girder). Diagonals carry it by axial force, which is far stiffer. The top chord is squeezed, so it must not buckle; a diagonal in tension can be much lighter than one in compression.',
 nodes:[[0,0,1],[2,0,0,0,-60],[4,0,0,0,-60],[6,0,0,0,-60],[8,0,1],[2,1.5],[4,1.5],[6,1.5]],
 members:[[0,1],[1,2],[2,3],[3,4],[5,6],[6,7],[0,5],[7,4],[1,5],[2,6],[3,7],[1,6,0,1],[6,3,0,1],[5,2,0,1],[2,7,0,1]]},
{id:'arch',v:1,ch:'Trusses and arches',name:'Three-hinged arch',limit:15,stars:[560,710],
 brief:'A hinged arch, loaded fully and then on its right half: sag ≤ 15 mm.',
 concept:'A parabolic arch under uniform load is in pure compression: the M diagram (Engineer view) is zero. It pushes outwards on its supports, so both need pins; with a roller and the crown hinge it collapses. Loading half the span brings bending.',
 nodes:[[0,0,1],[2,1.6667,0,0,-20],[4,2.6667,0,0,-20],[6,3,0,0,-20],[8,2.6667,0,0,-20],[10,1.6667,0,0,-20],[12,0,1]],
 members:[[0,1],[1,2],[2,3,0,0,[0,1]],[3,4],[4,5],[5,6]],
 cases:[{name:'Full load'},{name:'Right half only',f:{1:[0,20],2:[0,20],3:[0,10]}}]},
{id:'sandbox',v:1,ch:'Free build',name:'Sandbox',limit:20,sandbox:1,
 brief:'Build anything on the 1 m grid: add nodes, join members, set supports and loads.',
 concept:'Point loads in kN (positive x right, y up). Distributed loads in kN/m act downward along the member.',
 nodes:[[2,2,1],[5,2,1,0,-20],[8,2,1]],members:[[0,1],[1,2]],sup:{0:'pin',2:'roller'}}
];
// sandbox members start as IPE 300, so the default sandbox beam passes with room to try things
export const SANDBOX_SEC=4;
export function build(L){
 return {sw:L.sw?1:0,nodes:L.nodes.map(([x,y,c,fx,fy],i)=>({x,y,can:L.sandbox?1:c||0,fx:fx||0,fy:fy||0,sup:(L.sup&&L.sup[i])||'free'})),
  members:L.members.map(([a,b,q,o,rel])=>({a,b,q:q||0,opt:o||0,sec:o?-1:(L.sandbox?SANDBOX_SEC:0),...(rel?{rel:rel.slice()}:{})})),
  ...(L.cases?{cases:L.cases}:{})};
}
// Physical elements: runs of collinear built members through nodes with no support and no other member.
// Levels split a span into members at load points, so buckling, LTB and storey drift are measured per chain.
// A column is a vertical chain standing on a support or on another column (truss verticals are not).
// A chain with a free end (no support, no other member) is a cantilever: tip is that node, root the other end.
export function chainsOf(md){
 const N=md.nodes,MS=md.members,inc=N.map(()=>[]);
 MS.forEach((m,i)=>{if(m.sec>=0){inc[m.a].push(i);inc[m.b].push(i)}});
 const other=(i,j)=>MS[i].a===j?MS[i].b:MS[i].a;
 const unit=(i,j)=>{const o=N[other(i,j)],dx=o.x-N[j].x,dy=o.y-N[j].y,L=Math.hypot(dx,dy);return [dx/L,dy/L]};
 const through=j=>{if(N[j].sup!=='free'||inc[j].length!==2)return false;const u=unit(inc[j][0],j),v=unit(inc[j][1],j);return Math.abs(u[0]*v[1]-u[1]*v[0])<1e-9&&u[0]*v[0]+u[1]*v[1]<0};
 const of=MS.map(()=>-1),chains=[];
 MS.forEach((m,i)=>{
  if(m.sec<0||of[i]>=0)return;
  let c=i,j=m.a;while(through(j)){const k=inc[j].find(x=>x!==c);if(k===i)break;c=k;j=other(c,j)}
  const k=chains.length,ms=[];let L=0,start=j;
  for(;;){ms.push({i:c,rev:MS[c].b===j});of[c]=k;L+=Math.hypot(N[MS[c].b].x-N[MS[c].a].x,N[MS[c].b].y-N[MS[c].a].y);j=other(c,j);
   if(!through(j))break;c=inc[j].find(x=>x!==c);if(of[c]>=0)break}
  const [lo,hi]=N[start].y<=N[j].y?[start,j]:[j,start],free=x=>N[x].sup==='free'&&inc[x].length===1;
  const tip=free(start)?start:free(j)?j:-1,root=tip===start?j:start;
  chains.push({ms,L,a:start,b:j,lo,hi,tip,root,vert:Math.abs(N[j].x-N[start].x)<1e-9,col:false});
 });
 for(let grew=true;grew;){grew=false;for(const c of chains)if(c.vert&&!c.col&&(N[c.lo].sup!=='free'||chains.some(d=>d.col&&d.hi===c.lo))){c.col=true;grew=true}}
 return {of,chains};
}
// One analysis of one load set. Options: gG, gQ load factors (self-weight is G, every other load Q; settlement unfactored),
// second: geometric stiffness iterated until the member axial forces converge (P-Δ and P-δ).
export function solve(md,o={}){
 const gG=o.gG??1,gQ=o.gQ??1;
 const N=md.nodes,MI=md.members.map((m,i)=>[m,i]).filter(([m])=>m.sec>=0),M=MI.map(([m])=>m),n=N.length,used=N.map(()=>0),rotK=N.map(()=>0);
 M.forEach(m=>{used[m.a]=used[m.b]=1;const r=m.rel||[0,0];if(!r[0])rotK[m.a]=1;if(!r[1])rotK[m.b]=1});
 // prescribed displacements (support settlement, m) apply only where the support restrains that direction
 const Dp=new Float64Array(3*n);N.forEach((p,i)=>{if(p.sd&&used[i]){const r=RES[p.sup];if(r[0])Dp[3*i]=p.sd[0];if(r[1])Dp[3*i+1]=p.sd[1]}});
 const map=new Array(3*n).fill(-1);let nf=0;
 N.forEach((p,i)=>{const r=used[i]?RES[p.sup].slice():[1,1,1];if(!rotK[i])r[2]=1;for(let k=0;k<3;k++)if(!r[k])map[3*i+k]=nf++});
 const P=new Float64Array(3*n);
 N.forEach((p,i)=>{if(!used[i])return;P[3*i]=gQ*p.fx;P[3*i+1]=gQ*p.fy});
 const els=MI.map(([m,mi])=>{
  const A=N[m.a],B=N[m.b],dx=B.x-A.x,dy=B.y-A.y,L=Math.hypot(dx,dy),c=dx/L,s=dy/L,S=SECS[m.sec];
  const EI=E*S.I,a=E*S.A/L,b=12*EI/L**3,d=6*EI/L**2,e=4*EI/L,f=2*EI/L;
  const k=[[a,0,0,-a,0,0],[0,b,d,0,-b,d],[0,d,e,0,-d,f],[-a,0,0,a,0,0],[0,-b,-d,0,b,-d],[0,d,f,0,-d,e]];
  const w=gQ*m.q+(md.sw?gG*S.m*G/1000:0),qx=-w*s,qy=-w*c;
  const fe=[qx*L/2,qy*L/2,qy*L*L/12,qx*L/2,qy*L/2,-qy*L*L/12];
  const T=v=>[c*v[0]+s*v[1],-s*v[0]+c*v[1],v[2],c*v[3]+s*v[4],-s*v[3]+c*v[4],v[5]];
  const Tt=v=>[c*v[0]-s*v[1],s*v[0]+c*v[1],v[2],c*v[3]-s*v[4],s*v[3]+c*v[4],v[5]];
  const dofs=[3*m.a,3*m.a+1,3*m.a+2,3*m.b,3*m.b+1,3*m.b+2];
  // hinges: condense out the released end rotations (static condensation)
  const rel=m.rel||[0,0],Rl=[];if(rel[0])Rl.push(2);if(rel[1])Rl.push(5);
  return {m,i:mi,L,c,s,S,EI,k,kt:k,fe,T,Tt,dofs,qx,qy,w,Rl};
 });
 // consistent geometric stiffness of a beam-column under axial force Nx (tension +)
 const kgOf=(L,Nx)=>{const a=Nx/L,b=1.2*a,d=a*L/10,e=2*a*L*L/15,f=-a*L*L/30;return [[0,0,0,0,0,0],[0,b,d,0,-b,d],[0,d,e,0,-d,f],[0,0,0,0,0,0],[0,-b,-d,0,b,-d],[0,d,f,0,-d,e]]};
 const assemble=Nax=>{
  const K=new Float64Array(nf*nf),F=new Float64Array(nf);
  for(let i=0;i<3*n;i++)if(map[i]>=0)F[map[i]]+=P[i];
  els.forEach((el,e)=>{
   const {k,fe,T,Tt,dofs,Rl}=el;
   if(Nax){const g=kgOf(el.L,Nax[e]);el.kt=k.map((r,i)=>r.map((v,j)=>v+g[i][j]))}else el.kt=k;
   let kc=el.kt,fc=fe;
   // hinges: condense out the released end rotations (static condensation)
   for(const r of Rl){const col=kc.map(row=>row[r]),row=kc[r].slice(),krr=kc[r][r],fr=fc[r];
    kc=kc.map((rw,i)=>rw.map((v,j)=>v-col[i]*row[j]/krr));fc=fc.map((v,i)=>v-col[i]*fr/krr)}
   for(let j=0;j<6;j++){
    const cj=map[dofs[j]],pj=Dp[dofs[j]];if(cj<0&&!pj)continue;
    const ej=[0,0,0,0,0,0];ej[j]=1;const l=T(ej);
    const col=Tt(kc.map(r=>r.reduce((t,x,i)=>t+x*l[i],0)));
    for(let i=0;i<6;i++){const ri=map[dofs[i]];if(ri<0)continue;if(cj>=0)K[ri*nf+cj]+=col[i];else F[ri]-=col[i]*pj}
   }
   const feg=Tt(fc);for(let i=0;i<6;i++){const ri=map[dofs[i]];if(ri>=0)F[ri]+=feg[i]}
  });
  return {K,F};
 };
 // elimination without pivoting: K (+ Kg) is symmetric, so a pivot ≤ tol means it is singular (a mechanism)
 // or, with geometric stiffness, no longer positive definite (past the buckling load)
 const elim=(K,F)=>{
  let mx=0;for(let i=0;i<nf;i++)mx=Math.max(mx,Math.abs(K[i*nf+i]));const tol=mx*1e-9;
  for(let c=0;c<nf;c++){const pv=K[c*nf+c];if(!(pv>tol))return null;
   for(let r=c+1;r<nf;r++){const f=K[r*nf+c]/pv;if(!f)continue;for(let j=c;j<nf;j++)K[r*nf+j]-=f*K[c*nf+j];F[r]-=f*F[c]}}
  const x=new Float64Array(nf);
  for(let r=nf-1;r>=0;r--){let t=F[r];for(let j=r+1;j<nf;j++)t-=K[r*nf+j]*x[j];x[r]=t/K[r*nf+r]}
  return x;
 };
 const disp=x=>{const D=new Float64Array(3*n);for(let i=0;i<3*n;i++)D[i]=map[i]>=0?x[map[i]]:Dp[i];return D};
 // local end displacements and end forces of a member, recovering hinge rotations from the zero-moment condition
 const local=(el,D)=>{
  const {kt:k,fe,T,dofs,Rl}=el,dl=T(dofs.map(i=>D[i]));
  if(Rl.length===1){const r=Rl[0];let t=fe[r];for(let j=0;j<6;j++)if(j!==r)t-=k[r][j]*dl[j];dl[r]=t/k[r][r]}
  else if(Rl.length===2){const b=[2,5].map(r=>{let t=fe[r];for(let j=0;j<6;j++)if(j!==2&&j!==5)t-=k[r][j]*dl[j];return t});
   const a11=k[2][2],a12=k[2][5],a21=k[5][2],a22=k[5][5],det=a11*a22-a12*a21;dl[2]=(b[0]*a22-a12*b[1])/det;dl[5]=(a11*b[1]-a21*b[0])/det}
  return {dl,f:k.map((r,i)=>r.reduce((t,v,j)=>t+v*dl[j],0)-fe[i])};
 };
 const mass=M.reduce((t,m)=>t+Math.hypot(N[m.b].x-N[m.a].x,N[m.b].y-N[m.a].y)*SECS[m.sec].m,0);
 const supc=N.reduce((t,p,i)=>t+(used[i]?SUPC[p.sup]:0),0);
 const base={mass,supc,cost:Math.round(mass+supc),els:[],used};
 if(!M.length)return {...base,empty:true};
 let Nax=null,D;
 for(let it=0;;it++){
  const {K,F}=assemble(Nax),x=elim(K,F);
  if(!x)return Nax?{...base,unstable:true}:{...base,mech:true};
  D=disp(x);if(!o.second)break;
  const Nn=els.map(el=>-local(el,D).f[0]-el.qx*el.L/2);
  if(!Nax&&Nn.every(v=>Math.abs(v)<1e-9))break;   // no axial force: the second pass would change nothing
  if(Nax&&Nn.every((v,e)=>Math.abs(v-Nax[e])<=1e-6+1e-4*Math.abs(v)))break;
  if(it>=30)return {...base,unstable:true};
  Nax=Nn;
 }
 const R=new Float64Array(3*n),fyk=FY*1000;let dmax=0,tmax=0,smax=0,mmax=0,dloc=null,sloc=null,umax=-1,gov=null;
 els.forEach(el=>{
  const {Tt,dofs,S}=el,{dl,f}=local(el,D);
  const fg=Tt(f);dofs.forEach((i,j)=>R[i]+=fg[j]);
  el.pts=[];const Npl=S.A*fyk/GM0,Mel=S.W*fyk/GM0,Vpl=S.Av*fyk/Math.sqrt(3)/GM0;
  let cs={u:0,j:0},sh={u:0,j:0},Nc=0,Mm=0,jm=10;
  el.f=f;el.dl=dl;el.n2=o.second?-f[0]:0;   // axial force for the P-δ moment in at()
  for(let i=0;i<=20;i++){
   const t=i/20,{gx,gy,M:Mx,N:Nx,V:Vx}=at(el,t);
   const sig=(Math.abs(Nx)/S.A+Math.abs(Mx)/S.W)/1000;
   el.pts.push({t,gx,gy,M:Mx,N:Nx,V:Vx});
   const uc=Math.abs(Nx)/Npl+Math.abs(Mx)/Mel,uv=Math.abs(Vx)/Vpl;
   if(uc>cs.u)cs={u:uc,j:i};if(uv>sh.u)sh={u:uv,j:i};if(-Nx>Nc)Nc=-Nx;if(Math.abs(Mx)>Mm){Mm=Math.abs(Mx);jm=i}
   const dd=Math.abs(gy);if(dd>dmax){dmax=dd;dloc={el,j:i}}tmax=Math.max(tmax,Math.hypot(gx,gy));if(sig>smax){smax=sig;sloc={el,j:i}}mmax=Math.max(mmax,Math.abs(Mx));
  }
  Object.assign(el,{cs,sh,Nc,Mm,jm});
 });
 // stability per physical element (chain): flexural buckling and LTB over the chain length, 6.3.3 interaction with k = 1
 const ch=chainsOf(md),byI=new Map(els.map(el=>[el.i,el]));
 const C1s=ch.chains.map(c=>{let off=0;const sm=[];
  for(const {i,rev} of c.ms){const el=byI.get(i);el.pts.forEach(p=>sm.push([off+(rev?1-p.t:p.t)*el.L,Math.abs(p.M)]));off+=el.L}
  sm.sort((a,b)=>a[0]-b[0]);
  const Mq=x=>{const t=x*c.L,k=sm.findIndex(p=>p[0]>=t);if(k<=0)return sm[Math.max(k,0)][1];const [s0,m0]=sm[k-1],[s1,m1]=sm[k];return s1>s0?m0+(m1-m0)*(t-s0)/(s1-s0):m1};
  return c1Of(Math.max(...sm.map(p=>p[1])),Mq(0.25),Mq(0.5),Mq(0.75))});
 els.forEach(el=>{
  // between restraints: Lcr = chain length, C1 from the moment shape (fork supports at both ends). A cantilever has no fork
  // at its tip: struts buckle over 2L; LTB takes C1 = 1 over 1.0L from a fork root, 0.8L built-in (BS 5950-1 Table 14)
  const {S,Nc,Mm,jm}=el,k=ch.of[el.i],c=ch.chains[k],cant=c.tip>=0;
  const Lcr=cant?2*c.L:c.L,LcrLT=cant?(md.nodes[c.root].sup==='fixed'?0.8:1)*c.L:c.L,C1=cant?1:C1s[k];
  let bk={u:0,j:jm,chi:1,lam:0,Nc:0,chiLT:1,Lcr,LcrLT,C1};
  if(Nc>1e-9||Mm>1e-9){const cb=chi(S,Lcr),lt=ltb(S,LcrLT,C1),Nb=cb.chi*S.A*fyk/GM1,Mb=lt.chi*S.W*fyk/GM1;
   bk={u:Nc/Nb+Mm/Mb,ua:Nc/Nb,j:jm,chi:cb.chi,lam:cb.lam,axis:cb.axis,Nc,chiLT:lt.chi,lamLT:lt.lam,Mcr:lt.Mcr,C1,Lcr,LcrLT}}
  el.checks={cs:el.cs,v:el.sh,b:bk};
  el.gov=Object.keys(el.checks).reduce((a,b)=>el.checks[b].u>el.checks[a].u?b:a,'cs');
  el.umax=el.checks[el.gov].u;
  if(el.umax>umax){umax=el.umax;gov={el,kind:el.gov,j:el.checks[el.gov].j}}
 });
 if(dmax>100)return {...base,mech:true};
 const rx=[];N.forEach((p,i)=>{if(!used[i]||p.sup==='free')return;const r=RES[p.sup];rx.push({i,x:r[0]?R[3*i]-P[3*i]:0,y:r[1]?R[3*i+1]-P[3*i+1]:0,m:r[2]?R[3*i+2]:0})});
 // storey drift of each column, EN 1990 A1.4.3: |dx top − dx bottom| ≤ h/300
 let sway=null;for(const c of ch.chains)if(c.col){const d=Math.abs(D[3*c.hi]-D[3*c.lo]),lim=c.L/300,u=d/lim;if(!sway||u>sway.u)sway={u,d:d*1000,lim:lim*1000,lo:c.lo,hi:c.hi,m:c.ms.find(x=>md.members[x.i].a===c.hi||md.members[x.i].b===c.hi).i}}
 return {...base,D,dmax:dmax*1000,tmax:tmax*1000,sway,smax,mmax,umax,gov,rx,els,dloc,sloc};
}
// Internal forces and global displacement at a point t (0..1) along a solved member, measured from node a.
// N tension positive; M sagging positive; displacements in m.
// After analyse(), forces are ULS and the displacement comes from the element's SLS twin (el.sls).
const shape=(e,t)=>{const {L,dl,qy,EI}=e,X=t*L;
 return {v:(1-3*t*t+2*t**3)*dl[1]+L*(t-2*t*t+t**3)*dl[2]+(3*t*t-2*t**3)*dl[4]+L*(t**3-t*t)*dl[5]+qy*X*X*(L-X)**2/(24*EI),u:(1-t)*dl[0]+t*dl[3]}};
export function at(el,t){
 const {L,c,s,qx,qy,f,dl}=el,X=t*L,own=shape(el,t),d=el.sls?shape(el.sls,t):own;
 return {X,gx:d.u*c-d.v*s,gy:d.u*s+d.v*c,M:-f[2]+f[1]*X+qy*X*X/2+(el.n2||0)*(own.v-dl[1]),N:-f[0]-qx*X,V:f[1]+qy*X};
}
// A load case adds to the level's own loads: f = {node: [Fx, Fy] kN}, q = {member: kN/m}, s = {node: [dx, dy] mm settlement}.
// def: 0 means the case is checked for strength only (no deflection limit), e.g. settlement.
export function withCase(md,c){
 return {...md,
  nodes:md.nodes.map((p,i)=>{const f=c.f&&c.f[i],s=c.s&&c.s[i];return f||s?{...p,fx:p.fx+(f?f[0]:0),fy:p.fy+(f?f[1]:0),sd:s?[s[0]/1000,s[1]/1000]:p.sd}:p}),
  members:md.members.map((m,i)=>c.q&&c.q[i]?{...m,q:m.q+c.q[i]}:m)};
}
// Design analysis of one load set: deflection and drift at SLS (unfactored), member checks at ULS (1.35 G + 1.5 Q),
// both second order. The drawn shape and the reactions are SLS; forces and diagrams are ULS.
export const SLS={second:true},ULS={gG:1.35,gQ:1.5,second:true};
function design(md){
 const s=solve(md,SLS);if(s.empty||s.mech||s.unstable)return s;
 const u=solve(md,ULS);if(u.unstable)return u;
 u.els.forEach((el,e)=>{const se=s.els[e];el.sls=se;el.pts.forEach((p,j)=>{p.gx=se.pts[j].gx;p.gy=se.pts[j].gy})});
 return {...u,D:s.D,dmax:s.dmax,tmax:s.tmax,sway:s.sway,rx:s.rx,dloc:s.dloc&&{el:u.els[s.els.indexOf(s.dloc.el)],j:s.dloc.j}};
}
// Solve every load case and combine them: the worst deflection, drift and utilisation govern.
export function analyse(md){
 const cs=md.cases&&md.cases.length?md.cases:[{name:'Loads'}];
 const rs=cs.map(c=>design(c.f||c.q||c.s?withCase(md,c):md));
 const r0=rs[0],env={cost:r0.cost,mass:r0.mass,supc:r0.supc,used:r0.used,cases:rs,names:cs.map(c=>c.name),dcase:0,ucase:0};
 if(rs.some(r=>r.empty))return {...env,empty:true};
 if(rs.some(r=>r.mech))return {...env,mech:true};
 if(rs.some(r=>r.unstable))return {...env,unstable:true,icase:rs.findIndex(r=>r.unstable)};
 let dmax=0,umax=-1;
 let sway=null;
 rs.forEach((r,i)=>{if(cs[i].def!==0&&r.dmax>dmax){dmax=r.dmax;env.dcase=i}if(cs[i].def!==0&&r.sway&&(!sway||r.sway.u>sway.u)){sway=r.sway;env.scase=i}if(r.umax>umax){umax=r.umax;env.ucase=i}});
 const um=md.members.map((_,i)=>Math.max(0,...rs.map(r=>{const e=r.els.find(e=>e.i===i);return e?e.umax:0})));
 return {...env,dmax,sway,umax,um,gov:rs[env.ucase].gov,smax:Math.max(...rs.map(r=>r.smax))};
}
export function grade(r,L){
 if(r.empty||r.mech||r.unstable)return {pass:false,st:0};
 const pass=r.dmax<=L.limit+1e-9&&(!r.sway||r.sway.u<=1+1e-9)&&r.umax<=1+1e-9;
 return {pass,st:!pass||L.sandbox?0:r.cost<=L.stars[0]?3:r.cost<=L.stars[1]?2:1};
}

export const levelById=id=>LV.find(l=>l.id===id);

// A design is the player's choices only: support index per node and section index per member.
export function designOf(md){return {sup:md.nodes.map(p=>SUPS.indexOf(p.sup)),sec:md.members.map(m=>m.sec)}}

// Rebuild a level with a submitted design, refusing anything the game would not allow.
export function applyDesign(L,d){
 if(!L||L.sandbox)throw new Error('unknown level');
 const md=build(L);
 if(!d||!Array.isArray(d.sup)||!Array.isArray(d.sec)||d.sup.length!==md.nodes.length||d.sec.length!==md.members.length)throw new Error('design does not match level');
 d.sup.forEach((s,i)=>{
  if(!Number.isInteger(s)||s<0||s>=SUPS.length)throw new Error('bad support');
  if(!supsAt(md.nodes[i]).includes(SUPS[s]))throw new Error('support not allowed at node '+i);
  md.nodes[i].sup=SUPS[s];
 });
 d.sec.forEach((s,i)=>{
  const lo=md.members[i].opt?-1:0;
  if(!Number.isInteger(s)||s<lo||s>=SECS.length)throw new Error('bad section');
  md.members[i].sec=s;
 });
 return md;
}

// Points for the overall table: 1000 when you match the best cost anyone has found.
export const points=(best,cost)=>Math.round(1000*best/cost);

// ---------- cheapest-design search (shared by tools/tune.mjs and the in-game level maker) ----------
export function makeRng(seed=12345){let s=seed;return ()=>(s=(s*1103515245+12345)%2147483648)/2147483648}
// a generator so the level maker can yield to the page between analyses
function* improveDesign(L,md,r,prog){
 for(let again=true;again;){
  again=false;
  for(const b of md.members)for(let s=b.opt?-1:0;s<b.sec;s++){const o=b.sec;b.sec=s;const r2=analyse(md);yield prog;if(grade(r2,L).pass&&r2.cost<r.cost){r=r2;again=true;break}b.sec=o}
  for(const p of md.nodes)if(p.can)for(const s of supsAt(p)){const o=p.sup;p.sup=s;const r2=analyse(md);yield prog;if(grade(r2,L).pass&&r2.cost<r.cost){r=r2;again=true}else p.sup=o}
 }
 return r;
}
// Generator: yields progress after every try, returns {cost, design} of the cheapest passing design (or null).
export function* searchGen(L,tries=3000,seed=12345,start=[]){
 const rnd=makeRng(seed);let best=null;
 for(let t=0;t<tries+start.length;t++){
  let md;
  if(t<start.length){try{md=applyDesign(L,start[t])}catch(e){continue}}
  else{md=build(L);md.nodes.forEach(p=>{if(p.can){const o=supsAt(p);p.sup=o[Math.floor(rnd()*o.length)]}});md.members.forEach(b=>{b.sec=b.opt&&rnd()<0.4?-1:Math.floor(rnd()*SECS.length)})}
  let r=analyse(md);
  if(grade(r,L).pass){r=yield* improveDesign(L,md,r,{t:t+1,of:tries+start.length,best});if(!best||r.cost<best.cost)best={cost:r.cost,design:designOf(md)}}
  yield {t:t+1,of:tries+start.length,best};
 }
 return best;
}
export function search(L,tries,seed,start){const g=searchGen(L,tries,seed,start);let s;while(!(s=g.next()).done);return s.value}
export const starsFor=c=>[Math.max(Math.round(c*1.06/10)*10,Math.ceil(c/10)*10),Math.round(c*1.35/10)*10];

// ---------- importing shared levels and models: never trust the input ----------
// limits shared by imported data and the sandbox tools, so anything the sandbox builds loads back
export const FMAX=1e4,QMAX=1000,NMAX=60,MMAX=120,XYMAX=100;
const num=(v,lo,hi,what)=>{v=Number(v);if(!Number.isFinite(v)||v<lo||v>hi)throw new Error(`${what} must be a number from ${lo} to ${hi}`);return v};
const int=(v,lo,hi,what)=>{v=num(v,lo,hi,what);if(!Number.isInteger(v))throw new Error(`${what} must be a whole number`);return v};
export const cleanText=(v,n)=>String(v??'').replace(/[<>&"'`\\]/g,'').replace(/\s+/g,' ').trim().slice(0,n);
const relOf=r=>Array.isArray(r)&&(r[0]||r[1])?[r[0]?1:0,r[1]?1:0]:undefined;
function cleanMembers(list,n,shape,min=1){
 if(!Array.isArray(list)||list.length<min||list.length>MMAX)throw new Error(`a structure needs ${min} to ${MMAX} members`);
 return list.map((m,i)=>{const o=shape?{a:m[0],b:m[1],q:m[2],opt:m[3],rel:m[4]}:m;
  const a=int(o.a,0,n-1,'member end'),b=int(o.b,0,n-1,'member end');if(a===b)throw new Error('a member must join two different nodes');
  return {a,b,q:num(o.q||0,0,QMAX,'distributed load'),opt:o.opt?1:0,rel:relOf(o.rel),sec:o.sec}});
}
// A sandbox model (what a player builds)
export function cleanModel(o){
 if(!o||!Array.isArray(o.nodes)||o.nodes.length>NMAX)throw new Error(`a structure has at most ${NMAX} nodes`);
 const nodes=o.nodes.map(p=>({x:num(p.x,-XYMAX,XYMAX,'x'),y:num(p.y,-XYMAX,XYMAX,'y'),can:1,fx:num(p.fx||0,-FMAX,FMAX,'Fx'),fy:num(p.fy||0,-FMAX,FMAX,'Fy'),
  sup:SUPS.includes(p.sup)?p.sup:'free',...(typeof p.allow==='boolean'?{allow:p.allow}:{}),...(Array.isArray(canOf(p.only))?{only:canOf(p.only)}:{})}));
 const members=cleanMembers(o.members,nodes.length,false,0).map(m=>{const sec=Number.isInteger(m.sec)&&m.sec>=(m.opt?-1:0)&&m.sec<SECS.length?m.sec:(m.opt?-1:2);const r={a:m.a,b:m.b,q:m.q,opt:m.opt,sec};if(m.rel)r.rel=m.rel;return r});
 return {sw:o.sw?1:0,nodes,members};
}
function cleanCases(cs,nn,nm){
 if(cs==null)return undefined;if(!Array.isArray(cs)||cs.length>8)throw new Error('up to 8 load cases');
 const map=(o,n,f)=>o==null?undefined:Object.fromEntries(Object.entries(o).map(([k,v])=>[int(k,0,n-1,'case index'),f(v)]));
 const pair=v=>{if(!Array.isArray(v))throw new Error('expected [x, y]');return [num(v[0],-1e4,1e4,'case value'),num(v[1],-1e4,1e4,'case value')]};
 return cs.map(c=>{const r={name:cleanText(c.name,40)||'Case'};const f=map(c.f,nn,pair),q=map(c.q,nm,v=>num(v,-1e3,1e3,'case load')),s=map(c.s,nn,pair);
  if(f)r.f=f;if(q)r.q=q;if(s)r.s=s;if(c.def===0)r.def=0;return r});
}
// A level (built-in format). Returns a clean copy in the "Custom" chapter.
export function cleanLevel(o){
 if(!o||typeof o!=='object')throw new Error('not a level');
 const name=cleanText(o.name,40);if(!name)throw new Error('the level needs a name');
 if(!Array.isArray(o.nodes)||o.nodes.length<2||o.nodes.length>NMAX)throw new Error(`a level needs 2 to ${NMAX} nodes`);
 const nodes=o.nodes.map(p=>{if(!Array.isArray(p))throw new Error('bad node');return [num(p[0],-XYMAX,XYMAX,'x'),num(p[1],-XYMAX,XYMAX,'y'),canOf(p[2]),num(p[3]||0,-FMAX,FMAX,'Fx'),num(p[4]||0,-FMAX,FMAX,'Fy')]});
 if(!nodes.some(p=>p[2]))throw new Error('at least one node must allow a support');
 const members=cleanMembers(o.members,nodes.length,true).map(m=>{const r=[m.a,m.b,m.q,m.opt];if(m.rel)r.push(m.rel);return r});
 const L={id:'',v:1,ch:'Custom',custom:1,name,brief:cleanText(o.brief,400),concept:cleanText(o.concept,400),
  limit:num(o.limit,0.1,1000,'deflection limit'),stars:Array.isArray(o.stars)?[int(o.stars[0],1,1e6,'3-star cost'),int(o.stars[1],1,1e6,'2-star cost')]:[1,1],nodes,members};
 if(o.sw)L.sw=1;
 const cases=cleanCases(o.cases,nodes.length,members.length);if(cases)L.cases=cases;
 if(o.ref){try{applyDesign(L,o.ref);L.ref={sup:o.ref.sup.slice(),sec:o.ref.sec.slice()}}catch(e){}}
 L.id='c-'+hashOf(JSON.stringify([L.name,L.nodes,L.members,L.cases||0,L.sw||0,L.limit]));
 return L;
}
export function hashOf(s){let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)}
// Turn a sandbox model into a level. Supports are allowed where the builder allowed them
// (by default: where the model has a support now). Members marked optional start unbuilt.
export function levelFromModel(md,meta){
 return cleanLevel({...meta,sw:md.sw,
  nodes:md.nodes.map(p=>[p.x,p.y,(p.allow??p.sup!=='free')?(p.only||1):0,p.fx,p.fy]),
  members:md.members.map(m=>[m.a,m.b,m.q,m.opt?1:0,m.rel])});
}
