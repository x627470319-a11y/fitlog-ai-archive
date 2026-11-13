const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const req = require('node:module').createRequire(path.join(root,'package.json'));
const ts = req('typescript');
const storage = new Map();
const localStorage = {getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const cache = new Map();
function load(file, append='') {
 const absolute = path.isAbsolute(file)?file:path.join(root,file);
 if (cache.has(absolute)&&!append) return cache.get(absolute).exports;
 const module={exports:{}}; if(!append)cache.set(absolute,module);
 const code = ts.transpileModule(fs.readFileSync(absolute,'utf8')+append,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const localRequire = name => {
  if(name.startsWith('@/')) {const base=path.join(root,'src',name.slice(2));return load(fs.existsSync(base+'.ts')?base+'.ts':base+'.tsx');}
  if(name.startsWith('.')) { const base=path.resolve(path.dirname(absolute),name); return load(fs.existsSync(base+'.ts')?base+'.ts':base+'.tsx'); }
  return req(name);
 };
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{console,URL,URLSearchParams,Date,Intl,Response,Request,Headers,process:{env:{}},localStorage,window:{localStorage},setTimeout,clearTimeout,fetch:async()=>({ok:true,json:async()=>({user:{id:7}})})},{filename:absolute})(localRequire,module,module.exports);
 return module.exports;
}
(async()=>{
 const food=load('src/lib/client/foodDraft.ts');
 const lunch={date:'2026-11-12',mealType:'午餐'}, breakfast={...lunch,mealType:'早餐'};
 const item={name:'QA A draft',estimated_weight_g:100,calories:260,protein:8,carbs:44,fat:5};
 const draft={...lunch,items:[item],imagePath:null,confidence:'medium',note:''};
 food.writeFoodDraft(1,draft);
 assert.equal(food.readFoodDraft(2,lunch),null,'B cannot read A draft');
 assert.equal(food.readFoodDraft(1,breakfast),null,'breakfast cannot pick up lunch');
 assert.equal(food.readFoodDraft(1,{...lunch,date:'2026-11-11'}),null,'dates must retain separate drafts');
 assert.equal(food.readFoodDraft(1,lunch).items[0].name,'QA A draft');
 food.writePendingFoods(1,breakfast,[item]);assert.deepEqual(Array.from(food.readPendingFoods(2,breakfast)),[]);
 food.saveMealContext(1,breakfast);assert.equal(food.readMealContext(1).mealType,'早餐');
 assert.equal(await food.resolveAccountId(),7);
 const active=load('src/lib/client/activeProgram.ts');active.writeActiveProgram(1,11);active.writeActiveProgram(2,22);assert.equal(active.readActiveProgram(1),11);assert.equal(active.readActiveProgram(2),22);
 const program=load('src/features/programs/MyProgramToday.tsx','\nexports.testDraftFor = draftFor;');
 const e={exercise_id:1,exercise_name:'腿举',display_name:'腿举',sets:3,reps:12,reps_label:'',weight_kg:20,note:''};
 const d=program.testDraftFor(e,{title:'全身A'},{title:'QA计划'},[{id:1,name:'腿举',training_type:'力量训练',muscle_group:'腿'}]);
 assert.equal(d.sets,1,'single set button must create one set');assert.equal(d.reps,12);
 const ics=load('src/app/api/reminders/ics/route.ts');
 for(const [date,expected] of [['2026-11-12','20261113'],['2026-11-30','20261201'],['2026-12-31','20270101']]) {
  const res=await ics.GET({url:`http://localhost/api/reminders/ics?time=23:30&date=${date}&timeZone=America/Los_Angeles`});
  const body=await res.text();assert.ok(body.includes(`DTEND;TZID=America/Los_Angeles:${expected}T003000`));
 }
 console.log('PASS: account/meal isolation, pending food isolation, active plan isolation, single-set dosage, ICS day/month/year rollover');
})().catch(e=>{console.error(e);process.exitCode=1;});
