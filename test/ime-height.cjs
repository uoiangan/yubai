// The keyboard can change size without closing: suggestions, symbols, and handwriting.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const out=[];
 for(const theme of ['dark','light'])for(const [w,h,reduce] of [[393,851,false],[320,658,false],[432,960,true]]){
  const p=await page(browser,w,h,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const cases=await p.evaluate(async ({theme,reduce})=>{
   act('guideDone');done();db={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:5000}]};render(false);done();
   const results=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const end=()=>{done();$$('.leaving').forEach(el=>el.remove())};
   for(const scene of ['add','assistant','budget','currency']){
    act(scene==='currency'?'add':scene);end();
    if(scene==='currency'){act('pick:entryCurrency');end()}
    const box=$('#pickerLayer .picker')||$('#layer .sheet'),input=box.querySelector('textarea,#note,input:not([type=hidden])');
    const top=()=>box.getBoundingClientRect().top;
    input.focus();
    if(scene==='currency'){input.value='USD';input.dispatchEvent(new Event('input',{bubbles:true}))}
    const value=input.value;
    yubaiInsets(0,39,0,24,258);end();await frame();
    // Reverse before completing the last two changes, as when switching input modes rapidly.
    for(const [height,cut] of [[370,0],[202,0],[338,78],[290,55],[244,0]]){
     const prev=top();
     yubaiInsets(0,39,0,24,height);
     const active=box.getAnimations().filter(a=>a.playState!=='finished');
     for(const a of active){a.pause();a.currentTime=0}
     const first=top(),current=()=>box.getBoundingClientRect();
     const samples=[];
     for(const t of [0,40,90,155,210,285,365,460]){
      for(const a of active)a.currentTime=t;
      const rect=current(),extra=getComputedStyle(box.parentElement,'::before');
      const fill=extra.content==='none'?0:parseFloat(extra.height)||0;
      samples.push({t,top:rect.top,bottom:rect.bottom,gap:Math.max(0,innerHeight-height-rect.bottom-fill)});
     }
     const endBox=current();
     results.push({scene,height,prev,first,jump:Math.abs(first-prev),end:endBox.top,animated:active.length,
      gap:Math.max(...samples.map(s=>s.gap)),endError:Math.abs(innerHeight-height-endBox.bottom),
      preserved:document.activeElement===input&&input.value===value});
     if(!reduce&&cut){for(const a of active)a.currentTime=cut}
     else {end();await frame()}
    }
    input.blur();yubaiInsets(0,39,0,24,0);end();if(picker)closePicker(true);dismiss();end();
   }
   return results;
  },{theme,reduce});
  out.push(...cases.map(r=>({theme,w,reduce,...r})));
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('ime-height-'+(process.argv[2]||'current'),out);
 const bad=out.filter(r=>(r.reduce?r.animated!==0:r.jump>1.5)||r.gap>1.5||r.endError>1.5||!r.preserved);
 console.log('Changes',out.length,'bad',bad.length,'largest jump',Math.max(...out.filter(r=>!r.reduce).map(r=>r.jump)),'gap',Math.max(...out.map(r=>r.gap)));
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
