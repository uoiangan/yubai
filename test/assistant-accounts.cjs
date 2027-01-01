// Two names in the synthetic upgrade fixture both use the same family of aliases.
const {run,page,assert,err}=require('./lab6.cjs');
run(async b=>{
 const checks=[];
 for(const [w,h] of [[320,646],[412,915]]){
  const p=await page(b,w,h,{html:process.env.ENTRY||'build/v03assets/index.html',reduce:true});
  await p.waitForSelector('.guide');
  await p.route(/^https?:/,r=>r.abort());
  await p.evaluate(()=>{act('guideDone');done()});
  for(const theme of ['light','dark']){
   const rows=await p.evaluate(theme=>{
    const accounts=['微信','支付宝','现金','零钱'].map((name,i)=>({name,id:['wx','ali','cash','test'][i],balance:4000}));
    if(!saveBook({...F.emptyBook(),accounts,theme}))throw Error('fixture');
    render(false);done();
    let sent=0;sendToProvider=()=>{sent++};
    const before=localStorage.getItem(key);
    const answers=[];
    for(const [text,expected] of [
      ['微信午餐25元','ambiguous'],['微信零钱收入25元','ambiguous'],['零钱买菜25元','ambiguous'],
      ['微信转账到支付宝25元','ambiguous'],['微信支付午餐25元，已撤销','cancelled'],
      ['现金午餐25元','cash'],['支付宝午餐25元','ali']
    ]){
     dismiss();done();yubaiShare(text);done();act('localParse');done();
     const msg=$('#reply')?.textContent||'',overflow=$('#reply')?$('#reply').scrollHeight-$('#reply').clientHeight:0;
     const same=!sent&&before===localStorage.getItem(key);
     const ok=expected==='ambiguous'?
       sheet==='assistant'&&/多个账户|账户不唯一|账户有重名/.test(msg)&&/手动|选定|选择/.test(msg)&&overflow<2:
       expected==='cancelled'?sheet==='assistant'&&/撤销|未完成/.test(msg):
       sheet==='draft'&&current.amount===2500&&current.from===expected;
     answers.push({text,expected,sheet,msg,overflow,ok:ok&&same});
    }
    return answers;
   },theme);
   for(const row of rows)checks.push({w,theme,...row});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const bad=checks.filter(x=>!x.ok);
 console.log(checks.length,'account matches',bad.length,'failed',bad.slice(0,3));
 assert.equal(bad.length,0);
}).catch(err);
