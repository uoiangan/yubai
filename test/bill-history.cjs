// A prepayment can be the latest billing period but not the last actual debit.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const records=[];
 for(const theme of ['light','dark']){
  const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const checked=await p.evaluate(theme=>{
   act('guideDone');done();today='2027-01-01';month='2027-01';
   const action=a=>{act(a);done()};
   const bill={id:'ticket',name:'月卡',icon:'wyy',start:'2026-12-31',period:1,currency:'CNY',amount:2100,from:'wx',auto:true,autoFrom:'2026-12-01'};
   const base={type:'out',cat:'订阅',note:'月卡',from:'wx',bill:bill.id,billPeriod:1};
   const rows=[];
   for(const kind of ['differentDate','differentTime','noTime','tie']){
    const late={...base,date:today,time:'13:00',amount:1700,due:'2026-12-31',id:'late'};
    const early={...base,date:kind==='differentDate'?'2026-12-30':today,time:kind==='tie'?'13:00':kind==='noTime'?'':'10:00',amount:2100,due:'2027-01-31',id:'early'};
    const data={...F.emptyBook(),theme,hidden:kind==='differentTime',accounts:[{id:'wx',name:'测试',balance:10000}],bills:[bill],rows:[late,early]};
    if(!saveBook(data,true))throw Error('Could not create fixture');
    render(false);done();
    const feed=cachedSortedRows()[0];
    const due=F.upcoming(db,today,1)[0].date;
    const next=F.postDue(db,'2027-01-31');
    action('bills');action('bill:ticket:'+due);
    const history=$('#layer .billHistory'),description=history.innerText;
    action(history.dataset.a);
    rows.push({theme,kind,due,posted:next.added,balance:F.balances(next.book).wx,
      sheet,opened:current.id,feed:feed.id,masked:description.includes('••••'),count:db.rows.length});
    dismiss();done();
   }
   return rows;
  },theme);
  records.push(...checked);assert.deepEqual(p.errors,[]);await p.close();
 }
 save('bill-history-'+(process.argv[2]||'current'),records);
 for(const r of records){
  assert.equal(r.feed,'late');assert.equal(r.opened,r.feed,r.theme+' '+r.kind);
  assert.equal(r.sheet,'row');assert.equal(r.masked,r.kind==='differentTime');
  assert.equal(r.count,2);assert.equal(r.posted,0);assert.equal(r.balance,6200);
  assert.equal(r.due,'2027-02-28');
 }
 console.log('PASS both themes, actual date/time, missing time, stable ties, amount masking and prepaid periods.');
}).catch(err);
