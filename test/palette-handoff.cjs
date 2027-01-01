// Sample the very instant that a live setting panel is moved, dismissed
// or grabbed. Both halves can agree and still have a whole-screen jump.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const records=[];
 for(const [w,h,reduce] of [[393,851,false],[320,652,true]]){
  const p=await page(browser,w,h,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{act('guideDone');done()});
  for(const mode of ['dark','light']){
   for(const action of ['budget','open:backup','api','bills','back','drag']){
    for(const start of reduce?[55]:[0,55,210,350]){
     const result=await p.evaluate(({mode,action,start})=>{
      dismiss();done();$$('.leaving').forEach(el=>el.remove());
      act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
      const panel=$('#layer>.sheet'),head=panel.querySelector('.sheetHead');
      const paint=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
      function green(el,prop='background-color'){
       if(!el||!el.isConnected)return null;
       paint.clearRect(0,0,1,1);paint.fillStyle=getComputedStyle(el).getPropertyValue(prop);paint.fillRect(0,0,1,1);
       const c=paint.getImageData(0,0,1,1).data;return c[3]===255?c[1]:null;
      }
      const read=()=>({paper:green(panel),child:green($('#layer>.sheet')),edge:green($('#app'),'--bg')});
      const hold=ms=>{
       for(const a of document.getAnimations())if(a.playState!=='finished'&&a.effect.getTiming().iterations===1){
        a.pause();a.currentTime=Math.min(a.effect.getComputedTiming().endTime,ms);
       }
      };
      const dragAt=(type,y)=>head.dispatchEvent(new PointerEvent(type,{pointerId:21,pointerType:'touch',bubbles:true,isPrimary:true,button:0,clientX:126,clientY:y}));
      act('mode:'+mode);hold(start);
      const from=read();
      if(action==='drag'){
       dragAt('pointerdown',92);dragAt('pointermove',135);
       if(!drag?.panel)throw Error('No panel drag');
       applyGesture(drag);
      }else act(action);
      const first=read(),frames=[];
      for(let ms=0;ms<=220;ms+=10){hold(ms);frames.push(read())}
      const geometry=sheet;
      if(action==='drag')dragAt('pointercancel',135);
      done();
      const to=green($('#app'),'--sheet');
      return {from,first,frames,to,geometry,visible:document.documentElement.dataset.theme};
     },{mode,action,start});
     records.push({mode,action,start,w,reduce,...result});
    }
   }
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const summary=records.map(r=>{
  const {action,mode,start,reduce,from,first,frames,to}=r;
  const colors=[from,first,...frames].map(f=>f.paper??f.child??to);
  const sign=mode==='dark'?-1:1;
  const deltas=colors.slice(1).map((c,i)=>(c-colors[i])*sign);
  assert.equal(r.visible,mode);
  assert.equal(r.geometry,action==='back'?'':action==='drag'?'settings':action==='open:backup'?'backup':action);
  assert.ok(to!==null&&from.paper!==null);
  return {action,mode,start,reduce,to,origin:from.paper,first:colors[1],last:colors.at(-1),
    jump:Math.abs(deltas[0]),step:Math.max(...deltas),reverse:Math.min(...deltas),
    split:Math.max(...[first,...frames].map(f=>f.paper!==null&&f.child!==null?Math.abs(f.paper-f.child):0))};
 });
 save('palette-handoff-'+(process.argv[2]||'current'),{summary,records});
 const broken=summary.filter(r=>r.jump>2||r.step>38||r.reverse< -2||r.split>2||Math.abs(r.last-r.to)>1||(r.reduce&&r.origin!==r.to));
 console.log('Handoffs',summary.length,'failed',broken.length,'peak initial delta',Math.max(...summary.map(r=>r.jump)),
   'peak 10ms change',Math.max(...summary.map(r=>r.step)),'maximum parent/child mismatch',Math.max(...summary.map(r=>r.split)));
 assert.deepEqual(broken.slice(0,2),[]);
}).catch(err);
