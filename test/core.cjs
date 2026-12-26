const test=require('node:test'), assert=require('node:assert/strict');
const F=require('../src/core.js'), day='2026-12-20';
const row=(type,amount,from='wx',to='ali')=>({date:day,from,to,type,amount});
test('整数分、加减法、非法录入',()=>{
  assert.equal(F.calc('1.20+2-0.01'),319);
  for(const s of ['1.005','1.','1--1','abc','2+','-1','0','1000000000','1-1','1-2'])assert.equal(F.calc(s),null,s);
});
test('转账不计收支且净资产不变，跨月隔离',()=>{
  const db={accounts:[{id:'wx',balance:10000},{id:'ali',balance:0}],rows:[row('out',850),row('in',50),row('move',2100),{...row('out',1),date:'2026-11-20'}]};
  assert.deepEqual(F.total(db.rows,'2026-12'),{inc:50,out:850});
  assert.deepEqual(F.balances(db),{wx:7099,ali:2100});
});
test('月末不漂移、闰年、跨年、提前入账和撤销',()=>{
  const b={id:'a',start:'2027-01-31',period:1,amount:599};
  assert.equal(F.occurrence(b,1),'2027-02-28');
  assert.equal(F.occurrence(b,2),'2027-03-31');
  assert.equal(F.occurrence({...b,start:'2028-01-31'},1),'2028-02-29');
  assert.equal(F.occurrence({...b,period:12},1),'2028-01-31');
  const db={bills:[b],rows:[]};
  assert.equal(F.upcoming(db,day,4)[0].date,b.start);
  db.rows.push({bill:'a',due:b.start});
  assert.equal(F.upcoming(db,day,4)[0].date,'2027-02-28');
  db.rows.pop();assert.equal(F.upcoming(db,day,4)[0].date,b.start);
  b.paused=true;assert.equal(F.upcoming(db,day,4).length,0);
});
test('本地记账提取金额、日期、账户及拒绝歧义',()=>{
  let draft=F.parse('昨天中午微信在食堂吃饭花了15.2元',day);
  assert.equal(draft.amount,1520);assert.equal(draft.date,'2026-12-19');assert.equal(draft.from,'wx');assert.equal(draft.cat,'餐饮');
  assert.equal(F.parse('支付宝 咖啡 12',day).cat,'饮品');
  assert.equal(F.parse('工资到账5000元',day).type,'in');
  for(let t of ['1元午饭，20元晚饭','退款 10','支付失败 12元','转账50','咖啡','1.234','-100元'])assert.equal(F.parse(t,day),null,t);
});
test('AI 草稿限定单笔、日期、分类和金额',()=>{
  const good={type:'out',amount:'10.50',date:day,from:'wx',cat:'餐饮',note:'早餐'};
  const valid=o=>F.checkDraft({...good,...o},day);
  assert.equal(valid({}).amount,1050);
  for(let obj of [{date:'2026-02-30'},{date:'2026-12-21'},{type:'move'},{from:'missing'},{cat:'x'},{amount:-1},{amount:'3.111'},{amount:'1+2'}])assert.equal(valid(obj),null);
});
test('示例总额来自流水，十二月、月初、月底与空账本',()=>{
  for(const d of [day,'2027-02-01','2026-12-31','2028-02-29']){
    let db=F.seed(d);assert.ok(db.rows.every(r=>r.date<=d));
    assert.equal(F.total(db.rows,d.slice(0,7)).out,126850);
    assert.equal(F.upcoming(db,d,4)[0].date,F.shift(d,3));
    assert.equal(F.seed(d,false).rows.length,0);
  }
});
