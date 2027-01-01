// Exercise both transports with a local response. No requests leave the browser.
const {run,page,assert,err}=require('./lab6.cjs');
run(async browser=>{
 const checks=[];
 for(const theme of ['dark','light']){
  const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html',reduce:true});
  const leaks=[];
  await p.route(/^https?:/,route=>{leaks.push(route.request().url());return route.abort()});
  await p.waitForSelector('.guide');
  const tests=await p.evaluate(async theme=>{
   act('guideDone');done();
   api={id:'deepseek',host:'example.invalid',label:'测试',format:'chat',url:'https://example.invalid',model:'offline',secret:'stub'};
   const basic=[['wx','微信'],['ali','支付宝'],['cash','现金'],['bank','招商银行','储蓄卡 4832']];
   const collision=[...basic,['other','零钱']];
   const cards=[...basic,['second','工商银行','储蓄卡 7551']];
   const sameTail=[...basic,['second','工商银行','储蓄卡 4832']];
   const accounts=fields=>fields.map(([id,name,desc])=>({id,name,balance:5000,...(desc?{desc}:{})}));
   let respond;
   window.Yubai.request=(token,url,format,secret,body)=>respond(token,body);
   window.fetch=async(url,options)=>new Response(respond(null,options.body),{status:200});
   const result=[];
   async function check(text,fields,want,from='wx',extra={},late=null){
    dismiss();done();
    if(!saveBook({...F.emptyBook(),accounts:accounts(fields),theme}))throw Error('synthetic fixture');
    render(false);done();
    const before=localStorage.getItem(key);
    yubaiShare(text);done();
    const words=F.receiptWords(text.normalize('NFKC'),accountsWithAliases());
    const local=matchRmb(text).row;
    let requests=0;
    respond=(token,body)=>{
     requests++;
     if(!body.includes(text))throw Error('wrong request');
     if(late)db.accounts=accounts(late);
     const raw={type:'out',amount:25,date:today,from,cat:'餐饮',note:'午餐',...extra};
     const answer=JSON.stringify({choices:[{message:{content:JSON.stringify(raw)}}]});
     if(token!==null)yubaiResult(token,answer,'');
     return answer;
    };
    await parseRemote();done();
    const message=$('#reply')?.textContent||'';
    const noWrite=before===localStorage.getItem(key)&&!db.rows.length;
    const ok=want==='ask'?sheet==='assistant'&&/选|账户|尾号|银行|卡/.test(message)&&(!late?requests===0:requests===1):
      want==='reject'?sheet==='assistant'&&!!message:
      sheet==='draft'&&requests===1&&current.amount===2500&&current.from===want&&current.type===(extra.type||'out')&&(!extra.to||current.to===extra.to);
    result.push({theme,native:NATIVE,text,late:!!late,from,want,requests,sheet,local:local?.from,found:words?.found,
     got:sheet==='draft'?current?.from:message,ok:ok&&!pending&&noWrite});
   }
   await check('微信午餐25元',collision,'ask');
   await check('微信零钱午餐25元',collision,'ask');
   await check('微信收到生活费25元',collision,'ask','wx',{type:'in',cat:'生活费'});
   await check('微信转到支付宝25元',collision,'ask','wx',{type:'move',to:'ali',cat:'转账'});
   await check('银行卡午餐25元',cards,'ask','bank');
   await check('银行卡尾号9999午餐25元',cards,'ask','bank');
   await check('尾号９９９９的银行卡午餐25元',cards,'ask','bank');
   await check('银行卡尾号4832午餐25元',sameTail,'ask','bank');
   await check('招商银行尾号7551午餐25元',cards,'ask','bank');
   await check('银行卡尾号4832尾号7551午餐25元',cards,'ask','bank');
   await check('微信午餐25元',basic,'ask','wx',{},collision);
   await check('银行卡尾号4832午餐25元',cards,'ask','bank',{},sameTail);
   await check('银行卡尾号4832午餐25元',cards,'reject','wx');
   await check('现金午餐25元',collision,'cash','cash');
   await check('午餐25元',basic,'wx');
   await check('银行卡尾号4832午餐25元',cards,'bank','local');
   await check('银行卡尾号7551午餐25元',cards,'second','local');
   await check('支付宝收到生活费25元',basic,'ali','ali',{type:'in',cat:'生活费'});
   await check('微信转到支付宝25元',basic,'wx','wx',{type:'move',to:'ali',cat:'转账'});
   return result;
  },theme);
  checks.push(...tests);
  assert.deepEqual(leaks,[]);assert.deepEqual(p.errors,[]);
  await p.close();
 }
 const bad=checks.filter(t=>!t.ok);
 console.log(checks.length,'remote account decisions',bad.length,'failed, devices:',[...new Set(checks.map(x=>x.native))]);
 for(const t of bad.filter(x=>x.theme==='dark'))console.log(JSON.stringify(t));
 assert.equal(bad.length,0);
}).catch(err);
