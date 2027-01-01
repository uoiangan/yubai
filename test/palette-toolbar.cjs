// A narrow toolbar can flash without moving the median for an entire row.
// Check its interior and its own cast shadow in real screenshots.
const {run,page,assert,save,err}=require('./lab6.cjs');
const {delta,captureStrip}=require('./strip-metrics.cjs');
run(async b=>{
 const records=[];
 const p=await page(b,393,1080,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 await p.evaluate(()=>{
  act('guideDone');done();
  window.holdPalette=ms=>{
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished'){
    a.pause();a.currentTime=Math.min(ms,a.effect.getComputedTiming().endTime);
   }
  };
 });
 for(const path of ['home','report'])for(const mode of ['dark','light'])for(const dest of ['back','budget']){
  const clip=await p.evaluate(({mode,path})=>{
   dismiss();done();$$('.leaving').forEach(el=>el.remove());go(path);done();
   act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
   const bar=$('#actionBar').getBoundingClientRect();
   if(bar.bottom+30>$('#layer .sheet').getBoundingClientRect().top)throw Error('covered');
   return {x:Math.floor(bar.left)-10,y:Math.floor(bar.top)-5,width:Math.ceil(bar.width)+20,height:Math.ceil(bar.height)+24};
  },{mode,path});
  const sample=label=>captureStrip(p,clip,[path,mode,dest,label].join('-'));
  const old=await sample('old');
  await p.evaluate(mode=>{act('mode:'+mode);holdPalette(0)},mode);
  const zero=await sample('zero');
  await p.evaluate(()=>holdPalette(114));
  const from=await sample('from');
  await p.evaluate(dest=>{act(dest);holdPalette(0)},dest);
  const first=await sample('first');
  await p.evaluate(()=>holdPalette(210));
  const to=await sample('to');
  records.push({path,mode,dest,start:delta(old,zero),handoff:delta(from,first),travel:delta(old,to)});
 }
 assert.deepEqual(p.errors,[]);await p.close();
 save('palette-toolbar-'+(process.argv[2]||'current'),records);
 const bad=records.filter(r=>r.travel.p95<80||[r.start,r.handoff].some(d=>d.p95>6||d.area>.01));
 console.log(records.length,'toolbar changes,',bad.length,'failures',bad.slice(0,2));
 assert.equal(bad.length,0,'toolbar or shadow changed at the wrong instant');
}).catch(err);
