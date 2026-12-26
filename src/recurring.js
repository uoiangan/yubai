// Recurring expenses are ordinary ledger rows. Commit them and the plan
// cursor in one write, before the UI exposes a changed balance.
function writeRecurring(next){
  if(loadError){notify(loadError,'','',6000);return false}
  if(!saveBook(next,true)){
    const detail=lastSaveIssue?.message||'请检查存储空间或刷新后重试。';
    notify('周期账单保存失败：'+detail,'','',6000);
    return false;
  }
  slot=0;atDate=deckAnchor='';deckCache=null;
  return true;
}
function dueMessage(batch){
  return [batch.added?'自动记账 '+batch.added+' 笔':'',batch.matched?'已匹配 '+batch.matched+' 笔原有流水':''].filter(Boolean).join(' · ');
}
function currentBill(id){
  const plan=db.bills.find(b=>b.id===id);
  if(!plan)return null;
  return plan.paused?{...plan,date:plan.start}:(F.upcoming({bills:[plan],rows:db.rows},today,1)[0]||{...plan,date:plan.start});
}
function collectBills(){
  if(loadError||!db.bills.some(b=>b.auto&&!b.paused))return false;
  let batch;
  try{batch=F.postDue(db,today)}
  catch(e){notify('周期账单未能入账：'+e.message,'','',6500);return false}
  if(batch.book===db||!writeRecurring(batch.book))return false;
  undo=null;
  if(sheet==='bill'){
    const updated=currentBill(current.id);
    if(updated)current=updated;else back();
  }
  if(!picker&&['bills','bill','accountRows','cat','reportRows'].includes(sheet))drawSheet();
  if(!picker&&sheet==='search'&&pending?.task!=='search')refreshSearch(false);
  const message=dueMessage(batch);
  if(message)notify(message,'','',6500);
  return true;
}
function changePlans(bills,label,inline=false,nextRows=null){
  const old=db;
  let batch;
  try{batch=F.postDue({...db,bills,...(nextRows?{rows:nextRows}:{})},today)}
  catch(e){notify('未保存计划：'+e.message);return}
  if(!writeRecurring(batch.book))return;
  const revert=()=>({...db,bills:old.bills,rows:old.rows});
  const message=dueMessage(batch);
  if(inline){
    // Keep the current sheet and preserve the lens' rendered position.
    current=currentBill(current.id);
    render();
    if(current){drawSheet();haptic(current.auto?'switchOn':'switchOff')}else back();
    if(message){
      undo=revert;
      notify(message,'undo','撤销',4800);
    }else undo=null;
    return;
  }
  commit(message||label,revert,true);
}
function setBillMode(value){
  if(!['auto','manual'].includes(value))return;
  const auto=value==='auto';
  if(sheet==='billForm'){
    if(!!billForm.auto===auto)return;
    billForm.auto=auto;
    selectSegment($('#layer [data-segment=billMode]'),'billMode:'+value);
    $('#layer .billingHint').textContent=billingHint(billForm);
    haptic(auto?'switchOn':'switchOff');
  }else if(sheet==='bill'&&!!current.auto!==auto){
    if(auto&&!F.settlement(db,current.from,current.currency))return notify('该账户未开通 '+current.currency+' 余额，无法开启自动记账','','',5000);
    const bills=db.bills.map(b=>{
      if(b.id!==current.id)return b;
      const next={...b,auto};
      if(auto)next.autoFrom=today;else delete next.autoFrom;
      return next;
    });
    changePlans(bills,'',true);
  }
}
function billingHint(b){
  if(b.paused)return '已暂停。恢复后从恢复当天开始，不补暂停期间的账。';
  if(b.auto&&b.currency!=='CNY')return '按原扣款日补记。人民币金额为估算，可在流水中修改。';
  return b.auto?'从开启当天起生效。当天没打开，下次按原扣款日补记。':'实际扣款后，点「确认已扣」核对金额，再保存支出。';
}
function billingChoice(b){
  return `<div class="billingMode"><div class="field"><span>记账方式</span>${segment('billMode',[['manual','手动'],['auto','自动记账']],b.auto?'auto':'manual')}</div>
    <p class="billingHint">${billingHint(b)}</p></div>`;
}
function recentBillRow(b){
  const row=cachedBillIndex().latest.get(b.id);
  return row?btn('row:'+row.id,'<span>最近入账</span><b>'+md(row.date)+' · '+valueLabel(row)+I('next',15)+'</b>','pair billHistory'):pair('最近入账','暂无');
}
