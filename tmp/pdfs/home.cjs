const {chromium}=require('playwright');
(async()=>{
const server=await (await import('vite')).createServer({configFile:false,server:{host:'127.0.0.1',port:5197},plugins:[(await import('@vitejs/plugin-react')).default()]});
await server.listen();
const b=await chromium.launch({channel:'chrome',headless:true});
const p=await b.newPage({viewport:{width:1760,height:950},deviceScaleFactor:2});
p.on('pageerror',console.log);await p.route('**/api/**?*',r=>r.fulfill({json:[]}));
await p.addInitScript(()=>{
localStorage.setItem('planner-gemini-panel-size',JSON.stringify({width:300,height:480}));const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const monday=new Date(day);
monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
sessionStorage.setItem('planner-week-agent-conversation',JSON.stringify([{id:crypto.randomUUID(),at:Date.now(),week:monday.toISOString().slice(0,10),status:'done',changes:[],message:'안녕! 어떤 일을 도와줄 수 있어?',reply:'안녕! 나는 네 일정 관리 도우미 Gemini야.\n\n과제 마감일을 정리하고, 오늘 공부할 시간을 시간표에 넣어 줄 수 있어.\n\n오늘은 어떤 일부터 시작해 볼까?'}]));
const todos=['운영체제 과제 제출','자료구조 기말고사 준비','오픈소스 팀 프로젝트 회의','정보처리기사 기출문제 풀이','알고리즘 복습'].map((task,i)=>({task,id:crypto.randomUUID(),date:day,createdAt:new Date().toISOString(),importance:[95,90,80,65,50][i],isCompleted:i===4}));
localStorage.setItem('planner-todos',JSON.stringify(todos));
localStorage.setItem('planner-day-blocks',JSON.stringify(todos.map(({id},i)=>({task:id,day,id:crypto.randomUUID(),start:540+i*120,end:630+i*120}))));
});
await p.goto(server.resolvedUrls.local[0]+'#todo',{waitUntil:'networkidle'});
console.log((await p.locator("body").innerText()).slice(0,300));await p.mouse.move(1050,589);await p.mouse.wheel(0,-480);await p.waitForTimeout(450);const rows=p.locator('.all-todo-grid .week-lines');
console.log(await rows.boundingBox());
await rows.screenshot({path:'tmp/pdfs/list.png'});
await p.getByRole('button',{name:'Gemini 도우미 열기'}).click({timeout:3500});
await p.mouse.move(0,0);
await p.getByLabel("Gemini 대화").getByText(/나는 네 일정 관리/).waitFor({timeout:3500});
await p.waitForTimeout(700);
console.log(await p.locator('.week-chat').boundingBox(),await p.locator('.all-todo-grid').boundingBox());await p.screenshot({path:'tmp/pdfs/greeting.png'});
await b.close();await server.close();
})().catch(e=>{console.error(e);process.exit(1)})





