// Fetch one public price list. Neither amount, currency, issuer nor transaction is sent.
let fxTable=null,fxLoading=null,fxRequest=null,fxToken=0,inlineTimer=0,inlineSeq=0;
window.yubaiQuotes=(token,html,error)=>{
  const job=fxRequest;
  if(!job||token!==job.token)return;
  clearTimeout(job.timer);fxRequest=null;
  if(error)return job.reject(Error(error));
  try{job.resolve(X.parseBoc(html))}catch(e){job.reject(e)}
};
async function fetchPrices(){
  if(NATIVE){
    if(typeof window.Yubai?.quotes!=='function')throw Error('当前没有牌价连接，请手填金额');
    return new Promise((resolve,reject)=>{
      const token=++fxToken;
      const timer=setTimeout(()=>{window.Yubai?.cancelQuotes?.(token);window.yubaiQuotes(token,'','获取牌价超时，请重试或手填')},17000);
      fxRequest={token,timer,resolve,reject};
      try{window.Yubai.quotes(token)}catch{window.yubaiQuotes(token,'','调用牌价服务失败，请重试或手填')}
    });
  }
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000);
  let data;
  try{
    const res=await fetch('https://open.er-api.com/v6/latest/CNY',{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-cache',signal:controller.signal});
    if(!res.ok)throw Error('HTTP '+res.status);
    data=JSON.parse(await readTextLimited(res,256*1024));
  }catch(e){
    if(e?.message==='RESPONSE_TOO_LARGE')throw Error('牌价响应过大，请重试或手填');
    throw Error(controller.signal.aborted?'查询超时，请重试或手填':'无法读取每日参考价，请检查网络或手填');
  }
  finally{clearTimeout(timer)}
  return X.parseDaily(data);
}
async function getRate(currency,type,refresh=false){
  const age=fxTable?Date.now()-fxTable.fetched:-1;
  const ttl=NATIVE?60000:3600000;
  const missingCooldown=Boolean(fxTable&&!fxTable.rows?.[currency]&&age>=0&&age<60000);
  if(!fxLoading&&(refresh||age<0||age>=ttl||(!fxTable?.rows?.[currency]&&!missingCooldown))){
    fxLoading=fetchPrices().then(t=>{fxTable=t;return t}).finally(()=>{fxLoading=null});
  }
  const table=fxLoading?await fxLoading:fxTable;
  return X.select(table,currency,type);
}
const fxStamp=q=>Number.isFinite(q?.time)&&q.time>0&&q.time<4102444800000?new Date(q.time+8*3600000).toISOString().slice(0,19).replace('T',' '):'时间未知';
const fxSource=q=>q.provider==='boc'?'中国银行':'ExchangeRate-API';
const fxRate=q=>Number(q.rate).toLocaleString('zh-CN',{maximumSignificantDigits:8});
function quoteLabel(q){
  if(q.provider==='plan')return '<span>'+E(q.method)+'</span><small>请按实际账单核对人民币金额</small>';
  const day=fxStamp(q);
  return `<span>1 ${E(q.currency)} ≈ ¥${fxRate(q)}　·　${E(q.method)}</span><small>${E(fxSource(q))}　${day} 北京时间</small>`;
}
function fxDetail(r){
  const settled=r.settlement||r.currency;
  return pair('原币金额',valueLabel(r))+pair('结算币种',E(settled)+' · '+F.currencies[settled])+
    (r.quote?pair('估算项',r.quote.derived==='amount'?'人民币金额':'原币金额')+'<div class="fxDetail">'+quoteLabel(r.quote)+'</div>':'');
}
const fxCard=a=>a&&(a.id==='bank'||!F.ids.includes(a.id)||issuerOf(a)||a.skin==='atelier'||sample(a.skin)||pocketCodes(a).length);
function cardForSentence(s,currency){
  const full=s.normalize('NFKC'),suffix=full.match(F.tailPattern),tail=suffix?.[1];
  // A partial or second suffix must not fall back to the only card in the wallet.
  if(/尾号|后四位|末四位|尾数/.test(suffix?full.replace(suffix[0],''):full))return '';
  // A city can be a place of purchase. Require an unambiguous bank designation.
  const stated=Object.entries(issuers).filter(([id,[label,en,alias]])=>id!=='amex'&&(
    full.toLowerCase().includes(label.toLowerCase())||alias.endsWith('行')&&full.includes(alias)||
    en.length>=3&&/^[a-z]+$/i.test(en)&&new RegExp('(?:^|[^a-z])'+en+'(?![a-z])','i').test(full)));
  if(stated.length>1)return '';
  const accounts=db.accounts.map(a=>{
    const issuer=issuers[issuerOf(a)],design=a.skin==='atelier'?cardDesign(a):null;
    const network=design?.network==='word'?X.network(design.word):design?.network||sample(a.skin)?.[1]||X.network(a.name);
    const aka=issuer?.[2];
    return {id:a.id,name:a.name,desc:a.desc,issuer:issuer?.[0],aka:aka&&!['上海','北京','宁波'].includes(aka)?aka:'',network,fx:a.fx,card:!!fxCard(a)};
  });
  const context=historyStack.at(-1)?.form?.draft?.from||(tab==='wallet'?walletId:'');
  return X.pickAccount(s,accounts,currency,context,{issuer:stated[0]?.[1][0],tail});
}
function settlementFor(a,c,r=null){
  return F.settlement(db,a,c,r);
}
function entryCcy(){
  if(draft.type==='move'||editingQuick>=0||!isFx(draft)&&!fxCard(bank(draft.from)))return '';
  const c=draft.currency||'CNY';
  return btn('pick:entryCurrency','<span>'+c+' · '+F.currencies[c]+'</span>'+I('down',16),'entryCurrency','选择支付币种');
}
function clearCurrency(){
  inlineSeq++;clearTimeout(inlineTimer);
  for(const key of ['currency','foreign','amount','quote','settlement'])delete draft[key];
}
function priceAtKeypad(n){
  clearTimeout(inlineTimer);
  const seq=++inlineSeq;
  const span=$('#amount .fxInline'),form=draft;
  if(!span||!isFx(form))return;
  const c=form.currency;
  if(n&&form.foreign===n&&form.amount){
    span.textContent=(form.quote?.derived==='amount'?'约 ':'')+'¥'+amt(form.amount)+' · 核对双币';return;
  }
  if(!n){span.textContent='双币换算 · 也可先填人民币';return}
  if(F.wholeCurrency(c)&&n%100){span.textContent=c+' 请填整数';return}
  span.textContent='查询人民币金额…';
  inlineTimer=setTimeout(async()=>{
    if(seq!==inlineSeq||!span.isConnected||sheet!=='entry'||form!==draft)return;
    try{
      const q=await getRate(c,form.type);
      if(seq===inlineSeq&&span.isConnected&&sheet==='entry'&&draft===form)span.textContent='≈ ¥'+amt(X.convert(q,n,'foreign'))+' · 核对双币';
    }catch{if(seq===inlineSeq&&span.isConnected&&sheet==='entry'&&draft===form)span.textContent='暂未换算 · 手填或重试'}
  },215);
}
function confirmForeignEntry(n,again=false){
  const c=draft.currency;
  if(!isFx(draft)||sheet!=='entry')return;
  if(n&&F.wholeCurrency(c)&&n%100)return notify(c+' 只支持整数');
  if(!settlementFor(bank(draft.from),c,draft))return notify('请先给账户添加 '+c+' 余额或选择其他账户');
  const entry={...draft,foreign:n};
  if(!n||(n!==draft.foreign&&(!draft.amount||draft.quote?.derived==='amount'))){delete entry.amount;delete entry.quote}
  else if(n!==draft.foreign&&draft.quote?.derived==='foreign'){delete entry.quote}
  showFX(entry,'manual',again);
}
function sentenceFX(s,ai){
  let row;
  try{
    row=X.interpret(s,today,ai);
    row.from=cardForSentence(s,row.currency);
  }catch(e){return explain(e.message)}
  const via=ai===undefined?'local':'ai';
  source=via;reply='';showFX(row,via,false);
}
function showFX(entry,via,again){
  const c=entry.currency;
  const state={entry,via,again,foreign:entry.foreign?fmtMinor(entry.foreign,c):'',
    amount:entry.amount?fmtMinor(entry.amount,'CNY'):'',quote:entry.quote||null,pending:false,sequence:0,error:''};
  delete entry.quote;
  openSheet('foreignEntry',state);
  if(state.foreign&&!state.amount||!state.foreign&&state.amount)requestConversion();
}
const fxField=k=>k==='amount'?'#bookValue':'#fxForeign';
const otherFX=k=>k==='amount'?'foreign':'amount';
const readFX=(s,k)=>F.minor(s[k],k==='amount'?'CNY':s.entry.currency);
function fxStatus(s){
  const q=s.quote;
  const canRetry=Boolean(s.foreign)!==Boolean(s.amount)||q||s.error;
  const refresh=!s.pending&&canRetry?btn('fxRefresh',s.error?'重试':'刷新报价','textlink'): '';
  const status=s.pending?'正在查询'+(NATIVE?'中国银行牌价':'每日参考价')+'…':s.error?E(s.error):
    q?quoteLabel(q):s.foreign&&s.amount?'两边金额按填写值保留':'填写任意一边，另一边自动换算';
  const info=q?(q.derived==='amount'?'人民币':'原币')+'为估算值，实际扣款可直接改填。':
    s.error?'也可以把两边金额直接填好。':s.foreign&&s.amount?'核对后只记一笔，收支统计按人民币计算。':'查价只获取公开汇率表，不传账单。';
  const link=q?sourceAttribution(q):'';
  return `<div class="fxRateHead"><div>${status}</div>${refresh}</div><small>${info}${link}</small>`;
}
function refreshFXText(s){
  if(sheet!=='foreignEntry'||s!==current)return;
  $('#fxStatus').innerHTML=fxStatus(s);
  for(const k of ['amount','foreign']){
    const label=$('#fxLabel_'+k);
    if(label)label.textContent=s.quote?.derived===k?'估算':'';
  }
}
function assignDerived(s,known,q){
  const k=otherFX(known),v=readFX(s,known);
  const converted=X.convert(q,v,known);
  s[k]=fmtMinor(converted,k==='amount'?'CNY':s.entry.currency);
  s.quote={...q,derived:k};s.error='';
  $(fxField(k)).value=s[k];sizeFX($(fxField(k)));
}
async function requestConversion(force=false){
  const s=current;
  if(sheet!=='foreignEntry'||s.pending)return;
  const derived=s.quote?.derived||(s.amount&&!s.foreign?'foreign':'amount'),known=otherFX(derived);
  if(!s.quote&&s[derived])return;
  if(!readFX(s,known)){
    s.error='请先填一边有效金额';refreshFXText(s);return;
  }
  const serial=++s.sequence;
  s.pending=true;s.error='';refreshFXText(s);
  try{
    const q=await getRate(s.entry.currency,s.entry.type,force);
    if(sheet!=='foreignEntry'||s!==current||s.sequence!==serial)return;
    assignDerived(s,known,q);
  }catch(e){
    if(sheet!=='foreignEntry'||s!==current||s.sequence!==serial)return;
    s.error=e.message+(s.quote?'，仍保留上一笔估算':'');
  }finally{
    if(s.sequence===serial){s.pending=false;refreshFXText(s)}
  }
}
function editFXField(el){
  const s=current;
  if(el.id==='fxNote'){s.entry.note=el.value;return}
  if(el.id!=='fxForeign'&&el.id!=='bookValue')return;
  const k=el.id==='bookValue'?'amount':'foreign',other=otherFX(k);
  sizeFX(el);s[k]=el.value.trim();s.error='';s.pending=false;++s.sequence;clearTimeout(s.debounce);
  if(s.quote?.derived===k)s.quote=null;
  if(s.quote?.derived===other){
    if(readFX(s,k)){
      try{assignDerived(s,k,s.quote)}catch(e){s.error=e.message;s[other]='';$(fxField(other)).value='';s.quote=null}
    }else{s[other]='';$(fxField(other)).value='';s.quote=null}
  }else if(!s[other]&&readFX(s,k)){
    s.debounce=setTimeout(()=>{if(current===s&&sheet==='foreignEntry'&&!s[other])requestConversion()},360);
  }
  refreshFXText(s);
}
function chooseFXValue(id,v){
  const s=current,r=s.entry;
  if(id==='fxFrom'){
    const a=bank(v);
    if(!settlementFor(a,r.currency,r))return notify('该账户没有 '+r.currency+' 余额，请先添加或换一张卡');
    r.from=v;
  }else if(id==='fxCategory'&&F.cats[r.type].includes(v)){
    if(r.note===r.cat)r.note=v;
    r.cat=v;
  }else if(id==='date')r.date=v;
  drawSheet();
}
function foreignPanel(){
  const s=current,r=s.entry,c=r.currency,a=bank(r.from),unit=settlementFor(a,c,r),incoming=r.type==='in';
  const side=incoming?'收入':'支出',effect=incoming?'增加':'扣减';
  const account=a?brand(a.id,25)+E(a.name):'<em>请选择账户</em>';
  const ledger=!a?'请选择实际收付账户':!unit?'该账户没有 '+c+' 余额，请更换账户或先在钱包添加。':unit==='CNY'?'按人民币结算，只'+effect+'人民币余额。':'只'+effect+' '+unit+' 余额，人民币金额用于统计。';
  function amountLine(id,k,code){
    return `<label class="fxMoney"><span><b>${code}</b><span class="fxName">${F.currencies[code]}</span> <i id="fxLabel_${k}">${s.quote?.derived===k?'估算':''}</i></span>${numberInput(id,s[k],F.wholeCurrency(code)?'0':'0.00')}</label>`;
  }
  return `<div class="inside fxReview">
   <div class="fxLead">${ci(r.cat,38)}<strong>${side} · ${E(r.cat)}</strong><small>${({manual:'手动记账',ai:'AI 识别',local:'本机识别'})[s.via]}</small></div>
   <div class="fxPair">${amountLine('fxForeign','foreign',c)}${amountLine('bookValue','amount','CNY')}</div>
   <div id="fxStatus" class="fxStatus" role="status">${fxStatus(s)}</div>
   <div class="fxWho">${field(incoming?'收款账户':'付款账户',choiceField('fxFrom',r.from,account))}
   ${field('分类',choiceField('fxCategory',r.cat,E(r.cat)))}
   ${field('日期',choiceField('date',r.date,r.date===today?'今天':E(r.date)))}
   ${field('备注',input('fxNote',r.note,'添加备注','text','maxlength="60"'))}</div>
   <p class="help fxBalanceHint">${ledger}</p>${primary('postFx','确认记账')}</div>`;
}
function postForeignEntry(){
  if(sheet!=='foreignEntry')return;
  const s=current,r=s.entry;
  if(!bank(r.from))return notify('请选择实际收付账户');
  const settlement=settlementFor(bank(r.from),r.currency,r);
  if(!settlement)return notify('请核对账户和币种');
  const amount=readFX(s,'amount'),foreign=readFX(s,'foreign');
  if(!foreign)return notify(r.currency+(F.wholeCurrency(r.currency)?' 请填写正整数':' 请输入正数，最多两位小数'));
  if(!amount)return notify('请填写正数人民币金额，最多两位小数');
  const row={...r,settlement,amount,foreign};
  if(s.quote)row.quote=s.quote;
  changeRow(row,s.again);
}

function findCurrencyField(id,value=''){
  return `<label class="searchbox moneyFilter">${I('search',18)}${input(id,value,'搜索币种，如 美元、JPY','search','maxlength="26"')}</label>`;
}
function filterMoneyChoices(el){
  const config=el.id==='pocketSearch';
  const panel=el.closest(config?'.currencyOptions':'.picker');
  let count=0;
  for(const b of panel.querySelectorAll(config?'.currencyTag':'.choiceRow')){
    const code=b.dataset.a.split(':')[1],hit=X.currencyMatches(code,el.value);
    b.hidden=!hit;if(hit)count++;
  }
  panel.querySelector('.emptyMoney').hidden=count!==0;
  if(!config)panel.querySelector('.choiceList').scrollTop=0;
}
function sourceAttribution(q){
  return q.provider==='daily'?'<a href="https://www.exchangerate-api.com/" target="_blank" rel="noopener noreferrer">Rates by ExchangeRate-API</a>':'';
}
async function estimateBudget(){
  if(sheet!=='billForm')return;
  const c=$('#currency').value,amount=F.minor($('#bAmt').value,c);
  const el=$('#bEstimate'),status=$('#budgetStatus'),button=$('#estimateField button');
  if(!el||!status||!amount)return notify('请先输入有效的'+F.currencies[c]+'金额');
  const previous=el.value;
  const valid=()=>sheet==='billForm'&&el.isConnected&&el.value===previous&&$('#currency').value===c&&F.minor($('#bAmt').value,c)===amount;
  status.textContent='查询报价…';button.disabled=true;
  try{
    const q=await getRate(c,'out');
    if(!valid())return;
    el.value=fmtMinor(X.convert(q,amount,'foreign'),'CNY');
    status.innerHTML=quoteLabel(q)+sourceAttribution(q);
  }catch(e){if(valid())status.textContent=e.message}
  finally{button.disabled=false;if(el.isConnected&&status.textContent==='查询报价…')status.textContent=''}
}
function sizeFX(el){
  if(!el)return;
  el.style.fontSize='';
  const max=el.clientWidth;
  if(max&&el.scrollWidth>max)el.style.fontSize=Math.max(14,Math.floor(parseFloat(getComputedStyle(el).fontSize)*(max-4)/el.scrollWidth))+'px';
}
