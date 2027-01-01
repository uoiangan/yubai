// An optional leading space can push the last digit beyond a native input cap.
const {page,run,assert,err}=require('./lab6.cjs');
run(async b=>{
 const cases=[];
 for(const theme of ['light','dark']){
  const p=await page(b,360,800,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
  p.setDefaultTimeout(4500);await p.waitForSelector('.guide');
  const actAll=(...names)=>p.evaluate(names=>{for(const name of names){act(name);done()}},names);
  const step=state=>p.waitForFunction(t=>$('#layer .safeView')?.dataset.step===t,state);
  const enter=async(id,value)=>{
   const el=p.locator('#'+id);await el.focus();await el.selectText();await p.keyboard.insertText(value);return el.inputValue();
  };
  await actAll('guideDone');
  const reset=()=>p.evaluate(theme=>{
   dismiss();done();go('home');done();walletId='';
   const book={...F.emptyBook(),theme,accounts:[{id:'a',name:'测试账户',balance:1900000000,fx:{USD:100000}}]};
   if(!saveBook(book))throw Error('sample '+$('#toast').textContent);
   render(false);done();
  },theme);
  const probe=async(id,command,text)=>{
   const initial=await p.evaluate(()=>localStorage.getItem(key));
   const shown=await enter(id,text);await actAll(command);
   if(id==='goalAmount')await p.waitForFunction(()=>!!$('#safeError')?.textContent||!$('#goalAmount'));
   const after=await p.evaluate(({id,initial})=>({
    same:localStorage.getItem(key)===initial,open:!!$('#'+id),
    error:$('#safeError')?.textContent||$('#toast').textContent
   }),{id,initial});
   const ok=shown===text&&after.same&&after.open&&!!after.error;
   cases.push({theme,id,shown,text,...after,ok});return ok;
  };
  await reset();await actAll('tab:wallet','account');
  await p.fill('#aName','测试外币');await p.fill('#aBalance','100');await actAll('settle:fx');
  if(await probe('bal_USD','saveAccount','-12345678.901')){
   await enter('bal_USD','-12.34');await actAll('saveAccount');
   assert.equal(await p.evaluate(()=>db.accounts.find(a=>a.name==='测试外币')?.fx.USD),-1234);
  }
  for(const id of ['tradeYuan','tradeForeign']){
   await reset();await actAll('tab:wallet','expand:a','trade:USD');
   await enter(id==='tradeYuan'?'tradeForeign':'tradeYuan','29');
   if(await probe(id,'saveTrade',' 12345678.901')){
    await enter(id,'4.05');await actAll('saveTrade');
    assert.equal(await p.evaluate(id=>db.rows[0]?.[id==='tradeYuan'?'amount':'foreign'],id),405);
   }
  }
  await reset();await actAll('bills','newBill');await p.fill('#bName','测试订阅');await p.fill('#bAmt','2');
  await actAll('pick:currency','chooseValue:USD');
  if(await probe('bEstimate','saveBill',' 12345678.901')){
   await enter('bEstimate','17.55');await actAll('saveBill');
   assert.equal(await p.evaluate(()=>db.bills[0]?.cnyEstimate),1755);
  }
  await reset();
  await p.evaluate(async()=>{
   await holdWallet();$('#safePin').value='local-only-6849';$('#safeRepeat').value='local-only-6849';act('vaultOpen');
  });
  await step('home');await actAll('vaultGoal');
  if(await probe('goalAmount','vaultSetGoal','12345678.901')){
   await enter('goalAmount','1000.50');await actAll('vaultSetGoal');await step('home');
  }else if(await p.locator('#goalAmount').count())await actAll('back');
  await step('home');await actAll('vaultMove:save','vaultAccount:a');
  if(await probe('safeMoney','vaultReview','12345678.901')){
   await enter('safeMoney','100.50');await actAll('vaultReview');await step('review');
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const failed=cases.filter(c=>!c.ok);
 console.log(cases.length,'nonstandard precision, failures',failed.length,failed.map(c=>[c.id,c.shown,c.same,c.open]));
 assert.equal(failed.length,0,'Extra decimals must not silently disappear in wallets, estimates or private forms');
}).catch(err);
