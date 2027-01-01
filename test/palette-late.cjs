// Android may deliver frame timestamps older than the time spent
// constructing the child. Its native animation clock then jumps forward.
// Recorded triplets are wall time, frame timestamp, automatic animation time.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const results=await p.evaluate(()=>{
  act('guideDone');done();
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const green=el=>{
   ctx.fillStyle=getComputedStyle(el).backgroundColor;ctx.fillRect(0,0,1,1);
   return ctx.getImageData(0,0,1,1).data[1];
  };
  const sequences=[
   [[130,-49,0],[165,18,0],[189,151,152],[934,901,190]],
   [[63,-11,0],[103,56,0],[836,806,190]],
   [[34,-18,0],[44,15,0],[301,282,190],[551,520,190]],
   [[68,-47,0],[87,53,0],[104,70,63],[605,587,190]]
  ];
  const rows=[];
  for(const mode of ['dark','light'])for(const action of ['budget','open:backup','api'])for(const seq of sequences){
   dismiss();done();$$('.leaving').forEach(el=>el.remove());
   act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
   act('mode:'+mode);
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1){a.pause();a.currentTime=55}
   const parent=$('#layer>.sheet'),origin=green(parent),start=performance.now();
   const raf=window.requestAnimationFrame;
   let pending=[],now=start;
   window.requestAnimationFrame=fn=>{pending.push(fn);return 18000+pending.length};
   Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
   try{
    act(action);
    const child=$('#layer>.sheet');
    const read=()=>({parent:green(parent),child:green(child),top:green($('#app'))});
    const samples=[read()];
    const effects=document.getAnimations().filter(a=>a.playState!=='finished'&&
     a.effect.getKeyframes().some(f=>'--sheet' in f||('backgroundColor' in f&&a.effect.target.id==='app')));
    // The exposed toolbar has its own sheet colour. Check each participant,
    // since counting effects alone can accept two copies of the same layer.
    for(const id of ['parents','layer','app','actionBar']){
     const key=id==='app'?'backgroundColor':'--sheet';
     const matches=effects.filter(a=>a.effect.target.id===id&&!a.effect.pseudoElement&&
      a.effect.getKeyframes().some(f=>key in f));
     if(matches.length!==1)throw Error('Expected one palette effect for '+id+', found '+matches.length);
    }
    for(const [wall,frame,auto] of seq){
     now=start+wall;
     for(const a of effects)if(a.playState==='running')a.currentTime=Math.min(auto,a.effect.getComputedTiming().endTime);
     const callbacks=pending;pending=[];
     for(const fn of callbacks)fn(start+frame);
     samples.push(read());
     // This whole replay is one task. Deliver the finish event which the
     // real browser would queue at an end point before the next frame.
     for(const a of effects)if(a.playState==='finished')a.dispatchEvent(new Event('finish'));
    }
    const active=!!appearancePass;
    done();rows.push({mode,action,seq,origin,samples,end:green(child),active});
   }finally{window.requestAnimationFrame=raf;delete performance.now}
  }
  return rows;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const summary=results.map(({mode,action,seq,origin,samples,end,active})=>{
  const steps=samples.map((s,i)=>(s.child-(i?samples[i-1].child:origin))*(mode==='dark'?-1:1));
  return {mode,action,seq:seq[0][0],active,initial:Math.abs(steps[0]),
   max:Math.max(...steps),reverse:Math.min(...steps),split:Math.max(...samples.map(f=>Math.abs(f.child-f.parent))),
   middle:samples.filter(f=>f.child>87&&f.child<190).length,last:Math.abs(samples.at(-1).child-end)};
 });
 save('palette-late-'+(process.argv[2]||'current'),{summary,results});
 const broken=summary.filter(r=>r.initial>2||r.max>155||r.reverse< -2||r.split>2||!r.middle||r.last||r.active);
 console.log('Late rendering',summary.length,'failed',broken.length,'peak',Math.max(...summary.map(r=>r.max)));
 assert.deepEqual(broken.slice(0,1),[]);
}).catch(err);
