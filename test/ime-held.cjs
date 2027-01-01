// Keyboard callbacks can arrive between a header's pointermove and pointerup.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const rows=[];
 for(const theme of ['dark','light'])for(const [w,h,reduce] of [[393,851,false],[320,658,false],[432,960,true]]){
  const p=await page(browser,w,h,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const results=await p.evaluate(async theme=>{
   act('guideDone');done();db={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:5000}]};render(false);done();
   const end=()=>{done();$$('.leaving').forEach(el=>el.remove())};
   const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const data=[];
   for(const scene of ['add','assistant','budget','currency'])for(const resize of [0,190,375]){
    act(scene==='currency'?'add':scene);end();
    if(scene==='currency'){act('pick:entryCurrency');end()}
    const box=$('#pickerLayer>.picker')||$('#layer>.sheet'),input=box.querySelector('textarea,#note,input:not([type=hidden])');
    const head=box.querySelector('.pickerHead,.sheetHead,.entryHead'),rect=()=>box.getBoundingClientRect();
    input.focus();yubaiInsets(0,39,0,24,300);end();await frame();
    const y=head.getBoundingClientRect().top+16;
    const send=(type,dy)=>head.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,pointerId:73,button:0,pointerType:'touch',clientX:123,clientY:y+dy}));
    send('pointerdown',0);send('pointermove',18);
    if(drag?.panel!==box)throw Error('Not grabbed: '+scene);
    applyGesture(drag);await frame();
    const before=rect().top;
    yubaiInsets(0,39,0,24,resize);
    const active=box.getAnimations().filter(a=>a.playState!=='finished');
    for(const a of active){a.pause();a.currentTime=0}
    const first=rect().top;done();await frame();const held=rect().top;
    send('pointermove',30);applyGesture(drag);
    const next=rect(),extra=getComputedStyle(box.parentElement,'::before');
    const fill=extra.content==='none'?0:parseFloat(extra.height)||0;
    const gap=Math.max(0,innerHeight-resize-next.bottom-fill);
    send('pointercancel',30);done();await frame();
    const final=rect().bottom;
    data.push({scene,resize,before,first,held,next:next.top,final,gap,stale:!!drag||box.classList.contains('fitting'),
     jump:Math.max(Math.abs(first-before),Math.abs(held-before)),drift:Math.abs(next.top-held-12),endError:Math.abs(innerHeight-resize-final)});
    input.blur();yubaiInsets(0,39,0,24,0);end();if(picker)closePicker(true);dismiss();end();
   }
   return data;
  },theme);
  rows.push(...results.map(r=>({w,theme,reduce,...r})));assert.deepEqual(p.errors,[]);await p.close();
 }
 save('ime-held-'+(process.argv[2]||'current'),rows);
 const bad=rows.filter(r=>r.jump>1.5||r.drift>1.5||r.endError>1.5||r.gap>1.5||r.stale);
 console.log('Holds',rows.length,'bad',bad.length,'max jump',Math.max(...rows.map(r=>r.jump)),'max gap',Math.max(...rows.map(r=>r.gap)));
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
