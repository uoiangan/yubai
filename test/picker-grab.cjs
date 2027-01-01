// Hold the search picker during IME dismissal past the end of the keyboard animation.
const {run,page,assert,err,save}=require('./lab6.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const fs=require('node:fs');
run(async browser=>{
 const rows=[];
 for(const theme of ['dark','light'])for(const [w,h,k] of [[393,851,338],[320,658,280],[432,960,386]]){
  const p=await page(browser,w,h,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(theme=>{
   act('guideDone');done();db={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:5000}]};render(false);done();
   act('add');done();
  },theme);
  for(const query of ['','USD','无匹配']){
   const state=await p.evaluate(async ({query,k})=>{
    act('pick:entryCurrency');done();
    const field=$('#currencySearch'),panel=field.closest('.picker'),head=panel.querySelector('.pickerHead');
    field.focus();yubaiInsets(0,39,0,24,k);done();
    field.value=query;field.dispatchEvent(new Event('input',{bubbles:true}));done();
    await new Promise(r=>requestAnimationFrame(r));
    field.blur();yubaiInsets(0,39,0,24,0);
    const rect=()=>panel.getBoundingClientRect();rect();
    for(const a of document.getAnimations())if(a.playState!=='finished'&&a.effect.getTiming().iterations===1){a.pause();a.currentTime=30}
    const top=rect().top,y=top+21;
    const send=(type,dy)=>head.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,pointerId:91,button:0,pointerType:'touch',clientX:120,clientY:y+dy}));
    send('pointerdown',0);send('pointermove',8);
    if(drag?.panel!==panel)throw Error('Picker did not receive header gesture');
    applyGesture(drag);
    // Complete the keyboard and backdrop timelines while the finger is still down.
    done();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const held=rect(),bg=getComputedStyle(panel).backgroundColor.match(/\d+/g).slice(0,3).map(Number);
    window.releasePickerProbe=async()=>{
     send('pointercancel',8);
     const frames=panel.getAnimations();for(const a of frames){a.pause();a.currentTime=0}
     const start=rect().top;
     for(const a of frames)a.currentTime=120;
     const mid=rect().bottom;
     done();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const end=rect(),stuck=!!drag||panel.classList.contains('fitting'),preserved=field.value===query;
     closePicker(true);done();
     return {start,mid,end:end.bottom,stuck,preserved,sheet};
    };
    return {top,held:held.top,bottom:held.bottom,bg};
   },{query,k});
   const raw=await p.screenshot({animations:'allow'});
   if(process.env.DRAWER_PROOF&&w===393&&query==='USD')fs.writeFileSync(process.env.DRAWER_PROOF+'-'+theme+'-pickhold.png',raw);
   const image=PNG.sync.read(raw);let gaps=0;
   for(let y=Math.ceil(state.bottom)+2;y<h-1;y++)for(let x=4;x<w-4;x++){
    const i=(y*w+x)*4;
    if(state.bg.some((v,j)=>Math.abs(v-image.data[i+j])>6))gaps++;
   }
   const release=await p.evaluate(()=>releasePickerProbe());
   rows.push({theme,w,h,query,gaps,...state,...release});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('picker-grab-'+(process.argv[2]||'current'),rows);
 const bad=rows.filter(r=>r.gaps>12||Math.abs(r.held-r.top-8)>1.5||Math.abs(r.start-r.held)>1.5||r.stuck||!r.preserved||Math.abs(r.end-r.h)>1.5||r.sheet!=='entry');
 console.log('Picker holds',rows.length,'bad',bad.length,'peak exposed pixels',Math.max(...rows.map(r=>r.gaps)));
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
