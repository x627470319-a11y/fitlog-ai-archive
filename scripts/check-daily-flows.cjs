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
 const { calendarDates, calendarGroup } = load('src/lib/shared/trainingCalendar.ts');
 for (const [month, first, last, length] of [
   ['2026-12', '2026-11-30', '2027-01-03', 35],
   ['2027-01', '2026-12-28', '2027-01-31', 35],
   ['2024-02', '2024-01-29', '2024-03-03', 35],
   ['2021-02', '2021-02-01', '2021-02-28', 28],
   ['2026-11', '2026-10-26', '2026-12-06', 42],
 ]) {
   const dates = calendarDates(month);
   assert.equal(dates[0], first);
   assert.equal(dates.at(-1), last);
   assert.equal(new Set(dates).size, length);
   assert.equal(dates.length, length);
   dates.forEach((date, index) => assert.equal(new Date(date+'T12:00:00').getDay(), (index+1)%7));
 }
 assert.ok(calendarDates('2024-02').includes('2024-02-29'));
 for (const [type, group, expected] of [
   ['有氧运动', '腿', '有氧'], ['无氧运动', '全身', '无氧'], ['拉伸', '肩', '拉伸'],
   ['力量训练', '臀', '臀'], ['力量训练', '', '全身'],
 ]) assert.equal(calendarGroup({training_type:type, muscle_group:group}), expected);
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
 const program=load('src/features/programs/MyProgramToday.tsx');
 const e={exercise_id:1,exercise_name:'腿举',display_name:'腿举',sets:3,reps:12,reps_label:'',weight_kg:20,note:''};
 const legs = {day_index:1, title:'腿', exercises:[e]};
 const back = {day_index:2, title:'背', exercises:[{...e,exercise_name:'划船',display_name:'器械划船'}]};
 const plan = {title:'QA计划',created_at:new Date(2026,11,2,8).toISOString(),data:{days:[legs,back],schedule:[1,2,null,1,2,null,1]}};
 const now = new Date(2026,11,2,10);
 const sessions = [
   {date:'2026-11-29',exercise_name:'腿举'},
   {date:'2026-11-30',exercise_name:'腿举'},
   {date:'2026-11-30',exercise_name:'腿举'},
   {date:'2026-12-01',exercise_name:'器械划船'},
   {date:'2026-12-02',exercise_name:'有氧'},
   {date:'2026-12-02',exercise_name:'腿举'},
   {date:'2026-12-03',exercise_name:'腿举'}
 ];
 const current = program.programToday(plan,1,sessions,now);
 assert.equal(current.weekDates[0],'2026-11-30');
 assert.equal(current.weekDates[6],'2026-12-06');
 assert.equal(current.doneThisWeek,2,'only actual matching workouts on scheduled days count, once per date');
 assert.equal(program.programToday(plan,1,[sessions[4],sessions[5]],now).doneThisWeek,0,'rest-day activity stays outside plan progress');
 assert.equal(program.programToday(plan,1,[{date:'2026-12-01',exercise_name:'腿举'}],now).doneThisWeek,0,'a different workout does not complete the scheduled day');
 assert.equal(program.programToday(plan,1,[],now).doneThisWeek,0,'opening the app cannot complete a planned day');
 const dstPlan = {...plan,created_at:new Date(2026,2,2,12).toISOString()};
 assert.equal(program.programToday(dstPlan,1,[],new Date(2026,2,9,9)).weekNo,2);
 const d=program.programExerciseDraft(e,legs,plan,[{id:1,name:'腿举',training_type:'力量训练',muscle_group:'腿'}],current.weekDates[0]);
 assert.equal(d.date,'2026-11-30','the selected Monday must not turn into Wednesday when recording');
 assert.equal(d.sets,1,'single set button must create one set');assert.equal(d.reps,12);
 const shared = load('src/lib/shared/programs.ts');
 const draftFor = (exercise, library=[]) => program.programExerciseDraft(exercise, legs, plan, library, current.weekDates[0]);
 const custom = {...e,exercise_id:null,match:'none',exercise_name:'间歇练习',display_name:'间歇练习',training_type:'无氧运动',muscle_group:'全身',duration_minutes:12,reps:0};
 const timed = draftFor(custom,[{id:123,name:custom.exercise_name,training_type:'力量训练',muscle_group:'胸'}]);
 assert.equal(timed.duration_minutes,12);assert.equal(timed.reps,0);assert.equal(timed.weight_kg,0);assert.equal(timed.training_type,'无氧运动');assert.equal(timed.muscle_group,'全身');
 assert.equal(program.programExerciseRecorded(custom,[{...timed,training_type:'力量训练'}]),false);
 assert.equal(program.programExerciseRecorded(custom,[{...timed,muscle_group:'腿'}]),false);
 assert.equal(program.programExerciseRecorded(custom,[timed]),true);
 const treadmill = {...e,exercise_name:'跑步机',training_type:'有氧运动',reps:1,reps_label:'20 分钟'};
 assert.equal(draftFor(treadmill).duration_minutes,20,'old timed label overrides placeholder rep');
 assert.equal(draftFor({...treadmill,reps_label:'30 秒'}).duration_minutes,0.5);
 const stretch = {...e,training_type:'拉伸',reps:30,reps_label:'每侧 30 秒'};
 assert.equal(draftFor(stretch).reps,30);assert.equal(draftFor(stretch).duration_minutes,0);
 assert.equal(shared.programExerciseMode({...stretch,training_type:'力量训练'}),'hold','known strength hold without hydrated library');
 assert.equal(shared.programExerciseMode({...stretch,training_type:undefined}),'hold','legacy seconds without library');
 assert.equal(shared.programExerciseMode({...e,reps_label:'3 组 × 12 次，歇 5 秒再做 5 次'}),'load');
 assert.equal(draftFor({...e,weight_kg:8},[{id:1,name:'腿举',training_type:'力量训练',equipment:'自重'}]).weight_kg,8);
 console.log('PASS: custom draft names, categories, legacy dosage, weighted bodyweight and same-name completion checks');
 const ics=load('src/app/api/reminders/ics/route.ts');
 for(const [date,expected] of [['2026-11-12','20261113'],['2026-11-30','20261201'],['2026-12-31','20270101']]) {
  const res=await ics.GET({url:`http://localhost/api/reminders/ics?time=23:30&date=${date}&timeZone=America/Los_Angeles`});
  const body=await res.text();assert.ok(body.includes(`DTEND;TZID=America/Los_Angeles:${expected}T003000`));
 }
 console.log('PASS: account/meal isolation, weekly plan progress, backdated set across months, DST week number, single-set dosage, ICS rollover');
})().catch(e=>{console.error(e);process.exitCode=1;});
