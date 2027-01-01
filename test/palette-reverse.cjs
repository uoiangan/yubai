// A second user or system change can arrive while the settings palette is
// being handed to its child. Check every visible surface, including the top edge.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const records=[];
 for(const [w,h,reduce] of [[393,851,false],[320,652,true]]){
  const p=await page(browser,w,h,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{act('guideDone');done()});
  for(const mode of ['dark','light'])for(const path of ['back','system','twice','closed']){
   for(const offset of reduce?[40]:[8,38,75,130]){
    const record=await p.evaluate(({mode,path,offset,reduce})=>{
     dismiss();done();$$('.leaving').forEach(el=>el.remove());
     const other=mode==='dark'?'light':'dark';
     function signal(dark){
      if(NATIVE)return window.yubaiSystemTheme(dark);
      // Simulate the browser's media change in the same task so the
      // animation clock can stay at the requested interruption point.
      Object.defineProperty(colorPreference,'matches',{value:dark,configurable:true});
      colorPreference.dispatchEvent(new Event('change'));
     }
     if(path==='system'||path==='closed'){
      signal(other==='dark');act('mode:auto');
     }else act('mode:'+other);
     done();act('settings');done();
     const paint=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
     const green=(el,prop='background-color')=>{
      paint.fillStyle=getComputedStyle(el).getPropertyValue(prop);paint.fillRect(0,0,1,1);
      return paint.getImageData(0,0,1,1).data[1];
     };
     const read=()=>{
      const panels=Array.from(document.querySelectorAll('#layer>.sheet,#parents .sheet,.leaving .sheet'));
      return {top:green($('#app')),paper:panels.map(el=>green(el)),ink:panels.map(el=>green(el,'--ink'))};
     };
     const hold=t=>{
      for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished'){
       a.pause();a.currentTime=Math.min(t,a.effect.getComputedTiming().endTime);
      }
     };
     const turn=target=>{
      if(path==='system'||path==='closed')signal(target==='dark');
      else act('mode:'+target);
     };
     const origin=read();
     turn(mode);hold(66);
     if(path==='closed')back();
     else act('budget');
     hold(offset);
     if(path==='back'||path==='twice')back();
     const times=[];
     let target=other;
     for(let round=0;round<(path==='twice'?2:1);round++){
      if(round)target=mode;
      const before=read();turn(target);
      const first=read(),frames=[];
      for(let ms=0;ms<=(round===0&&path==='twice'?60:530);ms+=10){hold(ms);frames.push(read())}
      times.push({target,before,first,frames});
     }
     done();
     const end=read(),color=green(document.documentElement,'--sheet');
     return {times,origin,end,color,target,final:displayMode,mode,path,reduce,offset,sheet};
    },{mode,path,offset,reduce});
    assert.equal(record.final,record.target);
    assert.equal(record.sheet,path==='system'?'budget':path==='closed'?'':'settings');
    records.push(record);
   }
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const spread=values=>values.length?Math.max(...values)-Math.min(...values):0;
 const summary=records.map(({times,end,color,mode,path,reduce,offset})=>{
  let jump=0,step=0,reverse=0,mismatch=0,flash=0,ink=0;
  for(const {target,before,first,frames} of times){
   const sign=target==='dark'?-1:1;
   if(!reduce)jump=Math.max(jump,Math.abs(first.top-before.top),...first.paper.map((c,i)=>Math.abs(c-before.paper[i])));
   let last=first;
   for(const f of [first,...frames]){
    mismatch=Math.max(mismatch,spread(f.paper));
    ink=Math.max(ink,spread(f.ink));
    const deltas=[f.top-last.top,...f.paper.map((c,i)=>c-last.paper[i])].map(d=>d*sign);
    step=Math.max(step,...deltas);reverse=Math.min(reverse,...deltas);
    if(f.paper.some(c=>c<87&&f.top>190||c>190&&f.top<87))flash++;
    last=f;
   }
  }
  return {mode,path,reduce,offset,jump,step,reverse,mismatch,ink,flash,end:Math.max(0,...end.paper.map(c=>Math.abs(c-color)))};
 });
 save('palette-reverse-'+(process.argv[2]||'current'),{summary,records});
 const failed=summary.filter(r=>r.jump>2||r.step>40||r.reverse< -2||r.mismatch>2||r.ink>3||r.flash||r.end>1);
 console.log('Reverse',summary.length,'failed',failed.length,'jump',Math.max(...summary.map(r=>r.jump)),'split',Math.max(...summary.map(r=>r.mismatch)));
 assert.deepEqual(failed.slice(0,1),[]);
}).catch(err);
