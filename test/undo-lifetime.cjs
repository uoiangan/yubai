// A hidden Undo must release the old ledger. The next commit can occur
// in the same task as the dismissal of a different dialog's Undo.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const result=await p.evaluate(()=>{
  act('guideDone');done();
  const account={id:'a',name:'测试账户',balance:10000};
  const reset=()=>{
   dismiss();done();go('home');done();
   if(!saveBook({...F.emptyBook(),accounts:[account]}))throw Error('fixture');
   render(false);done();
  };
  const add=(note,again=false)=>changeRow({type:'out',from:'a',amount:125,date:today,cat:'餐饮',note},again);
  const toast=$('#toast');
  const read=()=>({inert:toast.inert,up:toast.classList.contains('up'),canUndo:!!undo,
   token:toast.dataset.undo||'',notes:db.rows.map(r=>r.note),disk:JSON.parse(localStorage.getItem(key)).rows.map(r=>r.note)});
  const cases=[];
  for(const action of ['open','navigate','back','switch']){
   reset();
   if(action==='back'||action==='switch'){startEntry({type:'out',from:'a',cat:'餐饮',date:today});done()}
   add('已入账',!!sheet);done();
   const active=read();
   if(action==='open')act('settings');
   if(action==='navigate')go('calendar');
   if(action==='back')back();
   if(action==='switch')act('budget');
   const hidden=read();
   act('undo');done();
   cases.push({action,active,hidden,after:read()});
  }
  reset();startEntry({type:'out',from:'a',cat:'餐饮',date:today});done();
  add('第一笔',true);done();const first=read();
  add('第二笔');done();const second=read();
  toast.querySelector('[data-a=undo]').click();done();
  const final=read();
  return {cases,first,second,final};
 });
 assert.deepEqual(p.errors,[]);await p.close();
 save('undo-lifetime-'+(process.argv[2]||'current'),result);
 const failed=result.cases.filter(({hidden,after})=>hidden.canUndo||hidden.token||hidden.up||!hidden.inert||
  after.notes.length!==1||after.notes[0]!=='已入账'||after.disk.join()!==after.notes.join());
 console.log('Dismissed Undo',result.cases.length,'stale',failed.map(r=>r.action));
 for(const {active} of result.cases)assert.ok(active.token&&active.up&&active.canUndo&&!active.inert);
 assert.deepEqual(failed.map(r=>r.action),[]);
 assert.ok(result.first.token&&result.second.token&&result.first.token!==result.second.token&&result.second.canUndo);
 assert.deepEqual(result.final.notes,['第一笔']);assert.deepEqual(result.final.disk,result.final.notes);
}).catch(err);
