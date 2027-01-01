let historyStack=[],current=null,listLimit=50,listRowsCache=null,sheetOpener=null;
function captureSheetOpener(){
  const el=document.activeElement;
  sheetOpener=el instanceof HTMLElement&&el!==document.body&&el!==document.documentElement&&!el.matches('input,textarea,select')?el:null;
}
function clearSheetTimers(){
  if(typeof inlineTimer!=='undefined'&&inlineTimer){clearTimeout(inlineTimer);inlineTimer=0}
  if(current&&typeof current==='object'&&current.debounce){clearTimeout(current.debounce);current.debounce=0}
}
function segment(a,opts,selected){
  const active=opts.findIndex(([v])=>v===selected);
  return `<div class="segment" role="group" data-segment="${a}" style="--parts:${opts.length};--which:${active}"><i aria-hidden="true"></i>${opts.map(([v,t])=>btn(a+':'+v,t,v===selected?'chosen':'').replace('<button','<button aria-pressed="'+(v===selected)+'"')).join('')}</div>`;
}
const input=(id,value,ph='',type='text',extra='')=>`<input id="${id}" type="${type}" value="${E(value)}" placeholder="${E(ph)}" autocomplete="off" ${extra}>`;
const field=(name,control)=>`<label class="field"><span>${name}</span>${control}</label>`;
const accountSelect=(id,cur)=>choiceField(id,cur,brand(cur,24)+E(bank(cur).name));
const opt=(a,n,t,msg='')=>btn(a,I(n,21)+`<b>${t}</b><small>${msg}</small>`+I('next',15),'opt');
const pair=(n,value)=>`<div class="pair"><span>${n}</span><b>${value}</b></div>`;
const primary=(act,label)=>btn(act,label,'primary');
// Pin shared controls while a section of a form gains or loses fields.
function panelScroll(panel){return panel?.querySelector(':scope > .formScroll, :scope > .safeView')||panel}
// When a subsection folds, preserve the visible position even at the very end of a long form.
// Release any temporary space as soon as it scrolls back into the natural content.
function restorePanelScroll(scroller,y){
  if(scroller.classList.contains('formScroll')){
    scroller.style.removeProperty('--tail');scroller.onscroll=null;
    if(y>0){
      const max=scroller.scrollHeight-scroller.clientHeight;
      if(y>max){
        let tail=Math.ceil(y-max);
        scroller.style.setProperty('--tail',tail+'px');
        // scrollHeight is floored at clientHeight, even when the new form is shorter.
        const shortage=y-(scroller.scrollHeight-scroller.clientHeight);
        if(shortage>0)scroller.style.setProperty('--tail',tail+Math.ceil(shortage)+'px');
        scroller.onscroll=()=>{
          if(scroller.scrollTop<=max){
            scroller.onscroll=null;scroller.style.removeProperty('--tail');
          }
        };
      }
    }
  }
  scroller.scrollTop=y;
}
function arrangeForm(panel){
  if(!['account','api','billForm','trade','foreignEntry','search'].includes(sheet))return;
  panel.classList.add('fixedForm');
  panel.classList.toggle('editAccount',sheet==='account'&&!!current);
  const body=panel.querySelector(':scope > .inside');
  body.classList.add('formScroll');
  const save=body.querySelector(':scope > .primary');
  if(!save)return;
  const footer=document.createElement('div');footer.className='formFoot';
  const forget=body.querySelector('[data-a="forgetApi"]');
  if(forget)footer.append(forget);
  footer.append(save);panel.append(footer);
}
function stripSuspendedControls(root,bindings){
  for(const c of root.querySelectorAll('[id],[data-a]')){
    if(c.id==='secret')c.value='';
    if(bindings)bindings.push([c,c.id,c.dataset.a]);
    c.removeAttribute('id');c.removeAttribute('data-a');
  }
}
function refreshBackupSettings(){
  const parent=historyStack.at(-1);
  if(parent?.name!=='settings')return;
  // The selection, budget and preferences can remain visible above the
  // backup drawer. Keep its actual surface, pose and scroll position.
  const body=document.createElement('template');
  body.innerHTML=sheetContent('settings')[1];
  stripSuspendedControls(body.content);
  parent.el.querySelector(':scope > .inside').replaceWith(body.content);
  parent.el.scrollTop=parent.scroll;
}
function suspendedSheet(){
  const el=$('#layer .sheet'),scroll=panelScroll(el).scrollTop;
  if(sheet==='settings')handoffAppearance(el,true);
  const start=surfacePose(el);
  yieldKeyboard();
  const height=getComputedStyle(el).height;
  // The child covers everything below the heading. Keep the editor at its
  // real size while the keyboard closes. Only the upper edge needs to move.
  const frozen=start.keyboard>0;
  el.style.setProperty('--stack-h',frozen?start.height:height);
  if(frozen)el.style.setProperty('--bot',start.bot);
  const from=start.transform;
  if(sheet==='search')current.scroll=$('#results').scrollTop;
  const fields=Array.from(el.querySelectorAll('input[id],textarea[id]'))
    .filter(field=>!['password','file'].includes(field.type)).map(field=>[field.id,field.value]);
  // Keep the actual drawing and form controls for a direct manual / assistant
  // round trip. Other routes (in particular credentials) always re-render.
  const bindings=(sheet==='assistant'||sheet==='entry')&&!el.querySelector('textarea:disabled')?[]:null;
  // The real panel stays behind the child, with no interactive IDs or stale actions.
  el.inert=true;el.setAttribute('aria-hidden','true');el.removeAttribute('aria-modal');
  stripSuspendedControls(el,bindings);
  el.classList.remove('slide','nested','reverse');el.style.transform='';
  return {name:sheet,value:current,scroll,fields,bindings,el,from,start,restHeight:parseFloat(height),form:sheet==='entry'?{draft:{...draft},expr,editingQuick}:null};
}
function moveSheet(holder,el){
  // Atomic moves retain the mounted nodes when supported by this WebView.
  if(holder.moveBefore&&el.isConnected)holder.moveBefore(el,null);
  else holder.append(el);
}
function showParent(){
  const outer=$('#parents'),prev=historyStack.at(-1);
  // The Android IME can clear before the child drawer covers its space.
  // Keep a continuous background without ever resizing the original form.
  const tail=prev?.start.keyboard||0;
  if(tail>0)outer.style.setProperty('--ime-extension',(tail+2)+'px');
  else outer.style.removeProperty('--ime-extension');
  if(!prev){outer.replaceChildren();return}
  // Keep the lower ledges mounted while a third (or deeper) drawer
  // rises. Removing a tall grandparent exposed the dashboard for one frame.
  const keep=new Set(historyStack.map(item=>item.el));
  for(const el of [...outer.children])if(!keep.has(el))el.remove();
  for(const item of historyStack){
    if(item.el.parentElement===outer)continue;
    moveSheet(outer,item.el);
    panelScroll(item.el).scrollTop=item.scroll;
    item.el.style.transform=item.pose||item.from;
  }
}
// Present the starting pose before advancing the animation clock. Mounting a
// full keyboard on a busy WebView may otherwise consume the first 100+ ms.
// If back, a drag, or another sheet already took over, never restart it.
function stageSurface(animation,active){
  if(!animation||reduce())return;
  animation.pause();animation.currentTime=0;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(animation.playState!=='paused'||animation.currentTime!==0)return;
    if(reduce()){animation.finish();return}
    if(active())animation.play();else animation.cancel();
  }));
}
// Recede the original surface in place. Its old height is independent of the new sheet.
// Resolve the visible lip from both measured heights, without ever stretching the parent.
function depthBehind(panel,enter){
  const prev=historyStack.at(-1),under=prev.el;
  const diff=prev.restHeight-panel.offsetHeight;
  // A shallow ledge shows only the handle, a deeper one includes the whole heading.
  const travel=diff>=61?Math.min(9,diff-57):diff-20;
  const target=`translate3d(0,${travel+parseFloat(getComputedStyle(under).height)-prev.restHeight}px,0) scale(.951)`;
  if(prev.pose===target)return;
  const old=prev.pose?surfacePose(under):prev.start;
  under.getAnimations().forEach(a=>a.cancel());
  under.style.transform=prev.pose=target;
  under.style.filter='brightness(.83)';
  if(enter){
    const first={transform:old.transform,filter:old.filter};
    const last={transform:target,filter:under.style.filter};
    // System IME teardown can occupy the first few vsyncs. Reserve most of
    // the travel for frames after the keyboard hands back the display.
    if(old.keyboard>0){
      // Let the incoming drawer lead the old one through the IME's last
      // composited frames. Both surfaces settle on the same beat.
      const slide=animate(under,[first,last],608,'cubic-bezier(.36,.07,.365,1.055)',78);
      stageSurface(slide,()=>under.isConnected&&historyStack.includes(prev));
    }else animate(under,[first,last],550,'cubic-bezier(.26,.72,.24,1.08)');
  }
  panelScroll(under).scrollTop=prev.scroll;
}
function openSheet(name,value=null,replace=false){
  closeRecent();
  clearSheetTimers();
  if(!sheet)captureSheetOpener();
  if(sheet&&!replace)historyStack.push(suspendedSheet());
  if(picker)closePicker(true);
  if(['accountRows','reportRows','cat'].includes(name)){listLimit=50;listRowsCache=null}
  current=value;sheet=name;
  if(['settings','bills','entry','bill','assistant'].includes(name))haptic('select');
  hideToast();
  showParent();drawSheet(true);
}
// A form can change size in place (for example when a backup preview
// arrives). Keep its top edge continuous without relaying out fields per frame.
function settleSheetHeight(panel,oldTop){
  if(oldTop===null||Math.abs(oldTop-panel.getBoundingClientRect().top)<.75)return;
  for(const a of panel.getAnimations())a.cancel();
  panel.classList.remove('slide','nested','reverse');
  const dy=(oldTop-panel.getBoundingClientRect().top)/screenScale();
  if(Math.abs(dy)<.75)return;
  const resize=animate(panel,[{transform:'translate3d(0,'+dy+'px,0)'},{transform:'none'}],415,settle);
  trackSheetFill(panel,dy,resize);
}
function trackSheetFill(panel,dy,resize){
  const layer=panel.parentElement;
  // Fill only below both header positions. Using the final height on
  // growth exposed a flat strip above the still-moving rounded corners.
  const visibleHeight=panel.offsetHeight-Math.max(0,dy);
  layer.style.setProperty('--fill-height',Math.max(0,visibleHeight-34)+'px');
  panel.classList.add('fitting');
  panel._resize=resize;
  if(!resize)return; // held by a drag until release
  resize.oncancel=resize.onfinish=()=>{
    if(panel._resize===resize){panel.classList.remove('fitting');panel._resize=null}
  };
}
function drawSheet(animateIn=false,reverse=false,returnPose='',retained=null){
  uncoverWallet();
  // A closing picker belongs to the outgoing sheet. Once another sheet
  // takes focus it must not tint or cover the new controls.
  if(animateIn)for(const el of $$('.leaving[data-owner=pickerLayer]')){
    el.classList.add('retiring');
    el.dataset.owner='previousPicker';
  }
  const layer=$('#layer'),nested=historyStack.length>0;
  const prior=$('#layer .sheet');
  const y=animateIn?0:panelScroll(prior)?.scrollTop||0;
  const reuse=!animateIn&&prior?.dataset.screen===sheet;
  const oldTop=reuse&&!reduce()&&!drag?.panel?prior.getBoundingClientRect().top:null;
  const lastSegments=reuse?captureSegments(prior):null;
  const [title,body,cl='']=retained?['','']:sheetContent();
  const existing=$('#layer .scrim');
  setDashboardInert(true);
  const backArrow=nested||sheet==='vault'&&Vault.hasStepBack();
  const head=cl==='entry'?'':`<div class="sheetHead">${iconBtn('back',backArrow?'back':'close',backArrow?'返回上一级':'关闭','bare')}<h2>${title}</h2>${sheet==='bill'?iconBtn('editBill','edit','编辑订阅','bare'):sheet==='bills'?iconBtn('newBill','plus','添加周期账单','bare'):sheet==='assistant'?iconBtn('api','gear','配置 AI','bare'):'<span></span>'}</div>`;
  const motion=animateIn?(reverse?'':nested?'nested':'slide'):'';
  if(!existing){
    layer.innerHTML='<div class="scrim" data-a="back"></div>';
    continueVeil(layer);
  }
  let panel=prior;
  if(retained){
    prior?.remove();panel=retained.el;
    panel.getAnimations().forEach(a=>a.cancel());
    moveSheet(layer,panel);
    panel.style.removeProperty('--stack-h');panel.style.removeProperty('--bot');panel.style.transform='';panel.style.filter='';
    for(const [node,id,action] of retained.bindings){
      if(id)node.id=id;
      if(action!==undefined)node.dataset.a=action;
    }
    panel.removeAttribute('aria-hidden');panel.setAttribute('aria-modal','true');panel.inert=false;
    showParent();
  }else if(reuse){
    // Updating a tab during the initial slide must not replace the moving surface.
    panel.innerHTML=head+body;
    panel.setAttribute('aria-label',title||'记一笔');
    if(sheet==='backup')refreshBackupSettings();
  }else{
    prior?.remove();
    layer.insertAdjacentHTML('beforeend',`<div class="sheet ${cl} ${motion} ${nested?'child':''}" data-screen="${sheet}" role="dialog" aria-label="${E(title||'记一笔')}" aria-modal="true">${head}${body}</div>`);
    panel=$('#layer .sheet');
  }
  panel.classList.toggle('fromManual',assistantFromManual());
  if(animateIn&&!reverse&&sheet==='entry'&&nested){
    const prev=historyStack.at(-1);
    if(prev?.start.keyboard>0)panel.classList.add('afterKeyboard');
    else if(prev?.name==='assistant'){
      const rise=panel.getAnimations().find(a=>a.animationName==='entryRise');
      stageSurface(rise,()=>panel.parentElement===layer&&historyStack.at(-1)===prev);
    }
  }
  arrangeForm(panel);
  // Populate the list before focus and scroll restoration request layout.
  if(sheet==='search'){refreshSearch(true,false);if(current.scroll)$('#results').scrollTop=current.scroll}
  restorePanelScroll(panelScroll(panel),y);
  restoreSegments(panel,lastSegments);
  if(animateIn&&!reverse)handoffDrawer(layer,panel,sheet);
  if(reuse&&sheet==='api')animate(panel.querySelector('.api'),[{opacity:.45},{opacity:1}],380);
  if(nested)depthBehind(panel,!reverse);
  if(reverse){
    const start=returnPose||{transform:'scale(.951)',filter:'brightness(.83)'};
    const m=new DOMMatrix(start.transform);
    // The front sheet is already covering the fields. Restore the full
    // height once, anchoring the visible header to the exact previous pixel.
    if(start.height)m.m42+=parseFloat(getComputedStyle(panel).height)-parseFloat(start.height);
    animate(panel,[{transform:m.toString(),filter:start.filter},
                   {transform:'none',filter:'brightness(1)'}],515,'cubic-bezier(.26,.76,.26,1.09)');
  }
  $('#app').classList.add('modal');
  if(animateIn&&!reverse&&panel&&!panel.contains(document.activeElement)){
    panel.tabIndex=-1;panel.focus({preventScroll:true});
  }
  if(sheet==='entry')syncEntry();
  if(sheet==='foreignEntry')$$('.fxMoney input').forEach(sizeFX);
  if(reuse)settleSheetHeight(panel,oldTop);
  checkWalletCover(panel);
}
function abortParse(){
  if(pending){clearTimeout(pending.timeout);requestId++;pending.abort();pending=null}
}
function dismiss(){
  if(sheet==='guide'&&guideOffered){
    try{localStorage.setItem(guideKey,'seen')}
    catch(e){notify('未能保存教程偏好，下次启动可能再次显示')}
  }
  hideToast('dialog');
  clearSheetTimers();
  if(sheet==='vault')Vault.leave();
  if(picker)closePicker(true);
  historyStack=[];sheet='';current=null;listRowsCache=null;if(typeof searchCache!=='undefined')searchCache=null;showParent();exitLayer($('#layer'));setDashboardInert(false);$('#app').classList.remove('modal');
  abortParse();
  if(typeof flushWalletLayoutIfDirty==='function')flushWalletLayoutIfDirty();
  const opener=sheetOpener;sheetOpener=null;
  if(opener&&opener.isConnected&&!opener.closest('[inert]'))opener.focus({preventScroll:true});
  if(!sheet&&!picker&&typeof flushPendingDiskSync==='function')flushPendingDiskSync();
}
function preferredReturn(){
  // On save, return to the originating list or to a still-unfinished manual entry.
  return historyStack.findLastIndex((item,i)=>item.interrupted||['settings','bills','quickEdit'].includes(item.name)||
    (item.name==='entry'&&!(sheet==='foreignEntry'&&i===historyStack.length-1)&&
      !(sheet==='billMatch'&&current?.submitting&&item.form?.draft?.bill===current.bill.id)));
}
function resumeSheet(index){
  hideToast('dialog');
  const prev=historyStack[index],returnPose=prev.el.isConnected?surfacePose(prev.el):null;
  const keep=prev.bindings&&prev.el.isConnected&&index===historyStack.length-1&&
    ((prev.name==='entry'&&sheet==='assistant')||(prev.name==='assistant'&&sheet==='entry'));
  historyStack.length=index;
  exitLayer($('#layer'),false,true);
  if(!keep)showParent();
  sheet=prev.name;current=prev.value;
  if(prev.interrupted)({inputText,reply,clippedShare,source}=prev.interrupted);
  if(prev.form){draft=prev.form.draft;expr=prev.form.expr;editingQuick=prev.form.editingQuick}
  drawSheet(true,true,returnPose,keep?prev:null);
  const panel=$('#layer .sheet');
  for(const [id,value] of prev.fields){
    const field=panel.querySelector('#'+id);
    if(field&&field.value!==value)field.value=value;
  }
  if(sheet==='budget')refreshBudget();
  restorePanelScroll(panelScroll(panel),prev.scroll);
  // Keep the single scrim on its current timeline, even on a very early back.
}
function back(){
  if(sheet==='vault'&&Vault.navigateBack())return;
  if(picker)return returnPicker();
  clearSheetTimers();
  abortParse();
  if(historyStack.length)resumeSheet(historyStack.length-1);
  else dismiss();
}
function detailRows(rows,title){
  const ordered=sorted(rows);
  listRowsCache={rows:ordered,book:db,len:db.rows.length};
  const shown=ordered.slice(0,listLimit);
  const body=shown.length
    ?`<div class="rows" id="detailList">${shown.map(r=>rowItem(r)).join('')}</div>`+
      (listLimit<ordered.length?btn('list:more','再看 '+Math.min(50,ordered.length-listLimit)+' 笔','textlink moreResults'):'')
    :empty('还没有记录','add','记一笔');
  return [title,`<div class="inside">${body}</div>`];
}
function loadMoreList(){
  if(!['accountRows','reportRows','cat'].includes(sheet))return;
  const prev=listLimit;
  listLimit+=50;
  const list=$('#detailList'),cache=listRowsCache;
  if(!list||!cache||cache.book!==db||cache.len!==db.rows.length){drawSheet();return}
  const rows=cache.rows,end=Math.min(listLimit,rows.length);
  if(end>prev){
    list.insertAdjacentHTML('beforeend',rows.slice(prev,end).map(r=>rowItem(r)).join(''));
  }
  const more=$('#layer .moreResults');
  if(end<rows.length&&more)more.textContent='再看 '+Math.min(50,rows.length-end)+' 笔';
  else more?.remove();
}
function patchEntryCategory(cat,tint){
  const page=$('#layer .entryPage');
  if(!page||sheet!=='entry')return false;
  const nextColor=(cmap[cat]||cmap.其他)[1];
  page.style.setProperty('--c',nextColor);
  const kind=page.querySelector('.entryKind');
  if(kind){
    kind.innerHTML=`${ci(cat,36)}<strong>${draft.type==='move'?'账户互转':E(cat)}</strong>${entryCcy()}`;
    respond(kind,0,4,415,1,0,.68);
  }
  blendEntryTint(tint);
  const list=page.querySelector('.categories');
  if(list){
    for(const b of list.querySelectorAll('button')){
      const on=b.dataset.a==='choose:'+cat;
      b.classList.toggle('selected',on);
      b.setAttribute('aria-pressed',String(on));
    }
    const chosen=list.querySelector('.selected .category');
    if(chosen)animate(chosen,[{transform:'scale(.8)'},{transform:'scale(1.09)'},{transform:'scale(1)'}],385,ease);
  }
  return true;
}
function backupStatus(){
  return pendingBackupImport?.expired?'预览已失效':pendingBackupImport?'待确认恢复':'导出与恢复';
}
function refreshExpiredPreview(){
  if(!pendingBackupImport?.expired)return;
  if(sheet==='backup'&&$('#layer [data-a="backup:confirmImport"]'))return drawSheet();
  // Keep a sliding settings panel and its appearance selector mounted.
  for(const el of $$('#parents .backupStatus,#layer .backupStatus')){
    if(el.textContent!==backupStatus())el.textContent=backupStatus();
  }
}
function backupConfirmCard(){
  const p=typeof pendingBackupImport!=='undefined'?pendingBackupImport:null;
  if(!p)return '';
  if(p.expired)return `<div class="backupSummary">
    <div class="kicker">本机账本有更新</div>
    <p class="help">为保留预览后的更改，原恢复确认已失效。仍需恢复时，请重新选择备份文件。</p>
    <div class="backupActions">${primary('backup:import','重新选择备份')}${btn('backup:cancelImport','取消','secondary')}</div>
  </div>`;
  const s=p.summary||{};
  const span=s.fromDate&&s.toDate?(s.fromDate===s.toDate?s.fromDate:s.fromDate+' 至 '+s.toDate):'暂无流水';
  return `<div class="backupSummary">
    <div class="kicker">确认恢复日常账本</div>
    ${p.name?pair('备份文件',E(p.name)):''}
    ${pair('账本内容',(s.accounts??0)+' 账户 · '+(s.rows??0)+' 流水 · '+(s.bills??0)+' 计划')}
    ${pair('流水区间',E(span))}
    ${s.exportedAt?pair('导出时间',E(String(s.exportedAt).slice(0,19).replace('T',' '))):''}
    <p class="help">确认后将用该备份替换当前日常账本数据。</p>
    <div class="backupActions">${primary('backup:confirmImport','确认恢复日常账本')}${btn('backup:cancelImport','取消','secondary')}</div>
  </div>`;
}
function loadErrorCard(){
  if(!loadError)return '';
  const unread=loadErrorRaw===undefined;
  return `<div class="card recoverCard">
    <div class="kicker">本机账本读取异常</div>
    <p class="help">${E(loadError)}</p>
    ${unread?'<p class="help">请重新读取，核对原账本后再恢复或重建。</p>':''}
    ${primary('recover:retry','重新读取')}
    <div class="backupActions">
      ${btn('recover:exportRaw',I('note',17)+'导出原始数据','secondary')}
      ${unread?'':btn('backup:import',I('wallet',17)+'从备份恢复','secondary')+
        btn('recover:reset',I('reset',17)+'安全重建账本','secondary dangerText')}
    </div></div>${unread?'':backupConfirmCard()}`;
}
function backupSection(){
  if(loadError&&loadErrorRaw===undefined)return loadErrorCard();
  const confirm=backupConfirmCard();
  if(confirm)return confirm;
  return `<div class="card compact">
    ${opt('backup:export','note','导出日常账本备份','JSON · 不含卡面照片')}
    ${opt('backup:exportPhotos','photo','导出日常备份（含卡面图）','JSON · 含自定义卡面照片')}
    ${opt('backup:import','reset','从备份文件恢复','校验后替换日常账本')}
  </div>`;
}
const dangerOpt=(a,n,t,msg='')=>btn(a,I(n,21)+`<b>${t}</b><small>${msg}</small>`+I('next',15),'opt dangerOpt');
// Onboarding has its own flag. Browsing it never creates or rewrites a ledger.
const guideKey='yubai-guide-1';
let guideOffered=false;
function offerGuide(){
  if(guideOffered||!startedWithoutBook||loadError)return;
  requestAnimationFrame(()=>{
    if(guideOffered||sheet||picker||leapSession||tab!=='home'||lastSavedRaw||document.hidden)return;
    try{if(localStorage.getItem(guideKey)==='seen')return}
    catch(e){notify('无法读取教程偏好，请检查存储权限');return}
    guideOffered=true;openSheet('guide',0);
  });
}
const guidePages=[
  ['先加账户，再记一笔','wallet','在钱包添加账户，填入当前余额。点右上角的笔记录收支，有两个账户就能记转账。','ai','点底部的星光按钮，输入“午餐 18 元”。本机识别后，核对金额和账户再确认。'],
  ['看看钱花在哪儿','calendar','日历可以选日期补记，放大镜能查流水。报告里点分类，就能看明细。','ticket','在概览设月预算，左右滑动票据查看待扣。开启自动记账后，鱼白只记账，不扣款。'],
  ['少点几下，也更安心','write','把常用支出存成随手记，轻点即记，记错能撤销。点流水还能再记一笔。','eye','点眼睛隐藏金额。长按“钱包”标题打开小金库。换机前到设置导出日常备份，小金库不随备份迁移。']
];
function guidePanel(i){
  const [title,a,x,b,y]=guidePages[i],last=i===2,create=last&&!historyStack.length&&!db.accounts.length;
  return `<div class="inside guide"><div class="guideBody" aria-live="polite">
    <div class="steps" aria-label="第 ${i+1} 步，共 3 步">${guidePages.map((_,j)=>'<i class="'+(j<=i?'lit':'')+'"></i>').join('')}<small>${i+1} / 3</small></div>
    <h2>${title}</h2>${[[a,x],[b,y]].map(([n,t])=>`<div class="guideRow"><b>${I(n,23)}</b><p>${t}</p></div>`).join('')}
    </div><div class="guideFoot">${btn(i?'guidePage:'+(i-1):'guideDone',i?'上一步':'跳过','secondary')}${primary(last?(create?'guideDone:account':'guideDone'):'guidePage:'+(i+1),last?(create?'添加第一个账户':'完成'):'下一步')}</div></div>`;
}
function turnGuide(i){
  if(sheet!=='guide'||!guidePages[i])return;
  const sign=Math.sign(i-current);current=i;drawSheet();
  const body=$('#layer .guideBody');
  panelScroll($('#layer .sheet')).scrollTop=0;
  animate(body,[{transform:'translateX('+sign*18+'px)',opacity:.4},{transform:'none',opacity:1}],425,settle);
  $('#layer .guideFoot .primary')?.focus({preventScroll:true});
  haptic('select');
}
function budgetLines(limit){
  const due=fixed(month),held=sum(due,F.cny),out=cachedMonthStats(month).monthOut;
  const rest=F.span(month)-Number(today.slice(-2))+1;
  const daily=limit==null?'—':money(Savings.daily(db,limit,out,held,rest,fixedRmbReserved(due),cachedBalances()));
  return [['本月已花',money(out)],['本月待扣',money(held)],['剩余天数（含今天）',rest+' 天'],['日均可用',daily]];
}
function refreshBudget(){
  // A resume can change the date or post bills while the keyboard is up.
  // Keep the input, selection, IME and moving surface intact.
  const input=$('#layer [data-screen="budget"] #limit');
  if(!input)return;
  const lines=budgetLines(F.calc(input.value.trim()));
  input.closest('.card').querySelectorAll('.pair b').forEach((el,i)=>{
    const value=lines[i][1];
    if(el.textContent!==value)el.textContent=value;
  });
}
function sheetContent(name=sheet){
  switch(name){
    case 'trade':return ['记录换汇',tradePanel()];
    case 'foreignEntry':return ['核对外币收支',foreignPanel()];
    case 'entry':return ['记一笔',entry(),'entry'];
    case 'marks':return ['鱼白标志',markPanel()];
    case 'vault':return [Vault.title(),Vault.panel(),'safePane'];
    case 'guide':return ['新手教程',guidePanel(current)];
    case 'settings':return ['鱼白设置',`<div class="inside">
      <div class="identity"><b>${fish(40)}</b><div><h2>鱼白</h2><small>${APP_VERSION}　·　本机账本</small></div></div>
      ${loadErrorCard()}
      <div class="card compact">${opt('guide','note','新手教程','3 步上手')}${opt('api','ai','AI 接口',apiStorageIssue?'需重新配置':api?.saved?'已保存 · '+E(api.label):api?'本次已配置':'可选')}${opt('bills','ticket','周期账单',db.bills.length+' 项')}${opt('budget','coin','每月预算',db.budget?money(db.budget, '¥',0):'未设置')}${opt('open:backup','note','本地备份',`<span class="backupStatus">${backupStatus()}</span>`)}</div>
      <div class="card compact"><div class="field optField">${I('moon',21)}<span>外观</span>${segment('mode',[['light','浅色'],['dark','深色'],['auto','系统']],db.theme)}</div>
      ${opt('marks','palette','鱼白标志',fishMarks[brandMark()].name)}${opt('haptics','vibrate','触感反馈',db.haptics===false?'关闭':'跟随系统')}${opt('hide',db.hidden?'hide':'eye','隐藏金额',db.hidden?'已隐藏':'显示中')}${opt('quickEdit','edit','随手记模板')}</div>
      <div class="card compact">${dangerOpt('blank','note','从空账本开始')}</div>
      <p class="help">账本只保存在此设备的应用或浏览器中，卸载或清理数据会丢失，可在上方「本地备份」导出与恢复。</p></div>`];
    case 'backup':return ['本地备份',`<div class="inside">${backupSection()}<p class="help">仅备份日常账户、流水、周期账单、预算、模板与偏好。文件为明文 JSON，请妥善保存。恢复前请先备份当前账本。</p></div>`];
    case 'recoverReset':{
      const disk=typeof inspectRecoveryDisk==='function'?inspectRecoveryDisk():{status:'absent',hasRaw:false};
      const warn=disk.status==='io_error'
        ?'当前本机存储暂时无法读取。继续重建可能覆盖未读出的数据，建议先检查存储状态或导出原始数据。'
        :disk.status==='corrupt_json'
          ?'当前本机存储中的数据格式已损坏。确认重建将覆盖现有损坏内容，建议先导出原始数据留存排障。'
          :'确认后将用全新的空白日常账本替换当前异常记录，此操作无法撤销。';
      return ['安全重建账本',`<div class="inside"><div class="card recoverCard"><div class="kicker">重建前请确认</div><p class="help">${warn}重建也会清除 AI 密钥。</p></div>${disk.hasRaw?btn('recover:exportRaw',I('note',17)+'先导出原始数据','secondary'):''}${btn('recover:confirmReset','确认重建空白账本','primary danger')}${btn('back','取消','secondary')}</div>`];
    }
    case 'billMatch':{
      const m=current,r=m?.row,b=m?.bill;
      if(!r||!b)return ['核对周期账单',`<div class="inside"><p class="help">未能读取匹配的流水信息。</p>${btn('back','返回','secondary')}</div>`];
      return ['检测到同日相符支出',`<div class="inside"><p class="help">该账户在 ${E(r.date)} 已有金额和备注相同的普通支出。可直接关联该笔流水完成本期「${E(b.name)}」，避免重复扣款。</p>
        <div class="card compact"><div class="row">${ci(r.cat,42)}<span class="grow"><strong>${E(r.note||r.cat)}</strong><small>${E(r.date)}${r.time?' '+E(r.time):''} · ${E(bank(r.from)?.name||'')}</small></span><strong class="value out">−${valueLabel(r)}</strong></div></div>
        ${primary('linkBillRow','关联已有流水（不重复扣款）')}${btn('payBillForce','仍记为新支出','secondary')}${btn('back','取消','secondary')}</div>`];
    }
    case 'blank':return ['从空账本开始',`<div class="inside"><p>将清除全部日常账户、流水、预算、模板、周期计划、偏好和 AI 密钥。请先导出日常备份。此操作无法撤销。</p>${btn('really:'+sheet,'确认清除并开始新账本','primary danger')}${btn('back','取消','secondary')}</div>`];
    case 'budget':{
      return ['月度预算',`<div class="inside"><div class="card">${field('每月预算（元）',input('limit',db.budget?(db.budget/100).toFixed(2):'','输入预算金额','text','inputmode="decimal"'))}${budgetLines(db.budget).map(([label,value])=>pair(label,value)).join('')}</div><p class="help">在剩余预算和日常账户的人民币净余额中取较小值，减去本月待扣，再均分给剩余天数。待扣转为实付后不会重复计算。</p>${primary('setBudget','保存预算')}</div>`];
    }
    case 'quickEdit':return ['随手记模板',`<div class="inside"><div class="card compact">${db.quick.map((q,i)=>`<div class="quickEditRow">${btn('quickForm:'+i,ci(q.cat)+`<span class="grow"><strong>${E(q.note)}</strong><small>${E(bank(q.from).name)}</small></span>${money(q.amount)}`+I('edit',18),'row')}${btn('quick:del:'+i,I('trash',18),'quickDel','删除模板 '+q.note)}</div>`).join('')}</div>${db.quick.length<6?primary('quick:add',I('plus',18)+'添加随手记模板'):''}<p class="help">轻点首页模板会直接记录一笔支出，可在提示中撤销。最多可添加 6 项模板。</p></div>`];
    case 'hiddenRows':return hiddenRecords();
    case 'confirmDelete':return deletePrompt(current);
    case 'row':{
      const r=current;if(r.type==='exchange')return ['换汇详情',tradeReceipt(r)];
      return ['流水详情',`<div class="inside"><div class="receipt">${ci(r.cat,53)}<h2>${E(r.note||r.cat)}</h2>${r.quote?.derived==='amount'&&!db.hidden?'<small>估算人民币</small>':''}${big(r.amount,({in:'+¥',out:'−¥',move:'¥'})[r.type])}<div class="dash"></div>${isFx(r)?fxDetail(r):''}${pair('分类',E(r.cat))}${pair(r.type==='move'?'转出':r.type==='in'?'收款账户':'账户',E(bank(r.from).name))}${r.type==='move'?pair('转入',E(bank(r.to).name)):''}${r.autoBill?pair('记账方式','周期账单 · 自动记账')+pair('记账日期',E(r.date)):pair('时间',E(r.date+' '+(r.time||'')))}${r.bill?pair('对应账期',E(r.due)):''}</div><div class="confirmPair rowPrimaryActions">${primary('editRow','编辑这笔账')}${btn('duplicateRow',I('plus',17)+'再记一笔','secondary')}</div>${recordActions(r)}</div>`];
    }
    case 'search':return ['查账',searchPanel()];
    case 'reportRows':{
      const ms=typeof cachedMonthStats==='function'?cachedMonthStats(repMonth):null;
      const rows=ms?(repType==='out'?ms.outRows:ms.inRows):db.rows.filter(r=>r.type===repType&&r.date.startsWith(repMonth));
      return detailRows(rows,titleM(repMonth)+' · '+(repType==='out'?'支出':'收入'));
    }
    case 'cat':{
      const ms=typeof cachedMonthStats==='function'?cachedMonthStats(repMonth):null;
      const pool=ms?(repType==='out'?ms.outRows:ms.inRows):db.rows.filter(r=>r.type===repType&&r.date.startsWith(repMonth));
      return detailRows(pool.filter(r=>r.cat===current),titleM(repMonth)+' · '+E(current));
    }
    case 'accountRows':{
      const pool=typeof cachedSortedRows==='function'?cachedSortedRows():db.rows;
      return detailRows(pool.filter(r=>r.from===walletId||r.to===walletId),E(bank(walletId).name));
    }
    case 'account':case 'adjust':{
      const a=bank(current),adjust=sheet==='adjust',v=a?(typeof cachedBalances==='function'?cachedBalances():F.balances(db))[a.id]:0;
      return [adjust?'调整余额':a?'编辑账户':'添加账户',`<div class="inside"><div class="card compact">${adjust?pair('账户',E(a.name)):field('名称',input('aName',a?.name,'账户名称','text','maxlength="14"'))+field('说明',input('aDesc',a?.desc,'如 储蓄卡','text','maxlength="20"'))}${adjust?'':field('卡面',coverField())}${!a||adjust?field('人民币余额',input('aBalance',(v/100).toFixed(2),'0.00','text','inputmode="decimal"')):''}</div><div id="purseSetup" class="purseWrap">${purseForm()}</div><p class="help">${adjust?'调整会修改期初余额，不会新增收支记录。':'仅存本机。请勿输入真实卡号或使用银行卡照片。'}</p>${primary('saveAccount','保存')}</div>`];
    }
    case 'assistant':return ['一句话记账',assistant()];
    case 'api':return ['AI 接口',apiSettings()];
    case 'draft':{
      const d=current;
      return ['确认草稿',`<div class="inside"><p class="help">${source==='ai'?'AI':'本机规则'} 已识别，请核对后再入账。</p><div class="receipt">${ci(d.cat,50)}<h2>${E(d.note||d.cat)}</h2>${big(d.amount,({in:'+¥',out:'−¥',move:'¥'})[d.type])}<div class="dash"></div>${pair('分类',E(d.cat))}${d.type==='move'?pair('转出',brand(d.from,23)+E(bank(d.from).name))+pair('转入',brand(d.to,23)+E(bank(d.to).name)):pair(d.type==='in'?'收款账户':'账户',E(bank(d.from).name))}${pair('日期',E(d.date))}</div>${primary('confirmDraft','确认记账')}${btn('editDraft','修改草稿','secondary')}</div>`];
    }
    case 'bills':{
      const active=db.bills.filter(b=>!b.paused),avg=Math.round(sum(active,b=>F.cny(b)/b.period));
      const nextList=schedules(today).upcoming;
      const nextMap=new Map(nextList.map(x=>[x.id,x]));
      const order=db.bills.map(b=>b.paused?b:(nextMap.get(b.id)||b)).sort((a,b)=>(a.date||'z').localeCompare(b.date||'z'));
      return ['周期账单',`<div class="inside"><div class="card reportLead"><div class="kicker">月均固定支出</div>${big(avg)}<p>${active.length} 项启用中 · 全年约 ${money(Math.round(sum(active,b=>F.cny(b)*12/b.period)))}</p></div>
      <div class="card compact">${order.map(b=>billLine(b)).join('')||empty('暂无周期账单')}</div>
      ${primary('newBill','添加周期账单')}<p class="help">点开任意账单，单独选择手动或自动记账。自动记账只生成流水，不会发起付款。</p></div>`];
    }
    case 'bill':{
      const b=current,amount=F.cny(b),charge=F.charge(db,b),gap=shortageLabel(F.shortages(db,[b],cachedPockets()));
      return ['账单详情',`<div class="inside detail" style="--tint:${serviceColors[billIcon(b)]||serviceColors.generic}"><div class="paperFrame">${ticket(b,true)}</div>
      ${billingChoice(b)}
      <div class="two">${b.paused?'':primary('payBill',b.auto?'提前记账':'确认已扣')}${btn('pauseBill',I(b.paused?'play':'pause',18)+(b.paused?'恢复':'暂停'),'secondary')}</div>
      <div class="card compact">${recentBillRow(b)}${pair('扣款账户',E(bank(b.from).name))}${pair('本期计划',E(b.date))}${pair('扣款周期',period(b.period))}${pair('月均费用',money(Math.round(amount/b.period)))}${b.currency!=='CNY'?(b.cnyEstimate?pair('每期折合预算',money(b.cnyEstimate)):pair('示例汇率','1 '+b.currency+' ≈ '+F.rates[b.currency]/100+' CNY')):''}${b.currency!=='CNY'?(charge.missing?pair('结算状态','<span class="warnText">未开通 '+E(b.currency)+' 余额，无法自动扣款</span>'):pair('默认扣款币种',charge.currency+' · '+F.currencies[charge.currency])):''}${gap?pair('单笔余额缺口',gap):''}</div>
      ${btn('removeBill','删除此计划','secondary dangerText')}</div>`,'billDetail'];
    }
    case 'billForm':return [billForm.id?'编辑周期账单':'添加周期账单',billEditor()];
  }
}
function billEstimateField(c,v){
  if(c==='CNY')return '';
  const ph=Object.hasOwn(F.rates,c)?'选填，默认按示例汇率':'请输入本期人民币预算';
  return field('折合预算（元）',numberInput('bEstimate',v?fmtMinor(v,'CNY'):'',ph))+`<div class="estimateRow"><small id="budgetStatus" role="status"></small>${btn('estimateFx','查价填入预算','textlink')}</div>`;
}
function billEditor(){
  const f=billForm;
  return `<div class="inside">${serviceStrip()}
  <div class="card compact">
   ${field('名称',input('bName',f.name,'例如 网易云音乐','text','maxlength="28"'))}
   ${field('金额',input('bAmt',f.amount?f.amount/100:'','0.00','text','inputmode="decimal"'))}
   ${field('币种',choiceField('currency',f.currency,f.currency+' · '+F.currencies[f.currency]))}
   ${field('周期',choiceField('period',f.period,period(f.period)))}
   ${field('起扣日期',choiceField('start',f.start,f.start))}
   ${billingChoice(f)}
   ${field('账户',accountSelect('bFrom',f.from))}
   <div id="estimateField">${billEstimateField(f.currency,f.cnyEstimate)}</div>
   </div>${primary('saveBill','保存计划')}
   <p class="help">当月没有对应日期时，按月末记账。外币自动记账按折合预算估算，美元、欧元和港币留空时按示例汇率估算，可再核对修改。</p></div>`;
}
function entry(){
  let type=draft.type,move=type==='move',c=(cmap[draft.cat]||cmap.其他)[1],lock=!!draft.bill||editingQuick>=0;
  return `<div class="entryPage" style="--c:${c}">
    <div class="entryHead">
    <div class="entryTop">${iconBtn('back',historyStack.length?'back':'close',historyStack.length?'返回上一级':'关闭','glass')}${lock?'<b>'+(draft.bill?'订阅支出':editingQuick>=db.quick.length?'新增随手记':'编辑随手记')+'</b>':segment('type',[['out','支出'],['in','收入'],['move','转账']],type)}${lock?'<span></span>':iconBtn('assistant','ai','一句话记账','glass')}</div>
    <div class="entryKind">${ci(draft.cat,36)}<strong>${move?'账户互转':E(draft.cat)}</strong>${entryCcy()}</div><div id="amount" class="entryAmount" aria-live="polite"></div>
    </div>
    <div class="entryBottom">
    ${move?`<div class="transfers">${fromControl('from','转出')}${iconBtn('swap','move','交换账户','bare')}${fromControl('to','转入')}</div>`:
    `<div class="categories">${F.cats[type].map(cat=>btn('choose:'+cat,ci(cat,40)+cat,cat===draft.cat?'selected':'').replace('<button',`<button aria-pressed="${cat===draft.cat}"`)).join('')}</div>`}
    <div class="infoRow">${move?btn('externalIn','他人转入'+I('next',15),'pickInfo externalIn','他人转入，按收入记录'):btn('pick:from',brand(draft.from,22)+`<span>${E(bank(draft.from).name)}</span>`+I('down',15),'pickInfo',type==='in'?'收款账户 '+bank(draft.from).name:'支付方式')}
    ${editingQuick>=0?'':btn('pick:date',I('calendar',18)+`<span>${draft.date===today?'今天':md(draft.date)}</span>`,'pickInfo'+(draft.date!==today?' customDateTag':''),draft.date===today?'选择日期，当前今天':'选择日期，当前 '+md(draft.date))}
    ${input('note',draft.note,'添加备注','text','maxlength="60" aria-label="备注"')}</div>
    <div class="keypad">${['1','2','3','erase','4','5','6','+','7','8','9','-','.','0',draft.id||lock?'清空':'再记','完成'].map(k=>btn('num:'+k,k==='erase'?I('erase',22):k==='-'?'−':k,k==='完成'?'finish':['-','+'].includes(k)?'op arithmetic':k.length>1?'op':'',k==='erase'?'退格':k)).join('')}</div>
    </div></div>`;
}
function fromControl(k,t){
  const a=bank(draft[k]);
  const balances=typeof cachedBalances==='function'?cachedBalances():F.balances(db);
  return btn('pick:'+k,`<small>${t}</small>${brand(a.id,40)}<strong><span>${E(a.name)}</span>${I('down',15)}</strong><small>${money(balances[a.id])}</small>`,'transferEnd',t+'账户 '+a.name);
}
function assistantFromManual(){
  return sheet==='assistant'&&!current?.externalShare&&historyStack.at(-1)?.name==='entry';
}
function assistant(){
  const issue=sentenceIssue();
  const examples=['微信收到生活费 1500 元','昨天微信在食堂吃饭 15 元','微信向支付宝转了 200 元','Visa 花了 20 美元','万事达订阅 20 美元，实扣 145 元','这个月花了多少？'];
  return `<div class="inside assistant"><div class="identity sentenceHead"><b>${I('ai',32)}</b><div><h2>鱼白助手</h2><small>${api?'本机优先 · 可选 AI':'文字在本机识别'}</small></div>${btn('manualHere',I('write',19)+(assistantFromManual()?'回到手动':'手动记账'),'manualLink')}</div>
  <div class="card"><span class="exampleIntro">他人转入按收入记录，自己的账户之间算互转。</span><div class="examples">${examples.map(t=>btn('example:'+t,t)).join('')}</div></div>
  <div class="replyBar"><div id="reply" class="parseReply" role="status" aria-live="polite">${E(issue||reply)}</div>${assistantFromManual()?'':btn('manualCarry',I('write',15)+'带入手动','carryLink','将当前文字带入手动记账').replace('<button','<button id="manualCarryBtn"'+(!issue&&reply&&inputText.trim()?'':' hidden'))}</div>
  <textarea class="sentenceInput" id="sentence" ${clippedShare?'readonly aria-label="分享开头预览"':'aria-label="输入消费或记账描述"'} aria-describedby="reply" placeholder="比如，昨天坐地铁花了 4 元" rows="3">${E(inputText)}</textarea>
  ${clippedShare?primary('rewriteShare','重新填写完整的一笔'):primary('localParse','本机识别')}
  ${clippedShare?'':api?btn('aiParse',I('ai',18)+'发送给 '+E(api.id==='custom'?api.host:api.label),'secondary')+`<p class="help">仅发送上方文字、今天的日期和固定分类说明。费用由所选服务商收取。</p>`:btn('api',I('key',17)+'配置自己的 API Key','secondary')}
  </div>`;
}
let provider='deepseek';
function apiSettings(){
  const remember=hasApiStore();
  const custom=provider==='custom',p=P.presets[provider],saved=api?.id===provider;
  const options=Object.entries(P.presets).map(([id,o])=>btn('provider:'+id,`${brand(id,25)}${o.label}${provider===id?I('ok',16,2.5):''}`,id===provider?'chosen':'')).join('');
  return `<div class="inside"><div class="providers">${options}${btn('provider:custom',I('gear',19)+'自定义',custom?'chosen':'')}</div>
  <div class="card compact api">
   <label>${custom?'':p.label+' '}API Key${input('secret','',saved?'已配置，留空继续用当前密钥':'粘贴服务商提供的密钥','password','maxlength="512" autocomplete="new-password" autocapitalize="off" spellcheck="false"')}</label>
   ${custom?`<label>兼容接口地址 · HTTPS${input('endpoint',saved?api.url:'','https://api.example.com/v1/chat/completions','url','spellcheck="false" autocapitalize="off" maxlength="256"')}</label>
    <label>模型名称${input('model',saved?api.model:'','模型 ID','text','maxlength="100" autocapitalize="off" spellcheck="false"')}</label>`:`<div class="apiPreset">${pair('接口地址',E(new URL(p.url).host))}${pair('模型',E(p.model))}</div>`}
  </div>
  ${primary('saveApi',saved?'确认使用':(remember?'保存并使用':'本次使用')+(custom?'':' '+p.label))}
  ${api||apiStorageIssue?btn('forgetApi','清除当前密钥','secondary dangerText'):''}
  ${apiStorageIssue?'<p class="help dangerText">无法读取已保存的密钥，请重新配置或清除。</p>':''}
  <p class="help">${remember?'本机加密保存当前配置，重启后可用，不随账本备份。换服务商并保存会替换原密钥。':'密钥仅在本次会话使用。'}点击「发送给」或「AI 找账」才发送输入内容、当天日期和固定解析说明，不上传账本。接口可能收费。${NATIVE?'':'部分接口不支持浏览器跨域，请在 APK 中使用。'}</p>
  </div>`;
}
