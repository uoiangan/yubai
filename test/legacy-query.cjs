// A row without a note is valid in an original or restored v1 book.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const checks=[];
 for(const theme of ['dark','light']){
  const p=await page(browser,390,844,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const check=await p.evaluate(theme=>{
   act('guideDone');done();today='2027-01-01';month='2027-01';
   const row=(id,amount,fields={})=>({id,amount,date:today,type:'out',from:'wx',cat:'饮品',...fields});
   db={...F.emptyBook(),theme,budget:80000,accounts:[{id:'wx',name:'微信',balance:50000},{id:'ali',name:'支付宝',balance:10000}],
    rows:[row('missing',1000),row('espresso',2100,{note:'咖啡'}),row('water',300,{note:'水'}),
     row('ali',700,{note:'咖啡',from:'ali'}),row('food',1050,{cat:'餐饮',note:'食堂'}),
     row('dec',1800,{date:'2026-12-31',note:'咖啡'}),row('march',900,{date:'2026-03-01',note:'咖啡'}),
     row('income',8600,{type:'in',cat:'工资'})]};
   validateBook(db);render(false);done();act('assistant');done();
   const before=JSON.stringify(db),stored=localStorage.getItem('yubai-ledger-v1');
   const ask=text=>{
    const input=$('#sentence');input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));
    act('localParse');done();return $('#reply').textContent;
   };
   const answers=['本月咖啡花了多少？','微信咖啡花了多少','上个月咖啡花了多少钱','本月饮品支出多少','本月收入多少','本月食堂花了多少','本月地铁花了多少'].map(ask);
   db.hidden=true;const hidden=ask('本月咖啡花了多少');db.hidden=false;
   return {theme,answers,hidden,sheet,unchanged:before===JSON.stringify(db)&&stored===localStorage.getItem('yubai-ledger-v1')};
  },theme);
  assert.deepEqual(p.errors,[]);checks.push(check);await p.close();
 }
 save('legacy-query-'+(process.argv[2]||'current'),checks);
 for(const {answers,hidden,sheet,unchanged} of checks){
  const expected=[/1月 咖啡支出共 ¥28\.00，2 笔/,/微信 咖啡支出共 ¥21\.00，1 笔/,/2026年12月 咖啡支出共 ¥18\.00，1 笔/,/饮品支出共 ¥41\.00，4 笔/,/收入共 ¥86\.00，1 笔/,/食堂支出共 ¥10\.50，1 笔/,/地铁支出共 ¥0\.00，0 笔/];
  for(const [i,re] of expected.entries())assert.match(answers[i],re);
  assert.match(hidden,/••••，2 笔/);assert.doesNotMatch(hidden,/28/);
  assert.equal(sheet,'assistant');assert.equal(unchanged,true);
 }
 console.log('PASS 16 read-only questions, missing v1 note, two themes, year boundary, accounts, hidden amounts.');
}).catch(err);
