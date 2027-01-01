// Only the home feed filters hidden rows. All calculations and other lists use the ledger as-is.
const recentByRows=new WeakMap();
function recentSummary(ordered){
  const cached=recentByRows.get(ordered);
  if(cached)return cached;
  let hidden=0;
  const visible=[];
  for(const r of ordered){
    if(r.homeHidden)hidden++;
    else if(visible.length<6)visible.push(r);
  }
  const summary={visible,hidden};
  recentByRows.set(ordered,summary);
  return summary;
}
function recentFeed(){
  const {visible,hidden}=recentSummary(cachedSortedRows());
  const restore=hidden?btn('hiddenRows','已隐藏 '+hidden,'more hiddenLink'):'';
  const header=`<div class="heading recentHeading"><h3>最近记账</h3><div>${restore}${btn('search','全部流水'+I('next',14),'more')}</div></div>`;
  const line=r=>{
    const tools=[['editRecent','edit','编辑'],['hideRecent','hide','隐藏'],['requestDelete','trash','删除']];
    return `<div class="swipeLine" data-recent="${E(r.id)}">
      <div class="rowTrack">${rowItem(r,true,true)}
        <div class="rowTools" inert>${tools.map(([a,i,t])=>btn(a+':'+r.id,I(i,20)+t,a,t+' '+(r.note||r.cat))).join('')}</div>
      </div></div>`;
  };
  const rows=visible.length?visible.map(line).join(''):hidden?empty('最近的记录已隐藏','hiddenRows','查看已隐藏'):empty('还没有记录','add','记一笔');
  return header+'<div class="rows recentFeed">'+rows+'</div>';
}
function hiddenRecords(){
  const ordered=typeof cachedSortedRows==='function'?cachedSortedRows():sorted(db.rows);
  const items=ordered.filter(r=>r.homeHidden);
  return ['首页已隐藏',`<div class="inside"><p class="help">这些流水仍在日历、搜索和统计中。恢复后，最近六笔会出现在首页。</p>${items.map(r=>`<div class="hiddenItem">${rowItem(r)}${btn('restoreRecent:'+r.id,'恢复','textlink')}</div>`).join('')}</div>`];
}
function recordActions(r){return `<div class="detailActions">${btn((r.homeHidden?'restoreRecent:':'hideRecent:')+r.id,r.homeHidden?'恢复首页显示':'从首页隐藏','secondary')}${btn('requestDelete:'+r.id,'删除记录','secondary dangerText')}</div>`}
function billDeleteTip(r){
  const plan=db.bills.find(b=>b.id===r.bill);
  if(!plan)return '原计划已移除，只删除这笔历史流水。';
  if(plan.paused)return '原计划已暂停。删除流水不会恢复计划。';
  // A manually linked payment can predate processing. Only the plan's
  // progress, not how the row was linked, determines whether it can recur.
  if(F.autoHandled(plan,r.due))return '只删除这期流水。下次打开不会补回，后续账期仍按计划执行。';
  const scheduled=F.occurrence(plan,F.cycleIndex(plan,r.due));
  if(plan.auto&&scheduled.slice(0,7)===r.due.slice(0,7)&&scheduled>=(plan.autoFrom||today)){
    return scheduled>today?'删除后本期恢复待扣，到期仍会自动记账。':'本期已到期，删除后可能重新自动记账。';
  }
  return '删除后将重新计算这个账期的待扣状态。';
}
function deletePrompt(r){
  const tip=r.bill?billDeleteTip(r):r.type==='move'?'会同时更新转出和转入两个账户。':r.type==='exchange'?'会同时更新人民币和外币余额。':'会同时更新账户余额和统计。';
  return ['删除这笔记录？',`<div class="inside verifyDelete"><div class="row">${ci(r.cat,42)}<span class="grow"><strong>${E(r.note||r.cat)}</strong><small>${r.date} · ${E(bank(r.from).name)}</small></span><strong class="value">${valueLabel(r)}</strong></div>
     <p class="help">${tip}删除后可在提示中撤销。</p><div class="confirmPair">${btn('back','取消','secondary')}${btn('deleteRow','确认删除','primary')}</div></div>`];
}
const changingTotals=['.totals .digits','.totals .right b','.budgetLine','.budgetFoot'];
function captureFeed(){
  const bar=$('.budget .track i');
  if(!bar)return null;
  const feed=new Map($$('.recentFeed [data-recent]').map(el=>[el.dataset.recent,el.getBoundingClientRect().y]));
  return {feed,percent:parseFloat(bar.style.width),totals:changingTotals.map(q=>$(q)?.textContent)};
}
function moveFeed(before){
  if(!before||reduce())return;
  const bar=$('.budget .track i'),percent=parseFloat(bar.style.width);
  bar.style.animation='none';
  // The old percentage is a starting position only. Masked amounts never
  // reappear in a fading or outgoing text layer.
  if(percent!==before.percent&&!db.hidden){
    if(percent>0){
      animate(bar,[{transform:`scaleX(${before.percent/percent})`},{transform:'scaleX(1)'}],530,settle);
    }else if(before.percent>0){
      animate(bar,[{width:before.percent+'%'},{width:'0%'}],530,settle);
    }
  }
  changingTotals.forEach((q,i)=>{
    const el=$(q);
    if(el&&before.totals[i]!==el.textContent)respond(el,0,i<2?5:3,i<2?495:435,i<2?.965:.992,i*15,.74);
  });
  const scale=screenScale(),lines=$$('.recentFeed [data-recent]');
  const moves=lines.map(line=>{
    const y=before.feed.get(line.dataset.recent);
    return {line,y,dy:y==null?20:(y-line.getBoundingClientRect().y)/scale};
  });
  for(const {line,y,dy} of moves){
    if(Math.abs(dy)<1)continue;
    animate(line,[{transform:`translate3d(0,${dy}px,0)`,opacity:y==null?0:1},{transform:'none',opacity:1}],510,spring);
  }
}
function rowAction(kind,id){
  const row=db.rows.find(r=>r.id===id);
  if(!row)return notify('没有找到这条流水');
  if(kind==='editRecent')return row.type==='exchange'?beginTrade(row.currency,row):startEntry(row);
  if(kind==='requestDelete')return openSheet('confirmDelete',row);
  const index=db.rows.indexOf(row),prevRows=db.rows;
  if(kind==='deleteRow'){
    if(sheet!=='confirmDelete'||current?.id!==row.id)return;
    const nextRows=db.rows.filter((_,i)=>i!==index);
    commit('已删除流水',()=>({...db,rows:prevRows}),false,{...db,rows:nextRows});
  }else{
    const hiding=kind==='hideRecent';
    if(hiding===!!row.homeHidden)return;
    const next={...row};
    if(hiding)next.homeHidden=true;else delete next.homeHidden;
    const nextRows=db.rows.map((x,i)=>i===index?next:x);
    commit(hiding?'仅从首页隐藏，统计不变':'已恢复首页显示',()=>({...db,rows:prevRows}),false,{...db,rows:nextRows});
  }
}

let openRow=null,rowTouch=null,rowFrame=0;
// One track moves the original row and all three actions together.
// Only the title stops at the inset, leaving the icon free to slide out.
function measureRecent(line){
  if(line.title)return;
  line.track=line.face.parentElement;
  line.title=line.face.querySelector('.grow');
  const clip=line.clip=line.title.parentElement;
  line.indent=clip.offsetLeft;
  line.room=clip.clientWidth;
}
const rowShift=x=>`translate3d(${x}px,0,0)`;
function setRowOffset(line,amount,settled=false){
  measureRecent(line);
  line.track.style.transform=amount?rowShift(-amount):'';
  // Track on the compositor. At rest, lay out the final ellipsis just once.
  const shift=clamp(amount-line.indent,0,line.room);
  line.clip.classList.toggle('sliding',shift>0&&!settled);
  line.title.style.transform=shift&&!settled?rowShift(shift):'';
  line.title.style.paddingLeft=shift&&settled?shift+'px':'';
}
function catchRecent(line){
  measureRecent(line);
  line.base=-new DOMMatrix(getComputedStyle(line.track).transform).e;
  for(const node of [line.track,line.title])node.getAnimations().forEach(a=>a.cancel());
}
function finishRow(line,show,start){
  if(!line?.el.isConnected)return;
  if(start==null){catchRecent(line);start=line.base}
  const target=show?line.range:0;
  setRowOffset(line,target,true);
  const {track,tools,el,title,indent}=line;
  el.classList.toggle('actionsOpen',show);tools.inert=!show;
  openRow=show?line:null;
  if(!reduce()&&Math.abs(start-target)>.25){
    const curve='cubic-bezier(.22,.72,.22,1)';
    const stops=[start,target];
    if((start-indent)*(target-indent)<0)stops.splice(1,0,indent);
    animate(track,[{transform:rowShift(-start)},{transform:rowShift(-target)}],330,curve);
    animate(title,stops.map(x=>({offset:(x-start)/(target-start),transform:rowShift(clamp(x-indent,0,line.room)),paddingLeft:'0px'})),330,curve);
  }
  if(show)haptic('select');
}
function closeRecent(){
  if(!openRow)return false;
  const prev=openRow;openRow=null;finishRow(prev,false);return true;
}
function forgetRecent(){
  if(rowFrame){cancelAnimationFrame(rowFrame);rowFrame=0}
  openRow=null;rowTouch=null;
}
function cancelRecent(){
  if(rowFrame){cancelAnimationFrame(rowFrame);rowFrame=0}
  if(rowTouch){
    const line=rowTouch;rowTouch=null;
    if(line.active&&line.el.isConnected)finishRow(line,false);
  }
}
function rowTravel(line,dx){
  const total=line.base+dx;
  if(total<=line.range)return Math.max(0,total);
  // Limit elastic overscroll before a large amount crowds out the last character.
  measureRecent(line);
  const slack=clamp(line.indent+line.room-line.range-29,0,16),extra=total-line.range;
  return line.range+slack*extra/(extra+62);
}
function pointRecent(e){
  if(!e.isPrimary||e.button!==0)return false;
  const el=e.target.closest('.swipeLine');
  if(openRow&&openRow.el!==el)closeRecent();
  if(!el||sheet||picker)return false;
  const tool=e.target.closest('.rowTools button');
  if(e.target.closest('.rowTools')&&openRow?.el!==el)return false;
  const face=el.querySelector('.ticketrow'),tools=el.querySelector('.rowTools');
  rowTouch={el,face,tools,tool,range:tools.offsetWidth+8,id:e.pointerId,x:e.clientX,y:e.clientY,
    start:openRow?.el===el,scale:screenScale(),active:false,last:0,at:e.timeStamp,velocity:0};
  return true;
}
function slideRecent(e){
  const line=rowTouch;
  if(!line||line.id!==e.pointerId)return;
  const dx=(line.x-e.clientX)/line.scale,dy=Math.abs(line.y-e.clientY)/line.scale;
  if(!line.active){
    if(dy>6&&dy>=Math.abs(dx)*.84){rowTouch=null;blockClick=Date.now()+300;closeRecent();return}
    if(Math.abs(dx)<7||!line.el.isConnected)return;
    line.active=true;
    catchRecent(line);
    try{line.el.setPointerCapture(e.pointerId)}catch{}
  }
  const dt=e.timeStamp-line.at;
  if(dt>0)line.velocity=dt>95?0:.6*line.velocity+.4*(dx-line.last)/dt;
  line.last=dx;line.at=e.timeStamp;
  const travel=rowTravel(line,dx);
  line.travel=travel;
  if(!rowFrame)rowFrame=requestAnimationFrame(()=>{
    rowFrame=0;
    if(rowTouch===line&&line.active&&line.el.isConnected)setRowOffset(line,line.travel);
  });
}
function stopRecent(e,cancel){
  const line=rowTouch;
  if(!line||e.pointerId!==line.id)return;
  if(rowFrame){cancelAnimationFrame(rowFrame);rowFrame=0}
  rowTouch=null;
  if(!cancel){
    const dx=(line.x-e.clientX)/line.scale,dy=Math.abs(line.y-e.clientY)/line.scale;
    if(!line.active&&Math.abs(dx)>=7&&dy<Math.abs(dx)*1.19&&line.el.isConnected){
      line.active=true;
      catchRecent(line);
      const dt=Math.max(1,e.timeStamp-line.at);
      line.velocity=dx/dt;line.last=dx;line.at=e.timeStamp;
    }else if(line.active&&e.isTrusted){
      const dt=e.timeStamp-line.at;
      if(dt>0)line.velocity=dt>95?(dx-line.last)/dt:.6*line.velocity+.4*(dx-line.last)/dt;
      line.last=dx;line.at=e.timeStamp;
    }
  }
  if(!line.active){
    // Android may suppress a click just after a fling. Only a fresh, still
    // touch ending on the same button is a tap. A drag can start anywhere.
    const {tool,el,x,y}=line;
    if(!tool||e.pointerType!=='touch')return;
    blockClick=Date.now()+320;
    if(cancel||openRow?.el!==el||!tool.isConnected||sheet||picker)return;
    if(Math.hypot(e.clientX-x,e.clientY-y)<=8&&tool.contains(document.elementFromPoint(e.clientX,e.clientY)))act(tool.dataset.a);
    return;
  }
  blockClick=Date.now()+300;
  const flick=Math.abs(line.last)>16&&e.timeStamp-line.at<85&&Math.abs(line.velocity)>.35;
  const show=!cancel&&(flick?line.velocity>0:line.base+line.last>line.range*(line.start?.65:.34));
  finishRow(line,show,rowTravel(line,line.last));
}
window.addEventListener('resize',()=>{if(openRow)closeRecent()});
