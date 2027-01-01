// The local draft and both manual routes must agree on units and direction.
const {run,page,assert,err}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,360,800,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const cases=await p.evaluate(()=>{
  const action=(...names)=>{for(const name of names){act(name);done()}};
  action('guideDone');
  const cases=[];
  const samples=[
   ['微信早餐5毛',50],['公交5角',50],['停车50分',50],['钱包购物5分钱',5],
   ['地铁1元五',150],['公交1元5角',150],['午饭12元3角6分',1236],
   ['微信工资1.5万元',1500000,'in'],['微信到账3万元',3000000,'in'],
   ['微信零钱到账2千元',200000,'in'],['微信收入30角',300,'in'],
   ['水果10元买2份',1000],['昨天微信午餐18.50元',1850],
   ['微信转到支付宝20元',2000,'move','wx','ali'],['微信从支付宝转入 21 元',2100,'move','ali','wx'],
   ['支付宝转到微信1元5角',150,'move','ali','wx']
  ];
  for(const theme of ['dark','light'])for(const route of ['manualHere','manualCarry']){
   for(const [text,n,type='out',from='wx',to] of samples){
    dismiss();done();go('home');done();
    const accounts=[{id:'wx',name:'微信',balance:60000},{id:'ali',name:'支付宝',balance:70000}];
    if(!saveBook({...F.emptyBook(),theme,accounts},true))throw Error('seed');
    render(false);done();
    yubaiShare(text);done();
    action('localParse');
    if(sheet!=='draft'||current.type!==type||current.amount!==n||current.from!==from||current.to!==to)
      throw Error('Expected local fixture '+text+' '+sheet+' '+JSON.stringify(current));
    const date=current.date,cat=current.cat;
    action('back',route);
    if(sheet!=='entry')throw Error('Manual route failed');
    const amount=F.calc(expr),direction=draft.type;
    const matches=amount===n&&direction===type&&draft.cat===cat&&draft.from===from&&(!to||draft.to===to)&&draft.date===date&&db.rows.length===0;
    action('num:完成');
    const saved=JSON.parse(localStorage.getItem(key)),row=saved.rows[0];
    const expected={wx:60000,ali:70000};
    expected[from]+=type==='in'?n:-n;if(to)expected[to]+=n;
    const bal=F.balances(saved);
    const ok=matches&&saved.rows.length===1&&row.amount===n&&row.from===from&&row.type===type&&row.to===to
     &&row.date===date&&row.cat===cat&&bal.wx===expected.wx&&bal.ali===expected.ali;
    cases.push({theme,route,text,type,direction,amount,n,ok});
   }
  }
  for(const theme of ['dark','light'])for(const route of ['manualHere','manualCarry']){
   for(const [text,from] of [['公交5角','ali'],['微信公交5角','wx']]){
    dismiss();done();
    const accounts=[{id:'wx',name:'微信',balance:60000},{id:'ali',name:'支付宝',balance:70000}];
    if(!saveBook({...F.emptyBook(),theme,accounts},true))throw Error('wallet seed');
    walletId='ali';go('wallet');done();
    if(walletId!=='ali')throw Error('wallet was not selected');
    yubaiShare(text);done();action(route);
    const ok=sheet==='entry'&&F.calc(expr)===50&&draft.from===from&&db.rows.length===0;
    cases.push({theme,route,text,from,actual:draft.from,walletId,ok});
   }
  }
  return cases;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const bad=cases.filter(r=>!r.ok);
 console.log(cases.length,'manual entries,',bad.length,'failures',bad.filter(r=>r.type==='move').length,'transfer failures',bad.slice(0,2));
 assert.equal(bad.length,0,'Manual entry changed a recognized amount or direction');
}).catch(err);
