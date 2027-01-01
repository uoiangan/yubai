function header(title,buttons){
  return `<header class="pagehead"><h1>${title}</h1><div class="pageAction">${buttons}</div></header>`;
}
function monthControl(m,act){
  return `<div class="monthControl">${iconBtn(act+':-1','back','上个月','bare',19)}<b>${titleM(m)}</b>${iconBtn(act+':1','next','下个月','bare',19)}</div>`;
}
// Leave enough rows for a fling, and append without replacing the part
// already on screen. Long days still participate in totals in their entirety.
const dayBatch=24;
let dayObserver;
function dayList(d,rows){
  const prev=$('.dayPanel:not([inert])>.rows[data-date]');
  const shown=prev?.dataset.date===d?prev.childElementCount-Number(prev.lastElementChild.classList.contains('dayMore')):0;
  const end=Math.max(dayBatch,shown);
  const more=end<rows.length?btn('dayMore','继续查看当日流水','dayMore textlink'):'';
  return `<div class="rows" data-date="${d}">${rows.slice(0,end).map(r=>rowItem(r,false)).join('')}${more}</div>`;
}
function appendDayRows(more){
  const list=more?.parentElement;
  if(!list?.isConnected||tab!=='calendar'||list.dataset.date!==selected||more.dataset.a!=='dayMore')return;
  const rows=cachedMonthStats(selected.slice(0,7)).dayRows.get(selected);
  const start=list.childElementCount-1,end=start+dayBatch;
  more.insertAdjacentHTML('beforebegin',rows.slice(start,end).map(r=>rowItem(r,false)).join(''));
  if(end>=rows.length){dayObserver.disconnect();more.remove()}
}
function watchDayRows(){
  dayObserver?.disconnect();
  if(tab!=='calendar')return;
  const more=$('.dayPanel:not([inert]) .dayMore');if(!more)return;
  dayObserver??=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting)appendDayRows(e.target);
  },{root:$('#main'),rootMargin:'0px 0px 550px'});
  dayObserver.observe(more);
}
function calendarDaySection(d,future,stats){
  const bills=future.filter(b=>b.date===d),rows=stats.dayRows.get(d)||[];
  return `<div class="dayClip${bills.length||rows.length?' filled':''}"><div class="dayTrack"><div class="dayPanel" data-day="${d}">
    ${heading(md(d)+'　'+wd(d),d>today?'newBill:'+d:'add:'+d,d>today?'新增订阅':'记一笔')}
    ${bills.length?'<div class="card compact">'+bills.map(b=>billLine(b)).join('')+'</div>':''}
    ${rows.length?dayList(d,rows):!bills.length?empty(d>today?'这一天没有待扣账单':'这一天没有流水'):''}
  </div></div></div>`;
}
function calendarData(date){
  const m=date.slice(0,7);
  return {m,stats:cachedMonthStats(m),future:m<month?[]:fixed(m,m===month?today:m+'-01')};
}
function calendarGrid(selected,{m,stats,future}=calendarData(selected)){
  const lead=(F.dt(m+'-01').getDay()+6)%7,L=F.span(m);
  const dates=Array.from({length:L},(_,i)=>m+'-'+F.pad(i+1));
  let max=1;
  for(const d of dates){const v=stats.dayOut.get(d)||0;if(v>max)max=v}
  const dueByDay=new Map();
  for(const b of future){const list=dueByDay.get(b.date);if(list)list.push(b);else dueByDay.set(b.date,[b])}
  const cells=dates.map((d,i)=>{
    const due=dueByDay.get(d),bill=due?.[0],dOut=stats.dayOut.get(d)||0,dIn=stats.dayIn.get(d)||0;
    const text=dOut?amt(dOut,0):dIn?'+'+amt(dIn,0):'';
    return btn('day:'+d,`<b>${i+1}</b>${bill?`<span class="dayBrands">${due.slice(0,2).map(b=>brand(billIcon(b),due.length>1?16:19)).join('')}${due.length>2?'<em>+</em>':''}</span>`:`<small style="font-size:${text.length>6?8:10}px">${text&&db.hidden?'••':text}</small>`}${d===today?'<i></i>':''}`,(selected===d?'picked ':'')+(d===today?'today ':'' )+(dOut&&!db.hidden?'level'+Math.ceil(dOut*5/max):''),md(d)).replace('<button',`<button aria-pressed="${selected===d}"${d===today?' aria-current="date"':''}`);
  }).join('');
  return `<div class="monthGrid" data-month="${m}">${'<span></span>'.repeat(lead)}${cells}</div>`;
}
function calendarBills(future){
  return future.length?future.map(b=>billLine(b)).join(''):empty('本月没有待扣账单');
}
function calendar(){
  const data=calendarData(selected),{m,stats,future}=data,out=stats.monthOut,inc=stats.monthIn;
  return `<div class="page cal">${header('日历',btn('day:'+today,'今天','contextAction','回到今天'))}
    <div class="card">
      <div class="calendarHead">${monthControl(m,'calMonth')}<div>支出 <b>${money(out)}</b><br>收入 <b class="in">${money(inc)}</b></div></div>
      <div class="week">${'一二三四五六日'.split('').map(w=>'<span>'+w+'</span>').join('')}</div>
      <div class="monthClip"><div class="days">${calendarGrid(selected,data)}</div></div>
      <div class="legend"><span>少</span>${[1,2,3,4,5].map(n=>'<i class="level'+n+'"></i>').join('')}<span>多</span><b></b>${I('ticket',14)} 图标为待扣账单</div>
    </div>
    ${calendarDaySection(selected,future,stats)}
    <div class="heading" data-cal-fixed><h3>周期账单</h3>${btn('bills','管理'+I('next',14),'more')}</div><div class="card compact">${calendarBills(future)}</div>
  </div>`;
}
function pickCalendarCell(grid,cell){
  const prev=grid.querySelector('.picked');
  if(prev===cell)return;
  if(prev){prev.classList.remove('picked');prev.setAttribute('aria-pressed','false')}
  cell.classList.add('picked');cell.setAttribute('aria-pressed','true');
}
function renderCalendarDay(date){
  const page=$('.cal');
  if(!page)return false;
  const cell=page.querySelector('.days [data-a="day:'+date+'"]');
  if(!cell)return false;
  if(date===selected)return true;
  const old=page.querySelector('.dayTrack'),direction=date>selected?1:-1;
  const pose=reduce()?null:calendarPose(old);
  selected=date;
  pickCalendarCell(cell.parentElement,cell);
  const {stats,future}=calendarData(date);
  old.parentElement.outerHTML=calendarDaySection(date,future,stats);
  if(pose)pushCalendarTrack(page.querySelector('.dayTrack'),pose,direction);
  watchDayRows();
  return true;
}
function neighborDate(step){
  const next=F.month(selected,step);
  if(next<'1900-01'||next>'2100-12')return '';
  return next===month?today:next+'-01';
}
function monthStep(step){
  const next=neighborDate(step);
  if(!next){haptic('error');return false}
  return showCalendarMonth(next);
}
// Positions are in page widths. The grid and all its neighbors share one
// transform, including at fractional viewport widths and during a reversal.
function calendarPose(track){
  const style=getComputedStyle(track),width=parseFloat(style.width);
  const maxHeight=track.classList.contains('dayTrack')?$('#main').clientHeight:Infinity;
  const x=new DOMMatrix(style.transform).m41/width;
  const panels=Array.from(track.children,panel=>({panel,x:x+calendarOffset(panel)}));
  return {width,x,panels,height:getComputedStyle(track.parentElement).height,maxHeight};
}
const calendarOffset=panel=>panel.style.left?parseFloat(panel.style.left)/100:0;
// The day picker is above the list, so a tap can only see the first
// screen of the outgoing day. Keep those nodes and discard the long tail
// before attaching the inert preview or walking its actions.
function trimDayPreview(panel,maxHeight){
  const limit=Math.ceil(maxHeight/64);
  for(const list of panel.children){
    if(!list.matches('.rows,.compact'))continue;
    if(list.lastElementChild?.classList.contains('dayMore'))list.lastElementChild.remove();
    if(list.childElementCount<=limit)continue;
    const head=list.cloneNode(false);
    for(let i=0;i<limit;i++)head.append(list.firstElementChild);
    list.replaceWith(head);
  }
}
function addCalendarGhost(track,panel,offset,maxHeight){
  if(panel.dataset.day)trimDayPreview(panel,maxHeight);
  panel.classList.add(panel.dataset.day?'dayGhost':'monthGhost');
  panel.inert=true;panel.setAttribute('aria-hidden','true');
  for(const cell of panel.querySelectorAll('[data-a]')){
    if(panel.dataset.month)cell._dayAction=cell.dataset.a;
    cell.removeAttribute('data-a');
  }
  panel.style.left=offset*100+'%';
  if(panel.parentElement!==track)track.append(panel);
}
function stopCalendarTrack(track){
  if(!track._motion)return;
  const {slide,height}=track._motion;
  slide.onfinish=slide.oncancel=null;
  slide.cancel();height?.cancel();track._motion=null;
}
function dragCalendar(d){
  if(!d.calendar){
    const track=$('.cal .days'),clip=track.parentElement,pose=calendarPose(track);
    stopCalendarTrack(track);
    const panels=new Map();
    for(const grid of track.children)panels.set(calendarOffset(grid),{grid,h:parseFloat(getComputedStyle(grid).height)});
    d.calendar={track,clip,pose,panels};
  }
  const {track,clip,pose,panels}=d.calendar;
  let x=clamp(pose.x+d.dx/pose.width,Math.min(-1,pose.x),Math.max(1,pose.x));
  const side=-Math.sign(x);
  if(side&&!panels.has(side)){
    const date=neighborDate(side);
    if(!date)x=0;
    else{
      track.insertAdjacentHTML('beforeend',calendarGrid(date));
      const grid=track.lastElementChild;
      addCalendarGhost(track,grid,side);
      panels.set(side,{grid,h:parseFloat(getComputedStyle(grid).height)});
    }
  }
  // Build each neighbor only once. Subsequent pointer frames only move
  // the track and, when the number of weeks changes, its clipping edge.
  for(const [i,{grid}] of panels){
    if(!i)continue;
    const needed=Math.abs(x+i)<1;
    if(needed&&!grid.parentElement)track.append(grid);
    if(!needed&&grid.parentElement)grid.remove();
  }
  const a=panels.get(Math.floor(-x)).h,b=panels.get(Math.ceil(-x)).h;
  track.style.transform='translateX('+x*100+'%)';
  clip.style.height=(a+(b-a)*(-x-Math.floor(-x)))+'px';
}
function releaseCalendar(d){
  if(!d.calendar)return;
  const {track}=d.calendar;
  d.calendar=null;
  if(reduce())return settleCalendarTrack(track,0);
  const {x,height}=calendarPose(track);
  settleCalendarTrack(track,x,height);
}
function settleCalendarTrack(track,x,height,maxHeight=Infinity){
  const clip=track.parentElement;
  track.style.transform='';clip.style.height='';
  const clear=()=>track.querySelectorAll(':scope > [inert]').forEach(el=>{
    // Keep one detached grid for a return trip. A ledger refresh, masking
    // change or tab switch replaces this track along with its snapshot.
    if(el.dataset.month&&Math.abs(calendarOffset(el))===1)track._lastMonth=el;
    el.remove();
  });
  if(reduce()||Math.abs(x)<.0001){clear();return}
  const ms=track.classList.contains('dayTrack')?115+165*Math.abs(x):180+260*Math.abs(x);
  const slide=animate(track,[{transform:'translateX('+x*100+'%)'},{transform:'none'}],ms,ease);
  slide.onfinish=slide.oncancel=()=>{track._motion=null;clear()};
  const size=h=>Math.min(maxHeight,parseFloat(h))+'px';
  const sizes=[{height:size(height)}];
  // Two quick taps can put a third panel on the track. Meet the middle
  // panel's own height exactly when it fills the viewport.
  if(Math.abs(x)>1){
    const middle=Array.from(track.children).find(panel=>calendarOffset(panel)===-Math.sign(x));
    sizes.push({height:size(getComputedStyle(middle).height),offset:1-1/Math.abs(x)});
  }
  sizes.push({height:size(getComputedStyle(track).height)});
  track._motion={slide,height:sizes.some(s=>s.height!==sizes[0].height)?animate(clip,sizes,ms,ease):null};
}
function pushCalendarTrack(track,pose,direction){
  const key=panel=>panel.dataset.day||panel.dataset.month;
  const target=key(track.firstElementChild);
  // Reuse just the two visible panels on a rapid second tap. Reverse from
  // the painted target if present, otherwise push from the far edge.
  const visible=pose.panels.filter(p=>Math.abs(p.x)<1);
  const hit=visible.find(p=>key(p.panel)===target);
  const start=hit?hit.x:direction*(1+Math.max(...visible.map(p=>p.x*direction)));
  for(const p of pose.panels){
    if(p.panel===track.firstElementChild)continue;
    if(p===hit||Math.abs(p.x)>=1)p.panel.remove();
    else addCalendarGhost(track,p.panel,Math.round(p.x-start),pose.maxHeight);
  }
  settleCalendarTrack(track,start,pose.height,pose.maxHeight);
}
function showCalendarMonth(date){
  const page=$('.cal'),direction=date>selected?1:-1,track=page.querySelector('.days');
  const pose=reduce()?null:calendarPose(track);
  stopCalendarTrack(track);
  const data=calendarData(date),{m,stats,future}=data;
  const head=page.querySelector('.calendarHead'),totals=head.lastElementChild;
  const bills=page.querySelector('[data-cal-fixed]').nextElementSibling;
  selected=date;
  // Keep the arrows, weekday labels and scroll container in place. Batch
  // all writes before the one height measurement for the moving grids.
  head.querySelector('.monthControl b').textContent=titleM(m);
  totals.firstElementChild.textContent=money(stats.monthOut);
  totals.lastElementChild.textContent=money(stats.monthIn);
  const preview=pose&&(track.querySelector('.monthGhost[data-month="'+m+'"]')||
    (track._lastMonth?.dataset.month===m?track._lastMonth:null));
  track._lastMonth=null;
  if(preview){
    preview.classList.remove('monthGhost');preview.inert=false;
    preview.removeAttribute('aria-hidden');preview.style.left='';
    for(const cell of preview.querySelectorAll('button'))cell.dataset.a=cell._dayAction;
    pickCalendarCell(preview,preview.querySelector('[data-a="day:'+date+'"]'));
    track.prepend(preview);
  }else if(pose)track.insertAdjacentHTML('afterbegin',calendarGrid(date,data));
  else track.innerHTML=calendarGrid(date,data);
  page.querySelector('.dayClip').outerHTML=calendarDaySection(date,future,stats);
  if(future.length||!bills.firstElementChild.classList.contains('empty'))bills.innerHTML=calendarBills(future);
  if(pose)pushCalendarTrack(track,pose,direction);
  watchDayRows();haptic('select');
  return true;
}
function concealReport(part){return db.hidden||!!db.reportPrivate?.[part]}
function reportAmount(v){return concealReport(repType==='out'?'out':'inc')?'••••':money(v)}
function reportValueText(m,dayNum,val,outgoing){
  return `${Number(m.slice(-2))}月${dayNum}日，累计${outgoing?'支出':'收入'} ${reportAmount(val)}`;
}
function metricButton(id,label){
  return btn('reportMask:'+id,label+I(concealReport(id)?'hide':'eye',16),'metricEye',(concealReport(id)?'显示':'隐藏')+label);
}

let reportDays=null;
function report(){
  const m=repMonth,last=F.month(m,-1),outgoing=repType==='out',name=outgoing?'支出':'收入';
  const cur=cachedMonthStats(m),prev=cachedMonthStats(last);
  const inc=cur.monthIn,out=cur.monthOut,records=outgoing?cur.outRows:cur.inRows;
  const catMap=outgoing?cur.catOut:cur.catIn;
  const cats=F.cats[repType].map(cat=>{
    const item=catMap.get(cat);
    return item&&item.value?{cat,number:item.count,value:item.value}:null;
  }).filter(Boolean).sort((a,b)=>b.value-a.value);
  const total=outgoing?out:inc,N=F.span(m),days=m===month?Number(today.slice(-2)):N;
  const daily=(mo,st,limit)=>{
    const dayMap=outgoing?st.dayOut:st.dayIn,span=Math.min(F.span(mo),limit),res=[];
    let n=0;
    for(let i=1;i<=span;i++){
      const day=dayMap.get(mo+'-'+F.pad(i))||0;
      res.push({day,total:n+=day});
    }
    return res;
  };
  // The current line stops at today. Last month's line stops at the
  // shorter month. Off-axis transactions must not flatten either series.
  const a=daily(m,cur,days),b=daily(last,prev,N),lineTotal=a.at(-1).total;
  const max=Math.max(lineTotal,b.at(-1).total,1),px=i=>Math.round(320*i/(N-1)*10)/10;
  const masked=concealReport(outgoing?'out':'inc');
  const y=v=>concealReport(outgoing?'out':'inc')?134:Math.round((134-v*120/max)*10)/10;
  const curve=values=>values.map(({total},i)=>`${i?'L':'M'}${px(i)} ${y(total)}`).join(' ');
  const end=px(a.length-1),lines=curve(a);
  const avg=Math.floor(out/days);
  reportDays={m,a,b,N,px,y,curve,index:days-1,outgoing,inc,out,avg,total,cats};
  const prior=b[Math.min(b.length,days)-1].total;
  return `<div class="page report">${header('报告',btn('hide',I(db.hidden?'hide':'eye',18)+(db.hidden?'显示金额':'隐藏金额'),'contextAction allEye',db.hidden?'显示全部金额':'隐藏全部金额'))}
    <div class="reportSummary">
      <div class="kicker">${metricButton('balance',(m===month?'本月':'当月')+'结余')}${monthControl(m,'repMonth')}</div>
      ${concealReport('balance')?'<span class="digits">••••</span>':big(inc-out)}
      <div class="reportNums">${[['out','支出',out],['inc','收入',inc],['avg','日均支出',avg]].map(([id,t,v])=>`<div data-metric="${id}">${metricButton(id,t)}<b>${concealReport(id)?'••••':money(v)}</b></div>`).join('')}</div>
    </div>
    <div class="heading"><h3>累计${name}</h3>${segment('repType',[['out','支出'],['in','收入']],repType)}</div>
    <div class="reportChart">
      <div class="trendSummary"><span><i></i>${+m.slice(5)} 月 <b id="currValue">${reportAmount(lineTotal)}</b></span><span><i></i>${+last.slice(5)} 月 <b id="prevValue">${reportAmount(prior)}</b></span></div>
      <div class="trendPlot" tabindex="0" role="slider" aria-label="选择日期查看累计${name}" aria-valuemin="1" aria-valuemax="${days}" aria-valuenow="${days}" aria-valuetext="${E(reportValueText(m,days,lineTotal,outgoing))}">
        <div class="trendStage">
          <svg viewBox="0 0 320 145" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".28"/><stop offset=".58" stop-color="currentColor" stop-opacity=".09"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>
            <path class="grid" d="M0 14H320M0 54H320M0 94H320M0 134H320"/>
            <path class="oldLine" d="${curve(b)}"/>
            <path class="areaFill" d="${lines} L${end} 134 L0 134 Z" fill="url(#fill)"/>
            <path class="curLine" d="${lines}" pathLength="1"/>
            <line id="guide" x1="${end}" x2="${end}" y1="6" y2="134"/>
          </svg>
          <i id="anchor" aria-hidden="true" style="left:${(end*100/320).toFixed(4)}%;top:${(y(lineTotal)*100/145).toFixed(4)}%"></i>
        </div>
        <div class="axis">${[1,8,15,22,N].map(n=>`<span style="left:${(n-1)*100/(N-1)}%">${n}</span>`).join('')}</div>
      </div>
      ${btn('day:'+m+'-'+F.pad(days),`<span id="readDate">${Number(m.slice(-2))} 月 ${days} 日 · 当日${name}</span><b id="readValue">${reportAmount(a.at(-1).day)}</b>${I('next',18)}`,'readout')}
    </div>
    ${heading(outgoing?'支出去向':'收入来源','reportRows',records.length+' 笔')}
    <div class="ranking">${cats.map(({cat,value,number})=>{
      const percent=value*100/total,tone=(Object.hasOwn(cmap,cat)?cmap[cat]:cmap.其他)[1];
      return btn('cat:'+cat,`${ci(cat,36)}<span class="grow"><strong>${E(cat)}<small>${number} 笔</small></strong><i><i style="width:${masked?0:percent}%;background:${tone}"></i></i></span><span class="rankValue"><b>${reportAmount(value)}</b><small>${masked?'••':percent.toFixed(1)+'%'}</small></span>${I('next',15)}`,'row');
    }).join('')||empty('这个月还没有'+name)}</div></div>`;
}
function patchReportMask(part=''){
  const page=$('.report'),r=reportDays;
  if(!page||!r)return false;
  const allBtn=page.querySelector('.allEye');
  if(allBtn){
    allBtn.innerHTML=I(db.hidden?'hide':'eye',18)+(db.hidden?'显示金额':'隐藏金额');
    allBtn.setAttribute('aria-label',db.hidden?'显示全部金额':'隐藏全部金额');
  }
  const balLabel=(r.m===month?'本月':'当月')+'结余';
  const balBtn=page.querySelector('[data-a="reportMask:balance"]');
  if(balBtn){
    balBtn.innerHTML=balLabel+I(concealReport('balance')?'hide':'eye',16);
    balBtn.setAttribute('aria-label',(concealReport('balance')?'显示':'隐藏')+balLabel);
  }
  const balDigits=page.querySelector('.reportSummary>.digits');
  if(balDigits)balDigits.outerHTML=concealReport('balance')?'<span class="digits">••••</span>':big(r.inc-r.out);
  for(const [id,label,val] of [['out','支出',r.out],['inc','收入',r.inc],['avg','日均支出',r.avg]]){
    const box=page.querySelector('[data-metric="'+id+'"]');
    if(!box)continue;
    const eye=box.querySelector('.metricEye');
    if(eye){
      eye.innerHTML=label+I(concealReport(id)?'hide':'eye',16);
      eye.setAttribute('aria-label',(concealReport(id)?'显示':'隐藏')+label);
    }
    const b=box.querySelector('b');
    if(b)b.textContent=concealReport(id)?'••••':money(val);
  }
  const masked=concealReport(r.outgoing?'out':'inc');
  const i=r.index,v=r.a[i],end=r.px(r.a.length-1),lines=r.curve(r.a);
  const oldLine=page.querySelector('.oldLine'),areaFill=page.querySelector('.areaFill'),curLine=page.querySelector('.curLine');
  if(oldLine)oldLine.setAttribute('d',r.curve(r.b));
  if(areaFill)areaFill.setAttribute('d',`${lines} L${end} 134 L0 134 Z`);
  if(curLine)curLine.setAttribute('d',lines);
  const anc=$('#anchor');
  if(anc){
    anc.style.left=(r.px(i)*100/320).toFixed(4)+'%';
    anc.style.top=(r.y(v.total)*100/145).toFixed(4)+'%';
  }
  const currEl=$('#currValue'),prevEl=$('#prevValue'),readEl=$('#readValue');
  if(currEl)currEl.textContent=reportAmount(v.total);
  if(prevEl)prevEl.textContent=reportAmount(r.b[Math.min(r.b.length-1,i)].total);
  if(readEl)readEl.textContent=reportAmount(v.day);
  const plot=page.querySelector('.trendPlot');
  if(plot)plot.setAttribute('aria-valuetext',reportValueText(r.m,i+1,v.total,r.outgoing));
  const rankRows=page.querySelectorAll('.ranking .row');
  r.cats.forEach(({value},idx)=>{
    const row=rankRows[idx];
    if(!row)return;
    const percent=r.total?value*100/r.total:0;
    const bar=row.querySelector('.grow i i');
    if(bar)bar.style.width=(masked?0:percent)+'%';
    const rv=row.querySelector('.rankValue b'),rp=row.querySelector('.rankValue small');
    if(rv)rv.textContent=reportAmount(value);
    if(rp)rp.textContent=masked?'••':percent.toFixed(1)+'%';
  });
  return true;
}
function inspectReport(clientX,rect,index){
  const r=reportDays;
  if(!r)return;
  const pos=index??Math.round((clientX-rect.left)*(r.N-1)/rect.width);
  const i=clamp(pos,0,r.a.length-1);
  if(i===r.index)return;
  r.index=i;
  const v=r.a[i],x=r.px(i),date=r.m+'-'+F.pad(i+1);
  $('#guide').setAttribute('x1',x);$('#guide').setAttribute('x2',x);
  const anc=$('#anchor');
  if(anc){anc.style.left=(x*100/320).toFixed(4)+'%';anc.style.top=(r.y(v.total)*100/145).toFixed(4)+'%'}
  $('#currValue').textContent=reportAmount(v.total);$('#prevValue').textContent=reportAmount(r.b[Math.min(r.b.length-1,i)].total);
  $('#readDate').textContent=Number(r.m.slice(-2))+' 月 '+(i+1)+' 日 · 当日'+(repType==='out'?'支出':'收入');
  $('#readValue').textContent=reportAmount(v.day);$('.readout').dataset.a='day:'+date;
  const plot=$('.trendPlot');
  if(plot){plot.setAttribute('aria-valuenow',i+1);plot.setAttribute('aria-valuetext',reportValueText(r.m,i+1,v.total,r.outgoing))}
  haptic('ruler');
}
// Chromium can suppress the synthetic click following a rapid one-finger scrub.
function bindReadout(){
  const button=$('.readout');
  let point=null;
  button.addEventListener('touchstart',e=>{
    point=e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  button.addEventListener('touchmove',e=>{
    if(!point||e.touches.length!==1||Math.hypot(e.touches[0].clientX-point.clientX,e.touches[0].clientY-point.clientY)>8)point=null;
  },{passive:true});
  button.addEventListener('touchcancel',()=>{point=null},{passive:true});
  button.addEventListener('touchend',e=>{
    if(!point||!e.cancelable||e.touches.length||e.changedTouches[0]?.identifier!==point.identifier)return;
    e.preventDefault();point=null;button.click();
  },{passive:false});
}
const skins={
  sunflower:'招行 · 金色星环',bocbili:'中行 · 樱色长桥',icbcg1:'工行 · 赤霞织锦',icbcbj1:'工行 · 金辉之城',
  panda2:'中行 · 青绿山丘',panda1:'中行 · 茶色远山',east1:'中行 · 银蓝微澜',east2:'中行 · 落日扬帆',
  bocm1:'中行 · 碧海星轨',gwall1:'中行 · 霜灰雪岭',gwall2:'中行 · 月下丘陵',world:'中行 · 深空弯月',
  ink:'墨色',clay:'陶红',bamboo:'松绿',indigo:'靛青'
};
const finishes={ink:['#434844','#171c1a'],clay:['#c98468','#8b3f33'],bamboo:['#508b77','#174e45'],indigo:['#61699f','#2f345f'],
   wx:['#47ae7c','#007051'],ali:['#4492f3','#12499e'],school:['#8489b9','#4a487c'],bank:['#bd514d','#7e242e'],cash:['#c09558','#735331']};
function validPhoto(raw){return typeof raw==='string'&&raw.length<420000&&/^data:image\/jpeg;base64,[0-9a-zA-Z+/]+=*$/.test(raw)}
function preferredSkin(a){return a?.skin||((a?.id==='bank'&&db.demo)?'atelier':'auto')}
function skinOf(a){
  const skin=preferredSkin(a);
  if(skin==='atelier'){
    const design=cardDesign(a);
    return {id:skin,cls:'designSurface',css:designStyle(design,a.photo),name:designName(design),design};
  }
  if(skin==='photo'&&validPhoto(a.photo))return {id:skin,cls:'art userArt',css:'background-image:url('+a.photo+')',name:'我的照片'};
  if(Object.hasOwn(skins,skin)&&!Object.hasOwn(finishes,skin))return {id:skin,cls:'art art-'+skin,css:'',name:skins[skin]};
  const autoTones=[['#416f9f','#214575'],['#566981','#283a53'],['#527993','#254963'],['#546d99','#31476c']];
  const colors=skin==='auto'?autoTones[Math.max(0,db.accounts.findIndex(x=>x.id===a.id))%autoTones.length]:finishes[skin]||finishes.ink;
  return {id:skin,cls:'finishSkin',name:skins[skin]||'账户原色',plain:true,css:'--c1:'+colors[0]+';--c2:'+colors[1]};
}
function walletFace(a,i,acctOut){
  const face=skinOf(a),name=E(a.name);
  const spent=acctOut.get(a.id)||0;
  const label=`<span class="cardTop">${brand(a.id,32)}<b>${name}</b><small>${E(a.desc)}</small></span>`;
  const content=face.design?designInk(face.design,a.name):face.plain?`${label}<div class="cardBody"><div>本月支出</div>${big(spent)}<div class="edge">${fish(20)} YUBAI　　${F.pad(i+1)}</div></div>`:
    `<span class="faceTag">${name}</span>`;
  return `<div class="surface ${face.cls}" style="${face.css}">${content}</div>`;
}
function walletCard(a,i,balances,acctOut){
  const lazy=db.accounts.length>14;
  return btn('expand:'+a.id,lazy?'':walletFace(a,i,acctOut),lazy?'plastic parked':'plastic','选择 '+a.name+'，余额 '+money(balances[a.id]));
}
function walletLead(balances=cachedBalances()){
  const active=bank(walletId),total=active?0:sum(db.accounts,a=>balances[a.id]);
  const {due,gaps,fx}=cachedWalletStats(),gap=active?'':shortageLabel(gaps);
  const card=active?skinOf(active):null;
  const hint=active?[E(active.desc||'本机账户'),card.design?E(designName(card.design)):card.id==='photo'?'相册卡面':!card.plain?'鱼白插画':''].filter(Boolean).join('　·　'):
    db.accounts.length+' 个账户　·　'+(gap?'待扣缺口 '+(Object.keys(gaps).length>1?'涉及 '+Object.keys(gaps).length+' 种币种':gap):'未来 30 天待扣'+(due.some(b=>b.currency!=='CNY')?'约 ':' ')+money(sum(due,F.cny)));
  return `<div class="kicker">${active?E(active.name)+(active.fx?' · 人民币':''):fx?'人民币合计':'净资产 · 人民币'} ${iconBtn('hide',db.hidden?'hide':'eye','显示或隐藏金额','bare',18)}</div>
    <div class="balanceLine">${big(active?balances[active.id]:total)}${active?'<div class="quickTools">'+btn('changeSkin',I('brush',18)+'卡面','collapseBtn')+btn('expand:'+active.id,I('fold',18)+'收起','collapseBtn')+'</div>':''}</div>
    <div class="walletHint">${hint}</div>${purseSummary(active)}`;
}
function walletDetails(){
  const active=bank(walletId);
  const stats=cachedWalletStats(),{gaps}=stats;
  const due=active?stats.bills.get(active.id)||[]:stats.due;
  if(!active)return heading('未来 30 天待扣','bills','管理')+(Object.keys(gaps).length>1?'<p class="subnote">余额缺口　'+shortageLabel(gaps)+'</p>':'')+`<div class="compact">${due.length?due.map(b=>billLine(b)).join(''):empty('没有待扣账单')}</div>`;
  const recent=stats.recent.get(active.id)||[];
  return `<div class="acctActions">${[['add','write','手动记账'],['move','move','转账'],['adjust','coin','调余额'],['account:'+active.id,'edit','编辑']].map(([a,n,t])=>btn(a,I(n,23)+t)).join('')}</div>
    ${purseTools(active)}
    ${due.length?heading('未来 30 天','bills','管理')+'<div class="compact">'+due.map(b=>billLine(b)).join('')+'</div>':''}
    ${heading('账户流水','accountRows','全部')}${listRows(recent)}`;
}
function wallet(){
  const balances=cachedBalances(),acctOut=cachedMonthStats(month).acctOut;
  const cards=db.accounts.slice().sort((a,b)=>Number(a.id==='bank')-Number(b.id==='bank'));
  return `<div class="page wallet">${header('钱包',btn('account',I('plus',18)+'添加账户','contextAction','添加账户'))}
    <div id="walletLead">${walletLead(balances)}</div>
    ${cards.length?'':empty('还没有账户，先添加一个钱包或银行卡','account','添加第一个账户')}
    <div class="stack${cards.length>14?' many':''}">${cards.map((a,i)=>walletCard(a,i,balances,acctOut)).join('')}</div>
    <div id="walletDetails">${walletDetails()}</div></div>`;
}
