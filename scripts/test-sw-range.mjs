import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(process.argv[2]||'public/sw.js','utf8');
function worker(hit){
 const calls=[],waits=[],puts=[];
 const cache={match:async()=>hit?.clone(),put:async(...a)=>puts.push(a),keys:async()=>[]};
 const c={URL,Request,Response,Headers,console,caches:{open:async()=>cache},self:{registration:{scope:'https://example.test/fitlog/'},location:{href:'https://example.test/fitlog/sw.js?v=test',origin:'https://example.test'},addEventListener(){}},fetch:async req=>{calls.push(req);return new Response('xy',{status:typeof req==='string'?200:req.headers.has('Range')?206:200,headers:{'Content-Length':'2'}})}};
 vm.createContext(c);vm.runInContext(source,c);
 return {c,calls,waits,puts,event:{waitUntil(p){waits.push(p)}}};
}
const url='https://example.test/fitlog/exercise-media/test.mp4?v=6';
{
 const w=worker();const req=new Request(url,{headers:{Range:'bytes=0-1'}});const r=await w.c.media(w.event,req);await Promise.allSettled(w.waits);
 assert.equal(r.status,206);assert.equal(await r.text(),'xy');assert.equal(w.calls.length,1,'Range miss must not trigger a second complete download');assert.equal(w.calls[0],req);assert.equal(w.puts.length,0,'partial response must not be stored');
}
{
 const w=worker(new Response('abcdef',{headers:{'X-Ranji-Size':'6'}}));const r=await w.c.media(w.event,new Request(url,{headers:{Range:'bytes=1-3'}}));await Promise.allSettled(w.waits);assert.equal(r.status,206);assert.equal(await r.text(),'bcd');assert.equal(r.headers.get('Content-Range'),'bytes 1-3/6');assert.equal(w.calls.length,0);
}
{
 const w=worker(new Response('abcdef'));const r=await w.c.media(w.event,new Request(url,{headers:{Range:'bytes=9-12'}}));assert.equal(r.status,416);assert.equal(w.calls.length,0);
}
{
 const w=worker();const r=await w.c.media(w.event,new Request(url));await Promise.allSettled(w.waits);assert.equal(r.status,200);assert.equal(w.calls.length,1);assert.equal(w.puts.length,1,'complete responses remain cacheable');
}
console.log('ok - SW Range miss single fetch; cache hit slicing; 416; complete-response caching');
