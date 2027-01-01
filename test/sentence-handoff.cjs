// No actual model, network requests or private ledger are used.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const checks=[];
 for(const theme of ['dark','light']){
  const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.route(/^https?:/,route=>route.abort());
  await p.waitForSelector('.guide');
  const result=await p.evaluate(async theme=>{
   act('guideDone');done();db={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:5000}]};
   render(false);done();
   let requests=0;
   api={id:'deepseek',label:'测试',format:'chat',url:'https://example.invalid',model:'offline',secret:'stub'};
   const sent=[];
   window.Yubai.request=(token,url,format,secret,body)=>{requests++;sent.push(body)};
   window.fetch=async(url,options)=>{
    requests++;sent.push(options.body);
    return new Response('',{status:503});
   };
   const input=s=>{const el=$('#sentence');el.value=s;el.dispatchEvent(new Event('input',{bubbles:true}))};
   act('assistant');done();
   input('午餐 12,3456元');act('localParse');done();
   const local={sheet,rows:db.rows.length};if(sheet!=='assistant'){back();done()}
   act('manualCarry');done();
   const manual={expr,note:draft.note};back();done();
   input('午餐 12,3456元');await parseRemote();
   const remote={requests,waiting:!!pending,reply};abortParse();
   input('午餐 75.6 元');await parseRemote();
   const validRequests=requests-remote.requests;abortParse();
   const status=[];
   for(const text of ['微信余额不足 18元','支付中 19元','下周一地铁 4元','咖啡18元？','请勿记账 房租2000元',
     '微信支付 中 18元','付款 处理中 25元','支付中 午餐 18元','正在付款18美元','地铁扣款\n处理中 14元']){
    input(text);const before=requests;await parseRemote();
    status.push({requests:requests-before,waiting:!!pending});abortParse();
   }
   const categories=['水果','水果茶','洗发水','水电费'].map(s=>carryDraftFromSentence(s+' 18元').cat);
   const carries=[];
   for(const action of ['manualCarry','manualHere']){
    for(const text of ['昨天微信午餐 支付失败 18元','昨天微信午餐 18元 支付中','昨天微信午餐 已撤销18元','昨天微信午餐 余额不足18元']){
     input(text);act('localParse');done();
     if(sheet!=='assistant')throw Error('Incomplete payment was accepted');
     const hint=reply;
     act(action);done();
     carries.push({action,sheet,hint,expr,from:draft.from,cat:draft.cat,yesterday:draft.date===F.shift(today,-1),
      note:draft.note.includes('午餐'),rows:db.rows.length});
     back();done();
    }
   }
   const manualAmounts=['昨天微信午餐 68.5 元但有歧义?','微信支付中餐18元','支付成功 午餐18元'].map(t=>carryDraftFromSentence(t).amount);
   dismiss();done();act('assistant');done();input('午餐 1,234.56元');act('localParse');done();
   const valid={sheet,amount:current?.amount,rows:db.rows.length};
   return {theme,local,manual,remote,valid,validRequests,status,categories,carries,manualAmounts,onlyExpected:sent.length===1&&sent[0].includes('午餐 75.6 元')};
  },theme);
  assert.deepEqual(p.errors,[]);await p.close();checks.push(result);
 }
 save('sentence-handoff-'+(process.argv[2]||'current'),checks);
 for(const c of checks){
  assert.equal(c.validRequests,1,'The active transport should see one deliberately valid request');
  assert.equal(c.onlyExpected,true,'Only the deliberately valid sentence may reach a transport');
  assert.deepEqual(c.local,{sheet:'assistant',rows:0});
  assert.equal(c.manual.expr,'');assert.match(c.manual.note,/午餐/);
  assert.equal(c.remote.requests,0);assert.equal(c.remote.waiting,false);
  assert.match(c.remote.reply,/千位|分组/);
  assert.deepEqual(c.valid,{sheet:'draft',amount:123456,rows:0});
  assert.deepEqual(c.status,Array(10).fill({requests:0,waiting:false}));
  assert.deepEqual(c.categories,['餐饮','饮品','日用','居住']);
  assert.deepEqual(c.manualAmounts,[6850,1800,1800]);
  assert.equal(c.carries.length,8);
  for(const {action,hint,...entry} of c.carries){
   assert.deepEqual(entry,{sheet:'entry',expr:'',from:'wx',cat:'餐饮',yesterday:true,note:true,rows:0},action);
   assert.match(hint,/核对|完成|未支付/);
  }
 }
 console.log('PASS both themes, bad grouping and uncertain status rejected, categories agree. Valid amount still requires confirmation.');
}).catch(err);
