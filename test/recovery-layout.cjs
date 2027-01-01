// A retry is not a destructive action. Keep it and the reset on their own
// lines, even at a narrow width or with larger system text.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const results=[];
 for(const w of [320,345,360,412,480]){
  const p=await page(browser,w,Math.round(w*2.08),{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{act('guideDone');done()});
  for(const mode of ['light','dark'])for(const unread of [true,false])for(const size of [15,18]){
   const r=await p.evaluate(({mode,unread,size})=>{
    dismiss();done();loadError='';loadErrorRaw=null;
    act('mode:'+mode);done();
    const stored=localStorage.getItem(key);
    loadError='无法读取本地账本。仅显示临时空账本，不覆盖旧数据。';
    loadErrorRaw=unread?undefined:'{invalid';
    act('settings');done();
    const card=$('#layer .recoverCard');
    const fields=Array.from(card.querySelectorAll('button'));
    for(const b of fields)b.style.fontSize=size+'px';
    const rect=card.getBoundingClientRect();
    const buttons=fields.map(b=>{
     const box=b.getBoundingClientRect();
     return {action:b.dataset.a,w:Math.round(box.width),h:Math.round(box.height),top:box.top,bottom:box.bottom,
      clipped:b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||box.left<rect.left+5||box.right>rect.right-5};
    });
    return {buttons,overflow:card.scrollWidth-card.clientWidth,unchanged:localStorage.getItem(key)===stored,theme:displayMode};
   },{mode,unread,size});
   assert.equal(r.theme,mode);assert.ok(r.unchanged);
   assert.deepEqual(r.buttons.map(b=>b.action),['recover:retry','recover:exportRaw',...(unread?[]:['backup:import','recover:reset'])]);
   results.push({w,mode,unread,size,...r});
   if(process.env.DRAWER_PROOF&&!unread&&(w===320||w===360)){
    const card=p.locator('#layer .recoverCard');
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({path:process.env.DRAWER_PROOF+'-read-'+mode+'-'+w+'-'+size+'.png'});
   }
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('recovery-layout-'+(process.argv[2]||'current'),results);
 const bad=results.filter(({buttons:b,overflow,unread})=>{
  if(overflow>1||b.some(c=>c.clipped||c.h<44)||b[0].bottom+6>b[1].top)return true;
  return !unread&&(b[2].bottom+6>b[3].top||Math.abs(b[3].w-b[0].w)>2);
 });
 console.log('Recovery layout',results.length,'failed',bad.length,'overflow',Math.max(...results.map(x=>x.overflow)));
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
