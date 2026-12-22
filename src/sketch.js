// Drawing in the sandbox: edits to a structure's nodes and members. No screen code here.
const EPS=1e-6;
export const nodeAt=(m,x,y)=>m.nodes.findIndex(p=>Math.abs(p.x-x)<EPS&&Math.abs(p.y-y)<EPS);
// how far along the line from A to B a point sits (0..1), or -1 when it is off the line or at an end
function inside(A,B,x,y){const dx=B.x-A.x,dy=B.y-A.y,L=Math.hypot(dx,dy),t=((x-A.x)*dx+(y-A.y)*dy)/(L*L);
 return Math.abs((x-A.x)*dy-(y-A.y)*dx)/L<EPS&&t*L>EPS&&(1-t)*L>EPS?t:-1}
// the node at a spot, made if there is none; members running through the spot are split there, so they connect
export function addNode(m,x,y){
 const at=nodeAt(m,x,y);if(at>=0)return at;
 const n=m.nodes.push({x,y,can:1,fx:0,fy:0,sup:'free'})-1;
 m.members.slice().forEach((b,i)=>{if(inside(m.nodes[b.a],m.nodes[b.b],x,y)<0)return;
  const half=(a,c,r0,r1)=>{const {rel,...o}=b;return {...o,a,b:c,...(r0||r1?{rel:[r0?1:0,r1?1:0]}:{})}},[r0,r1]=b.rel||[0,0];
  m.members[i]=half(b.a,n,r0,0);m.members.push(half(n,b.b,0,r1))});
 return n}
// joins two nodes through any nodes on the way; returns how many members that added
export function join(m,a,b,sec){
 if(a===b)return 0;const A=m.nodes[a],B=m.nodes[b];
 const way=[a,...m.nodes.map((p,i)=>({i,t:inside(A,B,p.x,p.y)})).filter(q=>q.t>0).sort((p,q)=>p.t-q.t).map(q=>q.i),b];let k=0;
 way.slice(1).forEach((n,j)=>{const p=way[j];if(m.members.some(c=>c.a===p&&c.b===n||c.a===n&&c.b===p))return;m.members.push({a:p,b:n,q:0,opt:0,sec});k++});
 return k}
// moves a node; refused where nodes and members would touch on screen without being connected
export function moveNode(m,i,x,y){
 const p=m.nodes[i],at=nodeAt(m,x,y);if(at>=0&&at!==i)return false;
 const old=[p.x,p.y];p.x=x;p.y=y;
 const bad=m.members.some(b=>{const A=m.nodes[b.a],B=m.nodes[b.b];
  return b.a===i||b.b===i?m.nodes.some(q=>inside(A,B,q.x,q.y)>0):inside(A,B,x,y)>0});
 if(bad)[p.x,p.y]=old;return !bad}
// where a tap at fraction t splits member i: the nearest grid line it crosses, or the middle if it crosses none
export function splitPoint(m,i,t){
 const A=m.nodes[m.members[i].a],B=m.nodes[m.members[i].b],ts=[];
 for(const [a,b] of [[A.x,B.x],[A.y,B.y]])for(let g=Math.floor(Math.min(a,b))+1;g<Math.max(a,b)-EPS;g++)if(g-Math.min(a,b)>EPS)ts.push((g-a)/(b-a));
 const s=ts.length?ts.reduce((p,q)=>Math.abs(q-t)<Math.abs(p-t)?q:p):.5,on=v=>Math.abs(v-Math.round(v))<EPS?Math.round(v):v;
 return {x:on(A.x+(B.x-A.x)*s),y:on(A.y+(B.y-A.y)*s)}}
