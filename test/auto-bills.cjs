const test=require('node:test'),assert=require('node:assert/strict'),F=require('../src/core.js');
function plan(more={}){return {id:'music',name:'乐听',amount:1590,currency:'CNY',from:'wx',start:'2026-01-23',period:1,auto:true,autoFrom:'2026-12-22',...more}}
const ledger=(...bills)=>({...F.seed('2026-12-22',false),bills});
const run=(db,day)=>F.postDue(db,day);
test('最近入账按实际日期和时间选取，已付账期仍按计划月份去重',()=>{
 const b=plan({start:'2026-12-31',autoFrom:'2026-12-01'});
 const row={bill:b.id,billPeriod:1,type:'out',amount:b.amount,from:b.from,cat:'订阅',note:b.name};
 const last={...row,id:'dec',date:'2027-01-01',time:'14:00',due:'2026-12-31'};
 const next={...row,id:'jan',date:'2026-12-30',time:'15:00',due:'2027-01-31'};
 for(const earlier of [next,{...next,date:last.date,time:'08:30'},{...next,date:last.date,time:''}]){
  for(const rows of [[last,earlier],[earlier,last]]){
   const latest=new Map(),paid=F.paidPeriods(rows,latest);
   assert.equal(latest.get(b.id).id,last.id,earlier.date+' '+earlier.time);
   assert.deepEqual([...paid.get(b.id)].sort(),['2026-12','2027-01']);
   const db={...ledger(b),rows};
   assert.equal(run(db,'2027-01-31').added,0);
   assert.equal(F.upcoming(db,'2027-01-01',1)[0].date,'2027-02-28');
  }
 }
});
test('例行检查没有新账期时不扫描历史流水，到期当天照常核对并补记',()=>{
 const db=ledger(plan({autoThrough:'2026-12-23'}),plan({id:'next',start:'2027-01-02'}));
 let reads=0;
 const rows=Array.from({length:12000},(_,i)=>({id:'h'+i,type:'out',date:'2026-12-01',from:'wx',amount:1750}));
 db.rows=new Proxy(rows,{get(a,k,r){if(typeof k==='string'&&/^\d+$/.test(k))reads++;return Reflect.get(a,k,r)}});
 for(const d of ['2026-12-23','2026-12-26','2027-01-01'])assert.equal(run(db,d).book,db);
 assert.equal(reads,0,'Checking the clock must not walk prior transactions');
 const batch=run(db,'2027-01-02');
 assert.equal(batch.added,1);
 assert.equal(batch.book.rows[0].bill,'next');
 assert.equal(batch.book.rows[0].due,'2027-01-02');
 assert.equal(run(batch.book,'2027-01-02').added,0);
});
test('只在开启后使用计划日，离线多期跨年，补记再开没有新增',()=>{
 const db=ledger(plan(),plan({id:'manual',auto:false}),plan({id:'off',paused:true}),plan({id:'old',auto:undefined}));
 assert.equal(run(db,'2026-12-22').book,db);
 const r=run(db,'2027-03-03'),next=JSON.parse(JSON.stringify(r.book));
 assert.equal(r.added,3);assert.deepEqual(next.rows.map(r=>r.date),['2027-02-23','2027-01-23','2026-12-23']);
 assert.ok(next.rows.every(r=>r.date===r.due&&r.bill==='music'&&r.autoBill&&r.cat==='订阅'));
 assert.equal(F.total(next.rows,'2027-03').out,0);assert.equal(F.balances(next).wx,-4770);assert.equal(db.rows.length,0);
 for(const day of ['2027-03-03','2026-12-23','2027-03-22'])assert.equal(run(next,day).book,next);
 assert.equal(run(next,'2027-03-23').added,1);
});
test('31 日、闰年、季度和年度，短月后恢复原扣款日',()=>{
 const db=ledger(plan({start:'2027-12-31'}),plan({id:'q',period:3,start:'2027-11-30'}),plan({id:'y',period:12,start:'2028-02-29'}));
 const {book}=run(db,'2029-03-01');
 const due=id=>book.rows.filter(r=>r.bill===id).map(r=>r.due);
 assert.deepEqual(due('music').slice(-4),['2028-03-31','2028-02-29','2028-01-31','2027-12-31']);
 assert.deepEqual(due('y'),['2029-02-28','2028-02-29']);assert.equal(due('q').length,6);
 assert.equal(new Set(book.rows.map(r=>r.id)).size,book.rows.length);
});
test('已手动确认、改过入账日、隐藏、删除不重复。同名两份订阅独立',()=>{
 const db=ledger(plan(),plan({id:'other'}));
 db.rows.push({id:'x',type:'out',from:'wx',date:'2026-12-20',amount:1540,bill:'music',due:'2026-12-23',homeHidden:true});
 const r=run(db,'2026-12-23');assert.equal(r.added,1);assert.equal(r.book.rows[0].bill,'other');
 r.book.rows=[];assert.equal(run(r.book,'2026-12-24').added,0);
 assert.equal(run(r.book,'2027-01-23').added,2);
});
test('同日、同名、同账户、同金额的普通手记匹配一次，不误吞另一份计划',()=>{
 const db=ledger(plan(),plan({id:'two'}));
 db.rows.push({id:'cash',type:'out',amount:1590,from:'cash',note:'乐听',date:'2026-12-23'},
 {id:'m',type:'out',amount:1590,from:'wx',note:'乐听',date:'2026-12-23'});
 const r=run(db,'2026-12-23');assert.equal(r.added,1);assert.equal(r.matched,1);
 assert.equal(r.book.rows.length,3);assert.equal(r.book.rows.find(x=>x.id==='m').bill,'music');assert.equal(db.rows[1].bill,undefined);
});
test('外币按计划折合，外币子账户与人民币结算分别记账',()=>{
 const db=ledger(plan({currency:'USD',amount:2000,cnyEstimate:14256,from:'bank'}),plan({id:'card2',currency:'JPY',amount:50000,cnyEstimate:2430}));
 db.accounts[2].fx={USD:10000};
 const {book}=run(db,'2026-12-23');assert.equal(F.pockets(book).bank.USD,8000);assert.equal(F.pockets(book).bank.CNY,0);
 assert.equal(F.balances(book).wx,-2430);assert.ok(book.rows.every(r=>F.foreignValid(book,r)&&r.quote?.derived==='amount'));
 assert.equal(F.total(book.rows,'2026-12').out,16686);
});
test('暂停与重新启用不补停用期间，改扣款日不在同月重复扣',()=>{
 const a=run(ledger(plan()),'2026-12-23').book;
 const b={...a,bills:[{...a.bills[0],start:'2026-12-26'}]};
 assert.equal(run(b,'2026-12-27').added,0);
 const resumed=ledger({...a.bills[0],autoFrom:'2027-04-01'});assert.equal(run(resumed,'2027-04-24').added,1);
});
test('无效周期和不存在的账户不能造成死循环或生成半批次流水',()=>{
 for(const x of [{period:0},{from:'nope'},{currency:'JPY',amount:199}]){
 const db=ledger(plan(),plan({...x,id:'bad'}));assert.throws(()=>run(db,'2026-12-24'));assert.equal(db.rows.length,0);
 }
});
