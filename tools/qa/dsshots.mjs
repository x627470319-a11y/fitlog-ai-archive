// before/after screenshots for the design pass. env BASE, OUT, TAG
import { launch } from './lib.mjs';
import * as qaClean from './cleanup.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:3320/fitlog',ORIGIN=new URL(BASE).origin,OUT=process.env.OUT||'tmp/qa/shots',TAG=process.env.TAG||'before';
const QA_SINCE=qaClean.before(BASE);
import fs from 'fs';fs.mkdirSync(OUT,{recursive:true});
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const b=await launch();const s=await b.newContext({extraHTTPHeaders:{Origin:ORIGIN}});
await s.request.post(BASE+'/api/auth/guest');await s.request.post(BASE+'/api/programs/mine',{data:{slug:'ranji-home-bodyweight-3x'}});await s.request.patch(BASE+'/api/onboarding',{data:{action:'skip'}}).catch(()=>{});
for(const [n,w] of [['杠铃卧推',60],['开合跳热身',0]])await s.request.post(BASE+'/api/training/logs',{data:{exercise_name:n,muscle_group:'胸',sets:2,reps:8,weight_kg:w,duration_minutes:10}});
await s.request.post(BASE+'/api/food/logs',{data:{meal_type:'lunch',items:[{name:'鸡胸肉饭',calories:620,protein:42,carbs:70,fat:14,grams:350}]}});
const state=await s.storageState();await s.close();
const SC=(process.env.SCALES||'100').split(',');
for(const sc of SC)for(const w of (process.env.WIDTHS||'390,454,717').split(',').map(Number)){
 const c=await b.newContext({viewport:{width:w,height:w>=700?900:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:UA,locale:'zh-CN',storageState:state});
 const co=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:UA,locale:'zh-CN'});
 for(const [name,url] of [['home','/'],['training','/training'],['gym','/training/gym?mode=program&layout=minimal'],['focus','FOCUS'],['food','/food'],['programs','/programs'],['diet','/programs/diet'],['login','/login']]){
  const p=await (name==='login'?co:c).newPage();
  await p.goto(BASE+(url==='FOCUS'?'/training/gym?mode=program&layout=minimal':url),{waitUntil:'load'});await p.waitForTimeout(2000);
  if(url==='FOCUS'){try{const tp=p.locator('[data-testid=mgym-timer-pill]');await tp.click({timeout:8000});await p.waitForTimeout(400);await tp.click({timeout:8000});await p.waitForTimeout(1500);}catch{}}
  if(sc!=='100')await p.evaluate(x=>document.documentElement.style.fontSize=x+'%',sc);await p.waitForTimeout(300);
  await p.screenshot({path:`${OUT}/${TAG}-${name}-${w}${sc==='100'?'':'-fs'+sc}.png`,fullPage:name!=='focus'});await p.close();}
 await c.close();await co.close();}
await b.close();console.log('done');

qaClean.after(BASE,QA_SINCE);