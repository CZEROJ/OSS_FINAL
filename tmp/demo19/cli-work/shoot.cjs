const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const dest = path.join(__dirname, '../cli');
const day = '2026-12-19';
const cachePath = path.join(__dirname, 'model.json');
const captured = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath)) : {};

async function main() {
  const { createServer, loadEnv } = await import('vite');
  const { createWeekAgent } = await import('../../../api/week-agent.js');
  const env = loadEnv('development', process.cwd(), 'GEMINI_');
  const gemini = createWeekAgent({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL });
  const server = await createServer({
    configFile: false, envDir: false, server: { host: '127.0.0.1', port: 5205, strictPort: true },
    plugins: [(await import('@vitejs/plugin-react')).default(), {
      name: 'cli-preview',
      configureServer(s) {
        s.middlewares.use('/api/week-agent', gemini);
      }
    }]
  });
  await server.listen();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: {width:1440, height:1000}, deviceScaleFactor:1.5,
      timezoneId:'Asia/Seoul', locale:'ko-KR', reducedMotion:'reduce' });
    const url = server.resolvedUrls.local[0];
    const errors = [];
    page.on('pageerror', e=> errors.push(e.message));
    await page.clock.setFixedTime(new Date('2026-12-19T13:20:00+09:00'));
    await page.route('**/*', async route=>{
      const req=route.request(), u=new URL(req.url());
      if(u.origin!==new URL(url).origin) return route.fulfill({status:404,body:''});
      if(u.pathname==='/api/week-agent') {
        const {message,steps}=req.postDataJSON();
        const questionKey=message+'#'+steps.length;
        if(captured[questionKey]?.parts && !message.startsWith('그 시간')) return route.fulfill({json:captured[questionKey]});
        const response=await route.fetch({timeout:65000});
        const data=await response.json();
        console.log('Gemini',response.status(),data.error??'ok');
        if(response.ok()) {
          captured[questionKey]=data;
          fs.writeFileSync(cachePath,JSON.stringify(captured));
        }
        return route.fulfill({response});
      }
      if(u.pathname==='/api/qnet') return route.fulfill({json:{jmCd:u.searchParams.get('jmCd'),year:2026,events:[]}});
      if(u.pathname.startsWith('/api/')) return route.fulfill({json:[]});
      return route.continue();
    });
    await page.addInitScript(day=>{
      const tasks=[
        ['데이터베이스 실습 보고서',85,false,'sky'],
        ['알고리즘 스터디',74,false,'mint'],
        ['오픈소스 발표 자료 정리',80,true,'lavender'],
        ['주간 학습 회고',45,false,'peach'],
      ].map(([task,importance,isCompleted,color],i)=>({id:'task'+i,task,date:day,createdAt:day+'T00:00:00Z',importance,isCompleted,color,completedAt:isCompleted?day+'T02:00:00Z':undefined}));
      const blocks=[[0,840,900],[1,960,1020],[2,660,720]].map(([n,start,end])=>({id:'b'+n,day,task:tasks[n].id,start,end}));
      const save=(name,data)=>localStorage.setItem('planner-'+name,JSON.stringify(data));
      save('todos',tasks);save('day-blocks',blocks);save('theme',false);save('github-login','demo');
      save('gemini-position','bottom-left');save('gemini-panel-size',{width:550,height:410});
    },day);
    await page.goto(url+'#todo',{waitUntil:'networkidle'});
    await page.evaluate(()=>document.fonts.ready);
    const terminal=page.locator('dialog.todo-terminal');
    const field=page.locator('.terminal-prompt input');
    const log=page.locator('.terminal-log');
    const resize=page.locator('.terminal-resize');
    const shell=async c=>{await field.fill(c);await field.press('Enter');await page.waitForTimeout(90)};
    const setSize=async (width,height)=>{
      const dial=await terminal.boundingBox();
      const r=await resize.boundingBox();
      const x=r.x+r.width/2,y=r.y+r.height/2;
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+(width-dial.width)/2,y+dial.height-height,{steps:3});await page.mouse.up();
      await field.focus();
    };
    async function shot(name,focus=false){
      await page.mouse.move(3,3);await page.waitForTimeout(250);
      const dial=await terminal.boundingBox();
      const opts={path:path.join(dest,name+'.png'),caret:'hide',animations:'disabled'};
      if(focus) opts.clip={x:Math.round(dial.x-24),y:Math.round(dial.y-24),width:Math.round(dial.width+48),height:Math.round(dial.height+48)};
      await page.screenshot(opts);
      console.log(name,await log.evaluate(el=>[el.clientHeight,el.scrollHeight,el.scrollTop]));
    }
    await page.keyboard.press('/');await field.waitFor();
    await shell('clear');await setSize(730,660);await shell('help');
    await shot('01_도움말과_전체_명령어',true);
    await shell('clear');await setSize(820,350);
    await shell('add 오픈소스 발표 리허설 --d 12.19 --i 95');
    await shell('add 발표 대본 점검 --d 내일 --i 70');
    await shell('검색 발표');
    await shot('02_날짜와_중요도_지정_및_검색');
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('main').getByText('오픈소스 발표 리허설',{exact:true}).count());
    await page.locator('main .importance-text[aria-label^="오픈소스 발표 리허설"]').click();
    await page.waitForTimeout(180);
    const pop = page.locator('.importance-dialog:popover-open');
    assert.equal(await pop.locator('input').inputValue(),'95');
    const list=await page.locator('.all-todo-grid').boundingBox();
    const picker=await pop.boundingBox();
    const x=Math.max(0,Math.floor(Math.min(list.x,picker.x))-25),y=Math.max(0,Math.floor(Math.min(list.y,picker.y))-25);
    await page.mouse.move(1,1);
    await page.screenshot({path:path.join(dest,'03_명령으로_추가한_할_일과_중요도.png'),clip:{x,y,width:Math.ceil(Math.max(list.x+list.width,picker.x+picker.width)-x)+25,height:Math.min(1000-y,Math.ceil(Math.max(list.y+list.height,picker.y+picker.height)-y)+25)},caret:'hide',animations:'disabled'});
    await page.keyboard.press('Escape');
    await page.keyboard.press('/');await field.waitFor();await shell('clear');
    await setSize(770,430);
    await shell('move 발표 대본 점검 --d 내일 --to 오늘');
    await shell('done 발표 대본 점검 --d 오늘');
    await shell('검색 발표');
    await shell('delete 발표 대본 점검 --d 오늘');
    await shell('검색 발표');
    await setSize(770,498);
    await shot('04_이동_완료_삭제_전후_비교',true);
    console.log('commands',await log.innerText());
    await shell('clear');await setSize(730,370);
    await shell('cd calendar');await shell('pwd');await shell('cd today');await shell('pwd');
    await field.fill('gemini login');
    await shot('05_페이지_이동과_Gemini_접속');
    await field.press('Enter');await setSize(1030,555);
    await shot('06_Gemini_ASCII_시작_화면',true);
    await setSize(900,376);
    const question='오늘 14:00~17:00 일정을 빈 시간까지 포함해서 시간순으로 한 줄씩 보여줘.';
    await shell(question);
    await page.locator('.terminal-prompt button').waitFor({state:'hidden',timeout:65000});
    console.log('Answer',await log.innerText());
    if (!captured[question+'#0']?.parts) throw Error('Gemini unavailable');
    await shell('오픈소스 발표 리허설 15~16시로 배치해줘');
    await page.locator('.terminal-prompt button').waitFor({state:'hidden',timeout:65000});
    await page.waitForTimeout(450);
    console.log('Final',await log.innerText());
    const textHeight=await log.evaluate(el=>el.scrollHeight);
    if(textHeight>220)await setSize(900,Math.min(680,textHeight+183));
    assert.ok((await page.locator('.plan-grid [data-plan-block]').count())===4);
    const at=await page.locator('.plan-grid [data-plan-block] button').evaluateAll(buttons=>buttons.map(b=>b.title));
    assert.ok(at.includes('오픈소스 발표 리허설 · 15:00–16:00'));
    assert.ok(at.includes('알고리즘 스터디 · 16:00–17:00'));
    console.log('Confirmed',at);
    await shot('07_Gemini_빈_시간_조회와_배정',true);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    assert.ok((await page.locator('.plan-grid [data-plan-block]').count())===4);
    await page.locator('.plan-scroll').evaluate(el=>el.scrollTop=13*64);
    await shot('08_Today_시간표_배정_결과');
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
    await server.close();
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
