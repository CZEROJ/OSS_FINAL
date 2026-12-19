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
await gif(false);await gif(true);