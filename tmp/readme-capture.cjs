const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const folder = "screenshots";
const date = day => new Date(Date.UTC(2026,11,day)).toISOString().slice(0,10);
const demoTasks=[
  [16,'운영체제 과제 제출',95],[16,'오픈소스 발표 리허설',90],[16,'정보처리기사 기출 풀이',72],[16,'자료구조 복습',62,1],
  [17,'팀 프로젝트 코드 리뷰',80],[18,'알고리즘 스터디',53],[19,'주간 학습 기록 정리',30],[20,'다음 주 계획 세우기',35],
  [15,'발표 자료 정리',83,1],[15,'모의고사 오답 정리',55,1],[14,'API 명세 검토',72,1],[14,'데이터베이스 실습',64,1],
  [17,'통계 과제 검토',50],[18,'팀 회고 작성',61],[19,'영어 단어 복습',22],[20,'스터디 자료 공유',38],
  [14,'팀 회의',42,1],[15,'운영체제 실습',68,1],[10,'중간 점검',45,1],[8,'프로젝트 기획',92,1],[4,'특강 듣기',36,1],[22,'기말 발표',95],[24,'최종 결과물 제출',90],[28,'방학 계획 작성',36]
];
const catalogs=[["1320","정보처리기사",15],["2290","정보처리산업기사",21],["1150","전기기사",7]];
function sampleExams(jmCd) {
 const [,name,day]=catalogs.find(r=>r[0]===jmCd);
 const events=[day,day+34].flatMap((d,ix)=>['start','end'].map((which,i)=>{
  const on=date(d+3*i);
  return {source:"qnet",jmCd,sourceYear:2026,id:jmCd+"-"+ix+"-"+which,title:name+" · 예시 "+(ix+1)+"회 · "+(ix?"실기":"필기")+" 원서접수 "+(i?"마감":"시작"),date:on,endDate:on,phase:(ix?"practical":"written")+"-registration-"+which,examDates:{start:date(d+12),end:date(d+14)},resultDates:{start:date(d+22)},category:"자격증"};
 }));
 return {jmCd,year:2026,events};
}
const assignments=[[15,'데이터베이스','SQL 실습 보고서'],[16,'운영체제','메모리 관리 과제'],[18,'오픈소스','프로젝트 시연 영상'],[20,'알고리즘','최단 경로 실습']].map(([d,course,title])=>({id:'course-'+d,course,title,due:date(d)+'T23:59:00+09:00',submitted:d===15}));
const trends=[
 ["facebook/react","JavaScript","컴포넌트로 웹과 네이티브 사용자 인터페이스를 만드는 라이브러리"],
 ["vitejs/vite","TypeScript","프론트엔드 개발 서버와 빌드 도구"],
 ["microsoft/TypeScript","TypeScript","자바스크립트에 정적 타입을 더하는 언어"],
 ["python/cpython","Python","파이썬 프로그래밍 언어의 참조 구현체"],
 ["rust-lang/rust","Rust","안전성과 성능을 고려한 시스템 프로그래밍 언어"],
 ["golang/go","Go","간결한 문법으로 서버 애플리케이션을 개발하는 언어"],
 ["nodejs/node","JavaScript","서버와 터미널에서 자바스크립트를 실행하는 런타임"]
].map(([title,meta,description])=>({title,description,meta,url:"https://github.com/"+title}));
function init({demoTasks, dateStrings, trends}){
 const save=(name,value)=>localStorage.setItem("planner-"+name,JSON.stringify(value));
 const day=dateStrings[16];
 const todos=demoTasks.map(([d,task,importance,done],i)=>({task,importance,id:crypto.randomUUID(),date:dateStrings[d],createdAt:dateStrings[1]+'T00:00:00Z',isCompleted:!!done,completedAt:done?dateStrings[d]+'T03:00:00Z':undefined,color:['sky','mint','lavender','peach','lemon','pink'][i%6]}));
 save("todos",todos);
 save("day-blocks",[ [3,540,610],[0,645,735],[1,840,930],[2,990,1080] ].map(([index,start,end])=>({id:crypto.randomUUID(),task:todos[index].id,day,start,end})));
 save("study-timer",{started:null,elapsed:0,sessions:[...Array(14)].map((_,i)=>{const start=Date.parse(dateStrings[3+i]+'T09:00:00+09:00');return [start,start+[90,125,60,115,170,45,96][i%7]*60000]})});
 save("theme",false);
 save("github-login","demo");
 save("favorites",["1320-0","2290-0"]);
 save("trend-bookmarks",[trends[1]]);
 sessionStorage.setItem("planner-week-agent-conversation",JSON.stringify([{id:crypto.randomUUID(),at:Date.now(),week:dateStrings[14],status:"done",changes:[],message:"오늘 오후에는 어떤 일정이 남았어?",reply:"오후에는 두 가지 일정이 있어요.\n\n• 14:00–15:30  오픈소스 발표 리허설\n• 16:30–18:00  정보처리기사 기출 풀이"}]));
}
(async()=>{
 const server=await (await import("vite")).createServer({configFile:false,envDir:false,server:{host:"127.0.0.1",port:5197},plugins:[(await import("@vitejs/plugin-react")).default()]});
 await server.listen();
 const url=server.resolvedUrls.local[0];
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try {
 console.log("Chrome",browser.version(),url);
 const errors=[];
 async function capture([device,width,height]){
   const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:device==='desktop'?1.25:2,isMobile:device!=='desktop',hasTouch:device!=='desktop',locale:"ko-KR",timezoneId:"Asia/Seoul",reducedMotion:'reduce'});
   p.setDefaultTimeout(5500);
   p.on("pageerror",e=>errors.push(String(e)));
   await p.clock.setFixedTime(new Date("2026-12-16T14:20:00+09:00"));
   await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if (u.origin!==new URL(url).origin) return r.fulfill({status:404,body:""});
    if(u.pathname==="/api/qnet") return r.fulfill({json:sampleExams(u.searchParams.get("jmCd"))});
    if(u.pathname==="/api/trends") return r.fulfill({json:trends});
    if(u.pathname==="/api/assignments") return r.fulfill({json:assignments});
    if(u.pathname.startsWith("/api/")) return r.fulfill({json:[]});
    return r.continue();
   });
   await p.addInitScript(init,{demoTasks,dateStrings:Array.from({length:32},(_,i)=>date(i)),trends});
   await p.goto(url+'#todo',{waitUntil:'networkidle'});
   const byName=(name,role='button')=>p.getByRole(role,{name,exact:true});
   const mobile=device==="mobile";
   async function snap(key){
    await p.mouse.move(1,1);
    await p.evaluate(()=>document.fonts.ready);
    await p.waitForTimeout(460);
    let info=await p.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth,document.querySelector('main h1')?.innerText,document.querySelector('main')?.innerText.slice(0,70).replaceAll('\n',' ')]);
    console.log(device,key,...info);
    if (info[0]>info[1]+1) errors.push([device,key,...info]);
    if (['02-today','03-weekly','04-calendar','07-stats'].includes(key)) await p.screenshot({path:'tmp/long/'+device+'/'+key+'.png',fullPage:true,animations:'disabled',caret:'hide'});
   }
   const nav=async label=>{
    if(mobile)await byName('메뉴 열기').click();
    await byName(label,'link').click();
   };
   await p.locator('.all-todo-grid .week-task').first().waitFor();
   await snap("01-all");
   if(mobile){
    await byName('메뉴 열기').click();await snap("10-menu");await byName('메뉴 닫기').click();
   }
   await byName('다크 모드','switch').click();
   await snap("09-dark");
   await byName('다크 모드','switch').click();
   await byName("Today","link").click();
   await p.waitForTimeout(650);
   await snap("02-today");
   await byName("Weekly","link").click();
   await p.locator('.week-day').first().waitFor();
   await snap("03-weekly");
   await nav('Calendar'); await snap("04-calendar");
   await nav('Certification'); await snap("05-exams");
   if(mobile){
     const scroll=await p.locator('.exams-table-scroll').evaluate(el=>{el.scrollLeft=el.scrollWidth; return [el.clientWidth,el.scrollLeft,el.scrollWidth]});
     console.log('exam scroll',scroll);
     assert(scroll[1]>0);
   }
   await nav('Trends'); await snap("06-trends");
   await nav('Statistics'); await snap("07-stats");
   await nav('Todo');
   await byName('Gemini 도우미 열기').click();
   await p.locator('.week-chat-log').waitFor();
   await snap("08-assistant");
   await byName('대화 닫기').click();
   const field=p.locator('#home-task-title');
   await field.fill("새 할 일 동작 확인");
   await field.press("Enter");
   const checkbox=byName("새 할 일 동작 확인 완료","checkbox");
   await checkbox.check(); assert(await checkbox.isChecked());
   await p.close();
 }
 await Promise.all([['desktop',1440,900],['tablet',820,1180],['mobile',390,844]].map(capture));
 console.log("FINAL",JSON.stringify(errors));
 } finally {await browser.close();await server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
