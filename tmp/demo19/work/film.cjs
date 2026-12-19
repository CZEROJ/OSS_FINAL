const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const dir=path.resolve('tmp/demo19'), work=dir+'/work/';
const load=n=>JSON.parse(fs.readFileSync(work+n+'.json','utf8'));
const seed=load('seed');
const sleep=n=>new Promise(r=>setTimeout(r,n));
const route={weekly:'#todo?view=week',today:'#todo?view=today',calendar:'#calendar',all:'#todo'};
const mode=process.argv[2]||'base';
(async()=>{
const server=await(await import('vite')).createServer({configFile:false,envDir:false,server:{host:'127.0.0.1',port:5202,strictPort:true},plugins:[(await import('@vitejs/plugin-react')).default()]});
await server.listen();const url=server.resolvedUrls.local[0];const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const page=async(view,state,opts={})=>{
 const {w=1480,h=1100,corner='bottom-left',panel=[605,505],scale=1.5,mobile=false,dark=false,assets=[],reduced=false}=opts;
 const p=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:scale,isMobile:mobile,hasTouch:mobile,locale:'ko-KR',timezoneId:'Asia/Seoul',reducedMotion:reduced?'reduce':'no-preference'});
 p.setDefaultTimeout(6000);p.on('pageerror',err=>console.error('Page error',err.message));await p.clock.setFixedTime(new Date('2026-12-19T12:20:00+09:00'));
 const results=assets.map(load);
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin!==new URL(url).origin)return r.fulfill({status:404,body:''});
  if(u.pathname==='/api/week-agent'){
    const data=r.request().postDataJSON(),answer=results.find(a=>a.history.at(-1).message===data.message);
    if (!answer || !answer.calls[data.steps.length])return r.fulfill({status:400,json:{error:'missing capture record'}});
    await sleep(620);return r.fulfill({json:{parts:answer.calls[data.steps.length]}});
  }
  if(u.pathname==='/api/assignments')return r.fulfill({json:state.assignments});
  if(u.pathname.startsWith('/api/'))return r.fulfill({json:[]});
  return r.continue();
 });
 await p.addInitScript(({state,corner,panel,dark})=>{
  const store=(k,v)=>localStorage.setItem('planner-'+k,JSON.stringify(v));
  store('todos',state.todos);store('day-blocks',state.blocks);store('study-timer',state.study);store('theme',dark);
  store('github-login','demo');store('gemini-position',corner);store('gemini-panel-size',{width:panel[0],height:panel[1]});
  sessionStorage.setItem('planner-week-agent-conversation',JSON.stringify(state.history));
 },{state,corner,panel,dark});
 await p.goto(url+route[view],{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);await p.mouse.move(3,3);
 return p;
};
const snap=async(p,key,clip,frames=false)=>{
 const png=await p.screenshot({path:dir+'/'+key+'.png',caret:'hide',clip,scale:frames?'css':'device'});return png;
};
async function box(p,selector,pad=16){const b=await p.locator(selector).first().boundingBox();const {width:w,height:h}=p.viewportSize();const x=Math.max(0,Math.floor(b.x-pad)),y=Math.max(0,Math.floor(b.y-pad));return{x,y,width:Math.min(w-x,Math.ceil(b.width+pad*2)),height:Math.min(h-y,Math.ceil(b.height+pad*2))}}
async function open(p){await p.locator('.week-chat-launch').click();await p.mouse.move(3,3);await p.waitForTimeout(270)}
async function close(p){await p.locator('.week-chat-close').click();await p.mouse.move(3,3)}
async function ask(p,name,hide=false){
 const field=p.locator('.week-chat-form textarea');await field.fill(load(name).history.at(-1).message);await field.press('Enter');
 if(hide)await close(p);await p.waitForFunction(id=>{const t=JSON.parse(sessionStorage.getItem('planner-week-agent-conversation')||'[]');return t.at(-1)?.message===id;},load(name).history.at(-1).message);
}
async function captureBase(){
 const p=await page('weekly',seed,{panel:[608,679],assets:['consult','lms']});
 await snap(p,'plan/01_상담_전_주간_목록');await open(p);await snap(p,'gemini/01_플로팅_챗봇');
 await ask(p,'consult');await p.waitForTimeout(2750);await snap(p,'plan/02_시험_대비_학습_상담');
 await snap(p,'gemini/02_시험_공부_방법_상담',await box(p,'.week-chat-position',10));await p.close();
 const l=await page('weekly',seed,{h:1210,assets:['lms'],panel:[633,681]});await open(l);await ask(l,'lms');await l.waitForTimeout(200);await snap(l,'gemini/03_LMS_과제_제출_현황');
 await snap(l,'gemini/04_과제_마감_차트',await box(l,'.week-chat-position',12));await close(l);
 console.log('weekly controls',await l.locator('.weekly-sheet').innerText().then(t=>t.slice(0,150)));
 const tg=l.getByText('이번주 과제 일정',{exact:false});if(await tg.count()){await tg.first().click();await l.waitForTimeout(320);await snap(l,'extra/01_LMS_과제_칸반');}
 await l.close();
 const m=await page('weekly',seed,{w:412,h:960,scale:3,mobile:true,assets:['lms'],panel:[412,754]});await open(m);await ask(m,'lms');await m.waitForTimeout(320);await snap(m,'gemini/05_모바일_과제_차트');await close(m);
 await m.getByRole('button',{name:'메뉴 열기'}).click();await m.waitForTimeout(320);await snap(m,'extra/03_모바일_사이드바');await m.close();
}
async function captureMotion(isDay){
 const state=load(isDay?'assign':'consult');const name=isDay?'hours':'assign';
 if(isDay)state.history=[];
 const p=await page(isDay?'today':'weekly',state,{w:1480,h:isDay?1040:1110,assets:[name,'dayview'].filter(n=>fs.existsSync(work+n+'.json')),panel:isDay?[565,461]:[615,573]});
 if(isDay){await p.locator('.plan-scroll').evaluate(el=>el.scrollTop=64*12);await snap(p,'today/01_자동_배정_전');}
 await open(p);const field=p.locator('.week-chat-form textarea');await field.fill(load(name).history.at(-1).message);
 await snap(p,isDay?'today/02_리허설을_피한_자동_배정_요청':'plan/03_상담_후_목록_배정_요청');
 await ask(p,name,true);await p.waitForSelector('.week-move-flight',{state:'attached',timeout:1700});
 const n=await p.locator('.week-move-flight').count();console.log(name,'flying',n);
 const prog=async t=>p.evaluate(t=>{for(const a of document.querySelector('.week-move-layer[data-active]').getAnimations({subtree:true})){a.pause();a.currentTime=t;}},t);
 const begin=isDay?'today/03_세_항목_끌어올리기':'plan/04_요일별_항목_들어올리기';
 const middle=isDay?'today/04_시간표로_동시_이동':'plan/05_주말_목록으로_자동_이동';
 const near=isDay?'today/05_시간대별_블록_놓기':'plan/06_토요일과_일요일에_놓기';
 const crop=isDay?{x:272,y:310,width:1160,height:650}:{x:267,y:318,width:1175,height:722};
 for(const [t,f] of [[610,begin],[isDay?1170:1020,middle],[isDay?1300:1470,near]]){await prog(t);await snap(p,f);}
 await prog(1280);await snap(p,isDay?'today/06_커서와_이동_경로_확대':'plan/07_커서와_주간_배정_확대',crop);
 await p.evaluate(()=>{for(const a of document.querySelector('.week-move-layer[data-active]').getAnimations({subtree:true}))a.finish()});
 if(isDay){
   await p.waitForSelector('.plan-flight-cursor',{state:'attached'});await prog(590);await snap(p,'today/07_길이_자동_조절',crop);
   await prog(835);await snap(p,'today/08_1시간_블록_완성_직전');
   await p.evaluate(()=>{for(const a of document.querySelector('.week-move-layer[data-active]').getAnimations({subtree:true}))a.finish()});
 }
 await p.waitForTimeout(260);await snap(p,isDay?'today/09_배정된_오늘_시간표':'plan/08_주말_학습_목록_반영');await open(p);
 await snap(p,isDay?'today/10_배정_완료_답변과_시간표':'plan/09_목록_변경_결과와_답변');
 if(isDay&&fs.existsSync(work+'dayview.json')){await ask(p,'dayview');await p.waitForTimeout(2700);await snap(p,'today/11_오늘_일정_다시_확인');}
 await close(p);await p.getByRole('link',{name:'Calendar',exact:true}).click();await p.waitForTimeout(380);
 if(!isDay)await p.screenshot({path:dir+'/extra/02_캘린더_학습_일정.png',fullPage:true,caret:'hide'});await p.close();
}
if(mode==='base'){await captureBase()}else if(mode==='plan'){await captureMotion(false)}else if(mode==='today'){await captureMotion(true)}
}finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
