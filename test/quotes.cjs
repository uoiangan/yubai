const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('../src/core.js'),X=require('../src/quotes.js');
const date='2026-12-20',now=Date.parse(date+'T03:00:00Z');
const table=(...rows)=>'<table><thead><tr>'+['货币名称','现汇买入价','现钞买入价','现汇卖出价','现钞卖出价','中行折算价','发布日期','发布时间'].map(s=>'<th>'+s+'</th>').join('')+'</tr></thead>'+rows.map(values=>'<tr data-currency="'+values[0]+'">'+values.concat(['2026/12/20 10:00:01','10:00:01']).map(x=>'<td class="name">'+x+'</td>').join('')+'</tr>').join('')+'</table>';
const html=table(['美元','710.21','','712.50','','711.77'],['日元','4.10','','4.125','','4.145'],['新台币','','19.43','','21.29','20.29']);
test('official quotes per 100 foreign units, directional rounding and inverse precision',()=>{
 const data=X.parseBoc(html,now),q=X.select(data,'USD','out',now);
 assert.equal(q.rate,7.125);assert.equal(X.select(data,'USD','in',now).rate,7.1021);
 assert.equal(X.convert(q,100,'foreign'),713);
 assert.equal(X.convert(q,14250,'amount'),2000);
 assert.equal(X.convert(q,2399,'foreign'),17093);
 const yen=X.select(data,'JPY','out',now);
 assert.equal(X.convert(yen,100000,'foreign'),4125);
 assert.equal(X.convert(yen,4125,'amount'),100000);
 assert.equal(X.convert(yen,4130,'amount'),100100);
 assert.equal(X.select(data,'TWD','out',now).rate,0.2029);assert.match(X.select(data,'TWD','out',now).method,/折算价/);
 assert.equal(q.time,Date.parse('2026-12-20T02:00:01Z'));
});
test('no stale, fabricated, impossible or malformed quotes',()=>{
 const data=X.parseBoc(html,now);
 assert.throws(()=>X.select(data,'GBP','out',now));
 assert.throws(()=>X.select(data,'USD','out',now+96*3600000));
 assert.throws(()=>X.parseBoc(html.replace('现汇卖出价','价格'),now));
 assert.throws(()=>X.parseBoc('<html>稍后重试</html>',now));
 assert.throws(()=>X.select(X.parseBoc(html.replace('712.50','0'),now),'USD','out',now));
 assert.throws(()=>X.select(X.parseBoc(html.replaceAll('2026/12/20','2027/12/20'),now),'USD','out',now));
 const daily=X.parseDaily({result:'success',base_code:'CNY',time_last_update_unix:now/1000,rates:{USD:0.125}},now);
 assert.equal(X.convert(X.select(daily,'USD','out',now),1200,'foreign'),9600);
 assert.throws(()=>X.parseDaily({result:'error'}));
});
test('spoken and typed foreign amounts are grounded in the sentence, including RMB-only and foreign-only',()=>{
 for(const [s,c,foreign,amount] of [
   ['昨天招商银行 MasterCard 买咖啡 12.50 美元，实际扣款人民币 90.23 元','USD',1250,9023],
   ['Visa 花 20 美元，合人民币145.32','USD',2000,14532],
   ['用万事达刷了人民币 100 块，币种美元','USD',null,10000],
   ['用 Visa 花了100元人民币，美元结算','USD',null,10000],
   ['美元消费，记人民币 80','USD',null,8000],
   ['港币卡买午餐花了83元人民币','HKD',null,8300],
   ['昨天 Visa 付了 US$23.16','USD',2316,null],
   ['Mastercard 20 USD 145 CNY','USD',2000,14500],
   ['外币欧元，人民币 35.40 元','EUR',null,3540],
   ['我用运通刷了二十美元，人民币一百四十三点五','USD',2000,14350],
   ['Master卡刚刚买软件 19.9 美金','USD',1990,null],
   ['Visa 日元 1,250','JPY',125000,null],['港币 HK$30，折合人民币27.6元','HKD',3000,2760],
   ['付了€14.50','EUR',1450,null],['欧元买汉堡8块人民币','EUR',null,800],
   ['昨天招行 Visa 花了 20 刀','USD',2000,null],['招商银行，100人民币，外币种类是日元','JPY',null,10000],
   ['微信买咖啡花了4元','',null,null]
 ]){
   const parsed=X.extract(s,date);
   assert.deepEqual([parsed?.currency||'',parsed?.foreign??null,parsed?.amount??null],[c,foreign,amount],s);
 }
});
test('ambiguous payments, exchanges, multi-entries, and extra decimals are never silently written',()=>{
 for(const s of ['花了20美元和10欧元','花了15美元，晚饭又花了4美元','昨天1.235美元','10.5日元','昨天退回20美元','用一百元购汇买美元','美元多少钱','买咖啡20美元，明天再买30元','-10美元','20美元，返现人民币13元','美元支付失败20美元','20美元 10美元','0美元']){
  assert.throws(()=>X.extract(s,date),undefined,s);
 }
});
test('network and account matching does not guess between two saved cards',()=>{
 const list=[{id:'wx',name:'微信支付'},{id:'bank',name:'招行出行',issuer:'招商银行',aka:'招行',network:'visa',fx:{USD:123}},{id:'b',name:'中行生活',issuer:'中国银行',aka:'中行',network:'master'}];
 assert.equal(X.pickAccount('万事达消费 20 美元',list,'USD'),'b');
 assert.equal(X.pickAccount('visa 20美元',list,'USD'),'bank');
 assert.equal(X.pickAccount('招行支付20美元',list,'USD'),'bank');
 assert.equal(X.pickAccount('用微信付了20美元',list,'USD'),'wx');
 assert.equal(X.pickAccount('我刷了运通花了20美元',list,'USD'),'');
 list.push({id:'g',name:'境外卡',network:'visa'});assert.equal(X.pickAccount('Visa花了20美元',list,'USD'),'');
 assert.equal(X.pickAccount('招行visa 20美元',list,'USD'),'bank');
});
test('explicit card evidence takes precedence over the wallet selection',()=>{
 const list=[{id:'bank',name:'旅行卡',issuer:'招商银行',network:'visa',desc:'储蓄卡 · ４８３２'},
   {id:'other',name:'咖啡卡',issuer:'工商银行',network:'visa',desc:'储蓄卡 7551',fx:{USD:500}}];
 assert.equal(X.pickAccount('Visa 20美元',list,'USD','bank'),'');
 assert.equal(X.pickAccount('Visa 20美元',list,'USD','bank',{tail:'7551'}),'other');
 assert.equal(X.pickAccount('Visa 20美元',list,'USD','other',{tail:'4832'}),'bank');
 assert.equal(X.pickAccount('旅行卡 Visa',list,'USD','other',{tail:'7551'}),'');
 assert.equal(X.pickAccount('旅行卡 Visa',list,'USD','other',{issuer:'工商银行'}),'');
 assert.equal(X.pickAccount('Visa 万事达 20美元',list,'USD'),'');
 assert.equal(X.pickAccount('20美元',list,'USD','bank'),'bank');
 assert.equal(X.pickAccount('20美元',list,'USD'),'other');
 assert.deepEqual(F.receiptWords('尾号4832收到25元',list)?.found,['bank']);
 assert.equal(F.receiptWords('尾号4832收到25元',[{...list[0],desc:'储蓄卡 148320'}]),null);
});
test('RMB-settled foreign card keeps both figures and only moves RMB, even after adding an FX balance',()=>{
 const db={accounts:[{id:'b',balance:50000}],rows:[]};
 const row={from:'b',currency:'USD',foreign:2000,amount:14463,type:'out',settlement:'CNY',date};
 assert.ok(F.foreignValid(db,row));db.rows.push(row);assert.deepEqual(F.pockets(db).b,{CNY:35537});
 db.accounts[0].fx={USD:5000};assert.deepEqual(F.pockets(db).b,{CNY:35537,USD:5000});
 assert.deepEqual(F.total(db.rows,'2026-12'),{inc:0,out:14463});
 assert.equal(F.foreignValid(db,{...row,type:'exchange',direction:'buy'}),false);
});
test('the model cannot make up a second amount or change the original currency',()=>{
 const ai={currency:'USD',foreign:20,amount:888,type:'out',cat:'订阅',date,note:'软件',from:'bank'};
 const record=X.interpret('刚用Visa订阅了20美元',date,ai);
 assert.equal(record.foreign,2000);assert.equal(record.amount,null);
 assert.throws(()=>X.interpret('刚用Visa订阅了20美元',date,{...ai,currency:'GBP'}));
 assert.throws(()=>X.interpret('刚用Visa订阅了20美元',date,{...ai,foreign:21}));
 assert.equal(X.interpret('昨天买咖啡花了20美元',date).date,'2026-12-19');
});

test('colloquial amounts, merchant names, card suffixes, counters and redundant units are disambiguated',()=>{
 for(const [s,c,foreign,amount] of [
   ['我用尾号3321的招行万事达卡续订了1个月会员，20刀，实际扣了145.80','USD',2000,14580],
   ['刷Visa消费20美元，折合一百四十元人民币','USD',2000,14000],
   ['万事达以美元扣款，实际扣了 145.32 元人民币','USD',null,14532],
   ['给我记一笔 Visa 实扣人民币 70.5，外币是美金','USD',null,7050],
   ['我昨天用Visa买了一杯咖啡，花了二十美元','USD',2000,null],
   ['用Visa买了2杯咖啡共10美金','USD',1000,null],
   ['消费 3.5 欧，人民币是 27 元','EUR',350,2700],
   ['今天港币消费了HK$120，折合人民币110块钱','HKD',12000,11000],
   ['新加坡元 18.90，实扣 101.91','SGD',1890,10191],
   ['USD 20 CNY 143','USD',2000,14300],['CNY 143 USD 20','USD',2000,14300],
   ['招商银行VISA卡 刷了 19.99 美元','USD',1999,null],
   ['万事达刷了人民币150，港币结算','HKD',null,15000],
   ['我用 Master 卡付了人民币 100，用美元扣款','USD',null,10000],
   ['我用Visa卡买了ChatGPT Plus，一个月20美元','USD',2000,null],
   ['万事达刷了人民币六十八，币种美元','USD',null,6800],
   ['VISA买了一个月会员，美元20元，一共人民币140元','USD',2000,14000],
   ['用新台幣刷了 1050 元，人民币实扣219.55','TWD',105000,21955],
   ['用Visa消费了人民币145元，美元结算，帮忙记一下','USD',null,14500],
   ['万事达卡消费RM100','MYR',10000,null]
 ]){
   const p=X.extract(s,date);
   assert.deepEqual([p?.currency,p?.foreign,p?.amount],[c,foreign,amount],s);
 }
 for(const s of ['万事达实际扣了人民币145.32元，币种美元','招行VISA卡刷20美元'])assert.equal(X.interpret(s,date).note,'其他',s);
});
test('unsupported or unrelated money is never silently charged as CNY',()=>{
 for(const s of ['Visa 买了100卢比','刷卡支付 200 KWD','今天消费 89 比索','刷了50克朗','1000比特币','从银行取出100美元','2月30日喝咖啡20美元','银行卡买了20美元又花了30元','美元汇率是7.2','我买了20美元的东西，汇率7.13','我用Visa买了20美元，退了1美元','我今天用Visa买了100美元又存了50元']){
  assert.equal(X.relevant(s),true,s);assert.throws(()=>X.interpret(s,date),undefined,s);
 }
 assert.equal(X.relevant('买了欧莱雅 50 元'),false);
 assert.equal(X.relevant('买了一把刀20元'),false);
});

test('all supported currency names and ISO codes, only 0- and 2-digit units, missing buy/sell handled explicitly',()=>{
 assert.equal(Object.keys(F.currencies).length,45);
 for(const [code,name] of Object.entries(F.currencies)){
  if(code==='CNY')continue;
  for(const text of ['刷卡消费'+code+' 100','万事达消费100'+name]){
    assert.deepEqual(X.extract(text,date),{currency:code,foreign:10000,amount:null},text);
  }
  assert.equal(F.wholeCurrency(code),['JPY','KRW','VND'].includes(code));
 }
 const t=X.parseBoc(table(['越南盾','','0.025','','0.028','0.0257'],['印度卢比','','6.88','','7.67','7.2682'],['墨西哥比索','33','','33.66','','33.65']),now);
 const v=X.select(t,'VND','out',now);
 assert.equal(v.method,'中行折算价');assert.equal(X.convert(v,100000000,'foreign'),25700);assert.equal(X.convert(v,25700,'amount'),100000000);
 assert.equal(X.select(t,'INR','out',now).rate,0.072682);assert.equal(X.select(t,'MXN','in',now).rate,0.33);
 assert.equal(X.extract('去越南花了150000越南盾',date).foreign,15000000);
 assert.equal(X.extract('早餐 ₹11.5',date).foreign,1150);
 assert.throws(()=>X.extract('1.2 越南盾',date));
 assert.throws(()=>X.extract('花了10000日元和15港币',date));
});
