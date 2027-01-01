// Pick up a sheet during downward motion instead of snapping to its destination.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const rows=[];
 for(const theme of ['dark','light'])for(const [w,h] of [[393,851],[320,658]]){
  const p=await page(browser,w,h,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(theme=>{
   act('guideDone');done();db={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:5000}]};render(false);done();
  },theme);
  for(const scenario of ['backup','ime','manual'])for(const ms of [28,82]){
   const result=await p.evaluate(async ({scenario,ms})=>{
    dismiss();done();$$('.leaving').forEach(el=>el.remove());
    const call=a=>{act(a);done()};
    if(scenario==='backup'){
     call('settings');call('open:backup');const data=buildDailyBackup(false);
     handleBackupImportPayload(data.filename,data.content);done();act('backup:cancelImport');
    }else{
     call(scenario==='ime'?'assistant':'add');
     $(scenario==='ime'?'#sentence':'#note').focus();
     yubaiInsets(0,39,0,24,300);done();document.activeElement.blur();yubaiInsets(0,39,0,24,0);
    }
    const panel=$('#layer>.sheet'),head=panel.querySelector('.sheetHead,.entryHead');
    const rect=()=>panel.getBoundingClientRect();
    for(const a of document.getAnimations())if(a.playState!=='finished'&&a.effect.getTiming().iterations===1){a.pause();a.currentTime=ms}
    const top=rect().top,y=top+20;
    const send=(type,shift)=>head.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,pointerId:55,button:0,pointerType:'touch',clientX:151,clientY:y+shift}));
    send('pointerdown',0);send('pointermove',8);
    if(!drag?.panel)throw Error('No active grab '+scenario);applyGesture(drag);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const first=rect().top,below=Math.max(0,innerHeight-rect().bottom);
    const fill=getComputedStyle($('#layer'),'::before');
    const cover=fill.content==='none'?0:parseFloat(fill.height);
    send('pointermove',18);applyGesture(drag);const second=rect().top;
    send('pointercancel',18);
    for(const a of panel.getAnimations()){a.pause();a.currentTime=0}
    const release=rect().top;
    done();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    return {top,first,second,release,below,cover,rest:rect().top,stale:panel.classList.contains('fitting'),stuck:!!drag};
   },{scenario,ms});
   rows.push({theme,w,scenario,ms,...result});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('drawer-grab-'+(process.argv[2]||'current'),rows);
 const bad=rows.filter(r=>Math.abs(r.first-r.top-8)>1.5||Math.abs(r.second-r.first-10)>1.5||Math.abs(r.release-r.second)>1.5||r.stale||r.stuck||r.below>r.cover+1);
 console.log('Grabs',rows.length,'bad',bad.length,'worst pickup error',Math.max(...rows.map(r=>Math.abs(r.first-r.top-8))));
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
