const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('../src/core.js');
const db=()=>({accounts:[{id:'a',name:'卡',balance:300000,fx:{USD:2010,JPY:100000,EUR:75}},{id:'b',balance:50000}],rows:[]});
const date='2026-12-20', buy={type:'exchange',direction:'buy',date,from:'a',amount:72500,currency:'USD',foreign:10000};
test('legacy RMB accounts retain calculated balance and do not gain FX pockets',()=>{
 const book=F.seed(date);const old=F.balances(book);assert.equal(old.bank,419424);
 assert.deepEqual(F.pockets(book).bank,{CNY:old.bank});assert.equal(book.accounts[2].fx,undefined);
});
test('card pockets have fixed minor units and currency-specific precision',()=>{
 assert.equal(F.minor('29.99','USD'),2999);assert.equal(F.minor('0.01','HKD'),1);
 assert.equal(F.minor('0.005','USD'),null);assert.equal(F.minor('1e2','USD'),null);
 assert.equal(F.minor('20.5','JPY'),null);assert.equal(F.minor('15000','JPY'),1500000);
 assert.equal(F.minor('22','fake'),null);assert.equal(F.minor('-1.13','EUR',true),-113);
 assert.equal(F.minor('-1.13','EUR'),null);assert.equal(F.minor('0','CNY',true),0);
});
test('purchasing and selling foreign currency never inflate income/expense',()=>{
 const book=db();book.rows.push(buy);
 assert.deepEqual(F.balances(book),{a:227500,b:50000});
 assert.deepEqual(F.pockets(book).a,{CNY:227500,USD:12010,JPY:100000,EUR:75});
 book.rows.push({...buy,direction:'sell',amount:36200,foreign:5000});
 assert.deepEqual(F.pockets(book).a,{CNY:263700,USD:7010,JPY:100000,EUR:75});
 assert.deepEqual(F.total(book.rows,'2026-12'),{inc:0,out:0});
});
test('foreign spending hits only its currency and records agreed RMB report amount once',()=>{
 const book=db();
 book.rows.push(buy,{type:'out',date,from:'a',amount:7250,currency:'USD',foreign:1000},
   {type:'in',date,from:'a',amount:9,currency:'EUR',foreign:1},{type:'move',date,from:'a',to:'b',amount:1200});
 assert.deepEqual(F.pockets(book),{a:{CNY:226300,USD:11010,JPY:100000,EUR:76},b:{CNY:51200}});
 assert.deepEqual(F.total(book.rows,'2026-12'),{inc:9,out:7250});
 book.rows.splice(1,1);assert.equal(F.pockets(book).a.USD,12010);
});
test('unsupported currency and invalid ledger entries are rejected by the validator',()=>{
 const book=db();
 assert.equal(F.foreignValid(book,buy),true);
 for(const change of [{currency:'CNY'},{currency:'GBP'},{from:'b'},{foreign:1.5},{foreign:0},{direction:'sideways'},{currency:'JPY',foreign:1},{type:'move'},{amount:-1}]){
   assert.equal(F.foreignValid(book,{...buy,...change}),false,JSON.stringify(change));
 }
});
test('unpriced foreign text never silently becomes a RMB charge',()=>{
 for(const s of ['日元 500','Spotify 20 USD','1200韩元','124 加元','15 英镑','买了 2 欧元','30 港币','人民币购汇 200','从招行换汇 500','USD5', 'HK$40','100美刀','买了20 INR','3000 越南盾','订阅 12 AED','100₽'])assert.equal(F.parse(s,date),null,s);
 assert.equal(F.parse('昨天地铁4元',date).amount,400);
});

test('future obligations are checked against the selected account and currency separately',()=>{
 const b=db(),invoice=(from,currency,amount)=>({from,currency,amount});
 const usd=invoice('a','USD',1500),yuan=invoice('b','CNY',49000),auto=invoice('b','USD',300);
 assert.deepEqual(F.charge(b,usd),{currency:'USD',amount:1500});
 assert.deepEqual(F.charge(b,auto),{currency:'CNY',amount:2184});
 assert.deepEqual(F.shortages(b,[usd,yuan]),{});
 assert.deepEqual(F.shortages(b,[usd,usd,yuan,auto]),{USD:990,CNY:1184});
 b.accounts[0].balance=0;b.accounts[0].fx.USD=3000;
 assert.deepEqual(F.shortages(b,[usd,usd]),{});
 b.accounts[0].balance=500000;b.accounts[0].fx.USD=0;
 assert.deepEqual(F.shortages(b,[usd]),{USD:1500});
});
test('foreign plans accept an explicit yuan estimate, without inventing missing rates',()=>{
 const b=db(),plan={amount:98000,currency:'JPY',from:'a',cnyEstimate:4750};
 assert.equal(F.cny(plan),4750);
 assert.equal(F.cny({...plan,currency:'CNY'}),98000);
 assert.deepEqual(F.charge(b,plan),{currency:'JPY',amount:98000});
 assert.deepEqual(F.charge(b,{...plan,from:'b'}),{currency:'CNY',amount:4750});
 assert.equal(F.cny({amount:990,currency:'USD',cnyEstimate:7099}),7099);
 assert.throws(()=>F.cny({amount:98000,currency:'JPY'}),/折合/);
});
