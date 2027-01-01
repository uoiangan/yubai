const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../src/core.js'),X=require('../src/quotes.js');
const day='2027-01-01';
test('Payment service followed by a Chinese noun is not an in-progress transaction',()=>{
 for(const [text,cat] of [
  ['微信支付中午吃饭18元','餐饮'],['微信支付中餐 18 元','餐饮'],
  ['微信支付 中饭18元','餐饮'],['微信支付中药 18元','医疗'],['支付中国移动话费18元','通讯']
 ]){
  const draft=F.parse(text,day);
  assert.equal(draft?.amount,1800,text);assert.equal(draft.type,'out',text);
  assert.equal(draft.cat,cat,text);assert.equal(draft.from,'wx',text);
 }
 assert.equal(X.extract('微信支付中餐 18 美元',day)?.foreign,1800);
});
test('Reject in-progress, pending and unsuccessful payments across spacing and line breaks',()=>{
 for(const phrase of ['微信支付 中 18元','付款 处理中 25元','支付中请等待18元','支付中断 午餐18元',
   '支付中，午餐 18元','支付中 午餐 18元','支付中\n餐费18元','支付中 国庆车票20元','正在付款 20元','地铁扣款\n处理中 14元','订单待处理，地铁付款20元',
   '微信支付\u200b中 18元','未扣费19元','微信未收款20元','交易状态：处理中 20元',
   '支付状态 : 待 支 付 21元','午餐 22 元 支付失 败','微信转到支付宝 20 元，转账 中']){
  assert.equal(F.invalidTxStatus(phrase),true,phrase);
  assert.equal(F.parse(phrase,day),null,phrase);
 }
 for(const text of ['正在付款18美元','付款\n处理中 12 欧元','微信支付 中 18 美元'])
  assert.throws(()=>X.extract(text,day),/已发生/,text);
});
test('Unpaid, proposed or uncertain expenses must not become confirmed-amount drafts',()=>{
 for(const phrase of ['余额不足，支付18元','支付超时 35 元','扣款未完成 88元','下周一交房租 2500元','明早咖啡 22 元','下个月房租 3000','下午茶18元吗','咖啡19.9元？','支付中 20元','待收款 150 元','请勿记账 午餐18元']){
  assert.equal(F.parse(phrase,day),null,phrase);
 }
 for(const phrase of ['下周一买书 20 美元','支付中 10 美元','余额不足 15 欧元'])assert.throws(()=>X.extract(phrase,day),undefined,phrase);
 for(const phrase of ['微信午餐 18元','杂志 15元','买下周的车票花了58元','交下个月的房租已支付 3200 元','明早的早餐已经付了 12 元']){
  assert.ok(F.parse(phrase,day)?.amount,phrase);
 }
});
test('Distinguish fruit, drinks and household water bills consistently',()=>{
 for(const [title,cat] of [['买水果','餐饮'],['水果拼盘','餐饮'],['水果茶','饮品'],['买矿泉水','饮品'],['水费','居住'],['交水电费','居住'],['买洗发水','日用'],['买纸巾','购物']]){
  assert.equal(F.parse(title+'18元',day)?.cat,cat,title);
 }
});
test('Reject partial thousands groups rather than silently merging digits',()=>{
 for(const value of ['12,3456','1234,567','１２，３４５６','1,2345,678','1234,567.89','3,20','1,,000','0.1,200']){
  assert.equal(F.parse('午餐 '+value+' 元',day),null,value);
  assert.equal(F.parse('收到工资 '+value+' 元',day),null,value);
  assert.equal(F.parse('微信转到支付宝 '+value+' 元',day),null,value);
 }
});
test('Foreign and paired amounts must have complete groups on both sides',()=>{
 for(const text of ['咖啡 12,3456 美元','咖啡 1234,567 美元','咖啡 9 美元，实扣 1,0002 元','午餐 １２，３４５６ 美元']){
  assert.throws(()=>X.extract(text,day),/分组|千位/,text);
 }
});
test('Keep valid amounts, time separators, transfer direction and cents',()=>{
 assert.equal(F.parse('房租1,234.56元',day).amount,123456);
 assert.equal(F.parse('昨日 18:30，25元午餐',day).amount,2500);
 assert.equal(F.parse('收到工资1,500.50元',day).amount,150050);
 assert.equal(F.parse('微信转到支付宝 ¥2,000.30',day).amount,200030);
 assert.equal(F.parse('购物 １２，３４５，６７８．９０ 元',day).amount,1234567890);
 assert.deepEqual(X.extract('咖啡1,200.50美元，实扣8,123.45元',day),{currency:'USD',amount:812345,foreign:120050});
});
test('A receipt or transfer cannot concatenate two fields separated by whitespace',()=>{
 const bad=[];
 for(const value of ['12\n34','12\r\n34','12 34','1\t200','１２　３４','12\u00a034','12. 34','12 .34','1, 234','12\u200b34']){
  for(const template of ['微信到账#元','收到#元生活费','支付宝转入微信#元','微信转账到支付宝#元','午餐#元']){
   const text=template.replace('#',value);
   const draft=F.parse(text,day);
   if(draft)bad.push([text,draft.amount]);
  }
 }
 assert.deepEqual(bad,[]);
});
test('Separators inside numbers are ambiguous, date, time and card suffix are independent',()=>{
 for(const text of ['收到 2 6 元','午餐 1\u202f234 元','收款 30.\n99 元','支出 1 ,234 元','微信 12\u200b34 元']){
  assert.equal(F.invalidGrouping(text),true,text);
 }
 for(const text of ['尾号 1234 24.50 元','2026-12-31 20元','饭钱 12:03:21 15.60元','20元 3角','12月30日 7:11 33元','10 USD 71 CNY']){
  assert.equal(F.invalidGrouping(text),false,text);
 }
 assert.equal(F.parse('午餐 12:31 15.60元',day)?.amount,1560);
 assert.equal(F.parse('微信 转到 支付宝 12 元 3 角',day)?.amount,1230);
 assert.equal(F.parse('收到 12.34 元 生活费',day)?.amount,1234);
});
test('Malformed decimal points and negative signs cannot be stripped to make a positive entry',()=>{
 for(const value of ['.5','. 5','．５','..5','5..','−5','负5','-5','-￥5']){
  assert.equal(F.parse('午餐 '+value+' 元',day),null,value);
  assert.equal(F.parse('微信到账 '+value+' 元',day),null,value);
  assert.throws(()=>X.extract('咖啡 '+value+' 美元',day),/金额|负数|小数|核对/,value);
 }
});
test('Keep ordinary decimal amounts, explicit positive income and dates with hyphens',()=>{
 assert.equal(F.parse('2026-12-30 公交 0.5 元',day)?.amount,50);
 assert.equal(F.parse('微信到账 +12.30 元',day)?.amount,1230);
 assert.equal(X.extract('咖啡 0.5 美元',day)?.foreign,50);
 assert.equal(F.parse('午餐 12.50 元。',day)?.amount,1250);
});
test('Distances, dimensions, discounts, durations and identifiers are not prices',()=>{
 const bad=[];
 for(const text of [
  '地铁2号线','跑步2公里','开车12 公里','包裹重23公斤','咖啡8折','折扣 15%','主食0.5份',
  '10 GB的流量','内存32GB','面包200克','上课1小时','开会90 分钟','昨天早餐2 点',
  '体检第3期','分期12期','地铁2站','验证码6392','订单号27890','支付单号 92318',
  '微信收到6张','微信到账1小时','支付宝收到8 折','微信收到订单号12356','微信入账6.5公斤'
 ]){
  const draft=F.parse(text,day);
  if(draft)bad.push(text+' => '+draft.amount);
 }
 assert.deepEqual(bad,[]);
});
test('Keep a real price next to an ordinary quantity, clock or specification',()=>{
 for(const [text,amount] of [
  ['微信买2杯咖啡 36元',3600],['19.9元买2杯咖啡',1990],['买0.5份蛋糕 10元',1000],
  ['地铁2号线花了5元',500],['打车12公里付款35.5元',3550],['买3张票一共90元',9000],
  ['买8折车票实付20元',2000],['买200克面包花了8块',800],['12:30 微信买咖啡 18 元',1800],
  ['手机买128GB版 2500元',250000],['微信付5角',50],['午饭35',3500],['微信到账30',3000]
 ])assert.equal(F.parse(text,day)?.amount,amount,text);
});
