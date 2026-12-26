const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../src/core.js'),today='2026-12-20';
test('自然语言互转识别方向、金额、日期',()=>{
  for(const [text,from,to,amount,date=today] of [
    ['昨天我从微信向支付宝转了200块钱','wx','ali',20000,'2026-12-19'],
    ['微信向支付宝转了100元','wx','ali',10000],
    ['支付宝转微信20','ali','wx',2000],
    ['从微信转100.15元到支付宝','wx','ali',10015],
    ['前天从微信零钱转了五十块到支付宝余额','wx','ali',5000,'2026-12-18'],
    ['微信支付转账给支付宝 ¥2,000.30','wx','ali',200030],
    ['从招商银行转出 86.30 至微信','bank','wx',8630],
    ['支付宝从微信转入两百元','wx','ali',20000],
    ['支付宝转入招商银行300元','ali','bank',30000],
    ['给支付宝从微信转了10元','wx','ali',1000],
    ['微信 → 支付宝 35.1','wx','ali',3510],
    ['银行卡往饭卡充了20块','bank','school',2000],
    ['从支付宝转了一百零五块钱到微信','ali','wx',10500],
    ['我用微信给支付宝转了一千二百三十四元','wx','ali',123400],
    ['刚才从我的微信里转了 80 块到自己的支付宝','wx','ali',8000],
    ['我把支付宝里的100元转到微信','ali','wx',10000],
    ['微信零钱提现到招商银行卡30块钱','wx','bank',3000],
    ['微信->支付宝 100','wx','ali',10000],
    ['微信向支付宝转了五块五毛钱','wx','ali',550],
    ['从微信给支付宝转了一百元整','wx','ali',10000],
    ['支付宝向微信转账0.01元','ali','wx',1]
  ]){
    const r=F.parse(text,today);
    assert.ok(r,text);assert.deepEqual([r.type,r.cat,r.from,r.to,r.amount,r.date],['move','转账',from,to,amount,date],text);
  }
});
test('缺少收款方、同一账户、币种、重复金额和非互转不能记成消费或收入',()=>{
  for(const text of ['转账50','微信给朋友转了100元','微信转出100','转入122元','微信支付宝200元','微信转微信10元','从微信转100元到支付宝又转回50','微信向支付宝转了50美元','支付宝转入十几块到微信','微信转50到支付宝失败','明天微信转给支付宝200','微信没有转100元到支付宝','微信转给支付宝0元','支付宝向微信转了1.123','微信转100给朋友，支付宝收到','从微信转支付宝2万','微信转给支付宝10元手续费1元','微信转给支付宝一百二','支付宝转到微信2-3元','微信和支付宝互转100元','微信转给支付宝-10','从微信转了1000元到支付宝，早餐十元','昨天微信向支付宝转了200元吗','微信转入100到支付宝，又充五毛','想从微信转到支付宝200元','微信向支付宝转10.5元人民币？','微信转十万至支付宝','从微信零钱提现20元','微信转到支付宝 1,00'])
    assert.equal(F.parse(text,today),null,text);
  assert.equal(F.parse('昨天坐地铁花了4块',today).cat,'交通');
  assert.equal(F.parse('微信买了转接头12元',today).cat,'购物');
});
test('自定义账户和默认别名可识别，重名时不猜',()=>{
  const db=F.seed(today,false);db.accounts[0].name='小金库';
  db.accounts.push({id:'other',name:'中国银行',balance:0});
  const r=F.parse('中国银行向小金库转了36块',today,db.accounts);
  assert.ok(r);assert.equal(r.from,'other');assert.equal(r.to,'wx');
  assert.equal(F.parse('微信转20到中国银行',today,db.accounts).to,'other');
  db.accounts.push({id:'other2',name:'中国银行',balance:0});
  assert.equal(F.parse('中国银行转到微信50',today,db.accounts),null);
});
test('AI 互转草稿对两端、分类、金额、日期进行严格校验',()=>{
  const good={type:'move',from:'wx',to:'ali',cat:'转账',amount:'18.02',date:today,note:'余额调拨'};
  const valid=o=>F.checkDraft({...good,...o},today);
  assert.deepEqual(valid({}),{...good,amount:1802});
  for(const obj of [{from:'nope'},{from:'ali'},{to:undefined},{to:'other'},{type:'out',cat:'其他'},{cat:'其他'},{amount:'-2'},{date:'2027-01-01'}])assert.equal(valid(obj),null);
  const db=F.seed(today,false);db.rows=[valid({})];
  assert.deepEqual(F.total(db.rows,'2026-12'),{inc:0,out:0});
  assert.deepEqual(F.balances(db),{wx:-1802,ali:1802,bank:0,school:0,cash:0});
});
