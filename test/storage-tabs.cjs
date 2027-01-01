// Two real Chromium tabs, one disposable storage area. No browser profile.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const runs=[];
 for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try{
   const create=()=>page(context,390,844,{html:process.env.ENTRY||'build/v03assets/index.html'});
   const p=await create();
   await p.waitForSelector('.guide');
   await p.evaluate(theme=>{
    act('guideDone');done();
    if(!saveBook({...F.emptyBook(),theme,budget:12000,accounts:[{id:'wx',name:'微信',balance:50000}]}))throw Error('Fixture write failed');
    render(false);done();
   },theme);
   const q=await create();
   await q.waitForSelector('#main .hero');
   await q.evaluate(()=>{if(sheet==='guide')act('guideDone');done()});
   assert.equal(await q.evaluate(()=>db.budget),12000);
   await p.evaluate(()=>{
    window.received=0;
    addEventListener('storage',e=>{if(e.key===key||e.key===null)window.received++});
    act('add');done();draft.note='测试午餐';expr='12.30';syncEntry();act('pick:date');done();
   });
   const next=theme==='dark'?'light':'dark';
   await q.evaluate(next=>{
    for(let i=0;i<4;i++)if(!saveBook({...db,budget:31000+i,theme:next}))throw Error('Remote write failed');
    render(false);done();
   },next);
   await p.waitForFunction(()=>window.received>=4&&pendingDiskSync);
   const modal=await p.evaluate(()=>{
    const before=[sheet,!!picker,db.budget,displayMode];back();done();
    const during=[sheet,!!picker,draft.note,expr,db.budget];
    const ok=saveBook({...db,budget:5},true);const code=lastSaveIssue?.code;
    dismiss();done();
    return {before,during,ok,code,after:[db.budget,displayMode,pendingDiskSync,localStorage.getItem(key)===lastSavedRaw]};
   });
   assert.deepEqual(modal.before,['entry',true,12000,theme]);
   assert.deepEqual(modal.during,['entry',false,'测试午餐','12.30',12000]);
   assert.equal(modal.ok,false);assert.equal(modal.code,'conflict');
   assert.deepEqual(modal.after,[31003,next,false,true]);
   await q.evaluate(()=>{if(!saveBook({...db,budget:41111}))throw Error('Final write failed')});
   await p.waitForFunction(()=>db.budget===41111);
   const stable=await p.evaluate(()=>[db.budget,db.rows.length,F.balances(db).wx]);
   assert.deepEqual(stable,[41111,0,50000]);
   assert.deepEqual([...p.errors,...q.errors],[]);runs.push({theme,modal,stable});
  }finally{await context.close()}
 }
 save('storage-tabs-'+(process.argv[2]||'current'),runs);
 console.log('PASS 2-tab storage sync, 10 real store events, two themes, suspended draft and conflict protection.');
}).catch(err);
