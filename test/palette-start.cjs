// Under a late first draw WebView can deliver several frame timestamps
// while the new animation is still waiting to start. Replay the recorded
// intervals without sleeping or busy-waiting, including the 510 ms limit.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const result=await p.evaluate(()=>{
  act('guideDone');done();
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const green=el=>{
   ctx.fillStyle=getComputedStyle(el).backgroundColor;ctx.fillRect(0,0,1,1);
   return ctx.getImageData(0,0,1,1).data[1];
  };
  const rows=[];
  const sequences=[
   [-31,52,519,969],[-18,80,580,650],[-12,35,69,106,338,510,610],
   [0,16,32,48,64,80,96,112,128,144,160,176,192,208,512]
  ];
  for(const mode of ['dark','light'])for(const action of ['budget','open:backup','api'])for(const times of sequences){
   dismiss();done();$$('.leaving').forEach(el=>el.remove());
   act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
   act('mode:'+mode);
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1){a.pause();a.currentTime=55}
   const old=$('#layer>.sheet'),start=green(old);
   const actual=window.requestAnimationFrame;
   // Replay the event clock as well as rAF. CPU time spent building a
   // drawer on this host must not shorten a recorded inter-frame interval.
   const began=performance.now();
   let work=[],wall=began;
   Object.defineProperty(performance,'now',{configurable:true,value:()=>wall});
   window.requestAnimationFrame=fn=>{work.push(fn);return 8000+work.length};
   try{
    act(action);
    const child=$('#layer>.sheet');
    const frames=[{time:0,paper:green(old),child:green(child)}];
    if(!appearancePass)throw Error('The transfer was not active');
    for(const time of times){
     wall=Math.max(wall,began+time);
     const queue=work;work=[];
     for(const fn of queue)fn(began+time);
     frames.push({time,paper:green(old),child:green(child)});
    }
    const active=!!appearancePass;
    done();
    rows.push({start,mode,action,frames,times,end:green(child),active});
   }finally{window.requestAnimationFrame=actual;delete performance.now}
  }
  return rows;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const summary=result.map(({start,mode,action,frames,end,times,active})=>{
  const steps=frames.map((f,i)=>(f.child-(i?frames[i-1].child:start))*(mode==='dark'?-1:1));
  return {mode,action,times,active,peak:Math.max(...steps),reverse:Math.min(...steps),
   jump:Math.abs(frames[0].child-start),split:Math.max(...frames.map(f=>Math.abs(f.child-f.paper))),
   middle:frames.filter(f=>f.child>87&&f.child<190).length,short:frames.at(-1).child!==end};
 });
 save('palette-start-'+(process.argv[2]||'current'),{summary,result});
 const bad=summary.filter(r=>r.jump>2||r.split>2||r.peak>155||r.reverse< -2||!r.middle||r.short||r.active);
 console.log('Delayed start',summary.length,'failed',bad.length,'peak',Math.max(...summary.map(r=>r.peak)));
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
