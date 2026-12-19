import { createServer } from 'node:http';
import { writeFileSync,readFileSync,existsSync } from 'node:fs';
import { loadEnv } from 'vite';
import { createWeekAgent } from '../../../api/week-agent.js';
import {runWeekTurn} from '../../../src/data/weekAgent.js';
import {weekDates} from '../../../src/data/weekTasks.js';
import {statsForWeek,statsForMonth} from '../../../src/data/stats.js';
import {studyTotals} from '../../../src/data/studyTimer.js';
const folder='tmp/demo19/work/';
const date=d=>'2026-12-'+String(d).padStart(2,'0');
const now=new Date('2026-12-19T12:20:00+09:00');
const today=date(19),dates=weekDates(today);
const tasks=[
[14,'자료구조 노트 정리',65,1],[14,'팀 프로젝트 기획',84,1],[14,'정렬 알고리즘 복습',72,1],
[15,'운영체제 실습',86,1],[15,'SQL 기출 풀이',95],[15,'리뷰 의견 반영',74,1],
[16,'오픈소스 세미나',45,1],[16,'오답 노트 작성',68],[16,'인덱스 실습',73,1],
[17,'알고리즘 스터디',70,1],[17,'테스트 코드 작성',52,1],[17,'발표 자료 검토',42,1],
[18,'코드 리뷰',50,1],[18,'모의고사 풀기',90],[18,'학습 일지 정리',48,1],
[19,'팀 발표 리허설',88],[19,'스터디 자료 공유',42,1],[20,'주간 회고',46],[20,'다음 주 계획',58]];
const todos=tasks.map(([d,task,importance,done],i)=>({task,id:'day'+d+'-'+i,date:date(d),importance,createdAt:date(1)+'T02:00:00Z',isCompleted:!!done,completedAt:done?date(d)+'T02:00:00Z':undefined,manualOrder:i,color:['sky','mint','lavender','peach','lemon','pink'][i%6]}));
const blocks=[{id:'rehearsal',day:today,task:todos[15].id,start:840,end:900}];
const assignments=[[14,'자료구조','트리 순회 실습'],[16,'운영체제','메모리 관리 보고서'],[17,'오픈소스','프로젝트 중간 점검'],[19,'데이터베이스','SQL 실습 보고서'],[20,'알고리즘','최단 경로 구현']].map(([d,course,title])=>({id:'assignment'+d,course,title,due:date(d)+'T23:59:00+09:00',submitted:d<19}));
const study={elapsed:0,started:null,sessions:[75,92,45,123,115,65].map((n,i)=>{const s=Date.parse(date(14+i)+'T09:00:00+09:00');return [s,s+n*60000]})};
const root={today,dates,todos,blocks,assignments,study,history:[]};
writeFileSync(folder+'seed.json',JSON.stringify(root));
const env=loadEnv('development',process.cwd(),'GEMINI_');
const server=createServer(createWeekAgent({apiKey:env.GEMINI_API_KEY,model:env.GEMINI_MODEL}));await new Promise(r=>server.listen(0,'127.0.0.1',r));
async function turn(name,source,message){
 const path=folder+name+'.json';
 if(existsSync(path))return JSON.parse(readFileSync(path,'utf8'));
 const learning={certificationSchedule:{exams:[],syncStatus:'ready'},statistics:{thisWeek:statsForWeek(source.todos,0,now),lastWeek:statsForWeek(source.todos,-1,now),thisMonth:statsForMonth(source.todos,0,now),studyMilliseconds:studyTotals(study,now.getTime())},assignments};
 const calls=[];
 const result=await runWeekTurn({...source,history:source.history.map(({message,reply,changes})=>({message,reply,changes})),message,signal:AbortSignal.timeout(64000),generate:async data=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,learning})});
  const reply=await r.json();if(!r.ok)throw Error(name+' '+r.status+' '+reply.error);calls.push(reply.parts);return reply.parts;
 }});
 const saved={...source,todos:result.todos,blocks:result.blocks,history:[...source.history,{id:name,week:dates[0],message,reply:result.reply,changes:result.changes,status:'done',at:now.getTime()}],calls};
 writeFileSync(path,JSON.stringify(saved));console.log(name,result.reply,result.changes.map(c=>[c.op,c.title,c.to,c.block?.start,c.block?.end]));
 return saved;
}
try {
 await turn('lms',root,'이번 주 과제 제출 현황을 그래프로 보여 주고, 남은 두 과제의 마감을 짧게 알려 줘.');
 const advice=await turn('consult',root,'월요일 SQL 시험이야. 기출 풀이와 오답 노트, 모의고사를 주말에 어떻게 나누면 좋을까? 목록은 아직 수정하지 말고 요일별로 공부 방법만 짧게 조언해 줘.');
 if(advice.history[0].changes.length)throw Error('Expected advice only');
 const moved=await turn('assign',advice,'기출 풀이와 오답 노트는 토요일, 모의고사는 일요일 목록으로 옮겨 줘. 토요일에 ‘JOIN 개념 복습’도 추가해 줘.');
 const schedule=await turn('hours',{...moved,history:[]},'오늘 13~17시 사이에 SQL 기출 풀이, 오답 노트 작성, JOIN 개념 복습을 한 시간씩 자동 배정해 줘. 발표 리허설 시간은 비워 둬.');
 await turn('dayview',schedule,'오늘 시간표를 시작 순서대로 짧게 요약해 줘.');
}finally{server.close()}
