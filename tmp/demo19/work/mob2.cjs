const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const sharp = require('sharp');
const work = __dirname;
const out = path.join(work, '..', 'stats');
const date = d => new Date(Date.UTC(2026,11,d)).toISOString().slice(0,10);
const rows = [
  [14, '프로젝트 발표 개요 작성', 92], [14,'운영체제 기출 풀이',78],
  [15,'정규화 연습 문제',75], [15,'팀 코드 리뷰',68], [15,'자료구조 실습',80], [15,'응용 통계 퀴즈',85],
  [16,'메모리 관리 과제 제출',90], [16,'웹 접근성 검토',65], [16,'인터페이스 명세 작성',78],
  [17,'네트워크 강의 복습',58],
  [18,'React 실습 정리',70], [18,'알고리즘 오답 분석',77], [18,'발표 자료 초안 공유',89],
  [19,'데이터베이스 복습',74], [19,'영어 단어 복습',44], [19,'오픈소스 발표 리허설',95,true], [19,'시연 영상 녹화',90,true],
  [20,'팀 회고 작성',60,true], [20,'알고리즘 모의고사',76,true], [20,'다음 주 계획 정리',40,true],
  [21,'최종 발표',98,true], [22,'프로젝트 산출물 제출',98,true],[23,'학기 회고 작성',50,true],[24,'방학 독서 계획',30,true],
];
const backlog=['컴퓨터 구조 요약','스터디 자료 정리','모의고사 오답 정리','실습 환경 구성','코드 리뷰','과제 초안 작성','프로젝트 회의','영어 듣기 연습','SQL 실습','통계 문제 풀이','강의 노트 정리','디자인 검토'];
for(let d=-6;d<=13;d++){
 const n=d<=0?2:d<=6?[1,1,2,2,1,1][d-1]:[2,2,1,4,2,1,1][d-7];
 for(let j=0;j<n;j++)rows.push([d,backlog[((d+6)*2+j)%backlog.length],65,(d===-1 || d===-3 || d===-5 || d===6 || d===11) && j===0]);
}
const todos=rows.map(([d,task,importance,pending],i)=>({id:'demo-'+i,task,importance,date:date(d),isCompleted:!pending,createdAt:date(d)+'T00:00:00Z',completedAt:pending?undefined:date(d)+'T03:00:00Z',color:['sky','mint','peach','lavender'][i%4]}));
const sessions=[[14,'09:00',100],[14,'15:00',75],[15,'09:00',120],[15,'15:00',105],[16,'09:00',110],[16,'15:00',85],[17,'11:00',95],[17,'17:00',55],[18,'09:00',90],[18,'15:00',110],[19,'09:00',90],[19,'11:00',45]].map(([d,h,m])=>{const start=Date.parse(date(d)+'T'+h+':00+09:00');return [start,start+m*60000]});
const run=async()=>{
 const {createServer,loadEnv}=await import('vite');
 const env=loadEnv('development',process.cwd(),'GEMINI_');
 const {createWeekAgent}=await import('../../../api/week-agent.js');
 const handler=createWeekAgent({apiKey:env.GEMINI_API_KEY,model:env.GEMINI_MODEL});
 const server=await createServer({configFile:false,envDir:false,server:{host:'127.0.0.1',port:5204,strictPort:true},plugins:[(await import('@vitejs/plugin-react')).default(),{name:'demo-gemini',configureServer(s){s.middlewares.use('/api/week-agent',handler)}}]});
 await server.listen();
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  const url=server.resolvedUrls.local[0];
  const page=async (extra={})=>{
    const {width=1440,height=960,chatWidth=880,chatHeight=600}=extra;
    const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:3,isMobile:true,hasTouch:true,locale:'ko-KR',timezoneId:'Asia/Seoul',reducedMotion:'reduce'});
    p.setDefaultTimeout(8000);
    p.on('pageerror',err=>console.log('PAGE',err.message));
    await p.clock.setFixedTime(new Date('2026-12-19T14:00:00+09:00'));
    await p.addInitScript(({todos,sessions,chatWidth,chatHeight})=>{
      const set=(key,value)=>localStorage.setItem('planner-'+key,JSON.stringify(value));
      set('todos',todos);set('study-timer',{started:null,elapsed:0,sessions});set('clock-face',1);set('theme',false);set('github-login','demo');
      set('gemini-position','bottom-left');set('gemini-panel-size',{width:chatWidth,height:chatHeight});
      if (window.innerWidth > 1300) set('sidebar-width',244);
    },{todos,sessions,chatWidth,chatHeight});
    await p.route('**/*',async r=>{
      const req=r.request(),u=new URL(req.url());
      if(u.origin!==new URL(url).origin)return r.fulfill({status:404,body:''});
      if(u.pathname==='/api/week-agent'){
        const payload=req.postDataJSON();
        const code=payload.message.includes('추천')?'advice':payload.message.includes('공부 시간')?'time':'week';
        const name=path.join(work,code+'.json');
        if(fs.existsSync(name))return r.fulfill({json:JSON.parse(fs.readFileSync(name,'utf8'))});
        const res=await r.fetch({timeout:65000});
        const body=await res.json();
        console.log('API',code,res.status(),JSON.stringify(body.parts?.map(p=>p.text)||body.error).slice(0,750));
        if(res.ok()&&body.parts?.some(p=>p.text))fs.writeFileSync(name,JSON.stringify(body));
        return r.fulfill({response:res});
      }
      if(u.pathname.startsWith('/api/'))return r.fulfill({json:[]});
      return r.continue();
    });
    await p.goto(url+'#stats',{waitUntil:'networkidle'});
    await p.locator('.stats-charts').waitFor();
    await p.evaluate(()=>document.fonts.ready);
    return p;
  };
 const p=await page({width:412,height:950}); await p.locator('.week-chat-launch').press('ArrowUp');await p.mouse.click(211,100);
 await p.waitForTimeout(300);
 await p.screenshot({fullPage:true,path:'tmp/demo19/extra/04_모바일_통계.png'});
 await p.close();
 }finally{await browser?.close();await server.close()}
};
run().catch(e=>{console.error(e);process.exitCode=1});