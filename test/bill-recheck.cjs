// A manual change can turn a unique plan payment into a duplicate.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async b=>{
 const data=[];
 for(const theme of ['dark','light']){
  const p=await page(b,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const records=await p.evaluate(theme=>{
   act('guideDone');done();today='2027-01-01';month='2027-01';
   const action=a=>{act(a);done()};
   const cases=[];
   for(const kind of ['amount','date','account','override','force','different','foreign']){
    dismiss();done();
    const fx=kind==='foreign',other=kind==='account',date=kind==='date'?'2026-12-31':today;
    const ordinary={id:'paid',type:'out',cat:'订阅',note:'视频',from:other?'ali':'wx',date,time:'09:05',amount:1800,
        ...(fx?{currency:'USD',foreign:250,settlement:'CNY'}:{})};
    const base={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:10000},{id:'ali',name:'支付宝',balance:20000}],
     bills:[{id:'svc',name:'视频',icon:'wyy',start:today,period:1,currency:fx?'USD':'CNY',amount:fx?300:other||kind==='date'?1800:2000,from:'wx',auto:false}],
     rows:[ordinary]};
    if(kind==='override')base.rows.push({...ordinary,id:'other',amount:2000});
    if(!saveBook(base,true))throw Error('Failed to save synthetic ledger');
    render(false);done();action('bills');action('bill:svc:'+today);action('payBill');
    if(kind==='override'){
     if(sheet!=='billMatch'||current.row.id!=='other')throw Error('Initial override control missing');
     action('payBillForce');
    }
    if(sheet!=='entry')throw Error('Expected entry, got '+sheet);
    const submit=()=>{
     if(fx){changeRow({...draft,amount:1830,foreign:250,settlement:'CNY'});done();return}
     draft.date=date;draft.from=ordinary.from;expr=kind==='different'?'19':'18';syncEntry();action('num:完成');
    };
    submit();
    const result={theme,kind,sheet,matched:current?.row?.id,delta:db.rows.length-base.rows.length};
    if(sheet==='billMatch'){
     if(kind==='amount'){
      back();done();
      if(sheet!=='entry'||F.calc(expr)!==1800)throw Error('Back lost amount');
      submit();
     }
     action(kind==='force'?'payBillForce':'linkBillRow');
     result.after=sheet;result.count=db.rows.length;result.link=db.rows.find(r=>r.bill)?.id;
     result.hasFlag=db.rows.some(r=>Object.hasOwn(r,'allowDup'));
     result.cost=db.rows.reduce((a,r)=>a+r.amount,0);
     action('undo');result.restored=JSON.stringify(db.rows)===JSON.stringify(base.rows);
    }
    cases.push(result);
   }
   return cases;
  },theme);
  data.push(...records);assert.deepEqual(p.errors,[]);await p.close();
 }
 save('bill-recheck-'+(process.argv[2]||'current'),data);
 for(const r of data){
  if(r.kind==='different'){assert.equal(r.delta,1);assert.notEqual(r.sheet,'billMatch');continue}
  assert.equal(r.sheet,'billMatch',r.kind);assert.equal(r.matched,'paid');assert.equal(r.delta,0);
  assert.equal(r.after,'bills');assert.equal(r.hasFlag,false);assert.equal(r.restored,true);
  if(r.kind==='force'){assert.equal(r.count,2);assert.equal(r.cost,3600);assert.notEqual(r.link,'paid')}
  else {assert.equal(r.count,r.kind==='override'?2:1);assert.equal(r.link,'paid');assert.equal(r.cost,r.kind==='override'?3800:1800)}
 }
 console.log('PASS 14 plan confirmations, including changed amount, date, account, foreign, new match after override, explicit second purchase, undo.');
}).catch(err);
