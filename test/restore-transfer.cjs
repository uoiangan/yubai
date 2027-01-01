// A daily import must not undo an intervening movement into private savings
// while retaining the new savings envelope. That would count the money twice.
const {page,run,assert,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const results=await p.evaluate(async()=>{
  const action=(...names)=>{for(const name of names){act(name);done()}};
  const wait=async fn=>{
   for(let i=0;i<150;i++){if(fn())return;await new Promise(r=>setTimeout(r,30))}
   throw Error('wait '+sheet+' '+$('#safeError')?.textContent);
  };
  const step=name=>wait(()=>$('#layer .safeView')?.dataset.step===name);
  const demo='isolated-local-930';
  const enter=async()=>{
   await holdWallet();$('#safePin').value=demo;
   if($('#safeRepeat'))$('#safeRepeat').value=demo;
   action('vaultOpen');await step('home');done();
  };
  const leave=()=>{action('vaultLock');go('home');done()};
  action('guideDone');
  if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试账户',balance:10000}]}))throw Error('fixture');
  render(false);done();await enter();leave();
  const out=[];
  for(const dir of ['save','withdraw']){
   const payload=buildDailyBackup(false);
   action('settings','open:backup');
   handleBackupImportPayload('daily.json',payload.content);done();
   if(!pendingBackupImport?.ledger)throw Error('preview');
   action('back','back');
   await enter();action('vaultMove:'+dir,'vaultAccount:a');
   $('#safeMoney').value=dir==='save'?'20':'5';
   action('vaultReview');await wait(()=>$('#layer [data-a="vaultConfirm"]:enabled'));
   action('vaultConfirm');
   if(dir==='withdraw'){await step('verify');$('#safePin').value=demo;action('vaultRelease')}
   await step('home');leave();
   const raw=localStorage.getItem(key);
   action('settings','open:backup');
   const visible=!!$('#layer [data-a="backup:confirmImport"]');
   action('backup:confirmImport');
   const current=localStorage.getItem(key),after=JSON.parse(current);
   const liquid=F.balances(after).a;
   const held=Savings.balance((await Savings.unlock(demo,after.savings)).log);
   out.push({dir,visible,unchanged:raw===current,liquid,held,total:liquid+held});
   if(raw!==current)break;
   action('backup:cancelImport','back','back');
  }
  return out;
 });
 assert.deepEqual(p.errors,[]);await p.close();console.log(results);
 assert.deepEqual(results,[
  {dir:'save',visible:false,unchanged:true,liquid:8000,held:2000,total:10000},
  {dir:'withdraw',visible:false,unchanged:true,liquid:8500,held:1500,total:10000}
 ]);
}).catch(err);
