const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const out=path.resolve(__dirname,'../trends');
const serverAddress='http://127.0.0.1:5203';
const makePage=async(browser,category)=>{
 const page=await browser.newPage({viewport:{width:1350,height:1360},deviceScaleFactor:1.75,locale:'ko-KR',timezoneId:'Asia/Seoul',reducedMotion:'reduce'});
 page.on('pageerror',err=>console.log('UI error',err.message));
 page.setDefaultTimeout(14000);
 await page.clock.setFixedTime(new Date('2026-12-19T15:35:00+09:00'));
 await page.addInitScript(()=>{
  const save=(k,v)=>localStorage.setItem('planner-'+k,JSON.stringify(v));
  save('theme',false);
  save('gemini-position','bottom-left');
  save('gemini-panel-size',{width:735,height:580});
  save('todos',['오픈소스 발표 리허설','정보처리기사 기출 풀이','알고리즘 스터디','주간 학습 기록 정리'].map((task,i)=>({
    id:crypto.randomUUID(),date:i===2?'2026-12-20':'2026-12-19',task,importance:[90,75,60,40][i],isCompleted:false,createdAt:'2026-12-18T08:00:00Z'
  })));
 });
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin===serverAddress&&u.pathname==='/api/week-agent'){
   const file=path.join(__dirname,category+'.json');
   if(fs.existsSync(file))return route.fulfill({json:JSON.parse(fs.readFileSync(file,'utf8'))});
   const response=await route.fetch({timeout:64000});
   const data=await response.json();
   if(response.ok()&&data.parts.some(part=>part.text&&!part.thought))fs.writeFileSync(file,JSON.stringify(data));
   console.log('Reply',category,response.status(),data.parts?.map(p=>p.text).join(' ')??data.error);
   return route.fulfill({response});
  }
  if(u.origin===serverAddress&&u.pathname.startsWith('/api/')&&u.pathname!=='/api/trends')return route.fulfill({json:[]});
  if(u.origin!==serverAddress&&!['image','fetch'].includes(req.resourceType()))return route.abort();
  return route.continue();
 });
 await page.goto(serverAddress+'/#trends',{waitUntil:'domcontentloaded'});
 await page.locator('.trend-featured').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 return page;
};
async function snap(p,name,{full=false,height}={}){
 await p.mouse.move(1,1);
 await p.waitForTimeout(330);
 const area=await p.locator('main.workspace').boundingBox();
 const clip=full?undefined:{x:Math.ceil(area.x),y:Math.ceil(area.y),width:Math.floor(area.width),height:height||Math.min(Math.floor(area.height),p.viewportSize().height-Math.ceil(area.y))};
 const file=path.join(out,name+'.png');
 const image=await p.screenshot({path:file,clip,animations:'disabled',caret:'hide'});
 await sharp(image).resize({width:720,withoutEnlargement:true}).png().toFile(path.join(__dirname,name.slice(0,2)+'.png'));
 console.log(name,clip);
}
async function explain(p,selector,name) {
 await selector.locator('.trend-explain').click();
 const answer=p.locator('.week-chat-answer').last();
 await answer.waitFor();
 await p.waitForFunction(()=>!document.querySelector('.week-chat-answer [data-status=pending]'),null,{timeout:66000});
 const error=await p.locator('.week-chat-answer [data-status=error]').count();
 if(error) throw Error(await answer.innerText());
 const log=p.locator('.week-chat-log');
 const info=await log.evaluate(e=>({h:e.scrollHeight,visible:e.clientHeight,gap:e.scrollHeight-e.clientHeight}));
 const contentHeight=await p.locator('.week-chat-turn').last().evaluate(el=>el.offsetHeight);
 const wanted=Math.max(424,Math.min(690,contentHeight+174));
 const handle=await p.locator('.week-chat-resize').boundingBox();
 const panel=await p.locator('.week-chat-position').boundingBox();
 await p.mouse.move(handle.x+22,handle.y+22);
 await p.mouse.down();
 await p.mouse.move(handle.x+22,handle.y+22-(wanted-panel.height),{steps:8});
 await p.mouse.up();
 await p.waitForTimeout(150);
 console.log(name,await log.evaluate(e=>[e.clientHeight,e.scrollHeight]),await answer.innerText());
 await snap(p,name);
 await p.locator('.week-chat-close').click();
}
(async()=>{
 const {createServer,loadEnv}=await import('vite');
 const {default:react}=await import('@vitejs/plugin-react');
 const {createWeekAgent}=await import('../../../api/week-agent.js');
 const {default:feed}=await import('../../../api/trends.js');
 const env=loadEnv('development',process.cwd(),'GEMINI_');
 const weekAgent=createWeekAgent({apiKey:env.GEMINI_API_KEY,model:env.GEMINI_MODEL});
 const server=await createServer({configFile:false,envDir:false,server:{host:'127.0.0.1',port:5203,strictPort:true,watch:null},plugins:[react(),{name:'trends-screens',configureServer(server){
  server.middlewares.use((req,res,next)=>{
   if(req.url.startsWith('/api/trends'))return feed(req,res);
   if(req.url==='/api/week-agent')return weekAgent(req,res);
   next();
  });
 }}]});
 await server.listen();
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  const p=await makePage(browser,'repo');
  await p.locator('.trend-featured .repo-cover img').waitFor();
  await p.waitForFunction(()=>document.querySelector('.trend-featured .repo-cover img')?.naturalWidth>120);
  await p.waitForTimeout(1800);
  const first=p.locator('.trend-featured');
  const title=await first.locator('h3').innerText();
  console.log('First',title,'Images',await p.locator('.repo-cover img').count());
  if(!process.argv.includes('todo')){
  const row=await p.locator('.trend-grid li').nth(1).boundingBox();
  const main=await p.locator('main').boundingBox();
  await snap(p,'01_저장소_인기순과_README_미리보기',{height:Math.round(row.y+row.height+16-main.y)});
  await explain(p,first,'02_저장소_AI설명_핵심기능과_활용법');
  await first.locator('.bookmark').click();
  const news=await makePage(browser,'news');
  await news.getByText('소식',{exact:true}).click();
  const target=news.locator('.trends-list li').filter({hasText:'GitHub Apps now trust Actions workflows'}).first();
  await target.waitFor();
  const end=await news.locator('.trends-list li').nth(3).boundingBox();
  await snap(news,'03_GitHub_소식과_업데이트',{height:Math.floor(end.y+end.height-main.y+24)});
  await explain(news,target,'04_소식_AI설명_변경사항_요약');
  await news.close();
  await p.locator('.trend-grid li').nth(4).locator('.bookmark').click();
  await p.locator('.trend-grid li').nth(2).locator('.bookmark').click();
  await p.locator('.trend-grid li').nth(1).locator('.bookmark').click();
  await p.getByText('북마크',{exact:true}).click();
  await p.waitForTimeout(1400);
  const endCard=await p.locator('.trend-grid').boundingBox();
  await snap(p,'05_관심_저장소_북마크',{height:Math.round(endCard.y+endCard.height-main.y+36)});
  }
  await p.locator('.trend-grid li').filter({hasText:title}).locator('.trend-study').click();
  await p.locator('#home-task-title').waitFor();
  await p.setViewportSize({width:1280,height:1040});
  await p.locator('.weekly-entry [aria-label^="할 일 날짜 선택,"]').click();
  await p.locator('.weekly-entry button[aria-label="2026-12-20"]').click();
  await p.locator('.weekly-entry button[aria-label="태그"]').click();
  await p.locator('.quick-tags').getByRole('button',{name:'전공',exact:true}).click();
  await p.locator('.weekly-entry button[aria-label^="메모"]').click();
  await snap(p,'06_학습에_추가_제목과_원문링크',{full:true});
  await p.keyboard.press('Escape');
  await p.locator('.weekly-submit').click();
  const task=p.locator('.week-task').filter({hasText:title}).first();
  await task.locator('.quick-details').click();
  await snap(p,'07_할일_등록_저장소_메모_확인',{full:true});
 }finally{await browser?.close();await server.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
