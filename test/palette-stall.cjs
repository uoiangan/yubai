// Deliver sparse animation frames without a CPU spin or an actual slow device.
// The native compositor may spend >100 ms drawing the new controls.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const results=await p.evaluate(()=>{
  act('guideDone');done();
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  function green(el){
   ctx.fillStyle=getComputedStyle(el).backgroundColor;ctx.fillRect(0,0,1,1);
   return ctx.getImageData(0,0,1,1).data[1];
  }
  const results=[];
  for(const mode of ['dark','light'])for(const action of ['budget','open:backup','api'])for(const gap of [83,120,165]){
   dismiss();done();$$('.leaving').forEach(el=>el.remove());
   act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
   act('mode:'+mode);
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1){
    a.pause();a.currentTime=55;
   }
   const parent=$('#layer .sheet');
   const start=green(parent);
   const request=window.requestAnimationFrame;
   let work=[];
   window.requestAnimationFrame=next=>{work.push(next);return 100000+work.length};
   try{
    act(action);
    const child=$('#layer .sheet');
    const samples=[{elapsed:0,parent:green(parent),child:green(child)}];
    const effects=document.getAnimations().filter(a=>a.effect.getKeyframes().some(k=>'--sheet' in k)&&a.playState!=='finished');
    if(!effects.length)throw Error('Missing shared palette animation');
    const t0=performance.now();
    let elapsed=0;
    for(const dt of [0,gap,45,45,48,52,50,50,50,90,60]){
     elapsed+=dt;
     for(const a of effects)if(a.playState!=='finished'&&a.playState!=='idle')a.currentTime=(a.currentTime||0)+dt;
     const pending=work;work=[];
     for(const next of pending)next(t0+elapsed);
     samples.push({elapsed,parent:green(parent),child:green(child)});
    }
    done();const end=green(child);
    results.push({mode,action,gap,start,samples,end});
   }finally{window.requestAnimationFrame=request}
  }
  return results;
 });
 const hidden=await p.evaluate(()=>{
  dismiss();done();act('mode:light');done();act('settings');done();
  act('mode:dark');
  for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1){a.pause();a.currentTime=65}
  act('budget');
  const effects=document.getAnimations().filter(a=>a.effect.getKeyframes().some(k=>'--sheet' in k)&&a.playState!=='finished');
  Object.defineProperty(document,'hidden',{configurable:true,value:true});
  document.dispatchEvent(new Event('visibilitychange'));
  delete document.hidden;
  return {hasPass:effects.length>0,settled:effects.every(a=>a.playState==='finished'||a.playState==='idle'),
    sheet,mode:displayMode,ink:getComputedStyle($('#layer>.sheet')).getPropertyValue('--sheet'),
    expected:getComputedStyle(document.documentElement).getPropertyValue('--sheet')};
 });
 save('palette-stall-'+(process.argv[2]||'current'),{results,hidden});
 assert.deepEqual(p.errors,[]);await p.close();
 const rows=results.map(({mode,action,gap,start,samples,end})=>{
  const diffs=samples.map((s,i)=>((i?samples[i-1].child:start)-s.child)*(mode==='dark'?1:-1));
  return {mode,action,gap,peak:Math.max(...diffs),reverse:Math.min(...diffs),last:samples.at(-1).child,end,
    middle:samples.filter(s=>s.child>87&&s.child<190).length,
    split:Math.max(...samples.map(s=>Math.abs(s.parent-s.child)))};
 });
 const wrong=rows.filter(r=>r.split>2||r.reverse< -2||r.peak>100||r.last!==r.end||!r.middle);
 console.log('Sparse frames',rows.length,'failed',wrong.length,'largest step',Math.max(...rows.map(r=>r.peak)));
 assert.deepEqual(wrong.slice(0,1),[]);
 assert.ok(hidden.hasPass&&hidden.settled&&hidden.sheet==='budget'&&hidden.mode==='dark'&&hidden.ink===hidden.expected,
   'A visibility change must settle before the animation clock can be suspended');
}).catch(err);
