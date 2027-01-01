// A theme cross-fade can be interrupted by navigation. Old pixels must not
// be carried onto the next screen, even when the animation clock stalls.
const {run,page,assert,err,save}=require('./lab6.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const fs=require('node:fs');
run(async b=>{
 const report=[];
 for(const theme of ['dark','light'])for(const [w,h,reduced] of [[393,851,false],[320,646,false],[412,915,true]]){
  const p=await page(b,w,h,{reduce:reduced,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{
   act('guideDone');done();
   window.stopAt=(ms)=>{for(const a of document.getAnimations())if(a.playState!=='finished'&&a.playState!=='paused'){
    a.pause();a.currentTime=ms;
   }};
  });
  for(const action of ['budget','back','open:backup','api','drag']){
   await p.evaluate(theme=>{
    dismiss();done();$$('.leaving').forEach(el=>el.remove());
    act('mode:'+(theme==='dark'?'light':'dark'));done();
    act('settings');done();
   },theme);
   await p.evaluate(({theme,action})=>{
    act('mode:'+theme);stopAt(55);
    if(action==='drag'){
     const head=$('#layer .sheetHead');
     window.dragSettings=(type,y)=>head.dispatchEvent(new PointerEvent(type,{
      bubbles:true,pointerId:21,pointerType:'touch',button:0,isPrimary:true,clientX:160,clientY:y
     }));
     dragSettings('pointerdown',90);dragSettings('pointermove',136);
     if(!drag?.panel)throw Error('Could not drag the settings sheet');
     applyGesture(drag);
    }else act(action);
    stopAt(80);
   },{theme,action});
   const state=await p.evaluate(()=>{
    const ctx=document.createElement('canvas').getContext('2d');
    const ink=[...document.querySelectorAll('.sheet [data-segment=mode] button')].map(el=>{
     ctx.fillStyle=getComputedStyle(el).color;ctx.fillRect(0,0,1,1);
     return ctx.getImageData(0,0,1,1).data[1];
    });
    return {theme:document.documentElement.dataset.theme,sheet,ink,
     covered:!!$('#app.modal #navigation')&&getComputedStyle($('#navigation')).visibility==='hidden'};
   });
   assert.equal(state.theme,theme);assert.equal(state.sheet,action==='open:backup'?'backup':action==='back'?'':action==='drag'?'settings':action);
   assert.equal(state.covered,false);
   const raw=await p.screenshot(),im=PNG.sync.read(raw);
   // In dark mode nothing should expose a sheet-size patch of white.
   // In light mode the inverse applies; the scrim may lower the level.
   // Count broad neutral bands separately so bright buttons, logos and
   // text on the target theme never get classified as a white background.
   let wrong=0,band=0,bands=0;
   for(let i=0;i<im.data.length;i+=4){
    const [r,g,b]=[im.data[i],im.data[i+1],im.data[i+2]];
    if(theme==='dark'?Math.min(r,g,b)>170:Math.max(r,g,b)<98){
     wrong++;
     if(Math.max(r,g,b)-Math.min(r,g,b)<40)band++;
    }
    if((i/4+1)%im.width===0){if(band>.6*im.width)bands++;band=0}
   }
   const percent=+(wrong*100/(im.width*im.height)).toFixed(3);
   if(process.env.DRAWER_PROOF&&w===393)fs.writeFileSync(process.env.DRAWER_PROOF+'-'+theme+'-'+state.sheet+'-theme.png',raw);
   const wrongInk=state.ink.filter(g=>theme==='dark'?g<145:g>125).length;
   // A scrim dims old white below the general flash threshold. Check the
   // exposed background itself when the finger takes over mid-transition.
   const strip=[];
   if(action==='drag')for(let x=Math.ceil(im.width*.25);x<im.width*.75;x++)strip.push(im.data[4*(im.width*6+x)+1]);
   const edge=strip.sort((a,b)=>a-b)[strip.length>>1];
   report.push({theme,action,w,reduced,percent,bands,wrongInk,edge});
   if(action==='drag'){
    const end=await p.evaluate(()=>{
     dragSettings('pointercancel',136);done();
     return [sheet,!!drag,displayMode,db.theme];
    });
    assert.deepEqual(end,['settings',false,theme,theme]);
   }
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('drawer-theme-'+(process.argv[2]||'current'),report);
 console.table(report);
 assert.deepEqual(report.filter(t=>t.action==='drag'&&(t.theme==='dark'?t.edge>85:t.edge<135)),[],'Exposed area must settle with the sheet');
 assert.deepEqual(report.filter(t=>t.bands>0),[],'Previous palette visible across a drawer handoff');
 assert.deepEqual(report.filter(t=>t.wrongInk),[],'Appearance labels must stay legible as the parent recedes');
}).catch(err);
