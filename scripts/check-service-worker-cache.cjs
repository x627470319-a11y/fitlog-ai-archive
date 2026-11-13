const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let handler,response,networkCount=0;
const cached=new Response(JSON.stringify({programs:[],version:'stale'}),{headers:{'Content-Type':'application/json'}});
const store={match:async()=>cached.clone(),put:async()=>{},keys:async()=>[],delete:async()=>true};
const self={location:{origin:'http://localhost:3106',href:'http://localhost:3106/sw.js?v=qa'},registration:{scope:'http://localhost:3106/'},addEventListener:(type,fn)=>{if(type==='fetch')handler=fn;}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../public/sw.js'),'utf8'),{self,URL,Response,Request,Headers,Map,Date,console,fetch:async()=>{networkCount++;return new Response(JSON.stringify({programs:[{id:1,title:'saved'}],version:'fresh'}));},caches:{open:async()=>store,match:async()=>cached.clone(),delete:async()=>true,keys:async()=>[]}});
(async()=>{
 handler({request:new Request('http://localhost:3106/api/programs/mine'),respondWith:p=>{response=p},waitUntil:()=>{}});
 const result=await(await response).json();assert.equal(result.version,'fresh');assert.equal(result.programs.length,1);assert.equal(networkCount,1);
 console.log('PASS: personal program query returns fresh network data instead of stale service-worker cache');
})().catch(e=>{console.error(e);process.exitCode=1;});
