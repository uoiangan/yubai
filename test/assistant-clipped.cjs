// Test a cancellation just beyond the Android share/assistant limit.
// The provider stub must never see an incomplete share, even on an explicit click.
const {page,run,assert,err}=require('./lab6.cjs');
run(async b=>{
 const cases=[];
 for(const [theme,width] of [['light',320],['dark',393]]){
  const p=await page(b,width,752,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
  p.setDefaultTimeout(4800);await p.waitForSelector('.guide');
  await p.route(/^https?:/,route=>route.abort());
  const prefix='微信支付午餐 18 元'.padEnd(360,' '),long=prefix+'已撤销';
  const before=await p.evaluate(theme=>{
   act('guideDone');done();
   if(!saveBook({...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:7000}]}))throw Error('seed');
   render(false);done();
   api=P.config('deepseek','local-test');
   window.transmissions=0;
   sendToProvider=()=>{window.transmissions++};
   return localStorage.getItem(key);
  },theme);
  const step=(...names)=>p.evaluate(names=>{for(const name of names){act(name);done()}},names);
  for(const route of ['typed','share','bridge','pair']){
   for(const action of ['localParse','aiParse','manualHere','manualCarry']){
    await p.evaluate(({route,prefix,long})=>{
     dismiss();done();transmissions=0;api=P.config('deepseek','local-test');
     if(route==='typed'){yubaiShare('');done()}
     if(route==='share')yubaiShare(long);
     if(route==='bridge')yubaiShare(prefix,true);
     if(route==='pair')yubaiShare(prefix.slice(0,-1)+'🍱已撤销');
     done();
    },{route,prefix,long});
    if(route==='typed'){
     await p.locator('#sentence').focus();await p.keyboard.insertText(long);
    }
    const snapshot=await p.evaluate(()=>{
     const f=$('#sentence'),msg=$('#reply');
     return {size:f.value.length,readonly:f.readOnly,split:/[\ud800-\udbff]$/.test(f.value),
      warning:msg.textContent,overflow:msg.scrollHeight-msg.clientHeight,carry:!!$('#manualCarryBtn:not([hidden])')};
    });
    await step(action);
    const result=await p.evaluate(before=>({sheet,expr:sheet==='entry'?expr:null,transmissions,
     same:localStorage.getItem(key)===before,note:sheet==='entry'?draft.note:'',message:$('#reply')?.textContent}),before);
    const ok=/360|过长/.test(snapshot.warning)&&!snapshot.carry&&!snapshot.split&&snapshot.overflow<2&&
     (route==='typed'?snapshot.size===long.length&&!snapshot.readonly:snapshot.size<=360&&snapshot.readonly)&&
     !result.transmissions&&result.same&&(result.sheet==='assistant'||action==='manualHere'&&result.sheet==='entry'&&!result.expr&&!result.note);
    cases.push({theme,route,action,...snapshot,...result,ok});
   }
  }
  await p.evaluate(()=>{dismiss();done()});
  await p.evaluate(s=>{yubaiShare(s);done()},prefix);
  await step('localParse');
  const exact=await p.evaluate(()=>sheet==='draft'&&current.amount===1800);
  cases.push({theme,boundary:360,ok:exact});
  await p.evaluate(s=>{yubaiShare(s);done()},long);
  if(await p.locator('[data-a="rewriteShare"]').count()){
   await step('rewriteShare');
   assert.equal(await p.inputValue('#sentence'),'');
   await p.fill('#sentence','微信午餐 25 元');
   await step('localParse');assert.equal(await p.evaluate(()=>current.amount),2500);
   await p.evaluate(s=>{yubaiShare(s);done()},long);
   await step('example:昨天微信在食堂吃饭 15 元','localParse');
   assert.equal(await p.evaluate(()=>current.amount),1500);
   await p.evaluate(()=>{yubaiShare('');done()});
   await p.fill('#sentence',long);await p.fill('#sentence','微信午餐 23 元');await step('aiParse');
   assert.equal(await p.evaluate(()=>transmissions),1);
  }else cases.push({theme,rewrite:false,ok:false});
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const bad=cases.filter(c=>!c.ok);
 console.log(cases.length,'checks;',bad.length,'failures, drafts',bad.filter(c=>c.sheet==='draft').length,
  'attempts',bad.filter(c=>c.transmissions).length,'manual amounts',bad.filter(c=>!!c.expr).length);
 console.log(bad.slice(0,2));
 assert.equal(bad.length,0,'Clipped shares and overlength pasted text must not be used as complete descriptions');
}).catch(err);
