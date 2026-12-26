let picker=null,accountSkin='',accountPhoto='',photoToken=0,photoContext=null,staleNativePhoto=false,pickerOpener=null,pickerOpenerId='',pickerComposing=false;
const pickerSearchSel='#bankSearch,#serviceSearch,#currencySearch,#pocketSearch';
function capturePickerOpener(){
  const el=document.activeElement;
  if(el instanceof HTMLElement&&el!==document.body&&el!==document.documentElement&&!el.matches('input,textarea,select')){
    pickerOpener=el;pickerOpenerId=el.id||'';
  }else{pickerOpener=null;pickerOpenerId=''}
}
const choiceLabels={fxFrom:'收付账户',fxCategory:'分类',service:'订阅图标',entryCurrency:'支付币种',tradeCurrency:'换汇币种',from:'支付方式',to:'转入账户',bFrom:'扣款账户',date:'记账日期',start:'起扣日期',period:'扣款周期',currency:'币种',skin:'选择卡面'};
function choiceField(id,value,text){
  return `<button type="button" id="${id}" class="choiceField" data-a="pick:${id}" value="${E(value)}" aria-haspopup="dialog"><span>${text}</span>${I('next',18)}</button>`;
}
function coverField(){
  const face=skinOf({id:current,skin:accountSkin,photo:accountPhoto,design:accountDesign});
  const tile=face.design?designThumb(face.design,true):`<span class="coverThumb ${face.cls}" style="${face.css}"></span>`;
  return choiceField('skin',face.id,tile+'<span class="selectedName">'+E(face.name)+'</span>');
}
function quickCover(){
  const a=bank(walletId);if(!a||picker||sheet)return;
  capturePickerOpener();
  current=a.id;setupCover(a);
  picker={id:'skin',value:accountSkin,quick:true};
  setDashboardInert(true);
  hideToast();
  drawPicker(true);haptic();
}
function applySkin(acc,skin,list=db.accounts){
  const saved={...acc};acc.skin=skin;
  if(skin==='atelier')acc.design={...accountDesign};else delete acc.design;
  if(skin==='photo'||skin==='atelier'&&accountDesign?.tone==='photo')acc.photo=accountPhoto;else delete acc.photo;
  if(acc.photo&&JSON.stringify({...db,accounts:list}).length>3800000){
    delete acc.photo;delete acc.design;Object.assign(acc,saved);
    notify('本机卡面空间已满，请换用内置样式');return false;
  }
  return true;
}
function pickField(id){
  if(picker||!Object.hasOwn(choiceLabels,id))return;
  if(sheet==='trade')syncTrade();
  capturePickerOpener();
  const value=id==='entryCurrency'?draft.currency||'CNY':sheet==='entry'?draft[id]:$('#'+id).value;
  picker={id,value,month:id==='date'||id==='start'?value.slice(0,7):'',years:false};
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  $('#layer').inert=true;
  hideToast();
  drawPicker(true);haptic('select');
}
function closePicker(instant=false){
  if(!picker)return;
  const wasQuick=!!picker.quick;
  if(photoContext?.native)staleNativePhoto=true;
  photoContext=null;pickerComposing=false;
  if(picker.id==='skin'&&!picker.applied)accountPhoto=picker.originalPhoto;
  if(wasQuick){accountDesign=null;current=null;setDashboardInert(false);accountPhoto=''}
  picker=null;$('#layer').inert=false;
  exitLayer($('#pickerLayer'),instant);
  if(wasQuick&&typeof flushWalletLayoutIfDirty==='function')flushWalletLayoutIfDirty();
  const backEl=pickerOpener?.isConnected?pickerOpener:(pickerOpenerId?$('#'+pickerOpenerId):null);
  pickerOpener=null;pickerOpenerId='';
  if(backEl&&backEl.isConnected&&!backEl.closest('[inert]'))backEl.focus({preventScroll:true});
  if(!sheet&&!picker&&typeof flushPendingDiskSync==='function')flushPendingDiskSync();
}
function drawPicker(open=false){
  const {id,value}=picker;
  const title=id==='from'&&draft.type==='move'?'转出账户':id==='from'&&draft.type==='in'?'收款账户':choiceLabels[id];
  let content='';
  if(picker.month)content=datePicker();
  else if(id==='skin')content=skinPicker();
  else if(id==='service')content=serviceLibrary();
  else{
    let options;
    if(id==='entryCurrency'||id==='tradeCurrency'){
      const a=bank(sheet==='trade'?tradeForm.from:draft.from),funds=(typeof cachedPockets==='function'?cachedPockets():F.pockets(db))[a.id];
      const opts=id==='entryCurrency'?['CNY',...new Set(pocketCodes(a).length?[...pocketCodes(a),...(isFx(draft)?[draft.currency]:[])]:Object.keys(F.currencies).slice(1))]:pocketCodes(a);
      options=opts.map(c=>[c,F.currencies[c],'<b>'+c+'</b>',funds[c]===undefined?'人民币结算':localAmount(funds[c],c)]);
    }else if(id==='fxCategory')options=F.cats[current.entry.type].map(c=>[c,c,ci(c,32)]);
    else if(id==='fxFrom'){
      const {entry:r}=current,funds=typeof cachedPockets==='function'?cachedPockets():F.pockets(db);
      options=db.accounts.map(a=>{
        const code=settlementFor(a,r.currency,r);
        return [a.id,a.name,brand(a.id,37),code?E(code)+' '+localAmount(funds[a.id][code],code):'未开 '+r.currency];
      });
    }else if(id==='period')options=[1,3,12].map(n=>[String(n),period(n),I('calendar',24)]);
    else if(id==='currency')options=Object.entries(F.currencies).map(([n,name])=>[n,name,`<b>${sym[n]}</b>`,n]);
    else {
      const balances=typeof cachedBalances==='function'?cachedBalances():F.balances(db);
      options=db.accounts.map(a=>[a.id,a.name,brand(a.id,37),money(balances[a.id])]);
    }
    content=`<div class="choiceList">${options.map(([v,label,icon,amount])=>btn('chooseValue:'+v,
      `<span>${icon}</span><strong>${E(label)}</strong><small>${amount||''}</small>${v===value?I('check',23,2.2):'<i></i>'}`,
      'choiceRow '+(value===v?'picked':''))).join('')}</div>`;
    if(['entryCurrency','currency','tradeCurrency'].includes(id)&&options.length>8){
      content=findCurrencyField('currencySearch')+content+'<p class="emptyMoney" hidden>没有匹配的币种</p>';
    }
    if(sheet==='entry'&&draft.type==='move'&&id==='from')content=btn('externalIn',I('wallet',20)+'他人转入 · 只记收款账户'+I('next',18),'externalIn fromOutside')+content;
    if(sheet==='entry'&&draft.type==='move')content+='<p class="help">选中对方账户会自动交换转出和转入。</p>';
  }
  const head=`<div class="pickerHead">${insideSkin()?iconBtn('returnPick','back','返回上一级','bare'):'<span></span>'}<h2>${id==='skin'&&picker.page==='issuer'?'选择发卡行':id==='skin'&&picker.page==='legacy'?'经典插画':title}</h2>${iconBtn('cancelPick','close','关闭','bare')}</div>`;
  const existing=$('#pickerLayer .picker');
  if(!open&&existing?.classList.contains('pick-'+id)){
    // A tap during the slide updates the contents while the very same surface keeps moving.
    const poses=captureSegments(existing),left=existing.querySelector('.filterRail')?.scrollLeft,y=existing.scrollTop;
    existing.innerHTML=head+content;
    existing.scrollTop=y;
    restoreSegments(existing,poses);
    const filters=existing.querySelector('.filterRail');
    if(filters&&left)filters.scrollLeft=left;
  }else{
    $('#pickerLayer').innerHTML=`<div class="scrim" data-a="returnPick"></div><div class="picker slide pick-${id}" role="dialog" aria-modal="true" aria-label="${E(title)}" tabindex="-1">${head}${content}</div>`;
    continueVeil($('#pickerLayer'));
    const surface=$('#pickerLayer .picker');
    surface.dataset.screen='pick:'+id;
    handoffDrawer($('#pickerLayer'),surface,surface.dataset.screen);
    if(open)$('#pickerLayer .picker')?.focus({preventScroll:true});
  }
  styleFilters($('#pickerLayer'));
}
function revealDateGrid(){
  animate($('.yearGrid')||$('.dateGrid'),[{opacity:.15,transform:'translateY('+(picker.years?6:-6)+'px) scale(.98)'},{opacity:1,transform:'none'}],440,settle);
}
function datePicker(){
  const {month:m,value,id,years}=picker,first=m+'-01',lead=(F.dt(first).getDay()+6)%7;
  const year=Number(m.slice(0,4)),max=id==='date'?today:'2100-12-31';
  const quick=id==='date'?[[0,'今天'],[-1,'昨天'],[-2,'前天']]:[[0,'今天'],[1,'明天'],[7,'一周后']];
  let body='';
  if(years){
    const start=Math.max(1900,Math.min(Number(max.slice(0,4))-19,year-8));
    body=`<div class="yearGrid">${Array.from({length:20},(_,i)=>btn('pickYear:'+(start+i),start+i,start+i===year?'chosen':'')).join('')}</div>`;
  }else{
    const days=Array.from({length:F.span(m)},(_,i)=>{
      const date=m+'-'+F.pad(i+1);
      return date>max?`<span class="disabled">${i+1}</span>`:
        btn('chooseValue:'+date,i+1,(date===value?'chosen ':'')+(date===today?'today':''),date);
    }).join('');
    body=`<div class="week">${'一二三四五六日'.split('').map(w=>'<span>'+w+'</span>').join('')}</div>
      <div class="dateGrid">${'<span></span>'.repeat(lead)}${days}</div>`;
  }
  return `<div class="customDate"><div class="dateHead">
    ${iconBtn('pickMonth:'+(years?-192:-12),'yearBack',years?'上一组':'上一年','bare')}
    ${years?'<span></span>':iconBtn('pickMonth:-1','back','上个月','bare')}
    ${btn('pickYears',year+'年 '+(years?'':Number(m.slice(5,7))+'月')+I(years?'up':'down',17),'pickYear')}
    ${years?'<span></span>':iconBtn('pickMonth:1','next','下个月','bare')}
    ${iconBtn('pickMonth:'+(years?192:12),'yearNext',years?'下一组':'下一年','bare')}</div>
    ${body}<div class="quickDates">${quick.map(([n,t])=>btn('chooseValue:'+F.shift(today,n),t)).join('')}</div>
    </div>`;
}
function changePickMonth(month){
  const max=picker.id==='date'?today.slice(0,7):'2100-12';
  const target=month<'1900-01'?'1900-01':month>max?max:month;
  const dir=target.localeCompare(picker.month);
  if(!dir&&!picker.years){haptic('error');return}
  picker.month=target;drawPicker();haptic();
  animate($('.dateGrid')||$('.yearGrid'),[{transform:'translateX('+dir*13+'px)',opacity:.25},{transform:'none',opacity:1}],445,settle);
}
function chooseValue(value){
  if(!picker)return;
  const scroller=$('#layer .formScroll'),offset=scroller?.scrollTop||0;
  const {id}=picker;
  if(picker.month&&(!/^\d{4}-\d\d-\d\d$/.test(value)||F.iso(F.dt(value))!==value||value<'1900-01-01'||value>(id==='date'?today:'2100-12-31')))return;
  if(sheet==='foreignEntry'){
    chooseFXValue(id,value);
  }else if(sheet==='trade'){
    if(id==='tradeCurrency'&&value!==tradeForm.currency){tradeForm.currency=value;tradeForm.foreign=''}
    if(id==='date')tradeForm.date=value;
    drawSheet();
  }else if(id==='entryCurrency'){
    if((draft.currency||'CNY')!==value){
      clearCurrency();if(value!=='CNY')draft.currency=value;
    }
    drawSheet();
  }else if(sheet==='entry'){
    if(id==='from'&&isFx(draft)&&!settlementFor(bank(value),draft.currency,draft)){
      closePicker();return notify('这个账户没有 '+draft.currency+' 余额，请先切换币种');
    }
    if(draft.type==='move'&&id!=='date'){
      const other=id==='from'?'to':'from';
      if(value===draft[other])draft[other]=draft[id];
    }
    draft[id]=value;
    drawSheet();
  }else if(id==='skin'){
    if(picker.quick){
      const old=cloneAccounts(db.accounts),nextAccounts=cloneAccounts(db.accounts);
      const acc=nextAccounts.find(a=>a.id===walletId);
      if(!acc||!applySkin(acc,value,nextAccounts))return;
      if(!saveBook({...db,accounts:nextAccounts}))return;
      closePicker();
      commit('卡面已更新',()=>({...db,accounts:old}),true);
      animate($('.plastic.open .surface'),[{opacity:.45,transform:'rotateY(-11deg)'},{opacity:1,transform:'none'}],395);
      return;
    }
    picker.applied=true;accountSkin=value;$('#skin').outerHTML=coverField();
  }else{
    if(id==='currency'&&value!==$('#currency').value){
      billForm.currency=value;delete billForm.cnyEstimate;
      $('#estimateField').innerHTML=billEstimateField(value);
      $('#bAmt').placeholder=F.wholeCurrency(value)?'0':'0.00';
      const hint=$('#layer .billingHint');if(hint)hint.textContent=billingHint(billForm);
    }
    const text=id==='currency'?value+' · '+F.currencies[value]:id==='period'?period(value):value;
    $('#'+id).outerHTML=id==='bFrom'?accountSelect(id,value):choiceField(id,value,text);
  }
  if(scroller?.isConnected)restorePanelScroll(scroller,offset);
  closePicker();haptic('select');
  // Let the returning field settle just as the picker moves past it.
  const target=sheet==='entry'?(id==='entryCurrency'?'.entryCurrency':draft.type==='move'&&id!=='date'?'.transferEnd .brand':'[data-a="pick:'+id+'"]'):'#'+id;
  $$('#layer '+target).forEach(el=>respond(el,0,-4,420,.963,185));
}
function requestPhoto(){
  if(picker?.id!=='skin')return;
  staleNativePhoto=false;
  photoContext={token:++photoToken,accountId:current,page:picker.page,quick:!!picker.quick,native:NATIVE};
  if(NATIVE)window.Yubai.pickImage(photoContext.token);
  else $('#customArt').click();
}
window.yubaiPhoto=(url,err='',token=null)=>{
  if(picker?.id!=='skin')return;
  if(token!==null&&token!==0){
    if(!photoContext||token!==photoContext.token||current!==photoContext.accountId||picker.page!==photoContext.page||!!picker.quick!==photoContext.quick)return;
  }else if(photoContext){
    if(current!==photoContext.accountId||picker.page!==photoContext.page||!!picker.quick!==photoContext.quick)return;
  }else if(staleNativePhoto){
    staleNativePhoto=false;return;
  }
  photoContext=null;staleNativePhoto=false;
  if(url===null&&!err)return;
  if(err||!validPhoto(url)){haptic('error');return notify(err||'图片处理失败，请重新选择')}
  accountPhoto=url;
  if(picker.page==='maker'){
    picker.design.tone='photo';drawPicker();return;
  }
  chooseValue('photo');
};
document.addEventListener('change',async e=>{
  if(e.target.id!=='customArt'||!e.target.files?.length)return;
  const inputEl=e.target,file=inputEl.files[0];
  const token=photoContext?.token??++photoToken;
  if(!photoContext&&picker?.id==='skin')photoContext={token,accountId:current,page:picker.page,quick:!!picker.quick};
  if(file.size>20000000||!['image/jpeg','image/png','image/webp'].includes(file.type)){
    inputEl.value='';
    return notify('请选择 20 MB 以内的 JPG、PNG 或 WebP 图片');
  }
  let bitmap;
  try{
    bitmap=await createImageBitmap(file);
    if(!photoContext||photoContext.token!==token)return;
    const c=document.createElement('canvas');c.width=800;c.height=504;
    const z=Math.max(c.width/bitmap.width,c.height/bitmap.height);
    c.getContext('2d').drawImage(bitmap,(c.width-bitmap.width*z)/2,(c.height-bitmap.height*z)/2,bitmap.width*z,bitmap.height*z);
    window.yubaiPhoto(c.toDataURL('image/jpeg',.81),'',token);
  }catch{if(photoContext?.token===token)notify('这张图片无法读取，请重新选择')}
  finally{bitmap?.close();inputEl.value=''}
});
document.addEventListener('compositionstart',e=>{
  if(e.target?.matches?.(pickerSearchSel))pickerComposing=true;
},true);
document.addEventListener('input',e=>{
  if(pickerComposing&&e.target?.matches?.(pickerSearchSel))e.stopImmediatePropagation();
},true);
document.addEventListener('compositionend',e=>{
  if(pickerComposing&&e.target?.matches?.(pickerSearchSel)){
    pickerComposing=false;
    e.target.dispatchEvent(new Event('input',{bubbles:true}));
  }
},true);
