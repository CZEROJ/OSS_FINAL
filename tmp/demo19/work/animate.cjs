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
async function gif(isDay){
 const sharp=require('sharp');
 const stage=load(isDay?'assign':'consult'),name=isDay?'hours':'assign';
 if(isDay)stage.history=[];
 const p=await page(isDay?'today':'weekly',stage,{scale:1,w:1480,h:isDay?1040:1110,assets:[name],panel:[560,400]});
 if(isDay)await p.locator('.plan-scroll').evaluate(el=>el.scrollTop=768);
 const crop=isDay?{x:255,y:255,width:1210,height:715}:{x:264,y:270,width:1152,height:740};
 const frames=[];const delays=[];
 async function record(ms){frames.push(await p.screenshot({clip:crop,caret:'hide',scale:'css'}));delays.push(ms)}
 await record(900);
 // Give the browser enough wall time to save each sampled keyframe before the fallback cleanup.
 await p.evaluate(()=>{const original=window.setTimeout.bind(window);window.setTimeout=(fn,ms,...args)=>original(fn,ms>=1500 && ms<=4350?30000:ms,...args)});
 await open(p);await ask(p,name,true);
 await p.waitForSelector('.week-move-flight',{state:'attached'});
 const seq=await p.evaluate(()=>{
    const layer=document.querySelector('.week-move-layer[data-active]');
    const all=layer.getAnimations({subtree:true});window.savedAnimations=all;
    for(const a of all){a.pause();a.currentTime=0;}
    return all.filter(a=>a.animationName==='week-carry').map(a=>a.effect.getComputedTiming().endTime);
 });
 console.log(name,seq);assert.equal(seq.length,3);
 const start= Math.max(...seq);
 const end=start+(isDay?950:0);
 for(let time=0;time<end;time+=50) {
    await p.evaluate(async ms=>{
      const list=window.savedAnimations;
      for(const a of list){
        const end=a.effect.getComputedTiming().endTime;
        if(a.playState==='finished')continue;
        if(ms>=end)a.finish();else a.currentTime=ms;
      }
      await Promise.resolve();
      const layer=document.querySelector('.week-move-layer[data-active]');
      if(!layer)return;
      for(const a of layer.getAnimations({subtree:true})){
        if(a.animationName)continue;
        if(a.baseMs==null){a.baseMs=ms;a.pause()}
        if(ms-a.baseMs>=950)a.finish();else a.currentTime=ms-a.baseMs;
      }
    },time);
    await record(60);
 }
 await p.evaluate(()=>{for(const a of document.querySelector('.week-move-layer[data-active]')?.getAnimations({subtree:true})??[])a.finish()});
 await p.waitForTimeout(140);await record(1500);await p.close();
 const file=dir+'/motion/'+(isDay?'02_Today_시간표_배치와_길이_조절.gif':'01_Weekly_요일_사이_자동_이동.gif');
 await sharp(frames,{join:{animated:true}}).gif({effort:4,loop:0,delay:delays,dither:0.28}).toFile(file);
 const d=await sharp(file,{animated:true}).metadata();console.log('gif',file,d.width,d.pageHeight,d.pages,fs.statSync(file).size);
}
await gif(false);await gif(true);}finally{await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
