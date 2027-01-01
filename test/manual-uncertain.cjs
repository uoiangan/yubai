// A failed local parse must not turn a label, unit or pending payment into yuan.
const {run,page,assert,err}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,360,800,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const cases=await p.evaluate(()=>{
  act('guideDone');done();
  const tests=[
   ['公交用时5分钟','5分钟'],['地铁2号线','2号线'],['早餐12点','12点'],['咖啡2杯','2杯'],
   ['微信退款25元','退款'],['明天电影60元','电影'],['请勿记账88元','请勿记账'],
   ['微信取消扣款15元','取消'],['待付款15元','待'],['计划购物180元','购物'],
   ['昨天支付宝咖啡3杯','3杯',0,'ali'],['昨天微信和朋友AA聚餐 68.5 元但有歧义?','聚餐',6850,'wx'],
   ['昨天支付宝早餐 1 元 5 角但有歧义？','早餐',150,'ali'],['昨天退回奶茶16元？','奶茶']
  ];
  const results=[];
  for(const theme of ['dark','light'])for(const [s,note,expected=0,from] of tests)for(const route of ['manualHere','manualCarry']){
   dismiss();done();
   if(!saveBook({...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:40000},{id:'ali',name:'支付宝',balance:50000}]}))throw Error('seed');
   render(false);done();
   const dbText=localStorage.getItem(key);
   yubaiShare(s);done();
   act('localParse');done();
   if(sheet!=='assistant')throw Error('Unexpected automatic draft for '+s);
   act(route);done();
   const amt=expr?F.calc(expr):0;
   const ok=sheet==='entry'&&amt===expected&&draft.note.includes(note)&&(!from||draft.from===from)
     &&(!s.startsWith('昨天')||draft.date===F.shift(today,-1));
   if(!expected){act('num:完成');done()}
   const unchanged=sheet==='entry'&&!db.rows.length&&localStorage.getItem(key)===dbText;
   results.push({s,theme,route,amt,note:draft.note,expected,ok:ok&&unchanged});
  }
  return results;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const bad=cases.filter(r=>!r.ok);
 console.log(cases.length,'manual checks',bad.length,'failures',cases.filter(r=>r.amt&&!r.expected).length,'unexpected amounts',bad.slice(0,2));
 assert.equal(bad.length,0,'Did not keep the original meaning during manual entry');
 assert.equal(cases.length,56);
}).catch(err);
