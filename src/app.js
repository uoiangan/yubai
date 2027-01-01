const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const APP_VERSION='1.0.5',VERSION=APP_VERSION;
const pathsTabs=['home','calendar','add','report','wallet'],tabs=['概览','日历','记账','报告','钱包'];
let now=()=>F.iso(new Date()), today=now(), month=today.slice(0,7);
let db,storageError='',loadError='',loadErrorDetail='',loadErrorRaw=null,lastSavedRaw=null,lastSaveIssue=null,deferredResume=false,pendingDiskSync=false;
const makeRev=()=>'r_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
let pendingBackupImport=null,walletLayoutDirty=false,backupBusy=false,quotaWarned=false,heroHeight=0;
let quotaPending=false,quotaTimer=null;
let tab='home',selected=today,repMonth=month,repType='out',walletId='',slot=0,atDate='',sheet='',draft={},expr='',billForm={},source='manual',editingQuick=-1;
let displayMode='light',toastTimer,undoToken=0,undo=null,api=null,pending=null,requestId=0,reply='',inputText='';
let clippedShare=false;
const sentenceLimit=360;
function sentenceIssue(){
  if(clippedShare)return '分享超过 360 字符，仅预览开头。';
  return inputText.length>sentenceLimit?'超过 360 字符，请只保留完整的一笔。':'';
}
function clearSentence(){
  inputText=reply='';clippedShare=false;
}
let apiStorageIssue=false;
function hasApiStore(){
  return NATIVE&&typeof window.Yubai?.readAiConfig==='function';
}
function restoreApiConfig(){
  if(!hasApiStore())return;
  try{
    const raw=window.Yubai.readAiConfig();
    api=raw===''?null:P.restore(JSON.parse(raw));
    apiStorageIssue=false;
  }catch{
    // A damaged or no-longer-valid record must still be removable.
    api=null;apiStorageIssue=true;
  }
}
function clearApiConfig(){
  if(api?.saved||apiStorageIssue){
    try{if(window.Yubai.clearAiConfig()!==true)return false}
    catch{return false}
  }
  api=null;apiStorageIssue=false;return true;
}
const MAX_CENTS=9999999999,MAX_BAL_CENTS=999999999999,BACKUP_MAX_BYTES=12*1024*1024;
const VALID_MARKS=new Set(['leap','shoal','dawn','ledger','loop','classic']);
const VALID_REPORT_KEYS=new Set(['out','inc','avg','balance']);
const FORBIDDEN_IDS=new Set(['__proto__','constructor','prototype']);
const QUICK_KEYS=new Set(['cat','note','amount','from']);
const SHA256_K=new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
]);
function sha256Hex(str){
  const src=new TextEncoder().encode(str),len=src.length;
  const padLen=((len+9+63)&~63);
  const buf=new Uint8Array(padLen),view=new DataView(buf.buffer);
  buf.set(src);buf[len]=0x80;
  view.setUint32(padLen-8,Math.floor(len/0x20000000));
  view.setUint32(padLen-4,(len<<3)>>>0);
  let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
  const w=new Uint32Array(64);
  const rotr=(x,n)=>(x>>>n)|(x<<(32-n));
  for(let i=0;i<padLen;i+=64){
    for(let j=0;j<16;j++)w[j]=view.getUint32(i+j*4);
    for(let j=16;j<64;j++){
      const s0=rotr(w[j-15],7)^rotr(w[j-15],18)^(w[j-15]>>>3);
      const s1=rotr(w[j-2],17)^rotr(w[j-2],19)^(w[j-2]>>>10);
      w[j]=(w[j-16]+s0+w[j-7]+s1)>>>0;
    }
    let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
    for(let j=0;j<64;j++){
      const S1=rotr(e,6)^rotr(e,11)^rotr(e,25);
      const ch=(e&f)^(~e&g);
      const t1=(h+S1+ch+SHA256_K[j]+w[j])>>>0;
      const S0=rotr(a,2)^rotr(a,13)^rotr(a,22);
      const maj=(a&b)^(a&c)^(b&c);
      const t2=(S0+maj)>>>0;
      h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
    }
    h0=(h0+a)>>>0;h1=(h1+b)>>>0;h2=(h2+c)>>>0;h3=(h3+d)>>>0;
    h4=(h4+e)>>>0;h5=(h5+f)>>>0;h6=(h6+g)>>>0;h7=(h7+h)>>>0;
  }
  return [h0,h1,h2,h3,h4,h5,h6,h7].map(x=>x.toString(16).padStart(8,'0')).join('');
}
async function readTextLimited(res,limit=256*1024){
  const cl=Number(res.headers?.get?.('content-length'));
  if(Number.isFinite(cl)&&cl>limit)throw Error('RESPONSE_TOO_LARGE');
  if(!res.body?.getReader){
    const txt=await res.text();
    if(new TextEncoder().encode(txt).length>limit)throw Error('RESPONSE_TOO_LARGE');
    return txt;
  }
  const reader=res.body.getReader(),chunks=[];
  let total=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>limit){await reader.cancel().catch(()=>{});throw Error('RESPONSE_TOO_LARGE')}
      chunks.push(value);
    }
  }finally{reader.releaseLock()}
  const out=new Uint8Array(total);
  let off=0;
  for(const c of chunks){out.set(c,off);off+=c.byteLength}
  return new TextDecoder('utf-8').decode(out);
}
function validSavingsEnvelope(env){
  if(!env||typeof env!=='object'||Array.isArray(env)||env.v!==1)return false;
  for(const k of ['salt','iv','data']){
    if(typeof env[k]!=='string'||!env[k]||!/^[A-Za-z0-9+/]+=*$/.test(env[k]))return false;
  }
  try{
    return atob(env.salt).length===16&&atob(env.iv).length===12&&atob(env.data).length>=16;
  }catch{return false}
}
function validateBook(data){
  if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1)throw Error('账本版本异常');
  for(const bad of FORBIDDEN_IDS)if(Object.hasOwn(data,bad))throw Error('账本结构异常');
  const safeId=s=>typeof s==='string'&&s.length>0&&s.length<=64&&!/[:\s\u0000-\u001f<>]/.test(s)&&!FORBIDDEN_IDS.has(s);
  const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&d<='2100-12-31'&&F.iso(F.dt(d))===d;
  const validRowCat=(type,cat)=>type==='move'?cat==='转账':type==='exchange'?(cat==='购汇'||cat==='结汇'):F.cats[type].includes(cat);
  if(data.rev!==undefined&&(typeof data.rev!=='string'||!data.rev||data.rev.length>40||/[\s\u0000-\u001f<>]/.test(data.rev)))throw Error('账本标识异常');
  for(const flag of ['demo','hidden','haptics'])if(data[flag]!==undefined&&typeof data[flag]!=='boolean')throw Error('账本偏好异常');
  if(data.theme!==undefined&&!VALID_THEMES.has(data.theme))throw Error('外观主题异常');
  if(data.mark!==undefined){
    if(typeof data.mark!=='string'||!VALID_MARKS.has(data.mark))throw Error('标志配置异常');
  }
  if(data.reportPrivate!==undefined){
    if(!data.reportPrivate||typeof data.reportPrivate!=='object'||Array.isArray(data.reportPrivate))throw Error('隐私设置异常');
    for(const [k,v] of Object.entries(data.reportPrivate)){
      if(!VALID_REPORT_KEYS.has(k)||typeof v!=='boolean')throw Error('隐私设置异常');
    }
  }
  if(!Array.isArray(data.accounts))throw Error('账户列表异常');
  const ids=new Set();
  for(const a of data.accounts){
    if(!a||typeof a!=='object'||!safeId(a.id)||typeof a.name!=='string'||!a.name||a.name.length>40||ids.has(a.id)||!Number.isSafeInteger(a.balance)||Math.abs(a.balance)>MAX_BAL_CENTS)throw Error('账户数据异常');
    if(a.desc!==undefined&&(typeof a.desc!=='string'||a.desc.length>60))throw Error('账户说明异常');
    if(a.photo!==undefined&&(typeof a.photo!=='string'||a.photo.length>=420000||!/^data:image\/jpeg;base64,[0-9a-zA-Z+/]+=*$/.test(a.photo)))throw Error('卡面图片异常');
    ids.add(a.id);
    if(a.fx!==undefined){
      if(!a.fx||typeof a.fx!=='object'||Array.isArray(a.fx))throw Error('外币子账户异常');
      for(const [c,v] of Object.entries(a.fx)){
        if(c==='CNY'||!Object.hasOwn(F.currencies,c)||!Number.isSafeInteger(v)||Math.abs(v)>MAX_BAL_CENTS)throw Error('外币余额异常');
      }
    }
  }
  if(!Array.isArray(data.rows)||!Array.isArray(data.bills)||!Array.isArray(data.quick))throw Error('账本结构异常');
  if(!Number.isSafeInteger(data.budget)||data.budget<0||data.budget>MAX_CENTS)throw Error('预算数据异常');
  const rowIds=new Set(),billIds=new Set(),paidKeys=new Set();
  for(const r of data.rows){
    if(!r||typeof r!=='object'||!safeId(r.id)||rowIds.has(r.id)||!['out','in','move','exchange'].includes(r.type)||!validDate(r.date)||!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>MAX_CENTS||!ids.has(r.from)||!validRowCat(r.type,r.cat))throw Error('流水数据异常');
    for(const flag of ['autoBill','autoMatched','homeHidden'])if(r[flag]!==undefined&&typeof r[flag]!=='boolean')throw Error('流水状态异常');
    if(r.note!==undefined&&(typeof r.note!=='string'||r.note.length>120))throw Error('流水备注异常');
    if(r.time!==undefined&&(typeof r.time!=='string'||(r.time!==''&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(r.time))))throw Error('流水时间异常');
    if((r.bill!==undefined)!==(r.due!==undefined))throw Error('关联账期异常');
    if(r.due!==undefined&&!validDate(r.due))throw Error('关联账期异常');
    if(r.bill!==undefined&&(!safeId(r.bill)||r.type!=='out'))throw Error('关联计划异常');
    if(r.bill){
      const periodKey=r.bill+':'+r.due.slice(0,7);
      if(paidKeys.has(periodKey))throw Error('同一周期账单的账期重复');
      paidKeys.add(periodKey);
    }
    if(r.billPeriod!==undefined&&![1,3,12].includes(r.billPeriod))throw Error('历史周期异常');
    if(r.quote!==undefined){
      const q=r.quote;
      if(!q||typeof q!=='object'||Array.isArray(q)||!['plan','boc','daily'].includes(q.provider))throw Error('汇率快照异常');
      if(q.provider!=='plan'&&(!Number.isFinite(q.time)||q.time<=0||q.time>=4102444800000||!Number.isFinite(Number(q.rate))))throw Error('汇率时间异常');
      if(q.method!==undefined&&(typeof q.method!=='string'||q.method.length>40))throw Error('汇率来源异常');
      if(q.derived!==undefined&&!['amount','foreign'].includes(q.derived))throw Error('汇率估算项异常');
      if(q.currency!==undefined&&!Object.hasOwn(F.currencies,q.currency))throw Error('汇率币种异常');
    }
    rowIds.add(r.id);
    if(r.type==='move'){
      if(!ids.has(r.to)||r.to===r.from)throw Error('转账流水异常');
    }else if(r.to!==undefined)throw Error('流水目标账户异常');
    if((r.type==='exchange'||(r.currency&&r.currency!=='CNY'))&&!F.foreignValid(data,r))throw Error('外币流水异常');
  }
  for(const b of data.bills){
    if(!b||typeof b!=='object'||!safeId(b.id)||billIds.has(b.id)||typeof b.name!=='string'||!b.name||b.name.length>60||![1,3,12].includes(b.period)||!validDate(b.start)||!ids.has(b.from)||!Object.hasOwn(F.currencies,b.currency)||!Number.isSafeInteger(b.amount)||b.amount<=0||b.amount>MAX_CENTS)throw Error('周期计划异常');
    for(const flag of ['auto','paused','iconLocked'])if(b[flag]!==undefined&&typeof b[flag]!=='boolean')throw Error('周期状态异常');
    if(F.wholeCurrency(b.currency)&&b.amount%100!==0)throw Error('整数币种周期金额异常');
    if(b.cnyEstimate!==undefined&&(b.currency==='CNY'||!Number.isSafeInteger(b.cnyEstimate)||b.cnyEstimate<=0||b.cnyEstimate>MAX_CENTS))throw Error('周期折合金额异常');
    if(b.auto&&!b.paused&&!F.settlement(data,b.from,b.currency))throw Error('周期计划账户未开通对应外币余额');
    if(b.icon!==undefined&&(typeof b.icon!=='string'||!Object.hasOwn(catalog,b.icon)))throw Error('周期图标异常');
    if(b.autoFrom!==undefined&&!validDate(b.autoFrom))throw Error('周期起始异常');
    if(b.autoThrough!==undefined&&!validDate(b.autoThrough))throw Error('周期进度异常');
    const cnyAmt=F.cny(b);
    if(!Number.isSafeInteger(cnyAmt)||cnyAmt<=0||cnyAmt>MAX_CENTS)throw Error('周期折合金额异常');
    billIds.add(b.id);
  }
  if(data.quick.length>6)throw Error('随手记模板异常');
  for(const q of data.quick){
    if(!q||typeof q!=='object'||Array.isArray(q)||!Object.keys(q).every(k=>QUICK_KEYS.has(k))||!ids.has(q.from)||!Number.isSafeInteger(q.amount)||q.amount<=0||q.amount>MAX_CENTS||!F.cats.out.includes(q.cat)||typeof q.note!=='string'||q.note.length>40)throw Error('随手记模板异常');
  }
  if(data.savings!==undefined&&!validSavingsEnvelope(data.savings))throw Error('本机扩展数据格式异常');
}
function readLocalLedger(preview){
  let raw,parsed;
  try{
    if(preview?.error&&preview.raw===undefined)throw preview.error;
    // The document can still be loading when another tab writes. Reuse a
    // parse only for the same bytes, including a previously bad snapshot.
    raw=localStorage.getItem(key);
    if(raw!==null){
      const unchanged=preview?.raw===raw;
      if(unchanged&&preview.error)throw preview.error;
      parsed=unchanged?preview.book:JSON.parse(raw);
      validateBook(parsed);
      db=parsed;
    }else db=F.emptyBook();
    lastSavedRaw=raw;loadErrorRaw=null;loadError=loadErrorDetail=storageError='';
    return true;
  }catch(e){
    loadErrorRaw=raw;
    // JSON syntax errors can contain a fragment of private ledger text.
    loadErrorDetail=raw===undefined?'本机存储暂时不可读':
      e?.name==='SyntaxError'?'JSON 格式损坏':e?.message||'本地数据格式异常';
    loadError=storageError='无法读取本地账本（'+loadErrorDetail+'）。仅显示临时空账本，不覆盖旧数据。';
    db=F.emptyBook();
    db.theme=recoveryAppearance(parsed?.theme);
    return false;
  }
}
const startedWithoutBook=readLocalLedger(takeOpeningLedger())&&lastSavedRaw===null;
function retryLedgerRead(){
  if(!loadError)return;
  const ok=readLocalLedger();
  pendingBackupImport=null;pendingDiskSync=false;lastSaveIssue=null;
  undo=null;slot=0;atDate=deckAnchor='';deckCache=null;
  render(false);
  if(sheet==='settings'||sheet==='backup')drawSheet();
  notify(ok?(lastSavedRaw===null?'本机尚未保存账本':'已重新读取本机账本'):loadError,'','',ok?2900:6000);
}
const bank=id=>db.accounts.find(a=>a.id===id);
const sorted=rows=>rows.slice().sort(F.compareRowsDesc);
let viewCacheVer=0;
const viewCache={ver:-1,db:null,rowsLen:-1,acctsLen:-1,billsLen:-1,pockets:null,balances:null,sortedRows:null,wallet:null,paid:null,months:new Map(),searchIdx:null,searchExtra:null};
function bumpViewCache(){
  viewCacheVer++;
  viewCache.pockets=viewCache.balances=viewCache.sortedRows=viewCache.searchIdx=viewCache.wallet=viewCache.paid=null;
  viewCache.months.clear();
}
function syncViewCache(){
  if(viewCache.ver!==viewCacheVer||viewCache.db!==db||viewCache.rowsLen!==db.rows.length||viewCache.acctsLen!==db.accounts.length||viewCache.billsLen!==db.bills.length){
    viewCache.ver=viewCacheVer;viewCache.db=db;viewCache.rowsLen=db.rows.length;viewCache.acctsLen=db.accounts.length;viewCache.billsLen=db.bills.length;
    viewCache.pockets=viewCache.balances=viewCache.sortedRows=viewCache.searchIdx=viewCache.wallet=viewCache.paid=null;
    viewCache.months.clear();
  }
}
function cachedPockets(){
  syncViewCache();
  return viewCache.pockets||(viewCache.pockets=F.pockets(db));
}
function cachedBalances(){
  syncViewCache();
  if(!viewCache.balances){
    const all=cachedPockets();
    viewCache.balances=Object.fromEntries(db.accounts.map(a=>[a.id,all[a.id].CNY]));
  }
  return viewCache.balances;
}
function cachedSortedRows(){
  syncViewCache();
  return viewCache.sortedRows||(viewCache.sortedRows=sorted(db.rows));
}
function cachedBillIndex(){
  syncViewCache();
  if(!viewCache.paid){
    const latest=new Map();
    viewCache.paid={periods:F.paidPeriods(db.rows,latest),latest};
  }
  return viewCache.paid;
}
const cachedPaidPeriods=()=>cachedBillIndex().periods;
function cachedWalletStats(){
  syncViewCache();
  if(viewCache.wallet?.day===today)return viewCache.wallet;
  const due=F.dueWindow(db,today,30,cachedPaidPeriods()),gaps=due.length?F.shortages(db,due,cachedPockets()):{};
  const bills=new Map(),recent=new Map();
  for(const bill of due){
    if(!bills.has(bill.from))bills.set(bill.from,[]);
    bills.get(bill.from).push(bill);
  }
  // The shared order is stable. Stop when every account has four rows,
  // counting transfers for both sender and recipient.
  let full=0;
  function add(id,row){
    let list=recent.get(id);
    if(!list){list=[];recent.set(id,list)}
    if(list.length<4&&list.push(row)===4)full++;
  }
  for(const row of cachedSortedRows()){
    add(row.from,row);
    if(row.to&&row.to!==row.from)add(row.to,row);
    if(full===db.accounts.length)break;
  }
  return viewCache.wallet={day:today,due,gaps,bills,recent,fx:db.accounts.some(a=>pocketCodes(a).length)};
}
function cachedMonthStats(ym){
  syncViewCache();
  let st=viewCache.months.get(ym);
  if(st)return st;
  let monthOut=0,monthIn=0;
  const dayOut=new Map(),dayIn=new Map(),dayRows=new Map(),catOut=new Map(),catIn=new Map(),acctOut=new Map(),outRows=[],inRows=[];
  // The feed, calendar and reports share one stable newest-first ordering.
  // Seek the first row in this month instead of filtering every year again.
  const rows=cachedSortedRows();
  let lo=0,hi=rows.length;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(rows[mid].date.slice(0,7)>ym)lo=mid+1;else hi=mid;
  }
  for(let i=lo;i<rows.length&&rows[i].date.startsWith(ym);i++){
    const r=rows[i];
    let dr=dayRows.get(r.date);
    if(!dr){dr=[];dayRows.set(r.date,dr)}
    dr.push(r);
    if(r.type==='out'){
      monthOut+=r.amount;
      outRows.push(r);
      dayOut.set(r.date,(dayOut.get(r.date)||0)+r.amount);
      const co=catOut.get(r.cat);
      if(co){co.count++;co.value+=r.amount}else catOut.set(r.cat,{count:1,value:r.amount});
      acctOut.set(r.from,(acctOut.get(r.from)||0)+r.amount);
    }else if(r.type==='in'){
      monthIn+=r.amount;
      inRows.push(r);
      dayIn.set(r.date,(dayIn.get(r.date)||0)+r.amount);
      const ciBucket=catIn.get(r.cat);
      if(ciBucket){ciBucket.count++;ciBucket.value+=r.amount}else catIn.set(r.cat,{count:1,value:r.amount});
    }
  }
  st={monthOut,monthIn,dayOut,dayIn,dayRows,catOut,catIn,acctOut,outRows,inRows};
  viewCache.months.set(ym,st);
  return st;
}
function cachedSearchIndex(extra=null){
  syncViewCache();
  const aliases=extra||(typeof searchAliases!=='undefined'?searchAliases:{});
  if(!viewCache.searchIdx||viewCache.searchExtra!==aliases){
    viewCache.searchExtra=aliases;
    viewCache.searchIdx=Lookup.buildIndex(db,aliases);
  }
  return viewCache.searchIdx;
}
const rand=()=>Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
const clock=()=>new Date().toTimeString().slice(0,5);
// Reuse the same decimal format on every card, calendar cell and ledger row.
const amountFormats=[0,1,2].map(min=>new Intl.NumberFormat('en-US',{minimumFractionDigits:min,maximumFractionDigits:2}));
const amt=(v,min=2)=>amountFormats[min].format(Math.abs(v)/100);
const sym={...Object.fromEntries(Object.keys(F.currencies).map(c=>[c,c+' '])),CNY:'¥',USD:'$',EUR:'€',HKD:'HK$',JPY:'JP¥',GBP:'£',AUD:'A$',CAD:'C$',SGD:'S$',CHF:'CHF ',NZD:'NZ$',KRW:'₩',THB:'฿',MOP:'MOP ',TWD:'NT$',MYR:'RM '};
const planLabel=b=>money(b.amount,sym[b.currency],F.wholeCurrency(b.currency)?0:2);
const money=(v,p='¥',digits=2)=>db.hidden?'••••':(v<0?'−':'')+p+amt(v,digits);
const big=(v,p='¥')=>{
  if(db.hidden)return '<span class="digits">••••</span>';
  let [whole,dec]=amt(v).split('.');
  return `<span class="digits" style="--mult:${Math.min(1,7/whole.length)}"><small>${v<0?'−':''}${p}</small>${whole}<small>.${dec}</small></span>`;
};
const md=d=>Number(d.slice(5,7))+'月'+Number(d.slice(-2))+'日';
const wd=d=>'周'+'日一二三四五六'[F.dt(d).getDay()];
const when=d=>{let diff=F.days(today,d);return diff===0?'今天':diff===1?'明天':diff===-1?'昨天':diff<0?md(d):diff+' 天后'};
const titleM=m=>m.slice(0,4)===today.slice(0,4)?Number(m.slice(5,7))+'月':m.slice(0,4)+'年'+Number(m.slice(5,7))+'月';
const period=p=>({1:'每月',3:'每季',12:'每年'})[p];
const fixed=(m,after=today)=>{
  const floor=after>m+'-01'?after:m+'-01';
  const next=F.nextPerBill(db,floor,cachedPaidPeriods());
  const list=[];
  for(const b of next.values())if(b.date.startsWith(m))list.push(b);
  return list.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
};
const fixedRmbReserved=list=>sum(list,b=>{const f=F.charge(db,b);return !f.missing&&f.currency==='CNY'?f.amount:0});
const sum=(list,fn)=>list.reduce((r,x)=>r+fn(x),0);
const btn=(act,content,cl='',label='')=>`<button type="button" data-a="${E(act)}" class="${cl}"${label?' aria-label="'+E(label)+'"':''}>${content}</button>`;
const iconBtn=(act,n,label,cl='glass',size=21)=>btn(act,I(n,size),'iconbtn '+cl,label);
const heading=(title,action,label='查看全部')=>`<div class="heading"><h3>${E(title)}</h3>${action?btn(action,label+I('next',14),'more'):''}</div>`;
const empty=(t,action='',label='')=>`<div class="empty">${I('note',30,1.6)}<div>${t}</div>${action?btn(action,label,'textlink'):''}</div>`;
function hideToast(onlySeat=''){
  const toast=$('#toast');
  if(!toast||onlySeat&&toast.dataset.seat!==onlySeat)return;
  clearTimeout(toastTimer);
  toast.className='';toast.inert=true;
  // Dismissal cancels the timer that would otherwise release this
  // callback and the old ledger snapshot it closes over.
  delete toast.dataset.undo;
  undo=null;
  queueQuotaNotice();
}
function notify(text,action='',label='',duration=2900){
  const toast=$('#toast'),seat=sheet||picker?'dialog':'aboveNav';
  const switched=toast.dataset.seat!==seat;
  const wasUp=!switched&&(toast.classList.contains('up')||+getComputedStyle(toast).opacity>.04);
  if(switched){
    // A dialog hint and the ledger's undo control have different anchors.
    // Retire the old surface locally before mounting a new one at the bottom.
    const style=getComputedStyle(toast);
    document.querySelectorAll('.toastExit').forEach(el=>el.remove());
    if(!reduce()&&+style.opacity>.04){
      const old=toast.cloneNode(true);
      old.removeAttribute('id');old.removeAttribute('role');
      old.setAttribute('aria-hidden','true');old.inert=true;old.className='toastExit';
      old.querySelectorAll('[data-a]').forEach(el=>el.removeAttribute('data-a'));
      Object.assign(old.style,{width:style.width,height:style.height,transform:style.transform,opacity:style.opacity,transition:'none',pointerEvents:'none'});
      toast.before(old);
      const dy=toast.dataset.seat==='aboveNav'?8:-8;
      const fade=old.animate([{opacity:style.opacity,translate:'0 0'},{opacity:0,translate:'0 '+dy+'px'}],{duration:210,easing:'ease-out',fill:'forwards'});
      fade.onfinish=fade.oncancel=()=>old.remove();
    }
    toast.style.transition='none';toast.className='';toast.dataset.seat=seat;
  }
  const size=()=>({width:getComputedStyle(toast).width,height:getComputedStyle(toast).height});
  const from=wasUp?size():null;
  clearTimeout(toastTimer);
  toast.getAnimations().filter(a=>a.id==='resizeToast').forEach(a=>a.cancel());
  toast.innerHTML=`<span>${E(text)}</span>${action?btn(action,label):''}`;
  toast.inert=false;
  const token=action==='undo'?++undoToken:0;
  if(token)toast.dataset.undo=String(token);else{delete toast.dataset.undo;undo=null}
  if(switched){
    // Commit the hidden position first. The entrance must not start from the
    // old dialog's translate even if both notifications arrive in one frame.
    void toast.offsetWidth;
    toast.style.removeProperty('transition');
  }
  toast.className='up';
  if(from&&!reduce()){
    const to=size(),label=toast.firstElementChild;
    // Measure the new message once. Clipping the message to the moving
    // capsule prevents extra line breaks while the shell is expanding.
    label.style.flex='0 0 '+getComputedStyle(label).width;
    const anim=animate(toast,[from,to],475,settle);
    anim.id='resizeToast';anim.onfinish=()=>label.style.removeProperty('flex');
    respond(label,0,3,392,.94,0,.28);
  }
  toastTimer=setTimeout(()=>{
    toast.className='';toast.inert=true;
    if(token&&toast.dataset.undo===String(token))undo=null;
    delete toast.dataset.undo;
    queueQuotaNotice();
  },duration);
}
function setDashboardInert(block){
  const nav=$('#navigation');
  if(block&&!nav.inert&&!reduce()){
    // Block input immediately, but keep the live glass until the incoming
    // sheet actually covers it. A cancelled opening cannot end a newer one.
    const pass={};nav._rise=pass;
    nav.classList.add('duringRise');
    const covered=()=>{
      if(nav._rise!==pass)return;
      nav._rise=null;nav.classList.remove('duringRise');
    };
    queueMicrotask(()=>{
      if(nav._rise!==pass)return;
      const panel=$('#pickerLayer .picker')||$('#layer .sheet');
      const rise=panel?.getAnimations().find(a=>a.effect.getKeyframes().some(f=>f.transform));
      if(rise)rise.finished.then(covered,covered);
      else covered();
    });
  }else if(!block&&nav._rise){
    nav._rise=null;nav.classList.remove('duringRise');
  }
  $('#main').inert=block;nav.inert=block;
  $('#actionBar').inert=block;
  const tools=$('#tools');if(tools)tools.inert=block;
}
function queueQuotaNotice(){
  if(!quotaPending||quotaTimer!==null)return;
  quotaTimer=setTimeout(()=>{
    quotaTimer=null;
    // Leave Undo and error messages visible for their full duration.
    // A dismissed or expired toast will wake the pending notice once.
    if(!quotaPending||document.hidden||$('#toast')?.classList.contains('up'))return;
    quotaPending=false;quotaWarned=true;
    notify('本机存储空间接近上限，建议导出备份或清理卡面照片。','','',5500);
  },320);
}
function checkStorageQuota(len){
  if(len<=3000000)quotaWarned=false;
  quotaPending=len>3500000&&!quotaWarned;
  if(quotaPending)queueQuotaNotice();
  else if(quotaTimer!==null){
    clearTimeout(quotaTimer);
    quotaTimer=null;
  }
}
function recordLedgerWrite(encoded){
  // Previewing and confirming can span other changes in this very window.
  // Drop the old payload on a successful change, including a private transfer.
  if(pendingBackupImport&&encoded!==lastSavedRaw)pendingBackupImport={expired:true};
  lastSavedRaw=encoded;
}
function saveBook(next=db,silent=false,opts={}){
  const forceRecover=!!opts.forceRecover;
  if(loadError&&!forceRecover){
    lastSaveIssue={code:'load_error',message:loadError};
    if(!silent)notify(loadError,'','',6000);
    return false;
  }
  try{validateBook(next)}
  catch(e){
    lastSaveIssue={code:'invalid',message:'账本数据校验未通过（'+(e?.message||'格式异常')+'），本次未写入。'};
    if(!silent)notify(lastSaveIssue.message,'','',6000);
    return false;
  }
  let disk=null;
  try{disk=localStorage.getItem(key)}
  catch(e){
    lastSaveIssue={code:'io',message:'无法读取本机存储，本次更改未写入。'};
    if(!silent)notify(lastSaveIssue.message,'','',6000);
    return false;
  }
  if(forceRecover){
    // An I/O failure leaves the original bytes unknown. A later successful
    // read is not evidence that the user reviewed this version.
    if(disk!==loadErrorRaw){
      lastSaveIssue=loadErrorRaw===undefined
        ?{code:'unread',message:'首次读取未成功，请重新读取并核对原账本。本次未覆盖。'}
        :{code:'conflict',message:'账本在其他窗口已变更，请刷新后再操作，本次未覆盖。'};
      if(!silent)notify(lastSaveIssue.message,'','',6000);
      return false;
    }
  }else if(disk!==lastSavedRaw){
    lastSaveIssue={code:'conflict',message:'账本在其他窗口已变更，请刷新后再操作，本次未覆盖。'};
    if(!silent)notify(lastSaveIssue.message,'','',6000);
    return false;
  }
  const encoded=JSON.stringify(next);
  try{
    localStorage.setItem(key,encoded);
    if(localStorage.getItem(key)!==encoded){
      lastSaveIssue={code:'conflict',message:'本机存储写入期间被其他窗口修改，请刷新核对。'};
      if(!silent)notify(lastSaveIssue.message,'','',6000);
      return false;
    }
  }
  catch(e){
    const isQuota=e?.name==='QuotaExceededError'||e?.code===22;
    lastSaveIssue={code:isQuota?'quota':'io',message:isQuota?'本机存储空间已满，本次更改未写入。可先导出备份或清理卡面照片。':'无法保存到本机，本次更改未写入。请检查存储空间后重试。'};
    if(!silent)notify(lastSaveIssue.message,'','',6000);
    return false;
  }
  recordLedgerWrite(encoded);db=next;storageError='';lastSaveIssue=null;pendingDiskSync=false;
  if(forceRecover){loadError='';loadErrorDetail='';loadErrorRaw=null}
  bumpViewCache();
  checkStorageQuota(encoded.length);
  return true;
}
function persist(){return saveBook(db)}
function salvageSavingsFromDisk(){
  let raw=null;
  try{raw=localStorage.getItem(key)}
  catch{return {status:'io_error',savings:null,rev:null,hasRaw:false}}
  if(raw===null)return {status:'absent',savings:null,rev:null,hasRaw:false};
  let parsed;
  try{parsed=JSON.parse(raw)}
  catch{return {status:'corrupt_json',savings:null,rev:null,hasRaw:true}}
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {status:'corrupt_json',savings:null,rev:null,hasRaw:true};
  const rev=typeof parsed.rev==='string'&&parsed.rev.length>0&&parsed.rev.length<=40&&!/[\s\u0000-\u001f<>]/.test(parsed.rev)?parsed.rev:null;
  if(!Object.hasOwn(parsed,'savings')||parsed.savings===undefined)return {status:'absent',savings:null,rev,hasRaw:true};
  if(validSavingsEnvelope(parsed.savings))return {status:'ok',savings:parsed.savings,rev,hasRaw:true};
  return {status:'corrupt_json',savings:null,rev,hasRaw:true};
}
function inspectRecoveryDisk(){
  const {status,hasRaw}=salvageSavingsFromDisk();
  return {status,hasRaw};
}
function flushPendingDiskSync(){
  if(!pendingDiskSync||sheet||picker)return false;
  pendingDiskSync=false;
  let raw=null;
  try{raw=localStorage.getItem(key)}
  catch{notify('无法读取其他窗口的更新，请刷新核对。','','',5500);return false}
  if(raw===lastSavedRaw)return false;
  if(raw===null){
    notify('账本在其他窗口被清空，请核对或导出备份。','','',6000);
    return false;
  }
  let parsed;
  try{
    parsed=JSON.parse(raw);
    validateBook(parsed);
  }catch{
    notify('其他窗口写入了异常账本数据，请刷新后核对。','','',6000);
    return false;
  }
  db=parsed;lastSavedRaw=raw;loadError=loadErrorDetail=storageError='';loadErrorRaw=null;pendingBackupImport=null;
  checkStorageQuota(raw.length);
  undo=null;slot=0;atDate=deckAnchor='';deckCache=null;
  bumpViewCache();render(true);
  notify('已同步其他窗口的账本更新');
  return true;
}
function buildDailyBackup(includePhotos=false){
  const accounts=db.accounts.map(a=>{
    const copy={...a,...(a.fx?{fx:{...a.fx}}:{}),...(a.design?{design:{...a.design}}:{})};
    if(!includePhotos){
      delete copy.photo;
      if(copy.skin==='photo')copy.skin='auto';
      if(copy.skin==='atelier'&&copy.design?.tone==='photo')copy.design={...copy.design,tone:'ink'};
    }
    return copy;
  });
  const ledger={...db,accounts};
  delete ledger.savings;
  const sha256=sha256Hex(JSON.stringify(ledger));
  const envelope={format:'yubai-backup',schemaVersion:1,appVersion:APP_VERSION,exportedAt:new Date().toISOString(),scope:'daily',includesPhotos:Boolean(includePhotos&&accounts.some(a=>!!a.photo)),sha256,ledger};
  const tag=includePhotos?'yubai-backup-photos-':'yubai-backup-';
  return {filename:tag+today+'.json',content:JSON.stringify(envelope,null,2)};
}
function parseBackupContent(name,rawText){
  if(typeof rawText!=='string'||!rawText.trim())throw Error('备份文件为空');
  if(new TextEncoder().encode(rawText).length>BACKUP_MAX_BYTES)throw Error('备份文件超过 12 MB 上限');
  let env;
  try{env=JSON.parse(rawText)}catch{throw Error('备份文件不是有效的 JSON 格式')}
  if(!env||typeof env!=='object'||Array.isArray(env)||env.format!=='yubai-backup'||env.schemaVersion!==1||env.scope!=='daily')throw Error('不是支持的鱼白日常账本备份文件');
  if(typeof env.sha256!=='string'||!/^[0-9a-f]{64}$/.test(env.sha256))throw Error('备份校验摘要缺失或格式异常');
  if(!env.ledger||typeof env.ledger!=='object'||Array.isArray(env.ledger))throw Error('备份账本内容缺失');
  if(Object.hasOwn(env.ledger,'savings'))throw Error('日常账本备份包含不支持的扩展字段，已拒绝导入');
  const actual=sha256Hex(JSON.stringify(env.ledger));
  if(actual!==env.sha256)throw Error('备份文件校验未通过，内容可能已损坏或被修改');
  validateBook(env.ledger);
  let fromDate='',toDate='';
  for(const r of env.ledger.rows){
    if(!fromDate||r.date<fromDate)fromDate=r.date;
    if(!toDate||r.date>toDate)toDate=r.date;
  }
  return {
    name:String(name||'备份文件').slice(0,80),
    ledger:env.ledger,
    summary:{
      accounts:env.ledger.accounts.length,
      rows:env.ledger.rows.length,
      bills:env.ledger.bills.length,
      fromDate,toDate,
      includesPhotos:env.ledger.accounts.some(a=>!!a.photo),
      exportedAt:typeof env.exportedAt==='string'?env.exportedAt:'',
      appVersion:typeof env.appVersion==='string'?env.appVersion:''
    }
  };
}
function downloadWebFile(filename,content,mime='application/json;charset=utf-8'){
  const blob=new Blob([content],{type:mime});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=filename;a.rel='noopener';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function startBackupExport(includePhotos=false){
  if(backupBusy)return notify('正在处理另一项备份操作');
  if(loadError)return notify('当前本地账本无法读取，请使用下方「导出原始损坏数据」排障。','','',5000);
  const {filename,content}=buildDailyBackup(includePhotos);
  if(new TextEncoder().encode(content).length>BACKUP_MAX_BYTES)return notify('备份文件超过 12 MB 上限，请尝试不含卡面照片导出。','','',5000);
  if(NATIVE&&window.Yubai?.exportBackup){
    backupBusy=true;
    try{window.Yubai.exportBackup(filename,content)}
    catch{backupBusy=false;notify('无法调用系统文件保存，请重试。')}
    return;
  }
  try{downloadWebFile(filename,content);notify('已导出日常账本备份')}
  catch{notify('浏览器未能导出备份文件，请重试。')}
}
function startRawRecoveryExport(){
  if(backupBusy)return notify('正在处理另一项备份操作');
  let raw='';
  try{raw=localStorage.getItem(key)||''}catch{return notify('无法读取本机存储中的原始数据。','','',5000)}
  if(!raw)return notify('本机存储中没有可导出的原始数据');
  const filename='yubai-raw-recovery-'+today+'.json';
  if(NATIVE&&window.Yubai?.exportBackup){
    backupBusy=true;
    try{window.Yubai.exportBackup(filename,raw)}
    catch{backupBusy=false;notify('无法调用系统文件保存，请重试。')}
    return;
  }
  try{downloadWebFile(filename,raw,'text/plain;charset=utf-8');notify('已导出原始损坏数据用于排障')}
  catch{notify('浏览器未能导出原始数据，请重试。')}
}
let backupFileInput=null;
function startBackupImport(){
  if(backupBusy)return notify('正在处理另一项备份操作');
  if(NATIVE&&window.Yubai?.importBackup){
    backupBusy=true;
    try{window.Yubai.importBackup()}
    catch{backupBusy=false;notify('无法调用系统文件选择器，请重试。')}
    return;
  }
  if(!backupFileInput){
    backupFileInput=document.createElement('input');
    backupFileInput.type='file';backupFileInput.accept='.json,application/json';backupFileInput.hidden=true;
    document.body.append(backupFileInput);
    backupFileInput.addEventListener('change',async()=>{
      const file=backupFileInput.files?.[0];backupFileInput.value='';
      if(!file)return;
      if(file.size>BACKUP_MAX_BYTES)return notify('备份文件超过 12 MB 上限');
      try{
        const text=await file.text();
        handleBackupImportPayload(file.name,text);
      }catch{notify('无法读取所选文件，请重新选择')}
    });
  }
  backupFileInput.click();
}
function handleBackupImportPayload(name,content){
  try{
    pendingBackupImport=parseBackupContent(name,content);
    if(sheet==='backup'||sheet==='settings')drawSheet();
    notify('已校验备份文件，请核对摘要后确认恢复');
  }catch(e){
    pendingBackupImport=null;
    if(sheet==='backup'||sheet==='settings')drawSheet();
    notify(e?.message||'备份文件校验失败，未改动账本','','',5500);
  }
}
function confirmBackupImport(){
  if(!pendingBackupImport)return;
  if(pendingBackupImport.expired){
    if(sheet==='backup'||sheet==='settings')drawSheet();
    return notify('预览后本机账本有更新，请重新选择备份。','','',5000);
  }
  let keepSavings=null;
  if(loadError){
    const salvage=salvageSavingsFromDisk();
    if(salvage.status==='io_error')return notify('无法读取本机存储，为保护现有数据已取消恢复，请重试。','','',5500);
    keepSavings=salvage.status==='ok'?salvage.savings:null;
  }else if(db.savings&&validSavingsEnvelope(db.savings)){
    keepSavings=db.savings;
  }
  const importedRev=typeof pendingBackupImport.ledger.rev==='string'&&pendingBackupImport.ledger.rev
    ?pendingBackupImport.ledger.rev:'imported_'+makeRev();
  const next={...pendingBackupImport.ledger,rev:importedRev,...(keepSavings?{savings:keepSavings}:{})};
  try{validateBook(next)}catch(e){return notify('恢复前校验失败：'+e.message,'','',5500)}
  // Validate and reconcile overdue plans before the single write.
  let batch;
  try{batch=F.postDue(next,today);validateBook(batch.book)}
  catch(e){return notify('恢复已取消，原账本未更改：'+e.message,'','',6000)}
  const wasRecover=!!loadError;
  if(!saveBook(batch.book,false,{forceRecover:wasRecover}))return;
  pendingBackupImport=null;
  slot=0;atDate=deckAnchor='';deckCache=null;walletId='';selected=today;repMonth=month;repType='out';clearSentence();undo=null;
  render(false);
  const billNotice=dueMessage(batch);
  if(sheet==='backup'||sheet==='settings')drawSheet();
  notify('已从备份恢复日常账本'+(billNotice?' · '+billNotice:''),'','',billNotice?6000:4500);
  haptic('save');
}
function recoverResetBook(){
  if(!loadError)return;
  const salvage=salvageSavingsFromDisk();
  if(salvage.status==='io_error')return notify('无法读取本机存储，为保护现有数据已取消重建，请重试。','','',5500);
  const keepSavings=salvage.status==='ok'?salvage.savings:null;
  const fresh={...F.emptyBook(),...(salvage.rev?{rev:salvage.rev}:{}),...(keepSavings?{savings:keepSavings}:{})};
  if(!saveBook(fresh,false,{forceRecover:true}))return;
  pendingBackupImport=null;
  slot=0;atDate=deckAnchor='';deckCache=null;walletId='';selected=today;repMonth=month;repType='out';clearSentence();undo=null;
  const cleared=clearApiConfig();
  render(false);
  if(sheet==='recoverReset')back();
  if(sheet==='backup'||sheet==='settings')drawSheet();
  notify(cleared?'已重建空白日常账本':'账本已重建，密钥未能清除，请到 AI 接口重试','','',5000);
  haptic('save');
}
window.yubaiBackupResult=res=>{
  backupBusy=false;
  if(!res||typeof res!=='object')return;
  if(res.reason==='cancelled')return;
  if(!res.ok){
    const msg=res.message||({busy:'正在处理另一项备份操作',too_large:'备份文件超过 12 MB 上限',unavailable:'设备未提供系统文件选择器',invalid:'文件路径或内容无效',io:'文件读写失败，请检查存储权限与空间'})[res.reason]||'备份操作未完成';
    return notify(msg,'','',5000);
  }
  if(res.mode==='export')notify('已保存备份文件'+(res.name?'：'+res.name:''));
  else if(res.mode==='import')handleBackupImportPayload(res.name,res.content);
};
let lastRulerBuzz=0;
function haptic(kind='select'){
  if(!NATIVE||!window.Yubai||db.haptics===false)return;
  if(kind==='ruler'){
    const now=performance.now();if(now-lastRulerBuzz<50)return;
    lastRulerBuzz=now;
  }
  window.Yubai.tap(kind);
}
// Android's WebView can report the host's fixed light launch theme. Read
// the device setting once, then keep it current via configuration changes.
const colorPreference=matchMedia('(prefers-color-scheme: dark)');
let deviceNight=NATIVE?window.Yubai?.systemDark?.():undefined;
let rememberedAppearance,appearancePass=null;
function resolveTheme(preference){
  if(preference!=='auto')return preference||'light';
  return (deviceNight??colorPreference.matches)?'dark':'light';
}
window.yubaiSystemTheme=dark=>{
  if(!NATIVE||typeof dark!=='boolean')return;
  deviceNight=dark;
  if(db.theme==='auto')theme();
};
function theme(){
  displayMode=resolveTheme(db.theme);
  // Restoration and a text share can create a new Android surface before
  // WebView is ready. Remember only the mode, never any ledger data.
  const preference=db.theme||'light';
  if(NATIVE&&!loadError&&window.Yubai?.rememberAppearance&&rememberedAppearance!==preference){
    window.Yubai.rememberAppearance(preference);
    rememberedAppearance=preference;
  }
  const root=document.documentElement;
  // Rendering a new page with the same palette need not invalidate Android
  // system bars via the synchronous WebView bridge.
  if(root.dataset.theme===displayMode)return;
  const redirected=appearancePass?.redirect();
  // A category animation samples the previous painted colour. Discard
  // that sample on a palette change, also for suspended or exiting forms.
  if(root.dataset.theme)for(const head of $$('.entryHead'))head._tint?.cancel();
  const animate=!!root.dataset.theme&&!redirected&&!reduce()&&!document.hidden;
  const settings=animate&&$('#layer>.sheet[data-screen=settings]');
  if(settings)markAppearanceEdges(settings);
  root.classList.toggle('paletteReady',!!settings);
  if(animate&&!settings)startWindowAppearance(root.dataset.theme==='dark');
  root.dataset.theme=displayMode;
  delete root.dataset.opening;
  document.querySelector('meta[name=theme-color]').content=displayMode==='dark'?'#121a26':'#edf1f6';
  if(NATIVE&&window.Yubai)window.Yubai.dark(displayMode==='dark');
}
function resize(){
  uncoverWallet();
  let w=innerWidth,h=innerHeight,desktop=w>690&&!NATIVE;
  document.body.classList.toggle('desktop',desktop);
  let scale=desktop?Math.min(1.16,(h-52)/890,(w-190)/430):1;
  $('#device').style.setProperty('--scale',scale);
}
let lastInsets='';
function keepFocusVisible(){
  const el=document.activeElement;
  if(!el?.matches('input,textarea'))return;
  const box=el.closest('.formScroll,.sheet,.picker');
  if(!box)return;
  const b=box.getBoundingClientRect(),field=el.getBoundingClientRect();
  const bar=box.querySelector(':scope > .sheetHead,:scope > .pickerHead');
  const roomTop=(bar?bar.getBoundingClientRect().bottom:b.top)+10;
  if(field.bottom>b.bottom-12)box.scrollTop+=field.bottom-b.bottom+12;
  else if(field.top<roomTop)box.scrollTop-=roomTop-field.top;
}
function yieldKeyboard(){
  const app=$('#app');
  if(!app.classList.contains('typing'))return;
  document.activeElement?.blur();
  app.classList.remove('typing');
  app.classList.add('leavingIme');
}
window.yubaiInsets=(left,top,right,bottom,keyboard)=>{
  const app=$('#app'),ratio=window.devicePixelRatio||1;
  const signature=[left,top,right,bottom,keyboard,ratio].join(',');
  if(lastInsets===signature)return;
  uncoverWallet();
  const typing=keyboard>bottom;
  const target=$('#pickerLayer .picker')||$('#layer .sheet');
  const wasTyping=app.classList.contains('typing');
  // An input method can change height without disappearing (suggestions,
  // symbols, handwriting). Pick up the current position even mid-flight.
  const resizeIme=typing&&wasTyping&&Math.abs(parseFloat(app.style.getPropertyValue('--keyboard'))-keyboard/ratio)>1;
  const held=lastInsets&&target&&drag?.panel===target?drag:null;
  const retarget=lastInsets&&target&&!held&&!reduce()&&!app.classList.contains('leavingIme')&&(wasTyping!==typing||resizeIme);
  const oldTop=held||retarget?target.getBoundingClientRect().top:0;
  lastInsets=signature;
  heroHeight=0;
  // System bars can resize a stationary scroller without a resize or scroll event.
  if(tab==='home'&&app.classList.contains('scrolled'))requestAnimationFrame(()=>{
    if(tab==='home'&&!heroHeight)scrollChanged();
  });
  if(!typing)app.classList.remove('leavingIme');
  if(typing&&app.classList.contains('leavingIme'))return;
  app.classList.add('edge');
  app.classList.toggle('typing',typing);
  // Android reports physical pixels. The scene stays full bleed, including under a dimmer.
  for(const [name,px] of Object.entries({left,top,right,bot:typing?0:bottom,keyboard:typing?keyboard:0,navInset:bottom})){
    app.style.setProperty('--'+name,(px/ratio)+'px');
  }
  if(held)anchorHeldPanel(held,oldTop);
  else if(retarget){
    target.getAnimations().forEach(a=>a.cancel());target.classList.remove('slide','nested','reverse');
    const dy=(oldTop-target.getBoundingClientRect().top)/screenScale();
    if(Math.abs(dy)>1){
      const motion=animate(target,[{transform:'translateY('+dy+'px)'},{transform:'none'}],425,'cubic-bezier(.35,.1,.24,1.065)');
      // The keyboard is still up, so its normal exit filler is stationary.
      if(resizeIme&&dy<0)trackSheetFill(target,dy,motion);
    }
  }
  if(typing)requestAnimationFrame(keepFocusVisible);
  if(tab==='wallet'&&$('#main .stack')){
    if(sheet||picker)walletLayoutDirty=true;
    else layoutWallet();
  }
};
document.addEventListener('focusin',e=>{
  const app=$('#app');
  if(e.target.matches('textarea,input')&&app.classList.contains('leavingIme')){
    app.classList.remove('leavingIme');app.classList.add('typing');
  }
  if(app.classList.contains('typing'))requestAnimationFrame(keepFocusVisible);
});
function frame(){
  document.body.classList.toggle('native',NATIVE);
  if(NATIVE&&window.Yubai?.insets)window.yubaiInsets(...JSON.parse(window.Yubai.insets()));
  resize();
  $('#actionBar').innerHTML=iconBtn('search','search','搜索流水','glass',22)+iconBtn('add','write','手动记账','glass',22)+iconBtn('settings','gear','设置','glass',22);
  $('#status').innerHTML=`<b>${clock()}</b><i></i><span><svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor"><path d="M0 8h3v4H0zM4.5 6h3v6h-3zM9 3h3v9H9zM13.5 0h3v12h-3z"/></svg><svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor"><path d="M0 3q8-6 16 0l-1.8 2q-6-4.6-12.4 0ZM3 6.4q5-4 10 0l-1.8 2q-3.2-2.6-6.4 0ZM6 9.6q2-1.7 4 0L8 12Z"/></svg><b>86</b></span>`;
  $('#intro').innerHTML=`<div class="logotype">${fish(43)}鱼白</div><div class="plate">个人账本　/　正式版 ${APP_VERSION}</div>`;
  $('#tools').innerHTML=`<div class="toolhead">试一试</div>`+[['guide','note','新手教程'],['assistant','ai','一句话记账'],['bills','ticket','周期账单'],['theme','moon','切换明暗']].map(([a,n,t])=>btn(a,I(n,18)+t,'tool')).join('');
}
let deckCache=null,deckAnchor='';
let lastPage='';
function render(keep=true,navigation=false){
  // Pure navigation only changes the active page. Explicit renders, mutations,
  // rollovers and cross-window sync still invalidate all derived ledger data.
  if(navigation)syncViewCache();else bumpViewCache();
  const entering=lastPage!==tab&&!!lastPage;lastPage=tab;
  const snapshot=tab==='home'&&!entering&&keep?captureFeed():null;
  resetMotion();deckCache=null;
  const y=keep?$('#main').scrollTop:0;
  theme();
  // Read the lens while the previous layout is still current. Batch the
  // active-label weight change with the new page's first layout pass.
  renderNavigation();
  $('#main').innerHTML=({home,calendar,report,wallet})[tab]();
  if(tab==='home')setupDeck();
  heroHeight=tab==='home'?($('#main').firstElementChild?.offsetHeight||0):0;
  if(tab==='wallet'){walletLayoutDirty=false;layoutWallet()}
  if(tab==='report')bindReadout();
  if(entering)enterPage();
  $('#app').dataset.tab=tab;
  $('#main').scrollTop=y;
  moveFeed(snapshot);
  scrollChanged(entering);
  setupReveals();
}
function scrollChanged(entering=false){
  const app=$('#app'),main=$('#main'),y=main.scrollTop;
  const homeHero=tab==='home'?(heroHeight||(heroHeight=main.firstElementChild?.offsetHeight||0)):0;
  if(tab==='wallet'&&db.accounts.length>14)showWalletFaces(y);
  updateTopEdge(y,homeHero);
  if(openRow)closeRecent();
  app.classList.toggle('scrolled',y>28);
  // The lower white paper can reach the status bar as the overview scrolls up.
  app.classList.toggle('paperEdge',tab==='home'&&y>28&&y>=homeHero);
}
function rowItem(r,showDate=true,swipe=false){
  let who=bank(r.from).name+(r.type==='move'?' → '+bank(r.to).name:'');
  const value=valueLabel(r),compact=isFx(r)&&value.length>=14;
  const title=`<span class="grow"><strong>${E(r.note||r.cat)}</strong><small>${showDate?(r.date===today?'今天':md(r.date))+' ':''}${r.autoBill?'自动记账':E(r.time||'')} · ${E(who)}${r.type==='exchange'?' · '+E(r.cat):''}</small></span>`;
  return btn('row:'+r.id,`${ci(r.cat,42)}${swipe?`<span class="rowClip">${title}</span>`:title}<span class="value ${r.type}${compact?' longFx':''}">${db.hidden?'':({in:'+',out:'−',move:'',exchange:''})[r.type]}${value}${isFx(r)?'<small>'+(r.type==='exchange'?'↔ ':r.quote?.derived==='amount'&&!db.hidden?'约 ':'折合 ')+money(r.amount)+'</small>':''}</span>`,'row ticketrow');
}
function listRows(rows,showDate=true){return rows.length?`<div class="rows">${sorted(rows).map(r=>rowItem(r,showDate)).join('')}</div>`:empty('还没有记录','add','记一笔')}
function billLine(b,action='bill'){
  return btn(action+':'+b.id+':'+(b.date||b.start),`${brand(billIcon(b),41)}<span class="grow"><strong>${E(b.name)}${b.auto&&!b.paused?'<em class="autoTag">自动</em>':''}</strong><small>${b.paused?'已暂停':md(b.date||b.start)+' · '+period(b.period)} · ${E(bank(b.from).name)}</small></span><span class="value">${planLabel(b)}</span>${I('next',15)}`,'row');
}
function schedules(start){
  const first=Object.create(null),occurs=new Set(),paidMap=cachedPaidPeriods();
  for(const bill of db.bills){
    if(bill.paused)continue;
    let i=F.cycleIndex(bill,start),seen=0;
    const paid=paidMap.get(bill.id);
    while(seen<2){
      const date=F.occurrence(bill,i++);
      if(date>'2100-12-31')break;
      if(date<start||F.autoHandled(bill,date)||paid?.has(date.slice(0,7)))continue;
      if(!seen)first[bill.id]={...bill,date};
      occurs.add(date);seen++;
    }
  }
  return {upcoming:Object.values(first).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0),occurs};
}
function getStack(){
  const anchor=deckAnchor||today;
  if(deckCache?.anchor!==anchor)deckCache={anchor,...schedules(anchor)};
  const {upcoming,occurs}=deckCache;
  slot=Math.min(slot,Math.max(0,upcoming.length-1));
  return {upcoming,b:upcoming[slot],occurs};
}
function ticket(b,detail=false){
  const c=F.cny(b),price=b.currency==='CNY'?period(b.period)+'扣款':planLabel(b)+' / '+period(b.period).slice(1);
  return `<div class="paper ${detail?'large':''}" style="--tint:${serviceColors[billIcon(b)]||serviceColors.generic}">
    ${detail?'':`<i class="ticketShade" aria-hidden="true"></i><div class="sidePrint"><span>${b.date.slice(5).replace('-','.')}</span></div>`}
    <div class="ticketPrint"><span>${b.date.slice(5).replace('-',' / ')}</span><span>${b.paused?'已暂停':when(b.date)}</span></div>
    <div class="stub">${brand(billIcon(b),48)}<b>${E(b.name)}</b></div>
    <div class="perforation"></div>
    <div class="stubPrice">${big(c,isFx(b)?'≈¥':'¥')}<span>${price}</span></div>
  </div>`;
}
function emptyTicket(d){
  const past=cachedMonthStats(d.slice(0,7)).dayRows.get(d)||[];
  return btn(past.length?'day:'+d:'newBill:'+d,`<div class="paper only">${I(past.length?'note':'calendar',37)}<b>${md(d)} · ${wd(d)}</b><span>${past.length?past.length+' 笔流水':'这天没有待扣账单'}</span><div class="perforation"></div>${past.length?big(F.total(past,d).out):'<strong>＋ 添加周期账单</strong>'}</div>`,'topcard calendarStub');
}
function fanContent(base=slot){
  const {b,upcoming}=getStack(),n=upcoming.length;
  if(!b||atDate)return emptyTicket(atDate||today);
  const count=Math.min(n,7),offset=-Math.floor((count-1)/2);
  const cards=Array.from({length:count},(_,i)=>{
    const side=i+offset,index=(base+side+n)%n,plan=upcoming[index];
    const label=side?'切换到 '+plan.name:'查看 '+plan.name+' 账单';
    return btn(side?'slot:'+index:'bill:'+plan.id+':'+plan.date,ticket(plan),'leaf '+(side?'rear':'topcard'),label)
      .replace('<button',`<button data-rel="${side}" data-index="${index}" style="--inkmark:${serviceColors[billIcon(plan)]||serviceColors.generic}"`);
  }).join('');
  return `<div class="pile">${cards}</div>`;
}
function pagerSlot(index,count){
  const start=Math.max(0,Math.min(count-7,index-3));
  return index-start;
}
function pageMarks(){
  const {upcoming}=getStack(),n=upcoming.length;
  if(atDate||n<2)return '';
  const current=pagerSlot(slot,n),start=slot-current;
  const dots=upcoming.slice(start,start+7).map((b,i)=>btn('slot:'+(start+i),'<i></i>',i===current?'on':'',b.name)).join('');
  return `<span class="pagerTrack">${dots}<i class="pagerLens" aria-hidden="true" style="--pos:${current}"></i></span>`;
}
function scrubPager(value,n){
  const dot=$('.pagerLens');
  if(!dot||n<2)return;
  const a=Math.floor(slot+value),t=slot+value-a;
  const start=pagerSlot((a%n+n)%n,n),end=pagerSlot(((a+1)%n+n)%n,n);
  const travel=Math.abs(end-start)>1?t*t*(3-2*t):t;
  dot.style.setProperty('--pos',start+(end-start)*travel);
  dot.style.setProperty('--pull',1+.43*Math.sin(t*Math.PI));
}
function tickContent(center){
  const {occurs}=getStack();
  return Array.from({length:41},(_,i)=>{
    const x=F.shift(center,i-20);
    return btn('tick:'+x,`<i></i><span>${x===today?'今':Number(x.slice(8))}</span>${occurs.has(x)?'<em></em>':''}`,i===20?'chosen':'',md(x));
  }).join('');
}
function deckDate(){return atDate||getStack().b?.date||today}
function deck(){
  const d=deckDate();
  return `<div class="deckArea">
    <div class="fan" id="fan">${fanContent()}</div>
    <div class="hero-tools">${btn('bills',I('ticket',18)+'周期账单'+I('next',15),'mini')}

      <div class="pagers">${pageMarks()}</div>
      ${btn('today',I('today',17)+'今天','mini')}
    </div>
    <div class="scale" id="scale" role="group" aria-label="日期尺"><div class="rail">${tickContent(d)}</div><div class="needle"></div></div></div>`;
}
function home(){
  const {monthIn:inc,monthOut:out}=cachedMonthStats(month),percent=db.budget?Math.round(out*100/db.budget):0;
  let left=db.budget-out,rest=F.span(month)-Number(today.slice(-2))+1;
  const due=fixed(month),held=sum(due,F.cny),rmbHeld=fixedRmbReserved(due);
  return `<div class="hero">
    <header class="homehead">${btn('marks',fish(32)+'鱼白','logotype','更换鱼白标志')}
    </header>
    <div id="deck">${deck()}</div>
  </div>
  <div class="panel">
    ${btn('pull','<i></i>','handle','展开概览')}
    <div class="totals">
      <div><div class="kicker">${Number(month.slice(-2))} 月支出 ${iconBtn('hide',db.hidden?'hide':'eye','显示或隐藏金额','bare',18)}</div>${big(out)}</div>
      <div class="right"><span>本月收入</span><b class="in">${db.hidden?'':'+'}${money(inc)}</b></div>
    </div>
    ${!db.budget?btn('budget','<div class="budgetLine"><strong>设置月度预算</strong>'+I('next',16)+'</div><div class="track"><i style="width:0%"></i></div><div class="budgetFoot"><span>设置后查看每天还能花多少</span></div>','budget'):btn('budget',`<div class="budgetLine"><strong>${left<0?'超出预算':'剩余预算'}　${money(Math.abs(left))}</strong><span>${db.hidden?'••':('已用 '+percent+'%')}</span></div><div class="track"><i style="width:${db.hidden?0:Math.min(100,out*100/db.budget).toFixed(3)}%"></i></div><div class="budgetFoot"><span>${held?'预留待扣 '+money(held):'月预算 '+money(db.budget)}</span><span>日均可用 ${money(Savings.daily(db,db.budget,out,held,rest,rmbHeld,cachedBalances()))} ${I('next',14)}</span></div>`,'budget '+(left<0?'over':percent>=80?'near':''))}
    ${heading('随手记','quickEdit',db.quick.length?'编辑':'添加模板')}
    ${!db.quick.length?btn('quick:add',I('plus',17)+' 添加常用支出，一点就记','firstQuick'):''}
    <div class="shortcuts">${db.quick.map((q,i)=>btn('quick:'+i,ci(q.cat,34)+`<div><strong>${E(q.note)}</strong><small>${money(q.amount,'¥',0)}</small></div>`)).join('')}</div>
    ${recentFeed()}
    <div class="footnote">数据仅存本机　${btn('guide','新手教程','textlink')}</div>
  </div>`;
}
