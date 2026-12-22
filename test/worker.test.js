import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../worker/src/index.js';
import {BEST} from '../src/best-designs.js';
import {levelById} from '../src/core.js';
import {API,CONTACT} from '../src/config.js';

// the part of Cloudflare's D1 interface the Worker uses, over an in-memory SQLite database
function env(){
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('../worker/schema.sql',import.meta.url),'utf8'));
 const stmt=(sql,args=[])=>({bind:(...a)=>stmt(sql,a),first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
 return {db,SALT:'test',ALLOWED_ORIGINS:'*',DB:{prepare:sql=>stmt(sql),batch:async l=>{for(const s of l)await s.run()}}};
}
const ANA='aaaaaaaa-0000-4000-8000-000000000001',RUI='bbbbbbbb-0000-4000-8000-000000000002';
const req=(e,method,path,key,body)=>worker.fetch(new Request('https://x.test'+path,{method,headers:key?{'X-Player-Key':key}:{},body:body&&JSON.stringify(body)}),e);
const post=(e,key,name,id)=>req(e,'POST','/api/submit',key,{level:id,v:levelById(id).v,name,design:BEST[id]});
const count=(e,t)=>e.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;

test('scoreboard: deleting an entry removes that player from every level and leaves the others',async()=>{
 const e=env();
 for(const [k,n,l] of [[ANA,'Ana','span'],[ANA,'Ana','portal'],[RUI,'Rui','span']])assert.equal((await post(e,k,n,l)).status,200);
 assert.equal((await req(e,'DELETE','/api/me',ANA)).status,200);
 assert.equal(count(e,'players'),1);assert.equal(count(e,'scores'),1);
 const top=await (await req(e,'GET','/api/levels/span')).json();
 assert.deepEqual(top.top.map(r=>r.name),['Rui']);
});
test('scoreboard: deleting needs the player key',async()=>{
 const e=env();await post(e,ANA,'Ana','span');
 assert.equal((await req(e,'DELETE','/api/me')).status,400);
 assert.equal(count(e,'scores'),1);
});
test('scoreboard: browsers on the game site may send DELETE',async()=>{
 const r=await req(env(),'OPTIONS','/api/me');
 assert.match(r.headers.get('Access-Control-Allow-Methods'),/DELETE/);
});
test('scoreboard: the scheduled job clears hashed IP addresses, except those still counting',async()=>{
 const e=env();await post(e,ANA,'Ana','span');
 e.db.prepare('INSERT INTO hits VALUES(?,?,?)').run('old',Math.floor(Date.now()/60000)-10,1);
 await worker.scheduled({},e);
 assert.deepEqual(e.db.prepare("SELECT ip FROM hits WHERE ip='old'").all(),[]);
 assert.equal(count(e,'hits'),1);
});
test('scoreboard: it cannot go online without a contact in the privacy note',()=>{
 assert.ok(!API||CONTACT,'set CONTACT in src/config.js');
});
