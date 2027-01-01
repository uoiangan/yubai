// The fill under a resizing sheet must never be visible above its moving corners.
const {run,page,assert,err,save}=require('./lab6.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const fs=require('node:fs');
const stamp=process.argv[2]||'current';
run(async browser=>{
 const rows=[];
 for(const theme of ['dark','light'])for(const [w,h] of [[393,851],[430,955],[320,658]]){
  const p=await page(browser,w,h,{html:process.env.ENTRY||'build/v03assets/index.html',dpr:1});
  await p.waitForSelector('.guide');
  await p.evaluate(theme=>{
   act('guideDone');done();
   db={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:50000}]};
   render(false);done();
   const css=document.createElement('style');
   css.textContent='#layer.measure::before{visibility:hidden!important}';document.head.append(css);
   window.advance=ms=>{for(const a of document.getAnimations()){
    if(a.playState!=='finished'&&a.effect.getTiming().iterations===1){a.pause();a.currentTime=ms}
   }};
  },theme);
  for(const scene of ['backup','provider','reverse','interrupt']){
   const pair=await p.evaluate(scene=>{
    dismiss();done();$$('.leaving').forEach(e=>e.remove());
    act('settings');done();act(scene==='provider'?'api':'open:backup');done();
    const backup=buildDailyBackup(false),panel=$('#layer .sheet');
    const y=()=>panel.getBoundingClientRect().top;
    const preview=()=>handleBackupImportPayload(backup.filename,backup.content);
    if(scene==='reverse'||scene==='interrupt'){
     preview();if(scene==='reverse')done();else advance(70);
    }
    const prev=y();
    if(scene==='provider')act('provider:custom');
    else if(scene==='backup')preview();
    else act('backup:cancelImport');
    advance(0);return {prev,next:y()};
   },scene);
   for(const t of [0,70,230]){
    const geo=await p.evaluate(t=>{
     advance(t);
     const l=$('#layer'),b=l.querySelector('.sheet').getBoundingClientRect();
     const fill=getComputedStyle(l,'::before');
     const height=fill.content==='none'?0:parseFloat(fill.height);
     return {top:b.top,bottom:b.bottom,base:l.getBoundingClientRect().bottom,fill:height};
    },t);
    const shot=await p.screenshot({animations:'allow'});
    await p.evaluate(()=>$('#layer').classList.add('measure'));
    const control=await p.screenshot({animations:'allow'});
    await p.evaluate(()=>$('#layer').classList.remove('measure'));
    const a=PNG.sync.read(shot),b=PNG.sync.read(control);
    let changed=0;
    for(let i=0;i<Math.max(0,Math.floor(geo.top-1))*w*4;i+=4)
     if(Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2])>6)changed++;
    const bottomGap=Math.max(0,geo.base-geo.bottom-geo.fill);
    if(process.env.PROOF&&w===393&&t===0&&scene==='backup')fs.writeFileSync(process.env.PROOF+'/'+stamp+'-'+theme+'-resize.png',shot);
    rows.push({theme,w,scene,t,...pair,...geo,changed,bottomGap});
   }
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('drawer-resize-'+stamp,rows);
 const bad=rows.filter(r=>r.changed>4||r.bottomGap>1||Math.abs(r.prev-r.next)>1.5);
 console.log('Samples',rows.length,'failed',bad.length,'max changed',Math.max(...rows.map(r=>r.changed)),'max gap',Math.max(...rows.map(r=>r.bottomGap)));
 assert.deepEqual(bad.slice(0,2),[]);
 console.log('PASS same sheet growth, shrink and mid-flight reversal in both themes.');
}).catch(err);
