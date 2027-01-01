// Exercise the live document timeline, including a return while both
// surfaces are still visible. No pauses, seeks or completion hooks in the run.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 await p.evaluate(()=>{act('guideDone');done()});
 const records=[];
 for(const mode of ['dark','light'])for(const action of ['return','reverse','repeat','next']){
  records.push(await p.evaluate(async({mode,action})=>{
   dismiss();done();$$('.leaving').forEach(el=>el.remove());
   const other=mode==='dark'?'light':'dark';
   act('mode:'+other);done();act('settings');done();
   const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
   function green(el,prop='background-color'){
    ctx.fillStyle=getComputedStyle(el).getPropertyValue(prop);ctx.fillRect(0,0,1,1);
    return ctx.getImageData(0,0,1,1).data[1];
   }
   const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
   await frame();await frame();
   const started=performance.now(),rows=[];
   let maxInstant=0,live=false;
   const sample=()=>{
    const row={ms:Math.round(performance.now()-started),theme:displayMode,
     top:green($('#app')),panels:Array.from(document.querySelectorAll(':is(#layer,#parents,.leaving)>.sheet')).map(el=>({
      title:el.dataset.screen,departing:!!el.closest('.leaving'),paper:green(el),ink:green(el,'--ink')
     }))};
    rows.push(row);return row;
   };
   function change(fn){
    const before=sample();fn();const after=sample();
    maxInstant=Math.max(maxInstant,Math.abs(before.top-after.top),
     ...after.panels.map(r=>Math.abs(r.paper-before.panels[0].paper)));
   }
   act('mode:'+mode);
   await frame();await frame();await frame();
   change(()=>act('budget'));
   await frame();await frame();
   change(back);
   live=!!appearancePass&&rows.at(-1).panels.some(r=>r.departing);
   await frame();sample();
   if(action==='reverse'||action==='repeat')change(()=>act('mode:'+other));
   await frame();sample();
   if(action==='repeat')change(()=>act('mode:'+mode));
   if(action==='next')change(()=>act('open:backup'));
   const end=performance.now()+600;
   do{await frame();sample()}while(performance.now()<end);
   return {rows,live,maxInstant,mode,action,sheet,final:displayMode,target:green(document.documentElement,'--sheet'),
    active:!!appearancePass,orphans:$$('.leaving,.palettePass').length};
  },{mode,action}));
 }
 assert.deepEqual(p.errors,[]);await p.close();
 const spread=xs=>Math.max(...xs)-Math.min(...xs);
 const summary=records.map(({mode,action,rows,maxInstant,live,sheet,active,orphans,final,target})=>{
  const last=rows.at(-1).panels[0];
  assert.equal(sheet,action==='next'?'backup':'settings');
  assert.equal(final,action!=='reverse'?mode:mode==='dark'?'light':'dark');
  assert.equal(last.paper,target);
  return {mode,action,live,maxInstant,active,orphans,frames:rows.length,
   mismatch:Math.max(...rows.map(row=>spread(row.panels.map(r=>r.paper)))),
   ink:Math.max(...rows.map(row=>spread(row.panels.map(r=>r.ink))))};
 });
 save('palette-live-'+(process.argv[2]||'current'),{summary,records});
 console.table(summary);
 assert.ok(summary.every(r=>r.live&&!r.active&&!r.orphans&&r.maxInstant<=2&&r.mismatch<=2&&r.ink<=3));
}).catch(err);
