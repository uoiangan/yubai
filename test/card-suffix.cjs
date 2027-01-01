// The FX screen must require a real account choice if issuer, network or digits disagree.
const {run,page,assert,err}=require('./lab6.cjs');
run(async browser=>{
 const checks=[];
 for(const theme of ['light','dark']){
  const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html',reduce:true});
  const leaks=[];
  await p.route(/^https?:/,r=>{leaks.push(r.request().url());return r.abort()});
  await p.waitForSelector('.guide');
  const cases=await p.evaluate(async theme=>{
   act('guideDone');done();
   const make=(id,name,issuer,last)=>({id,name,balance:500000,desc:'储蓄卡 · '+last,skin:'atelier',design:starterDesign(issuer,'visa')});
   const primary=make('bank','旅行卡','cmb','4832'),second=make('other','咖啡卡','icbc','7551');
   const fixtures={one:[primary],pair:[primary,second],tied:[primary,{...second,desc:primary.desc}],
    wide:[{...primary,desc:'储蓄卡 · ４８３２'},second],extra:[primary,{...second,name:'旅行卡'}]};
   api={id:'deepseek',host:'example.invalid',label:'测试',format:'chat',url:'https://example.invalid',model:'offline',secret:'stub'};
   let sent=0,quotes=0;
   const answer=()=>{
    sent++;
    const row={type:'out',date:today,currency:'USD',amount:145.32,foreign:20,cat:'饮品',note:'咖啡'};
    return JSON.stringify({choices:[{message:{content:JSON.stringify(row)}}]});
   };
   window.Yubai.request=token=>yubaiResult(token,answer(),'');
   window.Yubai.quotes=()=>{quotes++};
   window.fetch=async url=>{
    if(url!=='https://example.invalid'){quotes++;return new Response('',{status:404})}
    return new Response(answer(),{status:200});
   };
   const out=[];
   for(const [group,prefix,expected,wallet=''] of [
    ['one','招商银行尾号 9999 的Visa',''],['one','Visa 后四位 是 7551',''],
    ['one','Visa 尾号为 ４８３２','bank'],['one','Visa 尾号4832 尾号7551',''],
    ['one','Visa 尾号7551',''],['one','Visa','bank'],
    ['pair','Visa 尾号 7551','other'],['pair','Visa 末四位 是 4832','bank'],
    ['pair','招商银行尾号 7551 的Visa',''],['pair','工行尾数为 4832 的Visa',''],
    ['pair','Visa尾号7551','other'],['pair','Visa尾号4832','bank'],
    ['tied','Visa 尾号4832',''],['tied','招行 Visa 尾号4832','bank'],
    ['pair','旅行卡尾号7551 Visa',''],['pair','咖啡卡尾号4832 Visa',''],
    ['pair','工行旅行卡 Visa',''],['pair','招行咖啡卡 Visa',''],
    ['pair','Visa 万事达尾号4832',''],['one','招行和工行 Visa',''],
    ['wide','Visa 尾号4832','bank'],['extra','旅行卡尾号7551 Visa','other'],
    ['tied','Visa 尾号4832','','bank'],['pair','Visa','','other'],
    ['pair','Visa 尾号4832','bank','other'],['pair','咖啡卡 Visa','other','bank'],
    ['pair','旅行卡 Visa','bank'],['pair','工行咖啡卡 Visa','other']
   ]){
    dismiss();done();
    if(!saveBook({...F.emptyBook(),accounts:fixtures[group],theme}))throw Error('fixture');
    tab=wallet?'wallet':'home';walletId=wallet;
    render(false);done();
    const before=localStorage.getItem(key);
    for(const ai of [false,true]){
     dismiss();done();
     const raw=prefix+'买咖啡 20 美元，人民币实扣 145.32 元';
     yubaiShare(raw);done();
     const prior=sent;
     if(ai)await parseRemote();else act('localParse');
     done();
     const entry=current?.entry;
     const actual=sheet==='foreignEntry'?entry.from:null;
     const pair=sheet==='foreignEntry'&&$('#fxForeign').value==='20.00'&&$('#bookValue').value==='145.32';
     const prompt=sheet==='foreignEntry'&&$('#layer').textContent.includes('请选择实际收付账户');
     if(actual===''&&!expected){act('postFx');done()}
     out.push({theme,ai,group,wallet,prefix,expected,actual,sheet,prompt,quotes,message:sheet==='assistant'?reply:'',
      ok:pair&&actual===expected&&prompt===!expected&&before===localStorage.getItem(key)&&!db.rows.length&&
         sheet==='foreignEntry'&&sent-prior===Number(ai)&&!quotes});
    }
   }
   return out;
  },theme);
  checks.push(...cases);
  assert.deepEqual(leaks,[]);assert.deepEqual(p.errors,[]);await p.close();
 }
 const bad=checks.filter(x=>!x.ok);
 console.log(checks.length,'offline FX suffix cases',bad.length,'failed');
 for(const row of bad.filter(x=>!x.ai&&x.theme==='light'))console.log(JSON.stringify(row));
 assert.equal(bad.length,0);
}).catch(err);
