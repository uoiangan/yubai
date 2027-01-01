// Audit both automatic and manual paths without sending a real request.
const {run,page,assert,err}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,360,800,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.route(/^https?:/,route=>route.abort());
 await p.waitForSelector('.guide');
 const results=await p.evaluate(async()=>{
  act('guideDone');done();
  const cases=[];
  let calls=0;
  sendToProvider=()=>{calls++};
  for(const theme of ['dark','light'])for(const s of [
   '微信到账12\n34元','支付宝转到微信12 34元','收到12. 34元生活费',
   '微信到账１２　３４元','午餐 1 ,234元','微信 12\t34 美元','微信到账12\u200b34元',
   '早餐 .5 元','午餐 . 5 元','微信到账．５元','微信到账 −5 元','微信支付负5元','咖啡 . 5 美元','微信支付-￥5元',
   '买32GB内存','打车 2.5 公里','微信收到6张','支付宝收到8折','主食0.5份','购物订单号27890',
   '验证码 6392','微信收到订单号12356','早餐2 点','开会90 分钟','微信付款 2 个','买0.5公斤'
  ]){
   dismiss();done();
   if(!saveBook({...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:402000},{id:'ali',name:'支付宝',balance:150000}]}))throw Error('setup');
   render(false);done();
   api=P.config('deepseek','local-test');calls=0;
   const raw=localStorage.getItem(key);
   yubaiShare(s);done();
   act('localParse');done();
   const guessed=sheet==='draft'?current.amount:null;
   const warned=sheet==='assistant'&&/分组|金额|数字/.test(reply);
   if(sheet!=='assistant'){back();done()}
   await parseRemote();done();
   const blocked=calls===0&&!pending&&/未发送/.test(reply);
   const amounts=[];
   for(const action of ['manualHere','manualCarry']){
    act(action);done();
    if(sheet!=='entry')throw Error(action+' did not open manual editor');
    amounts.push(expr);back();done();
   }
   const kept=db.rows.length===0&&localStorage.getItem(key)===raw;
   cases.push({theme,s,guessed,blocked,calls,amounts,warned,kept});
  }
  return cases;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const bad=results.filter(r=>r.guessed!==null||!r.blocked||!r.kept||!r.warned||r.amounts.some(Boolean));
 console.log(results.length,'split amounts,',bad.length,'failures',results.filter(r=>r.guessed!==null).length,'guessed',
  results.filter(r=>r.calls>0).length,'mock sends',bad.slice(0,1));
 assert.equal(bad.length,0,'Do not infer an amount across separated fields');
}).catch(err);
