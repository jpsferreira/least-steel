import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addNode,join,moveNode,splitPoint} from '../src/sketch.js';
import {solve} from '../src/core.js';

const N=(x,y,o)=>({x,y,can:1,fx:0,fy:0,sup:'free',...o});
const M=(a,b,o)=>({a,b,q:0,opt:0,sec:4,...o});
const ends=m=>m.members.map(b=>[b.a,b.b]);

test('a node added in empty space joins nothing, and the same spot gives the same node',()=>{
 const m={nodes:[N(0,0),N(4,0)],members:[M(0,1)]};
 assert.equal(addNode(m,2,3),2);assert.equal(addNode(m,2,3),2);
 assert.equal(m.nodes.length,3);assert.deepEqual(ends(m),[[0,1]]);
});

test('a node added on a member splits it; load, section and end hinges stay where they were',()=>{
 const m={nodes:[N(0,0),N(4,2)],members:[M(0,1,{q:7,sec:2,opt:1,rel:[1,1]})]};
 assert.equal(addNode(m,2,1),2);
 assert.deepEqual(m.members,[M(0,2,{q:7,sec:2,opt:1,rel:[1,0]}),M(2,1,{q:7,sec:2,opt:1,rel:[0,1]})]);
});

test('a split adds no hinge list to a member without hinges, and a crossing splits both members',()=>{
 const m={nodes:[N(0,0),N(4,4),N(0,4),N(4,0)],members:[M(0,1),M(2,3)]};
 addNode(m,2,2);
 assert.deepEqual(ends(m),[[0,4],[2,4],[4,1],[4,3]]);assert.ok(m.members.every(b=>!b.rel));
});

test('splitting a loaded beam leaves its deflection and moment unchanged',()=>{
 const beam=()=>({sw:0,nodes:[N(0,0,{sup:'pin'}),N(6,0,{sup:'roller'})],members:[M(0,1,{q:10})]});
 const a=beam(),b=beam();addNode(b,2,0);
 const r=solve(a),s=solve(b);
 // peaks are read at sample points, which move with the split
 assert.ok(Math.abs(r.mmax-10*36/8)<.01*45);assert.ok(Math.abs(s.mmax-r.mmax)<.01*r.mmax);assert.ok(Math.abs(s.dmax-r.dmax)<.01*r.dmax);
});

test('a member drawn through nodes joins each of them, without doubling members already there',()=>{
 const m={nodes:[N(0,0),N(6,0),N(4,0),N(2,0),N(3,1)],members:[M(2,3)]};
 assert.equal(join(m,0,1,5),2);
 assert.deepEqual(ends(m),[[2,3],[0,3],[2,1]]);assert.equal(m.members[1].sec,5);
 assert.equal(join(m,1,0,5),0);assert.equal(join(m,0,0,5),0);
});

test('a node moves with its members, and stays put where the result would look joined but not be',()=>{
 const mk=()=>({nodes:[N(0,0),N(3,0),N(6,0),N(0,4),N(6,4)],members:[M(0,1),M(1,2),M(3,4)]});
 const m=mk();assert.equal(moveNode(m,1,3,2),true);assert.deepEqual([m.nodes[1].x,m.nodes[1].y],[3,2]);assert.deepEqual(ends(m),ends(mk()));
 const no=(x,y,why)=>{const k=mk();assert.equal(moveNode(k,1,x,y),false,why);assert.deepEqual(k,mk())};
 no(6,0,'onto another node');no(3,4,'onto a member it is not part of');no(8,0,'its member would run through a node');
});

test('the split point is the grid line nearest the tap, or the middle of a short member',()=>{
 const m={nodes:[N(0,0),N(5,0),N(3,1),N(0,2),N(1,2)],members:[M(0,1),M(0,2),M(3,4)]};
 assert.deepEqual(splitPoint(m,0,.37),{x:2,y:0});
 const p=splitPoint(m,1,.3);assert.ok(Math.abs(p.x-1)<1e-9&&Math.abs(p.y-1/3)<1e-9);
 assert.deepEqual(splitPoint(m,2,.9),{x:.5,y:2});
});
