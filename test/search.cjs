const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../src/core.js'),Q=require('../src/query.js');
const today='2026-12-20';
const book=F.seed(today);
const usd={id:'paid',cat:'订阅',note:'Claude · 自动续费',type:'out',bill:'claude',from:'bank',currency:'USD',amount:14350,foreign:2000,settlement:'CNY',date:'2026-12-11',time:'09:22'};
const rows=[usd,{...usd,id:'fx',note:'换汇',cat:'购汇',type:'exchange',direction:'buy',settlement:'USD',bill:undefined},
  {id:'a',note:'海底捞 · 朋友',cat:'餐饮',amount:24800,type:'out',date:'2026-11-15',time:'21:25',from:'ali'},
  {id:'b',note:'海底捞',cat:'餐饮',amount:28000,type:'out',date:'2026-11-17',time:'12:30',from:'wx'},
  {id:'c',note:'',cat:'转账',amount:20000,type:'move',date:'2026-12-15',time:'09:26',from:'wx',to:'ali'},
  {id:'d',note:'',cat:'转账',amount:20000,type:'move',date:'2026-12-15',time:'09:30',from:'ali',to:'wx'},
  {id:'e',note:'Starbucks',cat:'饮品',amount:4000,type:'out',date:'2026-12-15',time:'17:30',from:'wx'}];
book.rows.push(...rows);
const extra={account:a=>a.id==='bank'?['招行','万事达','Mastercard']:[],service:b=>b.icon==='claude'?['Anthropic','AI 工具']:[]};
const result=(cfg,db=book)=>Q.find(db,today,Q.read(cfg),extra);
const ids=list=>list.map(a=>a.id);
test('date + merchant clues resolve in the local ledger, ordered by evidence',()=>{
 const query={terms:['海底捞','火锅'],related:['聚餐','朋友'],categories:['餐饮'],fromDate:'2026-11-01',toDate:'2026-11-30',kind:'out'};
 const res=result(query);
 assert.equal(res.rows[0].id,'a');
 assert.ok(res.rows.some(r=>r.note==='火锅')&&res.rows.every(r=>r.date.startsWith('2026-11')));
 assert.deepEqual(ids(res.plans),[]);
 assert.deepEqual(ids(result({...query,weekdays:[0,6],afterHour:18,beforeHour:24,min:210,max:260}).rows),['a']);
 assert.equal(result({...query,fromDate:'2013-01-01',toDate:'2013-01-02'}).rows.length,0);
});
test('loose wording and a misspelled merchant can hit a local record without requesting ledger content',()=>{
 const x=result({terms:['星巴克','Starbuks'],related:['咖啡','美式','拿铁'],categories:['饮品']});
 assert.equal(x.rows[0].note,'Starbucks');
 assert.ok(x.rows.some(r=>r.note==='冰美式'));
 assert.ok(!x.rows.some(r=>r.note==='茉莉奶绿'));
 const near=result({terms:['海底涝']});assert.deepEqual(ids(near.rows).sort(),['a','b']);
 assert.deepEqual(ids(result({terms:['没有的蛋糕店']}).rows),[]);
});
test('paid rows stay distinct from subscription plans, including aliases and paused plans',()=>{
 const q={terms:['Anthropic'],currency:'USD',min:20,max:20,kind:'out',account:'Mastercard'};
 const res=result(q);assert.deepEqual(ids(res.rows),['paid']);assert.deepEqual(ids(res.plans),['claude']);
 assert.equal(res.plans[0].date,'2026-12-23');
 assert.deepEqual(ids(result({...q,scope:'posted'}).plans),[]);
 assert.deepEqual(ids(result({...q,scope:'plan'}).rows),[]);
 const copy=structuredClone(book);copy.bills[0].paused=true;
 assert.equal(result(q,copy).plans[0].paused,true);
 assert.equal(result({...q,fromDate:today},copy).plans.length,0);
 assert.deepEqual(ids(result({scope:'plan',terms:['哔哩哔哩']}).plans),['bili']);
 assert.ok(result({scope:'plan',terms:['AI 工具']}).plans.length);
});
test('amounts distinguish original currency and CNY cents. No amount probing in privacy mode',()=>{
 assert.deepEqual(ids(result({currency:'USD',min:143.5,max:143.5}).rows),[]);
 assert.deepEqual(ids(result({currency:'CNY',min:143.5,max:143.5,kind:'out'}).rows),['paid']);
 assert.deepEqual(ids(result({currency:'USD',kind:'exchange',direction:'buy',min:20,max:20}).rows),['fx']);
 assert.throws(()=>result({max:100},{...book,hidden:true}),/隐藏/);
 assert.ok(!Q.literal({...book,hidden:true},'143.5',extra).rows.length);
});
test('monthly subscriptions do not accidentally include annual plans',()=>{
 const db=structuredClone(book);db.bills.push({...db.bills[0],id:'annual',period:12});
 assert.deepEqual(ids(result({period:1,terms:['Claude']},db).plans),['claude']);
 assert.deepEqual(ids(result({period:12},db).plans),['annual']);
 assert.deepEqual(ids(result({period:1,scope:'posted'},db).rows),['paid']);
 assert.throws(()=>Q.read({period:13}));
});
test('accounts and mutual transfers respect direction. A strict account never widens silently',()=>{
 assert.deepEqual(ids(result({kind:'move',fromAccount:'微信',toAccount:'支付宝',min:200,max:200}).rows),['c']);
 assert.deepEqual(ids(result({kind:'move',account:'微信'}).rows).sort(),['c','d']);
 assert.equal(result({account:'不存在的卡'}).rows.length,0);
 assert.deepEqual(ids(result({terms:['Claude'],account:'招行',kind:'out'}).rows),['paid']);
});
test('strict parser rejects malformed plans, impossible constraints and any write instruction',()=>{
 for(const x of [null,[],{},42,{terms:[]},{terms:['  ']},{terms:['<script>']},{terms:['*']},{kind:'drop'},{scope:'any'}, {direction:'fake'},
   {categories:['不存在']},{terms:['A'.repeat(100)]},{terms:Array(40).fill('猫')},{min:4,max:0},{min:3.123},{min:'20'},{currency:'ABC'},{currency:'JPY',min:1.2},
   {fromDate:'2026-02-30'},{fromDate:'2026-01-03',toDate:'2025-11-02'},{afterHour:24},{weekdays:[8]},{terms:['地铁'],deleteAll:true},{amount:99,type:'out',from:'wx'},
   JSON.parse('{"__proto__":{"x":1},"terms":["餐饮"]}')] ) assert.throws(()=>Q.read(x),undefined,JSON.stringify(x));
 assert.equal({}.x,undefined);
 assert.deepEqual(Q.read({terms:['冰美式','冰美式'],min:null,max:null,kind:null}).terms,['冰美式']);
});
test('local keywords remain available and no matching operation mutates the ledger',()=>{
 const before=JSON.stringify(book);
 assert.ok(Q.literal(book,'美式',extra).rows.length);
 assert.deepEqual(ids(Q.literal(book,'４０.００',extra).rows).includes('e'),true);
 assert.ok(Q.literal(book,'bili',extra).plans.length);
 assert.deepEqual(ids(Q.literal(book,'',extra).plans),[]);
 assert.equal(Q.literal(book,'',extra).rows.length,book.rows.length);
 result({terms:['Starbucks']});assert.equal(JSON.stringify(book),before);
 const prompt=Q.prompt(today);assert.ok(prompt.includes(today)&&prompt.includes('terms')&&!prompt.includes('Starbucks')&&!prompt.includes('3321'));
});
