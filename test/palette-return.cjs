// Going back before the child finishes arriving leaves three surfaces
// on-screen. Even the non-interactive, departing one must keep the palette.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const records=[];
 for(const [width,height,reduce] of [[393,851,false],[320,652,true]]){
  const p=await page(browser,width,height,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{act('guideDone');done()});
  for(const mode of ['dark','light'])for(const path of ['return','next','close','api']){
   for(const offset of reduce?[32]:[0,32,80,120]){
    const row=await p.evaluate(({mode,path,offset})=>{
     dismiss();done();$$('.leaving').forEach(el=>el.remove());
     act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
     const paint=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
     function green(el,prop='background-color'){
      if(!el?.isConnected)return null;
      paint.clearRect(0,0,1,1);paint.fillStyle=getComputedStyle(el).getPropertyValue(prop);paint.fillRect(0,0,1,1);
      const c=paint.getImageData(0,0,1,1).data;return c[3]===255?c[1]:null;
     }
     const hold=t=>{
      for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished'){
       a.pause();a.currentTime=Math.min(a.effect.getComputedTiming().endTime,t);
      }
     };
     act('mode:'+mode);hold(55);act('budget');hold(offset);
     const old=$('#layer>.sheet'),start=green(old);
     const onScreen=old.getBoundingClientRect().top<$('#app').getBoundingClientRect().bottom;
     back();
     const returned=$('#layer>.sheet');
     if(sheet!=='settings'||!returned)throw Error('Expected settings');
     if(path==='close')back();
     if(path==='next')act('open:backup');
     if(path==='api')act('api');
     const last=$('#layer>.sheet');
     const snapshot=()=>Array.from(new Set([old,returned,last])).filter(el=>el?.isConnected).map(el=>({
      name:el.dataset.screen,leaving:!!el.closest('.leaving'),paper:green(el),ink:green(el,'--ink')
     }));
     const first=snapshot(),frames=[];
     for(let ms=offset;ms<=225;ms+=10){hold(ms);frames.push(snapshot())}
     done();
     const target=green(document.documentElement,'--sheet');
     return {start,first,frames,target,sheet,mode:displayMode,offset,path,onScreen};
    },{mode,path,offset});
    assert.equal(row.mode,mode);
    assert.equal(row.sheet,({return:'settings',next:'backup',close:'',api:'api'})[path]);
    records.push({reduce,...row});
   }
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const summary=records.map(({mode,offset,path,reduce,start,first,frames,target,onScreen})=>{
  if(reduce&&path==='close')assert.equal(first.length,0);
  else assert.ok(first.length&&(reduce||!onScreen||first.some(r=>r.leaving)),JSON.stringify({mode,path,offset,first}));
  const spread=(row,prop)=>row.length?Math.max(...row.map(r=>r[prop]))-Math.min(...row.map(r=>r[prop])):0;
  return {mode,offset,path,reduce,jump:Math.max(0,...first.map(r=>Math.abs(r.paper-start))),
    paper:Math.max(...[first,...frames].map(row=>spread(row,'paper'))),
    ink:Math.max(...[first,...frames].map(row=>spread(row,'ink'))),
    end:Math.max(0,...frames.at(-1).map(r=>Math.abs(r.paper-target)))};
 });
 save('palette-return-'+(process.argv[2]||'current'),{summary,records});
 const broken=summary.filter(r=>r.jump>2||r.paper>2||r.ink>3||r.end>1);
 console.log('Early back',summary.length,'failed',broken.length,'peak jump',Math.max(...summary.map(r=>r.jump)),'peak mismatch',Math.max(...summary.map(r=>r.paper)));
 assert.deepEqual(broken.slice(0,2),[]);
}).catch(err);
