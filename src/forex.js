// All internal amounts are integer hundredths. Monetary values in different currencies never add together.
const fmtMinor=(n,c)=>String((n/100).toFixed(F.wholeCurrency(c)?0:2));
const localAmount=(n,c)=>db.hidden?'••••':(n<0?'−':'')+amt(n,F.wholeCurrency(c)?0:2);
const pocketCodes=a=>Object.keys(a?.fx||{});
const isFx=r=>r.currency&&r.currency!=='CNY';
const valueLabel=r=>isFx(r)?(r.quote?.derived==='foreign'&&!db.hidden?'≈ ':'')+r.currency+' '+localAmount(r.foreign,r.currency):money(r.amount);
// Native maxlength silently turns a pasted invalid amount into a valid
// prefix. Pass the entire text to the currency-aware validator.
const numberInput=(id,v,ph='0.00',signed=false)=>input(id,v,ph,'text',`inputmode="${signed?'text':'decimal'}"`);
let accountPurses=null,tradeForm=null;
function preparePurses(a){
  const funds=a?cachedPockets()[a.id]:{};
  const codes=pocketCodes(a);
  const cnyLive=a?funds.CNY:0;
  const values=Object.fromEntries(codes.map(c=>[c,fmtMinor(funds[c],c)]));
  accountPurses={enabled:codes.length>0,selected:codes.length?codes:['USD'],values,
    initialValues:{...values},liveFunds:{...funds},cnyLive,cnyInit:(cnyLive/100).toFixed(2)};
}
function oldPocketActive(a,c){
  if(!a||!Object.hasOwn(a.fx||{},c))return false;
  return cachedPockets()[a.id][c]!==0||db.rows.some(r=>r.from===a.id&&r.currency===c&&r.settlement!=='CNY');
}
function balanceFields(){
  const f=accountPurses;
  return f.selected.map(c=>field(c+' · '+F.currencies[c],numberInput('bal_'+c,f.values[c]??'',F.wholeCurrency(c)?'0':'0.00',true))).join('');
}
function pocketToggle(code,selected){
  return I(selected?'check':'plus',14)+'<span>'+code+'<small>'+E(F.currencies[code])+'</small></span>';
}
function currencySection(){
  const f=accountPurses;
  if(!f.enabled)return `<div class="settledRows">${pair('扣款余额','CNY · 人民币')}${pair('外币流水','原币金额与人民币实扣')}</div>
    <p class="subnote">按人民币实扣记账，流水保留原币金额。</p>`;
  const options=Object.entries(F.currencies).slice(1).map(([c,label])=>{
    const selected=f.selected.includes(c);
    return btn('togglePocket:'+c,pocketToggle(c,selected),'currencyTag '+(selected?'on':''),label+(selected?'，已选择':'，未选择'));
  }).join('');
  return `<details class="currencyOptions" ${f.open?'open':''}><summary>${I('plus',17)} 选择币种 <small>已选 ${f.selected.length} 种</small>${I('down',18)}</summary>
  ${findCurrencyField('pocketSearch',f.query)}<div>${options}</div><p class="emptyMoney" hidden>没有匹配的币种</p></details>
  <div class="purseFields">${balanceFields()}</div>
  <p class="subnote">消费扣对应外币余额，折合人民币用于统计。</p>`;
}
function purseForm(){
  const f=accountPurses;
  if(sheet==='adjust')return f.enabled?`<div class="purseFields">${balanceFields()}</div>`:'';
  return `<div class="settleTitle">外币结算</div>${segment('settle',[['cny','人民币结算'],['fx','需要购汇']],f.enabled?'fx':'cny')}
    <div class="settleBody">${currencySection()}</div>`;
}
function toggleCurrencies(details){
  const list=details.closest('.formScroll'),y=list.scrollTop;
  details.open=!details.open;
  restorePanelScroll(list,y);
  const part=details.open?details.querySelector('div'):$('#purseSetup .purseFields');
  animate(part,[{opacity:.35,transform:'translateY(-5px)'},{opacity:1,transform:'none'}],435,settle);
}
function updatePurseForm(mode,code){
  const f=accountPurses,a=bank(current),form=$('#purseSetup'),body=form.querySelector('.settleBody');
  const scroller=form.closest('.formScroll'),y=scroller.scrollTop;
  for(const cur of f.selected){const el=$('#bal_'+cur);if(el)f.values[cur]=el.value}
  const choices=form.querySelector('.currencyOptions');
  if(choices){f.open=choices.open;f.query=$('#pocketSearch').value}
  if(mode==='settle'){
    if(f.enabled===(code==='fx'))return;
    if(code==='cny'&&pocketCodes(a).some(c=>oldPocketActive(a,c)))return notify('仍有外币余额或关联流水，不能关闭多币种');
    f.enabled=code==='fx';
    const seg=form.querySelector('.segment');
    selectSegment(seg,'settle:'+code);
    body.innerHTML=currencySection();
    if($('#pocketSearch'))filterMoneyChoices($('#pocketSearch'));
    for(const anim of body.getAnimations())anim.cancel();
    animate(body,[{opacity:.27,transform:'translateX('+(f.enabled?9:-9)+'px)'},{opacity:1,transform:'none'}],440,settle);
  }else{
    if(!choices||!Object.hasOwn(F.currencies,code)||code==='CNY')return;
    const has=f.selected.includes(code);
    if(has&&oldPocketActive(a,code))return notify('这个币种仍有余额或关联流水，不能移除');
    if(has&&f.selected.length===1)return notify('请先添加另一币种，或改为人民币结算');
    f.selected=has?f.selected.filter(c=>c!==code):[...f.selected,code];
    // Keep the existing grid, its scroll offset, focus and search query when a chip changes.
    const target=choices.querySelector('[data-a="togglePocket:'+code+'"]');
    target.innerHTML=pocketToggle(code,!has);
    target.classList.toggle('on',!has);
    target.setAttribute('aria-label',F.currencies[code]+(!has?'，已选择':'，未选择'));
    choices.querySelector('summary small').textContent='已选 '+f.selected.length+' 种';
    form.querySelector('.purseFields').innerHTML=balanceFields();
    animate(target,[{transform:'scale(.96)'},{transform:'scale(1)'}],385,spring);
  }
  restorePanelScroll(scroller,y);
  haptic('select');
}
function readPurses(a){
  const f=accountPurses,all=a?cachedPockets()[a.id]:{},updated={};
  if(f.enabled){
    for(const c of f.selected){
      const raw=$('#bal_'+c).value.trim();
      const existed=!!a&&Object.hasOwn(a.fx||{},c);
      if(existed&&raw===''){notify(c+' 余额不能为空，如需清零请填写 0');return null}
      if(existed&&raw===f.initialValues?.[c]){
        updated[c]=a.fx[c];
        continue;
      }
      const v=F.minor(raw||'0',c,true);
      if(v==null){notify(c+(F.wholeCurrency(c)?' 余额应为整数':' 余额最多两位小数'));return null}
      if(existed&&(all[c]||0)!==(f.liveFunds?.[c]||0)){
        preparePurses(a);drawSheet();
        notify(c+' 余额已变化，请核对最新余额后再保存','','',4500);
        return null;
      }
      const nextBal=(a?.fx?.[c]||0)+v-(all[c]||0);
      if(!Number.isSafeInteger(nextBal)||Math.abs(nextBal)>MAX_BAL_CENTS){notify(c+' 余额超出可记录的范围');return null}
      updated[c]=nextBal;
    }
  }
  if(pocketCodes(a).some(c=>!Object.hasOwn(updated,c)&&oldPocketActive(a,c))){notify('仍有外币余额或关联流水，请保留对应币种');return null}
  if(a){
    const candidateAccounts=db.accounts.map(x=>{
      if(x.id!==a.id)return x;
      const copy={...x};
      if(Object.keys(updated).length)copy.fx=updated;else delete copy.fx;
      return copy;
    });
    const candidateDb={...db,accounts:candidateAccounts};
    const conflict=db.bills.find(b=>!b.paused&&b.from===a.id&&b.currency!=='CNY'&&!F.settlement(candidateDb,a.id,b.currency));
    if(conflict){
      notify('账户仍有未暂停的 '+conflict.currency+' 周期计划（'+conflict.name+'），请先修改或暂停该计划','','',5000);
      return null;
    }
  }
  return updated;
}
function shortageLabel(gap){
  const entries=Object.entries(gap);
  if(!entries.length)return '';
  if(db.hidden)return '••••';
  return entries.map(([c,v])=>c==='CNY'?money(v):c+' '+localAmount(v,c)).join('　');
}
function purseSummary(a){
  const accounts=a?[a]:db.accounts;
  const codes=[...new Set(accounts.flatMap(pocketCodes))];
  if(!codes.length)return '';
  const funds=cachedPockets();
  return `<div class="purseRail" aria-label="外币余额">${codes.map(c=>{
    const v=sum(accounts,x=>funds[x.id][c]||0);
    const html=`<span>${c}</span><b>${localAmount(v,c)}</b>`;
    return a?btn('trade:'+c,html+I('next',15),'purseChip',F.currencies[c]+'余额，记录购汇或结汇'):'<span class="purseChip">'+html+'</span>';
  }).join('')}</div>`;
}
function purseTools(a){
  if(!pocketCodes(a).length)return '';
  const funds=cachedPockets()[a.id];
  return `<div class="purseTools">${heading('外币余额','trade:'+pocketCodes(a)[0],'记录购汇')}
  ${pocketCodes(a).map(c=>btn('trade:'+c,`<b>${c}</b><span>${F.currencies[c]}</span><strong>${localAmount(funds[c],c)}</strong>${I('next',16)}`,'purseRow')).join('')}</div>`;
}
function beginTrade(code,row){
  const acc=bank(row?.from||walletId);
  if(!pocketCodes(acc).includes(code))return notify('先在账户编辑中设置外币余额');
  tradeForm={id:row?.id,time:row?.time,from:acc.id,currency:code,direction:row?.direction||'buy',date:row?.date||today,
    cny:row?fmtMinor(row.amount,'CNY'):'',foreign:row?fmtMinor(row.foreign,code):'',note:row?.note||''};
  openSheet('trade');
}
function syncTrade(){
  for(const [key,id] of [['cny','tradeYuan'],['foreign','tradeForeign'],['note','tradeNote']]){
    const el=$('#'+id);if(el)tradeForm[key]=el.value;
  }
}
function tradePanel(){
  const t=tradeForm,c=t.currency,buy=t.direction==='buy',a=bank(t.from),funds=cachedPockets()[t.from];
  const yuan=field((buy?'付出':'收到')+' CNY',numberInput('tradeYuan',t.cny)),foreign=field((buy?'收到':'付出')+' '+c,numberInput('tradeForeign',t.foreign,F.wholeCurrency(c)?'0':'0.00'));
  return `<div class="inside tradePanel">${segment('tradeDir',[['buy','人民币购汇'],['sell','外币结汇']],t.direction)}
    <div class="card compact">${pair('账户',brand(a.id,24)+E(a.name))}
    ${field('外币',choiceField('tradeCurrency',c,c+' · '+F.currencies[c]))}
    ${yuan+foreign}
    ${field('日期',choiceField('date',t.date,t.date===today?'今天':t.date))}
    ${field('备注',input('tradeNote',t.note,'选填','text','maxlength="40"'))}</div>
    <div class="tradeRate" aria-live="polite">${exchangePreview()}</div>
    <p class="help">当前余额　${money(funds.CNY)}　·　${c} ${localAmount(funds[c],c)}<br>只登记已完成的换汇，不连接银行，也不计入收支。</p>
    ${primary('saveTrade',t.id?'保存修改':buy?'记录购汇':'记录结汇')}</div>`;
}
function exchangePreview(){
  const t=tradeForm,rmb=F.minor(t.cny,'CNY'),fx=F.minor(t.foreign,t.currency);
  if(!fx||!rmb)return '按银行回单填写两边的实际金额';
  if(db.hidden)return '已隐藏折算金额';
  const funds={...cachedPockets()[t.from]},previous=db.rows.find(r=>r.id===t.id);
  if(previous){
    const s=previous.direction==='buy'?1:-1;
    funds.CNY+=s*previous.amount;
    funds[previous.currency]-=s*previous.foreign;
  }
  const sign=t.direction==='buy'?1:-1;
  return `1 ${t.currency} ≈ ${(rmb/fx).toLocaleString('zh-CN',{maximumSignificantDigits:7})} CNY<br>记录后　${money(funds.CNY-sign*rmb)}　·　${t.currency} ${localAmount(funds[t.currency]+sign*fx,t.currency)}`;
}
function saveTrade(){
  syncTrade();
  const t=tradeForm,amount=F.minor(t.cny,'CNY'),foreign=F.minor(t.foreign,t.currency),cat=t.direction==='buy'?'购汇':'结汇';
  const r={type:'exchange',from:t.from,cat,note:t.note.trim(),currency:t.currency,foreign,amount,date:t.date,direction:t.direction,id:t.id,time:t.time};
  if(!F.foreignValid(db,r))return notify('请填写两边的正数金额'+(F.wholeCurrency(t.currency)?'，'+t.currency+' 应为整数':'，最多两位小数'));
  return changeRow(r);
}
function tradeReceipt(r){
  const buy=r.direction==='buy',currency=r.currency;
  return `<div class="inside"><div class="receipt">${ci(r.cat,50)}<h2>${E(r.cat)} · ${E(currency)}</h2>
  ${pair('账户',E(bank(r.from).name))}${pair('付出',buy?money(r.amount):valueLabel(r))}${pair('收到',buy?valueLabel(r):money(r.amount))}
  ${pair('日期',r.date)}${r.note?pair('备注',E(r.note)):''}</div><p class="help">换汇只改变账户余额，未计入收入或支出。</p>
  ${primary('editRow','编辑换汇')+recordActions(r)}</div>`;
}
