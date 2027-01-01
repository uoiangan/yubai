// Let the browser insert the text, as an IME would. Assigning .value in a
// test bypasses the native maxlength behaviour that can change the amount.
const {page,run,err,assert}=require('./lab6.cjs');
run(async b=>{
 const cases=[];
 for(const theme of ['dark','light']){
  const p=await page(b,360,800,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{act('guideDone');done()});
  const enter=async(id,value)=>{
   const field=p.locator('#'+id);
   await field.focus();await field.selectText();await p.keyboard.insertText(value);
   return field.inputValue();
  };
  const setup=async id=>p.evaluate(({id,theme})=>{
   dismiss();done();go('home');done();
   if(!saveBook({...F.emptyBook(),theme,accounts:[{id:'a',name:'测试账户',balance:12000}]}))throw Error('setup');
   render(false);done();
   const call=(...names)=>{for(const key of names){act(key);done()}};
   if(id==='bAmt'){call('bills','newBill');$('#bName').value='每月测试';$('#bFrom').value='a'}
   if(id==='aBalance'){call('account');$('#aName').value='第二账户'}
   if(id==='limit')call('settings','budget');
   if(!$('#'+id))throw Error('missing input '+id);
   return localStorage.getItem(key);
  },{id,theme});
  const submit=async(id,before)=>p.evaluate(({id,before})=>{
   act(({bAmt:'saveBill',limit:'setBudget',aBalance:'saveAccount'})[id]);done();
   const saved=JSON.parse(localStorage.getItem(key));
   const value=id==='limit'?saved.budget:id==='bAmt'?saved.bills.at(-1)?.amount:saved.accounts.find(a=>a.name==='第二账户')?.balance;
   return {present:!!$('#'+id),changed:localStorage.getItem(key)!==before,value,msg:$('#toast').textContent};
  },{id,before});
  for(const id of ['limit','bAmt','aBalance']){
   const signed=id==='aBalance';
   for(const [raw,expected] of [[(signed?'-':'')+'12345678.901',null],[(signed?'-':'')+'12345678.90',signed?-1234567890:1234567890],
                                [signed?'-1234.56':'10000000+2.01',signed?-123456:1000000201]]){
    const original=await setup(id);
    const shown=await enter(id,raw);
    const s=await submit(id,original);
    const ok=shown===raw&&(expected===null?!s.changed&&s.present&&!!s.msg:s.changed&&s.value===expected);
    cases.push({theme,id,raw,shown,expected,...s,ok});
    if(expected===null&&ok){
     await enter(id,'10.25');const corrected=await submit(id,original);
     if(!corrected.changed||corrected.value!==1025)throw Error('correction '+id);
    }
   }
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const failed=cases.filter(c=>!c.ok);
 console.log(cases.length,'typed amounts, failures',failed.length,failed.slice(0,5));
 assert.equal(failed.length,0,'Never save the valid prefix of an invalid input');
}).catch(err);
