const test=require('node:test'),assert=require('node:assert/strict'),F=require('../src/core.js');
test('1.0 安装和重建无示例、无账户、无预算、无模板',()=>{
 const a=F.emptyBook(),b=F.emptyBook();assert.notEqual(a.rev,b.rev);
 for(const k of ['accounts','rows','bills','quick'])assert.deepEqual(a[k],[]);
 assert.equal(a.demo,false);assert.equal(a.budget,0);assert.ok(!a.savings);
 assert.deepEqual(F.upcoming(a,'2028-02-29',2),[]);
});
test('同一金额不同备注、月底跨年、闰日、跨多期补记、重复唤醒',()=>{
 const bill={id:'rent',name:'月租',currency:'CNY',from:'wx',amount:9000,period:1,start:'2027-12-31',auto:true,autoFrom:'2027-12-31'};
 const a={...F.seed('2027-12-31',false),bills:[bill],rows:[{id:'a',from:'wx',note:'宽带',type:'out',date:'2028-02-29',amount:9000}]};
 const p=F.postDue(a,'2028-04-30');assert.equal(p.added,5);assert.equal(p.matched,0);
 const next=p.book;
 assert.deepEqual(next.rows.filter(r=>r.bill).map(r=>r.due).sort(),['2027-12-31','2028-01-31','2028-02-29','2028-03-31','2028-04-30']);
 assert.equal(F.postDue(next,'2028-04-30').added,0);
});
const ac=[{id:'cash1',name:'现金'},{id:'pay1',name:'微信支付'},{id:'pay2',name:'支付宝'}];
test('带日期的工资和互转沿用指定日期，不丢失月份',()=>{
 const day='2026-12-26';
 for(const note of ['12月12日收到工资1500元','12月12日微信支付向支付宝转了30元','2026-12-12 支付宝午餐20元'])assert.equal(F.parse(note,day,ac)?.date,'2026-12-12',note);
 assert.equal(F.parse('昨天12月12日收到工资1500元',day,ac),null);
});
test('自行添加的支付账户别名可识别，缺少所指账户不改扣现金',()=>{
 const day='2026-12-26';
 assert.equal(F.parse('微信午餐18元',day,ac)?.from,'pay1');
 assert.equal(F.parse('微信向支付宝转了30元',day,ac)?.to,'pay2');
 assert.equal(F.parse('微信午餐18元',day,ac.slice(0,1)),null);
 assert.equal(F.parse('微信午餐18元',day,ac.concat({id:'other',name:'微信'})),null);
});
test('钱包的 30 天待扣覆盖短月双期，排除窗口外与暂停计划',()=>{
 const bill={id:'plan',name:'月费',currency:'CNY',from:'wx',amount:1200,period:1,start:'2027-01-31'};
 const db={rows:[],bills:[bill,{...bill,id:'paused',paused:true},{...bill,id:'future',start:'2027-03-02'}]};
 assert.deepEqual(F.dueWindow(db,'2027-01-31',30).map(b=>b.date),['2027-01-31','2027-02-28']);
 db.rows=[{id:'r',type:'out',bill:'plan',due:'2027-02-28'}];
 assert.deepEqual(F.dueWindow(db,'2027-01-31',30).map(b=>b.date),['2027-01-31']);
 assert.deepEqual(F.dueWindow(db,'2100-12-31',30).map(b=>b.date),['2100-12-31']);
});
