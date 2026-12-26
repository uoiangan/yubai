// The model expands only the user's own words. Resolve every candidate locally against the live book.
const searchAliases={
  account(a){
    const issuer=issuers[issuerOf(a)]||[],d=a.skin==='atelier'?cardDesign(a):null;
    const net=d?.network==='word'?X.network(d.word):d?.network||sample(a.skin)?.[1]||X.network(a.name);
    return [...issuer.slice(0,3),d?.word,networks[net]?.[0],net==='master'?'万事达':net==='amex'?'Amex':'',
      ({wx:'微信',ali:'支付宝',bank:'银行卡',school:'校园卡',cash:'现金'})[a.id]];
  },
  service(b){
    const icon=billIcon(b);
    const group=Object.keys(serviceGroups).find(g=>Object.hasOwn(serviceGroups[g],icon));
    return [...(serviceIndex[icon]||'').split('|'),group];
  }
};
let searchComposing=false,searchCache=null;
function syncClearSearch(){
  const clear=$('#layer .clearSearch');
  if(clear)clear.hidden=!current?.text;
}
function searchPanel(){
  return `<div class="inside findLedger">
    <div class="searchbox">${I('search',19)}${input('keyword',current.text,'记不清名字？试试描述那笔账','search','aria-label="搜索流水或周期计划" maxlength="180" enterkeyhint="search"')}
      ${btn('search:clear',I('close',16),'clearSearch','清空搜索').replace('<button','<button'+(current.text?'':' hidden'))}
      ${btn('aiSearch',I('ai',17)+'AI 找账','askSearch')}</div>
    <div class="searchStatus"><span id="searchNote" class="queryNote" role="status"></span>${btn('searchTools',I('gear',17),'searchTools','配置 AI 搜索')}</div>
    <div id="results" class="matches"></div></div>`;
}
function queryDescription(q){
  const clues=[];
  if(q.fromDate||q.toDate){
    const m=q.fromDate?.slice(0,7),wholeMonth=m&&q.fromDate===m+'-01'&&q.toDate===m+'-'+F.span(m);
    clues.push(wholeMonth?titleM(m):q.fromDate===q.toDate?q.fromDate:q.fromDate&&q.toDate?q.fromDate+' 至 '+q.toDate:q.fromDate?q.fromDate+' 起':'截至 '+q.toDate);
  }
  if(q.period)clues.push(period(q.period));
  if(q.weekdays)clues.push(q.weekdays.map(n=>'周'+'日一二三四五六'[n]).join('、'));
  if(q.afterHour!=null||q.beforeHour!=null)clues.push((q.afterHour??0)+' 时至 '+(q.beforeHour??24)+' 时');
  if(q.kind)clues.push(q.direction?({buy:'购汇',sell:'结汇'})[q.direction]:({out:'支出',in:'收入',move:'互转',exchange:'换汇'})[q.kind]);
  if(q.account)clues.push(q.account);
  if(q.fromAccount)clues.push('从'+q.fromAccount);
  if(q.toAccount)clues.push('转入'+q.toAccount);
  if(q.min||q.max){
    const value=q.min===q.max?q.min/100:q.min&&q.max?q.min/100+'–'+q.max/100:q.min?'≥ '+q.min/100:'≤ '+q.max/100;
    clues.push(value+' '+(q.currency||'CNY'));
  }else if(q.currency)clues.push(q.currency);
  if(q.scope)clues.push(q.scope==='plan'?'周期计划':'已记流水');
  clues.push(...q.categories,...q.terms.slice(0,4),...q.related.slice(0,2));
  return [...new Set(clues)].map(c=>'<span>'+E(c)+'</span>').join('');
}
function searchSummaryBar(rows,summary,filtered){
  if(!rows.length)return '';
  const s=summary||rows.reduce((acc,r)=>{
    acc.count++;
    if(r.type==='out')acc.out+=r.amount;
    else if(r.type==='in')acc.inc+=r.amount;
    else if(r.type==='move')acc.move++;
    else if(r.type==='exchange')acc.exchange++;
    return acc;
  },{count:0,out:0,inc:0,move:0,exchange:0});
  const parts=[`<b>共 ${s.count} 笔</b>`];
  if(s.out>0)parts.push(`<span>支出 <b>${money(s.out)}</b></span>`);
  if(s.inc>0)parts.push(`<span>收入 <b class="in">${money(s.inc)}</b></span>`);
  if(s.move>0)parts.push(`<span>互转 ${s.move} 笔</span>`);
  if(s.exchange>0)parts.push(`<span>换汇 ${s.exchange} 笔</span>`);
  return `<div class="searchSummary" role="status"><div class="summaryStats">${parts.join('')}</div>${filtered?btn('search:clear','重置筛选','clearFilter'):''}</div>`;
}
function searchResults(){
  const {text,filter,error,limit}=current,ai=!!filter;
  searchCache=null;
  if(error)return empty('可换个描述重试，或使用本机关键词搜索。','literalSearch','本机搜索');
  const idx=typeof cachedSearchIndex==='function'?cachedSearchIndex():undefined;
  const {rows,plans,broad,summary}=ai?Lookup.find(db,today,filter,searchAliases,idx):Lookup.literal(db,text,searchAliases,today,idx);
  const header=ai?`<div class="clues">${queryDescription(filter)}</div>`:'';
  if(!rows.length&&!plans.length){
    if(!text.trim())return header+empty('还没有记过账','add','手动记账');
    const msg=ai?'没有找到匹配的账单':'本机关键词没有命中，试试「AI 找账」';
    return header+`<div class="empty">${I('note',30,1.6)}<div>${msg}</div><div class="emptyActions">${btn('search:clear','清空关键词','textlink')}${ai?'':btn('aiSearch:empty','用 AI 找账','textlink')}</div></div>`;
  }
  searchCache={rows,plans,rendered:Math.min(limit,rows.length),book:db,len:db.rows.length};
  const statsBar=searchSummaryBar(rows,summary,Boolean(text.trim()||ai));
  const heading=(name,n)=>`<div class="findGroup"><b>${name}</b><small>${n}</small></div>`;
  const scheduled=plans.length?heading('周期计划',plans.length)+'<div class="rows">'+plans.map(b=>billLine(b)).join('')+'</div>':'';
  const posted=rows.length?((ai||plans.length?heading('已记流水',rows.length):'')+
    '<div class="rows" id="postedRows">'+rows.slice(0,limit).map(r=>rowItem(r)).join('')+'</div>'+
    (limit<rows.length?btn('moreResults','再看 '+Math.min(50,rows.length-limit)+' 笔','textlink moreResults'):'')):'';
  return header+statsBar+(broad?'<div class="findHint">名称没有直接命中，以下仅分类和筛选条件相符。</div>':'')+scheduled+posted;
}
function appendMoreSearchResults(){
  if(sheet!=='search'||!current)return;
  const list=$('#postedRows'),cache=searchCache;
  if(!list||!cache||cache.book!==db||cache.len!==db.rows.length){refreshSearch(false,false);return}
  const rows=cache.rows,start=cache.rendered,end=Math.min(current.limit,rows.length);
  if(end>start){
    list.insertAdjacentHTML('beforeend',rows.slice(start,end).map(r=>rowItem(r)).join(''));
    cache.rendered=end;
  }
  const more=$('#results .moreResults');
  if(end<rows.length&&more)more.textContent='再看 '+Math.min(50,rows.length-end)+' 笔';
  else more?.remove();
}
function refreshSearch(resetScroll=true,animateResults=true){
  if(sheet!=='search')return;
  const note=$('#searchNote'),results=$('#results'),button=$('.askSearch'),tools=$('.searchTools');
  const busy=pending?.task==='search';
  const oldY=resetScroll?0:results.scrollTop;
  const busyFlag=busy?'1':'0';
  if(button.dataset.busy!==busyFlag){
    button.dataset.busy=busyFlag;
    button.innerHTML=busy?'停止':I('ai',17)+'AI 找账';
    button.classList.toggle('waiting',busy);
  }
  tools.disabled=busy;
  syncClearSearch();
  const label=api?.label==='自定义'?api.host:api?.label;
  note.classList.toggle('error',!!current.error);
  note.textContent=busy?'正在请 '+label+' 理解描述…':current.error||
    (current.filter?'AI 已整理线索，结果来自本机':api?'点击 AI 找账，仅将搜索描述和日期发往 '+label:'本机搜索 · 配置 API Key 后可按描述找账');
  results.innerHTML=busy?'<div class="searching" aria-hidden="true">'+I('ai',25)+'</div>':searchResults();
  results.scrollTop=oldY;
  if(animateResults)respond(results,0,4,350,1,0,.8);
}
function editQuery(value){
  if(pending?.task==='search')abortParse();
  current={text:value,limit:50};
  if(searchComposing){syncClearSearch();return}
  refreshSearch(true,true);
}
document.addEventListener('compositionstart',e=>{
  if(e.target?.id==='keyword')searchComposing=true;
});
document.addEventListener('compositionend',e=>{
  if(e.target?.id==='keyword'){
    searchComposing=false;
    if(sheet==='search')editQuery(e.target.value);
  }
});
function searchWithAI(){
  if(pending?.task==='search'){abortParse();return editQuery(current.text)}
  if(pending)return;
  if(!api)return act('api');
  const words=current.text.trim();
  if(!words){$('#keyword').focus();return notify('说说你还记得的细节，如「上周打车那笔」。')}
  if(Vault.privateWords(words)){current.error='此处只能查日常流水，未发送文字。';refreshSearch();return}
  if(containsSensitive(words)){
    current.error='可能包含密钥或银行卡号，已停止发送。';refreshSearch();return;
  }
  $('#keyword').blur();current={text:current.text,limit:50};
  sendToProvider('search',Lookup.prompt(today),words);
}
function finishSearch(response,error,format){
  if(error){current.error=error;refreshSearch();return}
  let parsed;
  try{parsed=providerJSON(format,response)}
  catch{current.error='无法读取搜索条件，请重试。';refreshSearch();return}
  if(parsed==null){current.error='AI 未能提取线索，试试补充时间或场景。';refreshSearch();return}
  try{current.filter=Lookup.read(parsed)}
  catch(e){current.error=e.message;refreshSearch();return}
  if(db.hidden&&(current.filter.min||current.filter.max)){
    current.filter=null;current.error='金额已隐藏。请先显示金额，或去掉金额条件。';
  }
  refreshSearch();haptic('select');
}
