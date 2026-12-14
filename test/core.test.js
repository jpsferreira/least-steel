import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LV,build,solve,grade,applyDesign,designOf,levelById,SECS} from '../src/core.js';

const near=(a,b,tol=1e-3)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} vs ${b}`);

test('simply supported beam, point load: PL³/48EI and PL/4',()=>{
 const m=build(levelById('span'));m.nodes[0].sup='pin';m.nodes[2].sup='roller';m.members.forEach(b=>b.sec=3);
 const r=solve(m),S=SECS[3],EI=210e6*S.I;
 near(r.dmax/1000,40*6**3/(48*EI));
 near(r.mmax,40*6/4);
 near(r.smax,40*6/4/S.W/1000);
 assert.deepEqual(r.rx.map(q=>Math.round(q.y*1000)/1000),[20,20]);
});

test('simply supported beam, distributed load: 5qL⁴/384EI and qL²/8',()=>{
 const m=build(levelById('continuous'));m.nodes[0].sup='pin';m.nodes[4].sup='roller';m.members.forEach(b=>b.sec=6);
 const r=solve(m),EI=210e6*SECS[6].I;
 near(r.dmax/1000,5*12*12**4/(384*EI));
 near(r.mmax,12*144/8);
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

// Best designs found by search; each level must be solvable for three stars.
const BEST={
 span:{sup:[1,0,2],sec:[3,3]},
 balcony:{sup:[0,3,0,0],sec:[0,4,2]},
 continuous:{sup:[1,1,1,1,2],sec:[1,1,1,1]},
 portal:{sup:[1,0,0,3],sec:[0,3,2]},
 bridge:{sup:[2,0,0,0,2,0,0,0],sec:[0,0,0,0,0,0,0,0,0,0,0,0,-1,-1,0]},
};
for(const [id,d] of Object.entries(BEST))test(`${id}: three stars are reachable`,()=>{
 const L=levelById(id),r=solve(applyDesign(L,d)),g=grade(r,L);
 assert.equal(g.pass,true);assert.equal(g.st,3,`cost ${r.cost}`);
});

test('every level id is unique and versioned',()=>{
 assert.equal(new Set(LV.map(l=>l.id)).size,LV.length);
 LV.forEach(l=>assert.ok(Number.isInteger(l.v)));
});
