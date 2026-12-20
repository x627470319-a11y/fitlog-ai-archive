// 燃记 spec-lint: checks DESIGN-SPEC.md rules + overlap/clip/nav-cover on mobile widths and font scales.
// env: BASE, OUT, TAG, WIDTHS=360,375,390,454,717,800, SCALES=100,150, ROUTES, SHOTS=1
import { localBase, setupTestAdmin } from './setup.mjs';
import { launch } from './lib.mjs';
import * as qaClean from './cleanup.mjs';
import fs from 'fs';
const BASE = localBase(process.env.BASE), ORIGIN = new URL(BASE).origin;
const QA_SINCE=qaClean.before(BASE);
const OUT=process.env.OUT||'tmp/qa/lint', TAG=process.env.TAG||'run';
fs.mkdirSync(OUT+'/shots',{recursive:true});
const WIDTHS=(process.env.WIDTHS||'360,375,390,454,717,800').split(',').map(Number);
const SCALES=(process.env.SCALES||'100,150').split(',').map(Number);
const ROUTES=(process.env.ROUTES||'/,HOMEFOLD,/training,REMIND,GUIDE,GYM3D,GYM2D,GYMLIST,GYMMUSCLE,/training/gym?mode=program&layout=minimal,STR:/training/gym?mode=program&layout=minimal,STR:FOCUS,MDRAWER,FOCUS,/food,/foods,/exercises,/plan,/programs,PDETAIL,PMINE,/programs/diet,/settings,/settings/theme,/onboarding,/upgrade,EMPTY:/,EMPTY:/training,EMPTY:/food,/login,/register,/forgot-password,/reset-password,/welcome,/privacy,/credits,/account-deletion').split(',');
const SHOTS_ALL=process.env.SHOTS_ALL?process.env.SHOTS_ALL.split(',').map(Number):[];
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const b=await launch();
const s=await b.newContext({extraHTTPHeaders:{Origin:ORIGIN}});
try {
  await setupTestAdmin(s.request, BASE);
} catch (error) {
  await b.close();
  throw error;
}
await s.request.post(BASE+'/api/auth/logout').catch(()=>{});
await s.request.post(BASE+'/api/auth/guest');
const me=await (await s.request.get(BASE+'/api/auth/me')).json();
await s.request.post(BASE+'/api/programs/mine',{data:{slug:'ranji-home-bodyweight-3x'}});
await s.request.patch(BASE+'/api/onboarding',{data:{action:'skip'}}).catch(()=>{});
for(const [n,w] of [['杠铃卧推',60],['开合跳热身',0]])await s.request.post(BASE+'/api/training/logs',{data:{exercise_name:n,muscle_group:'胸',sets:2,reps:8,weight_kg:w,duration_minutes:10}});
await s.request.post(BASE+'/api/food/logs',{data:{meal_type:'lunch',items:[{name:'鸡胸肉饭',calories:620,protein:42,carbs:70,fat:14,grams:350}]}});
for(const [n,w,g] of [['深蹲',80,'腿'],['硬拉',100,'背'],['平板支撑',0,'核心']])await s.request.post(BASE+'/api/training/logs',{data:{exercise_name:n,muscle_group:g,sets:3,reps:10,weight_kg:w,duration_minutes:12}});
for(const [m,n,c] of [['breakfast','燕麦牛奶',380],['dinner','三文鱼沙拉',540],['snack','希腊酸奶',150]])await s.request.post(BASE+'/api/food/logs',{data:{meal_type:m,items:[{name:n,calories:c,protein:20,carbs:40,fat:10,grams:250}]}});
let MINE='',PSLUG='ranji-home-bodyweight-3x';try{const mj=await (await s.request.get(BASE+'/api/programs/mine')).json();const arr=mj.programs||mj.items||mj.mine||(Array.isArray(mj)?mj:[]);MINE=String(arr[0]?.id||'');}catch{}
const state=await s.storageState(); await s.close();
// empty user (fresh guest, no data, onboarding skipped)
// strength user (weighted program): the weight+reps dial pair only renders for loaded moves (nov3 stepper-overlap bug was invisible to a bodyweight-only seed)
const s3=await b.newContext({extraHTTPHeaders:{Origin:ORIGIN}});await s3.request.post(BASE+'/api/auth/guest');await s3.request.patch(BASE+'/api/onboarding',{data:{action:'skip'}}).catch(()=>{});
await s3.request.post(BASE+'/api/programs/mine',{data:{slug:process.env.STR_SLUG||'ranji-5x5-strength'}});
for(const [n,w,g] of [['杠铃深蹲',100,'腿'],['杠铃卧推',50,'胸'],['杠铃划船',60,'背'],['深蹲',100,'腿'],['卧推',50,'胸']])await s3.request.post(BASE+'/api/training/logs',{data:{exercise_name:n,muscle_group:g,sets:1,reps:12,weight_kg:w,duration_minutes:5}});
const strState=await s3.storageState();await s3.close();
const s2=await b.newContext({extraHTTPHeaders:{Origin:ORIGIN}});await s2.request.post(BASE+'/api/auth/guest');await s2.request.patch(BASE+'/api/onboarding',{data:{action:'skip'}}).catch(()=>{});const emptyState=await s2.storageState();await s2.close();

const LINT=(scale)=>{
 const W=innerWidth,H=innerHeight,out=[];const k=scale/100;
 const EXEMPT_FS='[data-testid=focus-set-timer]'; // INTENTIONAL EXCEPTION: focus-mode big set timer is a display context (see tools/qa/README.md)
 const FS=[12,13,15,16,17,18,20,22,24,26,32,36,40], BTN=[32,44,52], ICON=[14,16,20,24];
 const vis=e=>{const d=e.closest('details:not([open])');if(d&&!e.closest('summary'))return false;let p=e;while(p){const c=getComputedStyle(p);if(+c.opacity===0||c.display==='none'||c.visibility==='hidden')return false;p=p.parentElement;}return true;};
 const desc=e=>{let d=e.tagName.toLowerCase();if(e.dataset&&e.dataset.testid)d+=`[data-testid=${e.dataset.testid}]`;else if(typeof e.className==='string'&&e.className.trim())d+='.'+e.className.trim().split(/\s+/).slice(0,2).join('.');return d;};
 const R=e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];};
 const onScreen=r=>r.bottom>0&&r.top<H&&r.width>0&&r.height>0;
 const near=(v,set)=>set.some(x=>Math.abs(v-x*k)<=0.6);
 const rel=(x,y)=>x===y||x.contains(y)||y.contains(x);
 const fixedAnc=e=>{let q=e;while(q&&q!==document.body){const p=getComputedStyle(q).position;if(p==='fixed'||p==='sticky')return q;q=q.parentElement;}return null;};
 const nav=document.querySelector('nav.bottom-nav, .bottom-nav, [data-testid=bottom-nav], nav[class*=tab]');
 const texts=[];const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 const seenEl=new Set();
 while(n=tw.nextNode()){const t=n.textContent.trim();const el=n.parentElement;if(!t||!el||el.closest('svg,canvas,script,style,noscript,.__aud,[data-lint-skip]'))continue;if(!vis(el))continue;
  const rg=document.createRange();rg.selectNodeContents(n);const rects=[...rg.getClientRects()].filter(r=>r.width>1&&r.height>1);if(!rects.length)continue;
  if(!el.closest('[data-lint-skip],.gym-scene-label'))for(const rc of rects)texts.push({el,t:t.slice(0,24),x:rc.left,y:rc.top,w:rc.width,h:rc.height});
  if(!rects.some(onScreen)||seenEl.has(el))continue;seenEl.add(el);const cs=getComputedStyle(el);
  const fs=parseFloat(cs.fontSize);if(!near(fs,FS)&&!el.closest(EXEMPT_FS))out.push({kind:'font-size',el:desc(el),text:t.slice(0,20),val:fs/k,rect:R(el)});
  if(+cs.fontWeight>700)out.push({kind:'font-weight',el:desc(el),text:t.slice(0,20),val:cs.fontWeight,rect:R(el)});
  if(/\p{Extended_Pictographic}/u.test(t)&&!(el.classList.contains('play-glyph')&&/^\u25B6\uFE0E?$/.test(t)))out.push({kind:'emoji',el:desc(el),text:t.slice(0,20),rect:R(el)});
  if(/^[\d][\d.,:/]*$/.test(t)&&fs>=17*k&&!el.closest('input,button,[role=button],.stepper,[class*=stepper],[class*=timer-],[data-testid*=stepper],[class*=dial],.fm-pill')){
   if(!/tabular-nums/.test(cs.fontVariantNumeric))out.push({kind:'num-tabular',el:desc(el),text:t,rect:R(el)});
   let a=el,ta=cs.textAlign;while(a&&getComputedStyle(a).display==='inline'){a=a.parentElement;ta=getComputedStyle(a).textAlign;}
   if(/right|end|center/.test(ta)&&!/^start$/.test(ta))out.push({kind:'num-align',el:desc(el),text:t,val:ta,rect:R(el)});}
 }
 const inClip=(e,x,y)=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const o=getComputedStyle(a);if(/(auto|scroll|hidden|clip)/.test(o.overflowX+o.overflowY)){const r=a.getBoundingClientRect();if(x<r.left||x>r.right||y<r.top||y>r.bottom)return false;}}return true;};
 // overlap
 for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++){const a=texts[i],c=texts[j];if(a.el===c.el||rel(a.el,c.el))continue;if(fixedAnc(a.el)!==fixedAnc(c.el))continue; // different stacking layer (fixed nav / overlay) = nav-cover check, not overlap
  const ix=Math.min(a.x+a.w,c.x+c.w)-Math.max(a.x,c.x),iy=Math.min(a.y+a.h,c.y+c.h)-Math.max(a.y,c.y);
  if(ix>3&&iy>Math.min(a.h,c.h)*0.35){const px=Math.max(a.x,c.x)+ix/2,py=Math.max(a.y,c.y)+iy/2;if(px<0||py<0||px>W||py>H)continue;if(!inClip(a.el,px,py)||!inClip(c.el,px,py))continue;/* one side scrolled out of its own scroller = not visible, not an overlap (nov3 D14 focus panel) */const top=document.elementFromPoint(px,py);if(!top||!(rel(top,a.el)||rel(top,c.el)))continue;
   out.push({kind:'text-overlap',el:desc(a.el)+' × '+desc(c.el),text:a.t+' × '+c.t,rect:[Math.round(px-ix/2),Math.round(py-iy/2),Math.round(ix),Math.round(iy)]});}}
 // covered (incl. nav-cover)
 {const seen=new Set();for(const t of texts){const cy=t.y+t.h/2;if(cy<0||cy>H)continue;const cx=t.x+t.w/2;if(cx<0||cx>W)continue;const e=document.elementFromPoint(cx,cy);
  if(e&&!rel(e,t.el)&&!t.el.contains(e)&&!e.classList.contains('__aud')){const lbl=e.closest('label');if(lbl&&lbl.contains(t.el))continue;const fa=fixedAnc(e);if(fixedAnc(t.el))continue;
   const key=desc(t.el)+t.t;if(seen.has(key))continue;seen.add(key);
   if(fa&&nav&&(nav.contains(e)||fa.contains(nav)||nav.contains(fa))){ // only a bug if user cannot scroll it free
     const maxY=document.documentElement.scrollHeight-H;if(scrollY>=maxY-2)out.push({kind:'nav-cover',el:desc(t.el),text:t.t,rect:[Math.round(t.x),Math.round(t.y),Math.round(t.w),Math.round(t.h)]});}
   else if(!fa&&(e.innerText||'').trim()&&!(()=>{for(let a=t.el.parentElement;a&&a!==document.body;a=a.parentElement){const o=getComputedStyle(a);if(/(auto|scroll|hidden|clip)/.test(o.overflowY+o.overflowX)){const r=a.getBoundingClientRect();if(t.y+t.h/2>r.bottom||t.y+t.h/2<r.top||t.x+t.w/2>r.right||t.x+t.w/2<r.left)return true;}}return false;})())/* clipped by its own scroller = scrolled out of view, not covered (nov3 gym picker 05) */out.push({kind:'text-covered',el:desc(t.el)+' under '+desc(e),text:t.t,rect:[Math.round(t.x),Math.round(t.y),Math.round(t.w),Math.round(t.h)]});}}}
 // box-overlap (nov3 D14): text×button and button×button bounding boxes must not intersect.
 // Excludes ancestor/descendant pairs, different fixed layers, and intentional stacks marked [data-lint-stack].
 {const BTN_SEL='button,[role=button],a.button,input:not([type=hidden]),select,textarea';
  const stackOk=e=>!!e.closest('[data-lint-stack],[data-lint-skip],.gym-scene-label,svg,canvas');
  const clipR=e=>{let r={l:-1e9,t:-1e9,r:1e9,b:1e9};for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const o=getComputedStyle(a);if(/(auto|scroll|hidden|clip)/.test(o.overflowX+o.overflowY)){const q=a.getBoundingClientRect();r={l:Math.max(r.l,q.left),t:Math.max(r.t,q.top),r:Math.min(r.r,q.right),b:Math.min(r.b,q.bottom)};}}return r;};
  const cut=(x,c)=>({x:Math.max(x.x,c.l),y:Math.max(x.y,c.t),r:Math.min(x.x+x.w,c.r),b:Math.min(x.y+x.h,c.b)});
  const btns=[...document.querySelectorAll(BTN_SEL)].filter(e=>vis(e)&&!stackOk(e)&&!e.closest('.__aud')).map(e=>{let r=e.getBoundingClientRect();if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)){const c=getComputedStyle(e),pl=parseFloat(c.paddingLeft)+parseFloat(c.borderLeftWidth),pr=parseFloat(c.paddingRight)+parseFloat(c.borderRightWidth);r={left:r.left+pl,top:r.top,width:Math.max(0,r.width-pl-pr),height:r.height};}/* inputs: only the content box (value area) counts; an icon button inside the padding is an intentional stack */return {el:e,t:((e.innerText||e.value||e.getAttribute('aria-label')||'').trim()).slice(0,16),...cut({x:r.left,y:r.top,w:r.width,h:r.height},clipR(e))};}).filter(o=>o.r-o.x>2&&o.b-o.y>2&&o.b>0&&o.y<H);
  const txt=texts.filter(t=>!stackOk(t.el)).map(t=>({el:t.el,t:t.t,...cut(t,clipR(t.el))})).filter(o=>o.r-o.x>1&&o.b-o.y>1&&o.b>0&&o.y<H);
  const hit=(a,c)=>{const ix=Math.min(a.r,c.r)-Math.max(a.x,c.x),iy=Math.min(a.b,c.b)-Math.max(a.y,c.y);return ix>2&&iy>2?[Math.max(a.x,c.x),Math.max(a.y,c.y),ix,iy]:null;};
  const seen=new Set();const push=(kind,a,c,r)=>{const k=kind+desc(a.el)+a.t+desc(c.el)+c.t;if(seen.has(k))return;seen.add(k);out.push({kind,el:desc(a.el)+' × '+desc(c.el),text:a.t+' × '+c.t,rect:r.map(Math.round)});};
  for(const t of txt)for(const bt of btns){if(rel(t.el,bt.el)||fixedAnc(t.el)!==fixedAnc(bt.el))continue;const lb=bt.el.closest('label');if(lb&&lb.contains(t.el))continue;const r=hit(t,bt);if(r)push('text-btn-overlap',t,bt,r);}
  for(let i=0;i<btns.length;i++)for(let j=i+1;j<btns.length;j++){const a=btns[i],c=btns[j];if(rel(a.el,c.el)||fixedAnc(a.el)!==fixedAnc(c.el))continue;const r=hit(a,c);if(r)push('btn-overlap',a,c,r);}}
 // num-clipped (nov3 D14): key numbers (>=17px numerals) must fit their own box and their container.
 for(const e of document.querySelectorAll('body *')){const own=[...e.childNodes].filter(c=>c.nodeType===3).map(c=>c.textContent).join('').trim();if(!own||!/\d/.test(own)||!/^[\d\s.,:/+\-×x%]+$/.test(own)||e.closest('svg,canvas,.__aud,[data-lint-skip]'))continue;
  const cs=getComputedStyle(e);if(parseFloat(cs.fontSize)<17*k||!vis(e))continue;const r=e.getBoundingClientRect();if(!onScreen(r))continue;
  const rg=document.createRange();rg.selectNodeContents(e);const tr=rg.getBoundingClientRect();
  const par=e.parentElement.getBoundingClientRect();
  const over=cs.display!=='inline'&&e.scrollWidth>e.clientWidth+1?`scrollWidth ${e.scrollWidth}>${e.clientWidth}`:(tr.left<r.left-1||tr.right>r.right+1)?`text ${Math.round(tr.width)}px > box ${Math.round(r.width)}px`:(r.left<par.left-1||r.right>par.right+1)?`box exits parent ${desc(e.parentElement)}`:'';
  if(over)out.push({kind:'num-clipped',el:desc(e),text:own.slice(0,12),val:over,rect:R(e)});}
 if(document.documentElement.scrollWidth>W+1)out.push({kind:'h-overflow',el:'document',text:`scrollWidth ${document.documentElement.scrollWidth}>${W}`});
 /* app-align 2026-11-04: media-overflow / wrap-misalign / strip-no-hint (DESIGN-SPEC 对齐) */
 for(const m of document.querySelectorAll('video,img,iframe,canvas')){const r=m.getBoundingClientRect();if(r.width<8||r.height<8||m.closest('[data-lint-skip],.gym-scene,.gym-view-layer'))continue;const cs=getComputedStyle(m);if(cs.visibility==='hidden'||cs.display==='none')continue;let card=m.parentElement,scrolled=false;while(card&&card!==document.body){const o=getComputedStyle(card).overflowX;if(o!=='visible'){scrolled=true;break;}const cw=card.getBoundingClientRect().width;if(cw>0&&/(card|panel|stage|sheet|modal)/i.test(String(card.className?.baseVal??card.className)))break;card=card.parentElement;}if(scrolled)continue;/* inside a scroller/clipper = scrolled content, not overflow */const cr=card&&card!==document.body?card.getBoundingClientRect():{left:0,right:W};if(r.left<Math.max(0,cr.left)-2||r.right>Math.min(W,cr.right)+2)out.push({kind:'media-overflow',el:desc(m),text:(m.getAttribute('aria-label')||m.tagName).slice(0,20),val:`${Math.round(r.left)}..${Math.round(r.right)} vs ${Math.round(cr.left)}..${Math.round(cr.right)}`,rect:R(m)});}
 for(const box of document.querySelectorAll('*')){const cs=getComputedStyle(box);if(!/flex/.test(cs.display)||cs.flexWrap!=='wrap'||cs.flexDirection!=='row')continue;const kids=[...box.children].filter(c=>{const r=c.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(c).position!=='absolute';});if(kids.length<3)continue;const chipish=c=>/(chip|tag|badge|pill)/i.test(String(c.className?.baseVal??c.className));if(!/(chips|tags|pills|badges)/i.test(String(box.className))&&!kids.every(chipish))continue;if(!/^(normal|flex-start|start|left)$/.test(cs.justifyContent))continue;const rows=[];for(const c of kids){const r=c.getBoundingClientRect();let row=rows.find(x=>Math.abs(x.top-r.top)<4);if(!row)rows.push(row={top:r.top,left:r.left,hs:[]});row.left=Math.min(row.left,r.left);row.hs.push(r.height);}if(rows.length<2)continue;const l0=rows[0].left;const bad=rows.find(x=>Math.abs(x.left-l0)>2);const hs=rows.flatMap(x=>x.hs);const hBad=rows.some(x=>Math.max(...x.hs)-Math.min(...x.hs)>2&&kids.every(chipish));if(bad||hBad)out.push({kind:'wrap-misalign',el:desc(box),text:(box.innerText||'').trim().slice(0,20),val:bad?`row left ${Math.round(bad.left)}≠${Math.round(l0)}`:`heights ${Math.min(...hs)}-${Math.max(...hs)}`,rect:R(box)});}
 for(const s of document.querySelectorAll('*')){const cs=getComputedStyle(s);if(!/(auto|scroll)/.test(cs.overflowX)||s.scrollWidth<=s.clientWidth+4)continue;const r=s.getBoundingClientRect();if(r.width<40||r.height<16||r.height>160||s===document.documentElement||s===document.body)continue;if(!s.hasAttribute('data-hfade')&&!/mask|gradient/.test((cs.maskImage||cs.webkitMaskImage||'')+'')&&!s.closest('[data-lint-skip]'))out.push({kind:'strip-no-hint',el:desc(s),text:(s.innerText||'').trim().slice(0,20),val:`${s.scrollWidth}>${s.clientWidth}`,rect:R(s)});}
 const isMint=c=>{const m=c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);if(!m)return false;if(m[4]!==undefined&&+m[4]<0.08)return false;let [r,g,bb]=[+m[1]/255,+m[2]/255,+m[3]/255];const mx=Math.max(r,g,bb),mn=Math.min(r,g,bb),d=mx-mn;if(d<0.12)return false;let h=mx===g?60*((bb-r)/d+2):mx===r?60*(((g-bb)/d)%6):60*((r-g)/d+4);if(h<0)h+=360;return h>=95&&h<=185;};
 for(const e of document.querySelectorAll('body *')){if(e.closest('svg,canvas,.__aud,[data-allow-green],[data-lint-skip] *'))continue;const r=e.getBoundingClientRect();if(!onScreen(r)||!vis(e))continue;const cs=getComputedStyle(e);
  const hasText=[...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim());
  for(const [prop,v] of [['bg',cs.backgroundColor],['color',hasText?cs.color:''],['border',cs.borderTopWidth!=='0px'?cs.borderTopColor:'']])if(v&&isMint(v)){out.push({kind:'mint',el:desc(e),text:(e.innerText||'').trim().slice(0,16),val:prop+':'+v,rect:R(e)});break;}
  if(/gradient/.test(cs.backgroundImage)&&/rgb/.test(cs.backgroundImage)&&(cs.backgroundImage.match(/rgba?\([^)]+\)/g)||[]).some(isMint))out.push({kind:'mint',el:desc(e),text:(e.innerText||'').trim().slice(0,16),val:'gradient',rect:R(e)});
  if(hasText&&r.width>2&&!e.classList.contains('sr-only')&&((e.scrollWidth>e.clientWidth+2&&/(hidden|clip)/.test(cs.overflowX))||(e.scrollHeight>e.clientHeight+2&&/(hidden|clip)/.test(cs.overflowY)&&cs.display!=='inline')))out.push({kind:cs.textOverflow==='ellipsis'?'text-ellipsis':'text-clipped',el:desc(e),text:(e.innerText||'').slice(0,24),rect:R(e)});
  if(/^(INPUT|SELECT)$/.test(e.tagName)&&r.width>2&&!/^(checkbox|radio|range|hidden|file|color)$/.test(e.type)){const cv=(window.__qaCv||=document.createElement('canvas')).getContext('2d');cv.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;const isDate=/^(date|time|datetime-local|month)$/.test(e.type);const txt=e.tagName==='SELECT'?(e.selectedOptions[0]?.text||''):isDate?({date:'2026/11/02',time:'23:59','datetime-local':'2026/11/02 23:59',month:'2026年11月'})[e.type]:(e.value||e.placeholder||'');const avail=e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-((e.tagName==='SELECT'||isDate)?22:0);const need=cv.measureText(txt).width;if(txt&&need>avail+1)out.push({kind:'field-truncated',el:desc(e),text:txt.slice(0,24),need:Math.round(need),avail:Math.round(avail),rect:R(e)});}
  if(hasText&&r.width>2&&!e.closest(EXEMPT_FS)){const own=[...e.childNodes].filter(c=>c.nodeType===3&&c.textContent.trim());const txt=own.map(c=>c.textContent).join('').trim();const lines=n=>{const rg=document.createRange();rg.selectNodeContents(n);return new Set([...rg.getClientRects()].filter(q=>q.width>0).map(q=>Math.round(q.top))).size};
   const blockTxt=(e.innerText||'').trim();const nl=Math.max(...own.map(lines),0);
   if(txt.length<=10&&(txt.match(/[\u4e00-\u9fff]/g)||[]).length<=4&&!/\n/.test(blockTxt)&&nl>1)out.push({kind:'short-wrap',el:desc(e),parent:desc(e.parentElement)+' < '+desc(e.parentElement.parentElement),text:txt,rect:R(e)});
   if(k===1&&(/^H[1-4]$/.test(e.tagName)||/(^|[-_])title\b/.test(e.className.baseVal??e.className))&&blockTxt.length<=24&&!/\n/.test(blockTxt)&&e.closest('.panel,[class*=card],article')){const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.3;if(r.height>lh*1.6)out.push({kind:'title-lines',el:desc(e),text:blockTxt.slice(0,24),rect:R(e)});}
   const parse=c=>{let m=c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);if(m)return [+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]];m=c.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?/);if(m)return [m[1]*255,m[2]*255,m[3]*255,m[4]===undefined?1:+m[4]];return null};
   // walk up compositing translucent layers; gradient/image or unparseable colour (oklab etc.) => unknown, skip
   let bg=null,img=false;const layers=[];for(let a=e;a;a=a.parentElement){const s=getComputedStyle(a);if(s.backgroundImage!=='none'){img=true;break}const c=parse(s.backgroundColor);if(!c){img=true;break}if(c[3]>=0.95){bg=c;break}if(c[3]>0)layers.push(c)}
   if(!img){bg=bg||[255,255,255,1];for(const L of layers.reverse())bg=[0,1,2].map(k=>L[k]*L[3]+bg[k]*(1-L[3])).concat(1);}
   if(!img&&cs.opacity==='1'&&!e.closest('[disabled],[aria-disabled=true],.sr-only')){const fg=parse(cs.color);if(fg){const f=[0,1,2].map(k=>fg[k]*fg[3]+bg[k]*(1-fg[3]));const Lm=v=>{const [a,b2,c]=v.map(x=>{x/=255;return x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4});return 0.2126*a+0.7152*b2+0.0722*c};const l1=Lm(f),l2=Lm(bg),cr=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);const big=parseFloat(cs.fontSize)>=24*k||(parseFloat(cs.fontSize)>=18.66*k&&+cs.fontWeight>=700);const brandPrimary=f.every(x=>x>250)&&+cs.fontWeight>=600&&Math.abs(bg[0]-255)<20&&bg[1]>80&&bg[1]<125&&bg[2]<50; /* DESIGN-SPEC primary: white 600+ on brand orange */ if(!brandPrimary&&cr<(big?3:4.5)-0.01)out.push({kind:'contrast',el:desc(e),text:txt.slice(0,16),val:cr.toFixed(2),fg:cs.color,bg:bg.map(Math.round).join(','),rect:R(e)});}}}
  {const c=(cs.backgroundColor.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/)||[]);if(c[1]&&!(c[4]!==undefined&&+c[4]<0.08)){const [rr,gg,bb2]=[+c[1],+c[2],+c[3]];if(gg>rr&&gg>=bb2&&gg-Math.min(rr,bb2)>=2&&!e.closest('[data-allow-green],[data-allow-color]'))out.push({kind:'green-tint-bg',el:desc(e),text:(e.innerText||'').trim().slice(0,16),val:cs.backgroundColor,rect:R(e)});}}
  if(e.matches('button,[role=button],a.btn,a[class*=btn],a[class*=button],input[type=submit]')&&!e.closest('nav')&&cs.display!=='inline'&&!e.matches('[data-lint-skip],[data-testid^=hotspot],[data-testid^=gym-muscle-action-pill],[data-testid=mgym-video-toggle],.food-row-main,.theme-skin-option,[data-testid=gym-prog-log-set],.gym-picker:not(.is-icon-grid)>button,.gym-scene-label,.gym-grid-machine,[data-testid=ex-demo-thumb],[data-lint-skip] *')){ // map hotspots + list-row cards are not buttons in the 3-size scale
   const hgt=Math.round(r.height/(1));const bh=hgt; // visual height at 100%: buttons scale with text at 150% -> check only at 100
   if(k===1&&!near(bh,BTN))out.push({kind:'btn-height',el:desc(e),text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,16),val:bh,rect:R(e)});}
  if(e.matches('a,button,[role=button],input:not([type=hidden]),select,textarea,summary,label[for]')&&!(e.matches('a')&&cs.display==='inline')&&!(e.matches('label[for]')&&!document.getElementById(e.htmlFor)?.matches('input[type=checkbox],input[type=radio]'))){ /* a caption label for a text field is not the target; its field is */
   // hit area: rect or ::before/::after expansion
   let hh=r.height,hw=r.width;for(const ps of ['::before','::after']){const p=getComputedStyle(e,ps);if(p.content!=='none'&&p.position==='absolute'){const pw=parseFloat(p.width),ph=parseFloat(p.height);if(pw)hw=Math.max(hw,pw);if(ph)hh=Math.max(hh,ph);const t=parseFloat(p.top),bt=parseFloat(p.bottom),l=parseFloat(p.left),rr=parseFloat(p.right);if(t<0||bt<0)hh=Math.max(hh,r.height-(t<0?t:0)-(bt<0?bt:0));if(l<0||rr<0)hw=Math.max(hw,r.width-(l<0?l:0)-(rr<0?rr:0));}}
   if(e.matches('input[type=checkbox],input[type=radio]')){const l=e.closest('label');if(l){const lr=l.getBoundingClientRect();hh=Math.max(hh,lr.height);hw=Math.max(hw,lr.width);}}
   if((hh<43.5||hw<43.5)&&!e.classList.contains('sr-only'))out.push({kind:'hit<44',el:desc(e),text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,16),val:`${Math.round(hw)}x${Math.round(hh)}`,rect:R(e)});}
 }
 for(const sv of document.querySelectorAll('svg')){const r=sv.getBoundingClientRect();if(!onScreen(r)||!vis(sv))continue;if(sv.closest('canvas,[data-lint-skip],[class*=ring],[class*=chart],[class*=logo],[class*=brand],[class*=wordmark],[class*=hero],[class*=illus]'))continue;if(r.width>40||r.height>40)continue;
  if(!ICON.some(x=>Math.abs(Math.round(r.width)-x)<=0.6||Math.abs(Math.round(r.width)-x*k)<=0.6)||Math.abs(r.width-r.height)>1)out.push({kind:'icon-size',el:desc(sv.parentElement)+'>svg'+(sv.classList.length?'.'+[...sv.classList][0]:''),val:`${Math.round(r.width)}x${Math.round(r.height)}`,rect:R(sv)});
  if(sv.classList.contains('lucide')){const sw=getComputedStyle(sv).strokeWidth||sv.getAttribute('stroke-width');if(Math.abs(parseFloat(sw)-1.75)>0.01)out.push({kind:'icon-stroke',el:desc(sv.parentElement)+'>svg',val:sw,rect:R(sv)});}}
 // ---- nov3 rules: card padding/radius, sibling left edges, mixed icons in a row, orphan char wraps, off-palette colour ----
 {const CP=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--card-pad'))||16;
  const isCard=e=>e.matches('.panel,.card,[class*="-card"]:not([class*="-card-"]),article.pg-card,.pg-card')&&!e.matches('[data-lint-skip],button,a,label,li,input,[class*=stat],[class*=tile],[class*=pill],[class*=chip]');
  const cards=[...document.querySelectorAll('main *')].filter(e=>{if(!isCard(e)||!vis(e))return false;const r=e.getBoundingClientRect();if(!onScreen(r)||r.width<W*0.6)return false;let a=e.parentElement;while(a){if(isCard(a))return false;a=a.parentElement;}if(fixedAnc(e))return false;return true;});
  for(const c of cards){const cs=getComputedStyle(c);const pl=parseFloat(cs.paddingLeft),pr=parseFloat(cs.paddingRight),rad=parseFloat(cs.borderTopLeftRadius);
   if(Math.abs(pl-CP)>1||Math.abs(pr-CP)>1)out.push({kind:'card-pad',el:desc(c),text:(c.innerText||'').trim().slice(0,16),val:`${pl}/${pr} want ${CP}`,rect:R(c)});
   if(Math.abs(rad-20)>0.6&&rad>0)out.push({kind:'card-radius',el:desc(c),text:(c.innerText||'').trim().slice(0,16),val:rad,rect:R(c)});}
  // stacked full-width cards in the page column should share left + right edges
  const col=cards.filter(c=>c.getBoundingClientRect().width>W*0.8);
  for(let i=1;i<col.length;i++){const a=col[i-1].getBoundingClientRect(),c=col[i].getBoundingClientRect();if(c.top<a.bottom-2)continue;
   if((Math.abs(a.left-c.left)>1.5||Math.abs(a.right-c.right)>1.5)&&!(col[i-1].matches('[data-testid=muscle-navigator]')&&col[i].matches('[data-testid=coach-video-player]')))/* coach video card after the muscle navigator is intentionally inset (accepted by owner) (coach video inside muscle navigator, nov3 D12) */out.push({kind:'edge-misalign',el:desc(col[i-1])+' / '+desc(col[i]),text:(col[i].innerText||'').trim().slice(0,16),val:`${Math.round(a.left)}-${Math.round(a.right)} vs ${Math.round(c.left)}-${Math.round(c.right)}`,rect:R(col[i])});}}
 {const rows=new Map();for(const sv of document.querySelectorAll('main svg.lucide, main svg.ds-icon, [role=dialog] svg.lucide')){const r=sv.getBoundingClientRect();if(!onScreen(r)||!vis(sv)||r.width>40)continue;
   let row=sv.parentElement;while(row&&row!==document.body){const d=getComputedStyle(row).display;if(/flex|grid|block/.test(d)&&!/inline/.test(d))break;row=row.parentElement;}
   if(!row)continue;const key=row;const arr=rows.get(key)||[];arr.push({w:Math.round(r.width),y:Math.round(r.top+r.height/2),sv});rows.set(key,arr);}
  for(const [row,arr] of rows){const ys=arr.filter(a=>Math.abs(a.y-arr[0].y)<=6);const ws=new Set(ys.map(a=>a.w));if(ys.length>1&&ws.size>1)out.push({kind:'icon-mixed',el:desc(row),text:(row.innerText||'').trim().slice(0,16),val:[...ws].join('/'),rect:R(row)});}}
 {for(const tn of (()=>{const a=[];const t2=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let x;while(x=t2.nextNode())a.push(x);return a})()){const t=tn.textContent.trim();const el=tn.parentElement;if(!el||t.length<3||!/[\u4e00-\u9fff]/.test(t)||el.closest('svg,script,style,.__aud,input,select,[data-lint-skip]')||!vis(el))continue;
   const rg=document.createRange();rg.selectNodeContents(tn);const rs=[...rg.getClientRects()].filter(q=>q.width>0.5);if(rs.length<2)continue;const lines=[];for(const q of rs){const L=lines.find(l=>Math.abs(l.top-q.top)<3);if(L){L.w+=q.width;}else lines.push({top:q.top,w:q.width,q});}
   if(lines.length<2)continue;const last=lines[lines.length-1];const fsz=parseFloat(getComputedStyle(el).fontSize);if(!onScreen(last.q))continue;
   if(last.w<fsz*1.6&&!el.closest('[data-lint-orphan-ok]'))/* data-lint-orphan-ok: long CJK body copy already on text-wrap-style:pretty; residual short last line accepted (nov3 D12) */out.push({kind:'orphan-wrap',el:desc(el),text:t.slice(-12),val:`last line ${Math.round(last.w)}px`,rect:R(el)});}}
 {const P=['#FAF3EB','#FFFFFF','#1E1812','#6E6256','#9A8E82','#F07427','#FF5414','#FFE8D6','#EDE3D5'];
  const hsl=(r,g,b)=>{r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,l=(mx+mn)/2;if(!d)return [0,0,l];const s=d/(1-Math.abs(2*l-1));let h=mx===r?60*(((g-b)/d)%6):mx===g?60*((b-r)/d+2):60*((r-g)/d+4);if(h<0)h+=360;return [h,s,l]};
  const bad=v=>{const m=v&&v.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);if(!m||(m[4]!==undefined&&+m[4]<0.3))return null;const [h,sat,l]=hsl(+m[1],+m[2],+m[3]);
   if(sat>0.25&&l>0.12&&l<0.95&&!(h<=48||h>=345))return 'hue '+Math.round(h);
   if(+m[3]>+m[1]+6&&l>0.08&&l<0.97)return 'cool-grey';return null};
  const seenC=new Set();for(const e of document.querySelectorAll('body *')){if(e.closest('svg,canvas,img,video,.__aud,[data-allow-color],[data-allow-green],[class*=illus],[class*=thumb],[class*=avatar],[class*=muscle],[class*=body-map],[class*=gym-scene]'))continue;const r=e.getBoundingClientRect();if(!onScreen(r)||!vis(e))continue;const cs=getComputedStyle(e);const hasText=[...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim());
   for(const [prop,v] of [['bg',cs.backgroundColor],['color',hasText?cs.color:''],['border',cs.borderTopWidth!=='0px'&&cs.borderTopStyle!=='none'?cs.borderTopColor:'']]){const why=bad(v);if(why){const k2=desc(e)+prop+v;if(seenC.has(k2))break;seenC.add(k2);out.push({kind:'off-palette',el:desc(e),text:(e.innerText||'').trim().slice(0,16),val:`${prop}:${v} (${why})`,rect:R(e)});break;}}}}

 // term-break (nov3 D13): short label cards must not split a CJK term across lines (e.g. 斜|方肌, T|杠). Breaks next to separators (space & / · 、 ，) are fine.
 {const CJK=/[\u3400-\u9fff]/,SEP=/[\s&\/·、，,（）()]/;
  for(const el of document.querySelectorAll('button strong,button small,button>span,[class*=tag] strong,[class*=tag] small,[class*=chip] strong,[class*=chip] small,[class*=label] strong,[class*=label] small')){
   if(!vis(el)||el.closest('[data-lint-skip]'))continue;const tx=(el.textContent||'').trim();if(tx.length<2||tx.length>18)continue;const r0=el.getBoundingClientRect();if(!onScreen(r0))continue;
   const tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let prev=null,hit=null;
   for(let tn=tw.nextNode();tn&&!hit;tn=tw.nextNode()){const v=tn.nodeValue;if(prev&&prev.p!==tn.parentElement)prev=null;/* a break between separate inline elements (name | badge) is not a term break */for(let i=0;i<v.length;i++){const ch=v[i];if(/\s/.test(ch))continue;const rg=document.createRange();rg.setStart(tn,i);rg.setEnd(tn,i+1);const q=rg.getClientRects()[0];if(!q)continue;
     if(prev&&q.top>prev.q.top+q.height*0.5&&!SEP.test(prev.ch)&&!SEP.test(ch)&&(CJK.test(prev.ch)||CJK.test(ch))&&!(/\s/.test(v[i-1]||''))){hit=prev.ch+'|'+ch;break;}prev={ch,q,p:tn.parentElement};}}
   if(hit)out.push({kind:'term-break',el:desc(el),text:tx,val:hit,rect:R(el)});}}
 // figure-low-vis (nov3 D13): illustration svg/img must be clearly visible: effective opacity >= .6, paint refs resolvable to a rendered <defs>, contrast >= 3:1 vs bg
 {const lum=c=>{const m=(c||'').match(/[\d.]+/g);if(!m)return null;const [r,g,b]=m.slice(0,3).map(x=>{x=+x/255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b;};
  const cr=(a,b)=>{const L1=Math.max(a,b),L2=Math.min(a,b);return (L1+.05)/(L2+.05);};
  const bgOf=e=>{for(let p=e;p;p=p.parentElement){const c=getComputedStyle(p).backgroundColor;const m=c.match(/[\d.]+/g);if(m&&(m.length<4||+m[3]>0.5))return c;}return 'rgb(255,255,255)';};
  for(const f of document.querySelectorAll('svg[role=img],img')){const r=f.getBoundingClientRect();if(r.width<80||r.height<80||!onScreen(r)||!vis(f)||f.closest('[data-lint-skip]'))continue;
   let op=1;for(let p=f;p;p=p.parentElement)op*=+getComputedStyle(p).opacity;const bg=lum(bgOf(f.parentElement||f));let why='';
   if(op<0.6)why=`opacity ${op.toFixed(2)}`;
   else if(f.tagName==='svg'){let best=0,broken=0,n=0;for(const sh of f.querySelectorAll('path,circle,rect,ellipse,polygon')){const cs=getComputedStyle(sh);if(cs.display==='none')continue;n++;let fill=cs.fill;const u=fill.match(/url\("?#([^")]+)"?\)/);
     if(u){const g=document.getElementById(u[1]);if(!g||!(g.closest('svg')&&g.closest('svg').checkVisibility&&g.closest('svg').checkVisibility())){broken++;continue;}const st=g.querySelector('stop');fill=st?getComputedStyle(st).stopColor:'';}
     const L=lum(fill);if(L!=null&&bg!=null)best=Math.max(best,cr(L,bg));if(parseFloat(cs.strokeWidth)>=1&&!/url|none/.test(cs.stroke)){const Ls=lum(cs.stroke);if(Ls!=null&&bg!=null)best=Math.max(best,cr(Ls,bg));}}
    if(n&&broken>=n/2)why=`paint refs unresolved ${broken}/${n}`;else if(n&&best<3)why=`max contrast ${best.toFixed(2)}:1`;}
   if(why)out.push({kind:'figure-low-vis',el:desc(f),text:f.getAttribute('aria-label')||f.alt||'',val:why,rect:R(f)});}}
 return out;};

const summary={};const all=[];
for(const scale of SCALES)for(const w of WIDTHS){
 const h=w>=700?900:844;
 const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:true,hasTouch:true,userAgent:UA,locale:'zh-CN',storageState:state});
 const out=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:true,hasTouch:true,userAgent:UA,locale:'zh-CN'});
 for(const c of [ctx,out])if(scale!==100)await c.addInitScript(sc=>{const ap=()=>{try{const host=document.head||document.documentElement;if(host&&!document.getElementById('__qa_fs')){const st=document.createElement('style');st.id='__qa_fs';st.textContent='html{font-size:'+sc+'% !important}'+' *{transition-property:none !important}';host.appendChild(st);}}catch(e){}/* stylesheet, not inline: hydration rewrites <html style> (nov3 gym 8-10px phantoms) */document.documentElement.style.setProperty('--text-scale',String(sc/100));document.documentElement.setAttribute('data-text-scale',String(sc));};ap();document.addEventListener('DOMContentLoaded',ap);setInterval(ap,100);},scale);
 const emp=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:true,hasTouch:true,userAgent:UA,locale:'zh-CN',storageState:emptyState});
 if(scale!==100)await emp.addInitScript(sc=>{const ap=()=>{try{const host=document.head||document.documentElement;if(host&&!document.getElementById('__qa_fs')){const st=document.createElement('style');st.id='__qa_fs';st.textContent='html{font-size:'+sc+'% !important}'+' *{transition-property:none !important}';host.appendChild(st);}}catch(e){}/* stylesheet, not inline: hydration rewrites <html style> (nov3 gym 8-10px phantoms) */document.documentElement.setAttribute('data-text-scale',String(sc));};ap();document.addEventListener('DOMContentLoaded',ap);setInterval(ap,100);},scale);
 const str=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:true,hasTouch:true,userAgent:UA,locale:'zh-CN',storageState:strState});
 if(scale!==100)await str.addInitScript(sc=>{const ap=()=>{try{const host=document.head||document.documentElement;if(host&&!document.getElementById('__qa_fs')){const st=document.createElement('style');st.id='__qa_fs';st.textContent='html{font-size:'+sc+'% !important}'+' *{transition-property:none !important}';host.appendChild(st);}}catch(e){}document.documentElement.setAttribute('data-text-scale',String(sc));};ap();document.addEventListener('DOMContentLoaded',ap);setInterval(ap,100);},scale);
 const pm=await ctx.newPage(),po=await out.newPage(),pe=await emp.newPage(),ps=await str.newPage();
 const ACT={HOMEFOLD:['/','[data-testid=dashboard-hero-details]'],REMIND:['/training',"[data-testid=training-more-menu] > button?|button:has-text('打卡提醒'), button:has-text('提醒 ')"],GUIDE:['/training',"[data-testid=training-more-menu] > button?|button:has-text('玩法引导')"],GYM3D:['/training/gym','[data-testid=gym-view-muscle]?|[data-testid=gym-view-3d]:visible?'],GYM2D:['/training/gym','[data-testid=gym-view-muscle]?|[data-testid=gym-view-2d]:visible'],GYMLIST:['/training/gym','[data-testid=gym-view-muscle]?|[data-testid=gym-view-list]:visible'],GYMMUSCLE:['/training/gym','[data-testid=gym-view-muscle]?|[data-testid=gym-view-muscle]'],MDRAWER:['/training/gym?mode=program&layout=minimal','[data-testid=mgym-open-muscle-drawer]'],FOCUS:['/training/gym?mode=program&layout=minimal','[data-testid=mgym-timer-pill]|[data-testid=mgym-timer-pill]'],PDETAIL:['/programs/'+PSLUG,null],PMINE:['/programs/mine/'+MINE,null]};
 for(const route of ROUTES){
  const isEmpty=route.startsWith('EMPTY:'),isStr=route.startsWith('STR:');const r0=isEmpty?route.slice(6):isStr?route.slice(4):route;const act=ACT[r0];
  const p=isStr?ps:isEmpty?pe:/^\/(login|register|welcome|forgot-password|reset-password)/.test(r0)?po:pm;const url=act?act[0]:r0;
  // A busy browser may time out while scrolling/clicking; retry the entire
  // scenario once from a fresh navigation, never suppress lint findings.
  for(let attempt=0;attempt<2;attempt++){
  try{await p.goto(BASE+url,{waitUntil:'load',timeout:60000});await p.waitForLoadState('networkidle',{timeout:8000}).catch(()=>{});await p.evaluate(()=>document.fonts&&document.fonts.ready);await p.waitForTimeout(1500);
   if(act&&act[1])for(let sel of act[1].split('|')){const opt=sel.endsWith('?');if(opt)sel=sel.slice(0,-1);const L=p.locator(sel).first();if(opt&&!(await L.isVisible().catch(()=>false)))continue;await L.evaluate(e=>e.scrollIntoView({block:'center'})).catch(()=>{});await L.click({timeout:30000});await p.waitForTimeout(1500);}
   // settle: finish running CSS animations/transitions so we never measure a mid-animation frame (nov3: 33px/17px phantom widths)
   await p.evaluate(()=>{for(const a of document.getAnimations())try{if(a.effect&&a.effect.getTiming().iterations!==Infinity)a.finish()}catch{}});
   if(scale!==100)await p.evaluate(sc=>{try{const host=document.head||document.documentElement;if(host&&!document.getElementById('__qa_fs')){const st=document.createElement('style');st.id='__qa_fs';st.textContent='html{font-size:'+sc+'% !important}'+' *{transition-property:none !important}';host.appendChild(st);}}catch(e){}/* stylesheet, not inline: hydration rewrites <html style> (nov3 gym 8-10px phantoms) */document.documentElement.setAttribute('data-text-scale',String(sc));},scale);
   await p.waitForTimeout(300);
   if(SHOTS_ALL.includes(w)){fs.mkdirSync(OUT+'/full',{recursive:true});await p.screenshot({path:`${OUT}/full/${TAG}-${scale}-${w}-${route.replace(/[^a-z0-9]+/gi,'_')||'home'}.png`,fullPage:!act||!act[1]});}
   const SH=await p.evaluate(()=>document.documentElement.scrollHeight);const iss=[];const seen=new Set();
   for(let y=0;y<Math.min(SH,h*5);y+=h-100){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(150);if(scale!==100)await p.evaluate(sc=>{let st=document.getElementById('__qa_fs');if(!st){st=document.createElement('style');st.id='__qa_fs';document.head.appendChild(st);}st.textContent='html{font-size:'+sc+'% !important}'+' *{transition-property:none !important}';},scale);const got=await p.evaluate(LINT,scale);
    for(const g of got){const kk=g.kind+g.el+g.text+(g.val||'');if(seen.has(kk))continue;seen.add(kk);g.y=y;iss.push(g);}
    if(process.env.SHOTS&&got.some(g=>/overlap|covered|nav-cover|h-overflow|clipped/.test(g.kind))){const f=`${OUT}/shots/${TAG}-${scale}-${w}-${(route.replace(/[^a-z0-9]+/gi,'_')||'home')}-y${y}.png`;
     await p.evaluate(list=>{for(const g of list)if(g.rect&&/overlap|covered|nav-cover|clipped/.test(g.kind)){const d=document.createElement('div');d.className='__aud';Object.assign(d.style,{position:'fixed',left:g.rect[0]+'px',top:g.rect[1]+'px',width:g.rect[2]+'px',height:g.rect[3]+'px',outline:'2px solid #f0f',zIndex:2147483647,pointerEvents:'none'});document.body.appendChild(d);}},got);
     await p.screenshot({path:f});await p.evaluate(()=>document.querySelectorAll('.__aud').forEach(e=>e.remove()));}}
   for(const i of iss){all.push({scale,w,route,...i});const key=`${scale}|${w}`;summary[key]??={};summary[key][i.kind]=(summary[key][i.kind]||0)+1;}
   console.log(scale,w,route,iss.length);break;
  }catch(e){if(attempt===0&&e.name==='TimeoutError'){console.log('RETRY',scale,w,route,e.message.replace(/\s+/g,' ').slice(0,200));continue;}if(process.env.DBG)try{const rs=[];for(let i=0;i<8;i++){rs.push(await p.evaluate(()=>[...document.querySelectorAll('.gym-float-view button')].map(b=>{const r=b.getBoundingClientRect();return (r.x|0)+','+(r.y|0)}).join(' ')+' sy='+scrollY+' h='+document.documentElement.scrollHeight));await p.waitForTimeout(150);}console.log('DBG',rs.join(' | '));}catch{}console.log('ERR',scale,w,route,e.message.replace(/\s+/g,' ').slice(0,1500));break;}
  }
 }
 await ctx.close();await out.close();await emp.close();await str.close();
}
fs.writeFileSync(`${OUT}/${TAG}-issues.json`,JSON.stringify(all,null,1));
const kinds=[...new Set(all.map(a=>a.kind))].sort();
let md=`| scale|w | ${kinds.join(' | ')} |\n|---|${kinds.map(()=>'---').join('|')}|\n`;
for(const [k,v] of Object.entries(summary))md+=`| ${k} | ${kinds.map(x=>v[x]||0).join(' | ')} |\n`;
md+=`| **total** | ${kinds.map(x=>all.filter(a=>a.kind===x).length).join(' | ')} |\n`;
fs.writeFileSync(`${OUT}/${TAG}-summary.md`,md);console.log(md);console.log('TEMP_USER',me.user?.id);
await b.close();

qaClean.after(BASE,QA_SINCE);