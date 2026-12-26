const {page,assert,run,err}=require('./lab6.cjs'),fs=require('node:fs');
const folder='build/release-ui/';
fs.mkdirSync(folder,{recursive:true});
run(async b=>{
 for(const [w,h,dpr,reduce,html] of [[393,851,2,false,'build/v03assets/index.html'],[320,646,1,true,'build/v03assets/index.html'],[412,915,2,false,'yubai.html'],[800,390,1,true,'build/v03assets/index.html']]){
  console.log('Testing',w,h,html);
  const p=await page(b,w,h,{reduce,dpr,html});p.setDefaultTimeout(6500);
  p.on('pageerror',e=>console.error(e));
  const ev=f=>p.evaluate(f),shoot=async name=>{if(w===393||w===320){await p.waitForTimeout(125);await p.screenshot({path:folder+w+'-'+name+'.png'})}};
  const act=async(...list)=>p.evaluate(l=>{for(const a of l){act(a);done()}},list);
  const check=async name=>{assert.equal(await ev(()=>sheet),name);assert.deepEqual(p.errors,[]);assert.ok(await ev(()=>![...document.querySelectorAll('#layer .sheet, #main')].some(e=>e.scrollWidth-e.clientWidth>2)&&!/NaN|undefined|Infinity/.test(document.querySelector('#app').innerText)),name+' layout')};
  const fill=async(q,v)=>p.locator('#layer '+q).fill(v);
  await p.waitForSelector('.guide');await p.waitForTimeout(reduce?50:650);
  await check('guide');
  assert.deepEqual(await ev(()=>[db.accounts.length,db.rows.length,db.bills.length,db.quick.length,db.budget,db.savings??null,localStorage.getItem(key),typeof F.seed]),[0,0,0,0,0,null,null,'undefined']);
  await shoot('welcome');
  if(w===393){
    for(const a of ['guidePage:1','guidePage:0','guidePage:1','guidePage:2','guideDone:account']){await p.locator('#layer [data-a="'+a+'"]').tap();await p.waitForTimeout(560)}
    await check('account');await act('back');
  }else await act('guideDone');
  await check('');await shoot('empty');
  await p.reload();await ev(()=>{if(leapSession)endLeap(true)});await p.waitForTimeout(200);await check('');
  for(const t of ['calendar','report','wallet','home']){await act('tab:'+t);await check('')}
  await act('settings','guide','guidePage:2','guideDone');await check('settings');await act('back');
  await act('add');await check('account');await fill('#aName','现金');await fill('#aBalance','123.45');await act('saveAccount');await check('entry');
  await act('type:move');assert.equal(await ev(()=>draft.type),'out');await act('num:1','num:2','num:.','num:3','num:完成');await check('');
  assert.equal(await ev(()=>F.balances(db).cash),11115);
  await act('tab:wallet');
  for(const name of ['微信支付','支付宝','储蓄卡','校园卡']){
   await act('account');await fill('#aName',name);await fill('#aBalance','320');await act('saveAccount');await check('');
  }
  await act('expand:school');await ev(()=>hideToast());await p.waitForTimeout(500);await shoot('cards');
  await act('expand:wx');await shoot('open');
  await act('move','num:3','num:完成');await check('');
  assert.deepEqual(await ev(()=>[F.balances(db).wx,F.balances(db).ali,F.total(db.rows,month).out]),[31700,32300,1230]);
  await act('tab:home','assistant');await fill('#sentence','微信午餐18元');await act('localParse');await check('draft');await act('confirmDraft');await check('');
  assert.equal(await ev(()=>F.balances(db).wx),29900);
  await act('quick:add','num:8','num:完成');await check('');await act('quick:0','undo');
  assert.equal(await ev(()=>db.rows.length),3);
  await act('budget');await fill('#limit','1800');await act('setBudget');
  for(const [id,v] of [['music','9.9'],['cloud','6'],['phone','39'],['bili','15'],['claude','20']]){
    await act('bills','newBill','icon:'+id);await fill('#bAmt',v);await act('saveBill');await ev(()=>{dismiss();done()})
  }
  assert.equal(await ev(()=>db.bills.length),5);
  await ev(()=>hideToast());await p.waitForTimeout(480);await shoot('overview');
  for(const t of ['calendar','report','wallet','home']){await act('tab:'+t);await check('');await shoot(t)}
  await act('mode:dark');await p.waitForTimeout(700);await shoot('dark');
  const stats=await ev(()=>{
    const orig=JSON.stringify(db),copy=buildDailyBackup(false),a=JSON.parse(copy.content);
    const fails=[];
    for(const type of ['duplicate','time','checksum','sameAccount','date','invalidFX']){
      const v=structuredClone(a),r=v.ledger.rows[0],m=v.ledger.rows.find(x=>x.type==='move');
      if(type==='duplicate'){r.bill='p';r.due=today;v.ledger.rows.push({...r,id:'same_period'})}
      if(type==='time')r.time='24:88';if(type==='date')r.date='2025-02-29';
      if(type==='sameAccount')m.to=m.from;if(type==='invalidFX')r.currency='JPY';
      v.sha256=type==='checksum'?'0'.repeat(64):sha256Hex(JSON.stringify(v.ledger));
      handleBackupImportPayload('broken.json',JSON.stringify(v));if(pendingBackupImport||JSON.stringify(db)!==orig)fails.push(type);
    }
    act('blank');act('really:blank');done();
    const empty=[db.accounts.length,db.rows.length,db.bills.length,db.quick.length,db.budget];
    handleBackupImportPayload('real.json',copy.content);confirmBackupImport();done();
    return [fails,empty,db.accounts.length,db.rows.length,db.bills.length,db.quick.length,db.budget,db.theme];
  });
  assert.deepEqual(stats,[[],[0,0,0,0,0],5,3,5,1,180000,'dark']);
  await p.reload();await ev(()=>{if(leapSession)endLeap(true)});await p.waitForTimeout(250);
  assert.deepEqual(await ev(()=>[sheet,db.accounts.length,db.rows.length,db.theme]),['',5,3,'dark']);await check('');
  await p.close();console.log('PASS',w)
 }
}).catch(err);
