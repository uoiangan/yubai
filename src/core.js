const F=(()=>{
  const pad=n=>String(n).padStart(2,'0');
  const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  const dt=s=>new Date(s+'T12:00:00');
  const shift=(s,n)=>{let d=dt(s);d.setDate(d.getDate()+n);return iso(d)};
  const days=(a,b)=>Math.round((dt(b)-dt(a))/86400000);
  const span=m=>new Date(...m.split('-').map(Number),0).getDate();
  const month=(s,n)=>{const d=dt(s.slice(0,7)+'-01');d.setMonth(d.getMonth()+n);return iso(d).slice(0,7)};
  const cats={out:['餐饮','饮品','交通','购物','日用','学习','娱乐','订阅','通讯','医疗','居住','其他'],in:['生活费','工资','兼职','奖金','红包','其他']};
  const ids=['wx','ali','bank','school','cash'];
  function calc(s){
    if(typeof s!=='string'||s.length>80||!/^\d{1,8}(\.\d{1,2})?([+-]\d{1,8}(\.\d{1,2})?)*$/.test(s))return null;
    let n=0;
    for(const m of s.matchAll(/([+-]?)(\d{1,8})(?:\.(\d{1,2}))?/g)){
      const cents=Number(m[2])*100+Number((m[3]||'').padEnd(2,'0'));
      n+=m[1]==='-'?-cents:cents;
    }
    return n>0&&n<=9999999999?n:null;
  }
  function total(rows,m){
    let inc=0,out=0;
    for(const r of rows) if(r.date.startsWith(m)){if(r.type==='in')inc+=r.amount;else if(r.type==='out')out+=r.amount;}
    return {inc,out};
  }
  const currencies=Object.freeze({CNY:'人民币',USD:'美元',HKD:'港币',EUR:'欧元',JPY:'日元',GBP:'英镑',AUD:'澳元',CAD:'加元',SGD:'新加坡元',CHF:'瑞士法郎',NZD:'新西兰元',KRW:'韩元',THB:'泰铢',MOP:'澳门元',TWD:'新台币',MYR:'马来西亚林吉特',
    AED:'阿联酋迪拉姆',BND:'文莱元',BRL:'巴西雷亚尔',CZK:'捷克克朗',DKK:'丹麦克朗',
    HUF:'匈牙利福林',IDR:'印尼卢比',ILS:'以色列谢克尔',INR:'印度卢比',KHR:'柬埔寨瑞尔',
    KZT:'哈萨克斯坦坚戈',MNT:'蒙古图格里克',MUR:'毛里求斯卢比',MXN:'墨西哥比索',NOK:'挪威克朗',
    NPR:'尼泊尔卢比',PHP:'菲律宾比索',PKR:'巴基斯坦卢比',PLN:'波兰兹罗提',QAR:'卡塔尔里亚尔',
    RON:'罗马尼亚列伊',RSD:'塞尔维亚第纳尔',RUB:'卢布',SAR:'沙特里亚尔',SEK:'瑞典克朗',
    TRY:'土耳其里拉',VND:'越南盾',ZAR:'南非兰特',ZMW:'赞比亚克瓦查'});
  const wholeCurrency=c=>c==='JPY'||c==='KRW'||c==='VND';
  function minor(value,code,allowSigned=false){
    if(!Object.hasOwn(currencies,code)||typeof value!=='string')return null;
    const m=/^(-?)(\d{1,8})(?:\.(\d{1,2}))?$/.exec(value.trim());
    if(!m||m[1]&&!allowSigned)return null;
    const cents=Number(m[2])*100+Number((m[3]||'').padEnd(2,'0'));
    if(wholeCurrency(code)&&cents%100||(!allowSigned&&cents===0))return null;
    return m[1]&&cents?-cents:cents;
  }
  function foreignValid(db,r,accountMap=null){
    const type=r.type;
    if(!(type==='out'||type==='in'||type==='exchange')||(type==='exchange'&&r.direction!=='buy'&&r.direction!=='sell'))return false;
    const c=r.currency,a=accountMap?accountMap.get(r.from):db.accounts.find(a=>a.id===r.from);
    const cnyOnly=r.settlement==='CNY';
    if(r.settlement!=null&&!cnyOnly&&r.settlement!==c||cnyOnly&&type==='exchange')return false;
    return c!=='CNY'&&Object.hasOwn(currencies,c)&&!!a&&(cnyOnly||!!a.fx&&Object.hasOwn(a.fx,c))
      &&Number.isSafeInteger(r.amount)&&r.amount>0&&r.amount<=9999999999
      &&Number.isSafeInteger(r.foreign)&&r.foreign>0&&r.foreign<=9999999999
      &&(!wholeCurrency(c)||r.foreign%100===0);
  }
  function pockets(db){
    const accountMap=new Map();
    const result=Object.fromEntries(db.accounts.map(a=>{accountMap.set(a.id,a);return [a.id,{CNY:a.balance,...a.fx}]}));
    for(const r of db.rows){
      const wallet=result[r.from];
      if(r.type==='exchange'||r.currency&&r.currency!=='CNY'){
        if(!foreignValid(db,r,accountMap))throw Error('外币流水缺少有效币种、账户或金额');
        if(r.type==='exchange'){
          const sign=r.direction==='buy'?1:-1;
          wallet.CNY-=sign*r.amount;wallet[r.currency]+=sign*r.foreign;
        }else if(r.settlement==='CNY')wallet.CNY+=(r.type==='in'?1:-1)*r.amount;
        else wallet[r.currency]+=(r.type==='in'?1:-1)*r.foreign;
      }else{
        wallet.CNY+=(r.type==='in'?1:-1)*r.amount;
        if(r.type==='move')result[r.to].CNY+=r.amount;
      }
    }
    return result;
  }
  function balances(db){
    const all=pockets(db);
    return Object.fromEntries(db.accounts.map(a=>[a.id,all[a.id].CNY]));
  }
  const foreignCodes=Object.keys(currencies).filter(c=>c!=='CNY');
  const foreignUnits=new RegExp(foreignCodes.map(c=>currencies[c]).join('|')+'|(?:^|[^a-z])(?:'+foreignCodes.join('|')+')(?:$|[^a-z])','i');
  const foreignText=s=>{
    const t=s.normalize('NFKC');
    return foreignUnits.test(t)||/购汇|换汇|结汇|外汇|外币|美金|美刀|美分|港元|日[币圆]|韩币|澳币|加币|新币|纽币|澳[门門]元|[臺台]币|林吉特|[€$£₩฿₪₺₸₮₱₹₽₫៛]/.test(t);
  };
  function occurrence(b,i){
    const m=month(b.start,b.period*i);
    return m+'-'+pad(Math.min(span(m),Number(b.start.slice(8))));
  }
  // A cadence is anchored to its original start day, never to a shortened
  // February or the date on which the app happened to be reopened.
  function cycleIndex(b,date){
    if(![1,3,12].includes(b.period))throw Error('扣款周期无效');
    const n=(Number(date.slice(0,4))-Number(b.start.slice(0,4)))*12+Number(date.slice(5,7))-Number(b.start.slice(5,7));
    return Math.max(0,Math.floor(n/b.period));
  }
  function autoHandled(b,date){
    // A deleted automatic row stays deleted. A change of due day in an
    // already processed month must not debit that subscription a second time.
    return !!b.autoThrough&&date.slice(0,7)<=b.autoThrough.slice(0,7);
  }
  function settlement(db,accountOrId,currency,row=null){
    const a=typeof accountOrId==='string'?db.accounts.find(x=>x.id===accountOrId):accountOrId;
    if(!a||!Object.hasOwn(currencies,currency))return '';
    if(currency==='CNY')return 'CNY';
    if(row?.id&&row.settlement==='CNY'&&db.rows.some(o=>o.id===row.id&&o.from===a.id&&o.currency===currency&&o.settlement==='CNY'))return 'CNY';
    const codes=Object.keys(a.fx||{});
    return codes.includes(currency)?currency:!codes.length?'CNY':'';
  }
  function sameCharge(a,b){
    const norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase();
    const sa=a.settlement||(a.currency&&a.currency!=='CNY'?a.currency:'CNY');
    const sb=b.settlement||(b.currency&&b.currency!=='CNY'?b.currency:'CNY');
    return a.type==='out'&&b.type==='out'&&a.date===b.date&&a.from===b.from&&
      (a.currency||'CNY')===(b.currency||'CNY')&&sa===sb&&
      (a.foreign||a.amount)===(b.foreign||b.amount)&&!!norm(a.note)&&norm(a.note)===norm(b.note);
  }
  function compareRowsDesc(a,b){
    if(a.date!==b.date)return a.date>b.date?-1:1;
    const ta=a.time||'',tb=b.time||'';
    return ta>tb?-1:ta<tb?1:0;
  }
  function paidPeriods(rows,latest=null){
    const map=new Map();
    for(const r of rows){
      if(latest&&r.bill){
        const prev=latest.get(r.bill);
        // Recent history follows the ledger. Only the paid set below
        // follows the billing cycle, which can be prepaid or paid late.
        if(!prev||compareRowsDesc(r,prev)<0)latest.set(r.bill,r);
      }
      if((r.type&&r.type!=='out')||!r.bill||!r.due)continue;
      let set=map.get(r.bill);
      if(!set){set=new Set();map.set(r.bill,set)}
      set.add(r.due.slice(0,7));
    }
    return map;
  }
  function autoRowId(billId,due,usedIds){
    let base='auto_'+billId+'_'+due;
    if(base.length>64){
      let h=2166136261;
      for(let k=0;k<billId.length;k++){h^=billId.charCodeAt(k);h=Math.imul(h,16777619)>>>0}
      base='auto_'+billId.slice(0,32)+'_'+h.toString(36)+'_'+due;
    }
    let id=base,n=2;
    while(usedIds.has(id)){
      const suffix='_'+(n++);
      id=base.slice(0,64-suffix.length)+suffix;
    }
    usedIds.add(id);
    return id;
  }
  // Pure batch: save the rows and progress markers together in the same
  // ledger write. No network, native alarm or dependency on the current time.
  function postDue(db,day){
    let rows=db.rows,matched=0,changed=false;
    const additions=[];
    // Most foreground/clock checks have no due dates. Only index history
    // when the first unprocessed date actually needs a match.
    let paidMap,usedIds,accountMap,unmatchedByDate;
    function indexExpenses(){
      usedIds=new Set();
      accountMap=new Map(db.accounts.map(a=>[a.id,a]));
      unmatchedByDate=new Map();
      for(let idx=0;idx<rows.length;idx++){
        const r=rows[idx];
        usedIds.add(r.id);
        if(r.bill||r.type!=='out')continue;
        let bucket=unmatchedByDate.get(r.date);
        if(!bucket){bucket=[];unmatchedByDate.set(r.date,bucket)}
        bucket.push(idx);
      }
    }
    const bills=db.bills.map(b=>{
      if(!b.auto||b.paused)return b;
      if(!b.start||iso(dt(b.start))!==b.start||![1,3,12].includes(b.period))throw Error('扣款日期或周期无效');
      const from=b.autoFrom||day;
      if(from>day||b.start>day||autoHandled(b,day))return b;
      let last=b.autoThrough;
      const after=last&&last>from?last:from;
      for(let i=cycleIndex(b,after);;i++){
        const due=occurrence(b,i);
        if(due>day)break;
        if(due<from||autoHandled(b,due))continue;
        last=due;
        const ym=due.slice(0,7);
        if(!paidMap)paidMap=paidPeriods(rows);
        let paid=paidMap.get(b.id);
        if(paid?.has(ym))continue;
        if(!usedIds)indexExpenses();
        const settled=settlement(db,accountMap.get(b.from),b.currency);
        if(!settled)throw Error('该账户未开通 '+b.currency+' 余额，请先添加或更换账户');
        const item={id:autoRowId(b.id,due,usedIds),bill:b.id,billPeriod:b.period,due,date:due,time:'',autoBill:true,
          type:'out',cat:'订阅',note:b.name,from:b.from,amount:cny(b)};
        if(!Number.isSafeInteger(item.amount)||item.amount<=0||item.amount>9999999999)throw Error('扣款金额无效');
        if(b.currency!=='CNY'){
          Object.assign(item,{foreign:b.amount,currency:b.currency,settlement:settled,
            quote:{provider:'plan',derived:'amount',currency:b.currency,n:item.amount,d:b.amount,rate:item.amount/b.amount,
              method:b.cnyEstimate?'按账单折合预算':'按示例汇率估算'}});
          if(!foreignValid(db,item,accountMap))throw Error('外币扣款信息无效');
        }
        if(!paid){paid=new Set();paidMap.set(b.id,paid)}
        paid.add(ym);
        // One existing expense can satisfy at most one plan. Keep its ID,
        // date, category, notes and actual CNY value intact.
        const bucket=unmatchedByDate.get(due);
        let index=-1;
        if(bucket){
          for(const idx of bucket){
            if(!rows[idx].bill&&sameCharge(rows[idx],item)){index=idx;break}
          }
        }
        if(index!==-1){
          if(rows===db.rows)rows=rows.slice();
          rows[index]={...rows[index],bill:b.id,billPeriod:b.period,due,autoMatched:true};matched++;
        }else additions.push(item);
      }
      if(last===b.autoThrough&&b.autoFrom)return b;
      changed=true;
      return {...b,autoFrom:from,autoThrough:last};
    });
    additions.sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:0);
    const book=changed?{...db,bills,rows:additions.concat(rows)}:db;
    return {book,added:additions.length,matched};
  }
  function upcoming(db,start,count,paidMap=null){
    const all=[],paidByBill=paidMap||paidPeriods(db.rows);
    for(const b of db.bills){
      if(b.paused)continue;
      const paid=paidByBill.get(b.id);
      for(let i=cycleIndex(b,start),found=0;found<count;i++){
        let date=occurrence(b,i);
        if(date>'2100-12-31')break;
        if(date<start||autoHandled(b,date)||paid?.has(date.slice(0,7)))continue;
        all.push({...b,date});found++;
      }
    }
    return all.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0).slice(0,count);
  }
  // A short window can include two monthly occurrences in February.
  // Stop at its far edge instead of generating O(plan count²) future rows.
  function dueWindow(db,start,length,paidMap=null){
    if(!Number.isInteger(length)||length<1||length>366)throw Error('待扣范围无效');
    const end=shift(start,length),paid=paidMap||paidPeriods(db.rows),all=[];
    for(const b of db.bills){
      if(b.paused||b.start>=end)continue;
      const done=paid.get(b.id);
      for(let i=cycleIndex(b,start);;i++){
        const date=occurrence(b,i);
        if(date>=end||date>'2100-12-31')break;
        if(date>=start&&!autoHandled(b,date)&&!done?.has(date.slice(0,7)))all.push({...b,date});
      }
    }
    return all.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  }
  function nextPerBill(db,start,paidMap=null){
    const paidByBill=paidMap||paidPeriods(db.rows),next=new Map();
    for(const b of db.bills){
      if(b.paused)continue;
      const paid=paidByBill.get(b.id);
      for(let i=cycleIndex(b,start);;i++){
        const date=occurrence(b,i);
        if(date>'2100-12-31')break;
        if(date<start||autoHandled(b,date)||paid?.has(date.slice(0,7)))continue;
        next.set(b.id,{...b,date});break;
      }
    }
    return next;
  }
  const rates={CNY:100,USD:728,HKD:94,EUR:764};
  function cny(b){
    if(b.currency==='CNY')return b.amount;
    if(b.cnyEstimate!==undefined){
      if(!Number.isSafeInteger(b.cnyEstimate)||b.cnyEstimate<=0||b.cnyEstimate>9999999999)throw Error('每期折合人民币金额无效');
      return b.cnyEstimate;
    }
    if(!Object.hasOwn(rates,b.currency))throw Error('缺少每期折合人民币金额');
    return Math.round(b.amount*rates[b.currency]/100);
  }
  function charge(db,b){
    const a=db.accounts.find(a=>a.id===b.from);
    if(!a||!Object.hasOwn(currencies,b.currency))throw Error('待扣账户或币种无效');
    const settled=settlement(db,a,b.currency);
    if(!settled)return {currency:b.currency,amount:b.amount,missing:true};
    if(settled!=='CNY')return {currency:settled,amount:b.amount};
    return {currency:'CNY',amount:cny(b)};
  }
  function shortages(db,due,funds=pockets(db)){
    const reserved=new Map(),gap={};
    for(const b of due){
      const f=charge(db,b);
      if(f.missing)continue;
      if(!reserved.has(b.from))reserved.set(b.from,{});
      const values=reserved.get(b.from);
      values[f.currency]=(values[f.currency]||0)+f.amount;
    }
    for(const [a,values] of reserved)for(const [c,v] of Object.entries(values)){
      const missing=v-Math.max(0,funds[a][c]);
      if(missing>0)gap[c]=(gap[c]||0)+missing;
    }
    return gap;
  }
  function checkDraft(o,today,accounts){
    const has=id=>accounts?accounts.some(a=>a.id===id):ids.includes(id);
    if(!o||!['in','out','move'].includes(o.type)||!has(o.from)
      ||(o.type==='move'?o.cat!=='转账'||!has(o.to)||o.from===o.to:!cats[o.type].includes(o.cat)||!!o.to)
      ||typeof o.note!=='string'||o.note.length>60||!/^\d{4}-\d\d-\d\d$/.test(o.date)
      ||o.date>today||o.date<'1900-01-01'||iso(dt(o.date))!==o.date
      ||!['string','number'].includes(typeof o.amount)||!/^\d+(\.\d{1,2})?$/.test(String(o.amount)))return null;
    let amount=calc(String(o.amount));
    return amount?{type:o.type,from:o.from,...(o.type==='move'?{to:o.to}:{}),date:o.date,cat:o.cat,note:o.note.trim(),amount}:null;
  }
  const aliases={wx:['微信支付','微信','微信零钱','微信零钱通','零钱通','零钱'],ali:['支付宝余额','支付宝','余额宝','支付宝余额宝'],bank:['银行卡','储蓄卡','招商银行','招商银行卡','招行卡','招行'],school:['校园卡','饭卡','校园一卡通'],cash:['现金']};
  function accountKind(a){
    if(!a)return '';
    if(ids.includes(a.id))return a.id;
    const name=(a.name||'').normalize('NFKC').replace(/\s/g,'');
    return ['wx','ali','school','cash'].find(k=>aliases[k].includes(name))||'';
  }
  function accountWords(s,accounts,extraSlot=null){
    const dict=new Map();
    for(const a of accounts||ids.map(id=>({id}))){
      const {id,name}=a,issuer=a.issuerAliases||[];
      const base=id==='bank'&&issuer.length?['银行卡','储蓄卡']:aliases[accountKind(a)]||[];
      // A generic bank reference belongs to every eligible bank, so a
      // second matching card forces clarification unless a suffix narrows it.
      const card=id==='bank'||!ids.includes(id)&&(issuer.length||a.design?.issuer||/银行|储蓄卡|信用卡/.test((name||'')+(a.desc||'')));
      const extra=card?['银行卡','储蓄卡']:[];
      for(const bankName of issuer)if(/行$/.test(bankName))extra.push(bankName+(/银行$/.test(bankName)?'卡':'银行卡'));
      for(let word of [...base,...issuer,...extra,name]){
        if(!word)continue;
        word=word.normalize('NFKC').replace(/\s/g,'');
        if(!word||/^\d+$/.test(word))continue;
        word=word.toLowerCase();
        dict.set(word,dict.has(word)&&dict.get(word)!==id?null:id);
      }
    }
    const lower=s.toLowerCase();
    const words=[...dict.keys()].sort((a,b)=>b.length-a.length),found=[];
    let pattern='',usedExtra=false,collision=false;
    for(let i=0;i<s.length;){
      if(extraSlot&&!usedExtra&&s.startsWith(extraSlot.token,i)){
        pattern+=String.fromCharCode(65+found.length);
        found.push(extraSlot.id);i+=extraSlot.token.length;usedExtra=true;
        continue;
      }
      const word=words.find(w=>lower.startsWith(w,i)&&!(w==='微信支付'&&s.startsWith('微信支付宝',i)));
      if(!word){
        const ch=s[i++];
        if(ch==='A'||ch==='B'||ch==='#')collision=true;
        pattern+=ch;continue;
      }
      pattern+=String.fromCharCode(65+found.length);
      found.push(dict.get(word));i+=word.length;
    }
    return {pattern,found,collision};
  }
  function chineseAmount(s){
    // Only explicit units up to 9,999. Never guess whether 一百二 means 102 or 120.
    const number='零一二三四五六七八九',units={十:10,百:100,千:1000};
    s=s.replaceAll('两','二').replaceAll('〇','零');
    let prev=10000,digit=0,n=0,zero=false;
    for(const c of s){
      if(c==='零'){
        if(!n||zero||digit||prev<100)return null;
        zero=true;
      }else if(units[c]){
        if(prev<=units[c]||(!digit&&(n||c!=='十'))||zero&&prev<=units[c]*10)return null;
        prev=units[c];n+=(digit||1)*prev;digit=0;zero=false;
      }else{
        if(digit||number.indexOf(c)<1)return null;
        digit=number.indexOf(c);
      }
    }
    if(zero&&!digit||digit&&n&&prev>10&&!zero)return null;
    return String(n+digit);
  }
  function parseTransfer(s,today,accounts,words,date){
    const {pattern,found,collision}=words;
    if(found.length!==2||found.includes(null)||found[0]===found[1]||collision)return null;
    let t=pattern.replace(/前天|昨天|昨日|今天|今日|昨晚|今早|上午|中午|下午|晚上|刚才|刚刚|我自己[的]?|我的|自己的|我|人民币|尾号(?:的)?/g,'')
      .replace(/([AB])里(?:面)?的?/g,'$1').replace(/([AB])的卡/g,'$1').replace(/元整/g,'元').replace(/[。!]$/,'');
    t=t.replace(/([零〇一二两三四五六七八九十百千]+)(?:块|元)([一二两三四五六七八九])(?:角|毛)钱?/g,(_,yuan,jiao)=>{
      const whole=chineseAmount(yuan);
      return whole?whole+'.'+chineseAmount(jiao)+'元':_;
    });
    const quantities=t.match(/(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|[零〇一二两三四五六七八九十百千]+/g);
    if(quantities?.length!==1)return null;
    const raw=quantities[0],amount=/^\d/.test(raw)?raw.replaceAll(',',''):chineseAmount(raw);
    if(!amount)return null;
    t=t.replace(raw,'#').replace(/[¥￥]?#(?:元钱?|块钱?)?/,'#').replaceAll(',','');
    const skeleton=t.replace('#','').replace(/^(?:用|从|把|将|由|通过)/,'').replace(/(?:了|一笔|了笔|一共|共计|成功)/g,'');
    let from=found[0],to=found[1];
    if(/^(?:给|向|往)?A(?:从|由)B(?:转入|转来|转账|转|充值|充)$/.test(skeleton))[from,to]=[to,from];
    else if(!/^(?:A(?:(?:向|给|往|到|至)B(?:转(?:账|款|钱|入|出)?|打款|充值|充)|(?:转(?:账|款|钱|入|出)?|打款|充值|充|提现)(?:给|到|至|向|进)?B|→B))$/.test(skeleton))return null;
    return checkDraft({type:'move',cat:'转账',from,to,amount,date,note:'账户互转'},today,accounts);
  }
  // "from" is the affected account for an ordinary income. A second account
  // exists only for a transfer between two owned accounts.
  const tailPattern=/(?:尾号|后四位|末四位|尾数|卡号后四位)\s*(?:为|是)?\s*(\d{4})(?!\d)/;
  const sendingGift=/(?:发|送)(?:了|出)?(?:一?个)?(?:[\d.零一二两三四五六七八九十百千元块角毛分¥￥\s]{0,14})?红包/;
  const toMeGift=/(?:(?:给|往|向)我(?:的?A)?|发给我|转给我|打给我)(?:发|送)?(?:了|出)?(?:一?个)?(?:[\d.零一二两三四五六七八九十百千元块角毛分¥￥\sA]{0,14})?红包|(?:收[到了]|抢[到了]|领[到了])(?:一?个)?(?:[\d.零一二两三四五六七八九十百千元块角毛分¥￥\sA]{0,14})?红包/;
  const inbound=/入[账帐]|进[账帐]|到[账帐]|收[到款]|收了|收进|转入|转进|转来|转我|转给我|(?:给|往|向)我的?.{1,10}转|汇入|(?:发|打|汇|寄)给我|(?:打|发|汇|存)(?:到|进)了?(?:我|A)|给我.{0,12}(?:转|发|打|充|汇)|(?:生活费|零花钱|零用钱|工资|奖金|红包|补贴|补助|收入)|打到我|打进我|打了.{0,10}(?:元|块)|多了.{0,12}(?:元|块)/;
  const transferVerb=/转(?!接头|接线|接器|椅|盘|换器)|互转|调拨|汇款|打款|提现|→/;
  const spent=/支出|花[掉了费]|吃饭|买|消费|扣[款了除]|花出去|付款|用掉|发红包|送红包/;
  const invalidReceipt=/失败|取消|退[款回]|还款|退还|返还|手续费|收款码|[?？吗]|多少|怎么|没有|未[入到收转]|没.{0,4}(?:收|转|入|到)|尚未|还没|待(?:收|入|到|转)|预计|预定|计划|可能|想要?|准备|记得|别记|不[是要会]|明天|后天|下[周月个]|将要|应该|待确认|转出|转走|冲正|撤回|撤销|已拒绝|明细|查询|查账|我给我|我向我|我自己的|取出|取款|提现|调拨|互转|又转|[+−-]\s*\d|他[的]?收|她[的]?收|朋友收到|收到了?我的|(?<!给|替|帮|向|往|为)我[又也]?(?:从|用.{0,9}给|给(?!我)|转|汇|发给|打给|往)|给(?:爸|妈|朋友|别人|小王|他|她|同事|同学|家人)|转给(?!我)|(?:转入|转了?)到?(?:自己|自己的)/;
  const thirdPartyReceived=/(?:对方|商家|商户|卖家|店家|别人|他|她|老板|快递|外卖|平台|医院|学校|房东).{0,6}(?:已?收[到款了]|已?到[账帐]|已?入[账帐])|收[到了](?:货|快递|包裹|外卖|商品)/;
  const invalidStatusPattern=/退款|退回|退了|退还|退货|返还|返现|还款|收款码|预计|预定|计划|准备|打算|可能|想要|尚未|还没/;
  const failedPayment=/余额不足|额度不足|失败|取消|撤销|撤回|冲正|拒绝|作废|未成功|没成功|未完成|没完成|没付|未付|没买|未买|没扣款|没有扣款|没有支付|没花|待付|待扣/;
  // A pasted payment notice may wrap the status across several lines.
  // "微信支付中餐" describes the meal, while "支付中，请稍候" is pending.
  const pendingPayment=/(?:正在|等待|待|未)(?:支付|付款|扣款|扣费|交易|转账|汇款|收款)|(?:支付|付款|扣款|扣费|交易|转账|汇款|收款)(?:状态(?:为)?:?)?(?:超时|处理中|进行中|中(?!国|午|餐|饭|药))|待处理|待(?:确认|入账|到账)|未(?:到账|收到|入账)/;
  function statusText(input){
    // Preserve the word boundary in “支付中 午餐”, even when the next line
    // begins with a noun that could otherwise be read as “中午” or “中餐”.
    return String(input||'').normalize('NFKC').replace(/(?<!中)[\s\u200b-\u200d\u2060]+/g,'');
  }
  const incomplete=s=>failedPayment.test(s)||pendingPayment.test(s);
  const paymentIncomplete=input=>incomplete(statusText(input));
  function invalidTxStatus(input){
    const s=statusText(input);
    if(invalidStatusPattern.test(s)||incomplete(s)||/(?:请勿|不要|别)记|[?]|吗[!。]*$/.test(s))return true;
    // A purchase can already have been paid for a future service.
    return /明天|明[早晚]|明日|后天|下(?:个)?(?:周|星期|月)|下礼拜/.test(s)&&
      !/已(?:经)?(?:付款|支付|付了|扣款|扣了|消费)|(?:支付|付款|扣款)成功|花了|实付|实扣/.test(s);
  }
  const expenses={
    居住:/水电费|水费|电费|房租/,日用:/洗衣|日用|洗发|洗手液/,
    饮品:/咖啡|茶|饮料|可乐|水(?!果)|拿铁|瑞幸/,
    餐饮:/食堂|面馆|午餐|晚餐|早餐|夜宵|吃|饭|餐|火锅|外卖|烤肉|汉堡|面包|水果/,
    交通:/地铁|公交|高铁|打车|滴滴|骑行|单车/,学习:/文具|书|资料|打印/,
    娱乐:/电影|游戏|KTV/i,医疗:/药|医院|医疗/,订阅:/会员|续费|订阅|Claude|GPT/i,
    通讯:/话费/,购物:/超市|商店|淘宝|买|购物|京东/
  };
  const expenseCategory=s=>Object.keys(expenses).find(c=>expenses[c].test(s))||'其他';
  const incomeCategory=s=>/零花钱|零用钱/.test(s)?'生活费':cats.in.find(c=>c!=='其他'&&s.includes(c))||'其他';
  const receiptCue=s=>!thirdPartyReceived.test(s)&&(!sendingGift.test(s)||toMeGift.test(s))&&inbound.test(s)&&(!spent.test(s)||/到账|入账|收到|收款|转入/.test(s)||toMeGift.test(s));
  const unsettled=s=>invalidReceipt.test(s)||/收[款到].{0,20}(?:又|再|另)|[二两三四五六七八九十百千\d]笔/.test(s);
  const fenExclude='钟鐘期享数配秒类析毫厘之别开成手裂辨散寸量甜裤熟满糖冰';
  function normalizeCnyUnits(s){
    const fmt=cents=>Math.floor(cents/100)+'.'+pad(cents%100)+'元';
    const fenBan=new RegExp('(\\d{1,8})\\s*(?:元|块)\\s*(\\d)\\s*(?:角|毛)\\s*(\\d)\\s*分(?:钱|(?=['+fenExclude+']?)(?!['+fenExclude+']))','g');
    const yuanFen=new RegExp('(\\d{1,8})\\s*(?:元|块)\\s*(?:零\\s*)?(\\d)\\s*分(?:钱|(?!['+fenExclude+']))','g');
    const jiaoFen=new RegExp('(\\d{1,4})\\s*(?:角|毛)\\s*(\\d)\\s*分(?:钱|(?!['+fenExclude+']))','g');
    const zhYuanJiao=new RegExp('([零〇一二两三四五六七八九十百千]+)\\s*(?:元|块)\\s*(\\d)\\s*(?:角|毛)(?:\\s*(\\d)\\s*分(?:钱|(?!['+fenExclude+'])))?','g');
    const standaloneFen=new RegExp('(?<![0-9.:点时满评打得考积]|(?:点|时|:)\\s+)(\\d{1,10})\\s*分(?!['+fenExclude+'])','g');
    return s
      .replace(zhYuanJiao,(all,zh,j,f)=>{
        const whole=chineseAmount(zh);
        return whole?whole+'.'+j+(f||'')+'元':all;
      })
      .replace(fenBan,(_,y,j,f)=>y+'.'+j+f+'元')
      .replace(/(\d{1,8})\s*(?:元|块)\s*(\d)\s*(?:角|毛)钱?/g,(_,y,j)=>y+'.'+j+'元')
      .replace(yuanFen,(_,y,f)=>y+'.0'+f+'元')
      .replace(/(\d{1,8})\s*(?:元|块)\s*([一二两三四五六七八九])(?!\d|[零〇一二两三四五六七八九十百千元块角毛分个杯次张件份瓶顿晚罐盒本支只双笔天])/g,(all,y,j)=>{
        const d=chineseAmount(j);return d?y+'.'+d+'元':all;
      })
      .replace(jiaoFen,(_,j,f)=>fmt(Number(j)*10+Number(f)))
      .replace(/(\d{1,4})\s*(?:角|毛)钱?/g,(_,j)=>fmt(Number(j)*10))
      .replace(/(\d{1,10})\s*分钱/g,(_,f)=>fmt(Number(f)))
      .replace(standaloneFen,(_,f)=>fmt(Number(f)));
  }
  function matchesTail(account,tail){
    const text=((account.name||'')+' '+(account.desc||'')).normalize('NFKC');
    return /^\d{4}$/.test(tail)&&(text.match(/\d+/g)||[]).includes(tail);
  }
  function receiptWords(s,accounts){
    let text=s.replace(/\s/g,''),all=accounts||seed('2000-01-01',false).accounts;
    const tail=tailPattern.exec(text);
    if(!tail&&/尾号|后四位|末四位|尾数/.test(text))return null;
    if(!tail)return accountWords(text,accounts);
    const matched=all.filter(a=>matchesTail(a,tail[1]));
    const stripped=text.replace(tail[0],'尾号');
    if(!matched.length||tailPattern.test(stripped))return null;
    const isCard=a=>a.id==='bank'||!ids.includes(a.id)&&(a.issuerAliases?.length||a.design?.issuer||/银行|储蓄卡|信用卡/.test((a.name||'')+(a.desc||'')));
    const scoped=all.filter(a=>!isCard(a)||matched.includes(a));
    let words=accountWords(stripped,scoped);
    if(!words.found.some(id=>matched.some(m=>m.id===id))){
      if(matched.length===1)words=accountWords(stripped,scoped,{token:'尾号',id:matched[0].id});
      else return null;
    }
    // A bank name and a suffix must agree on the same account.
    if(/(?:银行|建行|工行|交行|农行|中行|招行|邮储|[一-龥]行卡)/.test(words.pattern))return null;
    return words;
  }
  function receiptDraft(s,today,accounts,words,date){
    if(!words||words.found.length>1||words.found.includes(null))return null;
    const pattern=words.pattern.replace(/(?<![\d.])1笔/g,'一笔'),found=words.found;
    if(unsettled(pattern))return null;
    if(/(?<!我|号|\d)的A|(?:农业|建设|招商|工商|中国|交通|邮储|浦发|民生|光大|兴业|中信|华夏|平安|农村|邮政|[一-龥]行)A|[万千百]\d|亿/.test(pattern))return null;
    if(/(?:收款|收到|收了|转入|到[帐账]|入[帐账]).*(?:扣除|花[了掉]|支出|付款|买了)|(?:元|块钱?)给(?!我)|(?:从|用|拿)A.{0,10}(?:转|发给|打给)|A给(?!我)|从A转|转[出走]|[零一二两三四五六七八九十百千\d]+(?:[个杯次日月号年]|分钟|分秒)|[^\d]\.\d|\d\.{2}/.test(pattern))return null;
    if(!found.length){
      // Preserve the ordinary "工资到账" shorthand. Never substitute WeChat
      // for a named but unavailable recipient.
      if(!/^(?:昨天|昨日|今天|今日|刚刚|前天|昨晚|我|我的|刚才)*(?:工资|奖金|生活费|收入|兼职|红包|收到|收款|到账|入账|收入了|人民币|了|发了|元|块|钱|[¥￥.,:!\d零一二两三四五六七八九十百千。])+$/.test(pattern))return null;
    }
    let t=pattern.replace(/前天|昨天|昨日|今天|今日|昨晚|今早|早上|上午|中午|下午|晚上|刚才|刚刚|一笔|记一下|帮我记|一下|人民币/g,'').replace(/([零〇一二两三四五六七八九十百千]+)(?:元|块)([一二两三四五六七八九])(?:角|毛)钱?/g,(all,y,j)=>{
      const whole=chineseAmount(y);return whole?whole+'.'+chineseAmount(j)+'元':all;
    });
    // Scale explicit units by shifting decimal digits, never floating point.
    t=t.replace(/(\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千]+)([万千百])(?=元|块|生活费|零花钱|零用钱|红包|工资|奖金|兼职|补贴|补助|收入|[。!，,]|$)/g,(all,n,unit)=>{
      if(!/^\d/.test(n)){
        if(unit!=='万')return all;
        n=chineseAmount(n);if(!n)return all;
      }
      const [integer,decimal='']=n.split('.'),power={万:4,千:3,百:2}[unit];
      if(decimal.length>power)return all;
      return String(Number(integer+decimal.padEnd(power,'0')));
    });
    if(/万|\d[十百千]|[零一二两三四五六七八九][百千]\d|[wWkK](?:元|块|$)/.test(t))return null;
    // A surname or a card alias may contain a Chinese digit. Count only
    // Chinese numeral phrases in a money position, and every Arabic number.
    const quantities=Array.from(t.matchAll(/(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|[零〇一二两三四五六七八九十百千]+(?=元|块|人民币|的?(?:生活费|零花钱|零用钱|红包)|[。!，,]|$)/g));
    if(quantities.length!==1)return null;
    const raw=quantities[0][0],amount=/^\d/.test(raw)?raw.replaceAll(',',''):chineseAmount(raw);
    if(!amount||/点[零一二三四五六七八九]|[几多来余]块|几[十百千]|[零一二两三四五六七八九十百千]几|[元块]\d|[块元][零一二两三四五六七八九]|毛|角|[≈~至]/.test(t))return null;
    const cat=incomeCategory(pattern);
    const incomingParty=pattern.match(/(爸妈|爸爸|妈妈|家人|父母|同学|朋友|哥哥|姐姐|爷爷|奶奶)/)?.[1];
    const note=(incomingParty?incomingParty+'转来':'')+(cat==='其他'?(/补贴|补助/.exec(pattern)?.[0]||(incomingParty?'款项':'外部转入')):cat);
    const fallbackAcc=accounts?.length?(accounts.some(a=>a.id==='wx')?'wx':accounts[0].id):'wx';
    return checkDraft({type:'in',cat,from:found[0]||fallbackAcc,amount,date,note},today,accounts);
  }
  const explicitDatePattern=/(?:(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})(?:日|号)?|(\d{1,2})月(\d{1,2})(?:日|号)?)/;
  // Validate the entire number before stripping any thousands separator.
  // A prefix match in "12,3456" would otherwise turn it into 123456.
  function invalidGrouping(input){
    const s=input.normalize('NFKC').replace(/[\u200b-\u200d\u2060]/g,' ');
    // Match account aliases without spaces only after checking the original
    // numeric boundaries. A line break may separate two amounts.
    const body=s.replace(/(?<!\d)\d{1,2}:\d\d(?::\d\d)?(?!\d)/g,'·')
      .replace(/(?:尾号|后四位|末四位|尾数|卡号后四位)\s*(?:为|是)?\s*\d{4}(?!\d)/g,'·')
      .replace(explicitDatePattern,'·');
    if(/\d\s+(?:[.,]\s*)?\d|\d[.,]\s+\d/.test(body))return true;
    if(!body.includes(','))return false;
    for(const token of body.match(/\d+(?:[.,]+\d+)+/g)||[]){
      if(token.includes(',')&&!/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(token))return true;
    }
    return false;
  }
  // Match the entire quantity, including decimals and grouped digits. Removing
  // only the last digit of a weight or size could leave a false price.
  const quantity=/(?<![\d.,])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*(?:杯|件|张|份|瓶|顿|晚|罐|盒|本书|本|支|只|双|节课|个|次|号线|公里|千米|公斤|千克|厘米|毫升|克|斤|分钟|小时|点(?!心)|期|站|折|%|(?:[kmgt]b|kg|km|ml|cm)(?![a-z]))(?![元块])/gi;
  function amountIssue(input){
    const s=input.normalize('NFKC').replace(/[\u200b-\u200d\u2060]/g,' ');
    if(/(?<!\d)\.\s*\d|\d\.{2,}/.test(s))return '请核对金额的小数点，整数部分为零时请写 0.5。';
    if(/(?<!\d)(?:[-−]|负)\s*[¥$€£]?\s*\d/.test(s))return '金额前有负号，请核对收支方向后使用正数填写。';
    if(invalidGrouping(s))return '请核对金额分组，数字之间不要留空格或换行。千位分组示例 1,234.56 元。';
    if(/(?:验证码|校验码|订单号|支付单号|交易单号|流水号)\s*[:#为是]?\s*\d/.test(s))return '请去掉验证码或单号，只保留交易金额和用途。';
    const rest=s.replace(quantity,' ');
    if(rest!==s&&!/[\d零〇一二两三四五六七八九十百千]/.test(rest))return '只看到数量或规格，请补上实际金额。';
    return '';
  }
  function parse(input,today,accounts){
    let s=input.trim().normalize('NFKC');
    if(s.length>500||amountIssue(s))return null;
    s=s.replace(/->/g,'→').replace(/(收到|入[账帐]|到[账帐]|进[账帐]|收款)(\s*:?\s*)\+(?=[¥￥]?\s*\d)/,'$1$2');
    s=normalizeCnyUnits(s);
    const stamp=explicitDatePattern.exec(s);
    if(stamp&&/昨天|昨日|前天|昨晚|今天|今日|明天|后天/.test(s))return null;
    if(!s||s.length>500||foreignText(s)||invalidTxStatus(s)||/美元|美金|港币|欧元|[$€]|上周|上月|上个月|前几天|前日|没有/.test(s))return null;
    if(/\d(?:\.\d+)?\s*[wWkK](?=\s*(?:元|块|人民币|$|[，,。!\s]))/.test(s))return null;
    let parsedDate=shift(today,/前天/.test(s)?-2:/昨天|昨日|昨晚/.test(s)?-1:0);
    let sNoDate=s;
    if(stamp){
      const y=stamp[1]||today.slice(0,4),mo=stamp[2]||stamp[4],da=stamp[3]||stamp[5];
      const cand=y+'-'+pad(mo)+'-'+pad(da);
      if(cand>today||cand<'1900-01-01'||iso(dt(cand))!==cand)return null;
      parsedDate=cand;
      sNoDate=s.slice(0,stamp.index)+' '+s.slice(stamp.index+stamp[0].length);
    }
    if(/[+-]/.test(sNoDate)||explicitDatePattern.test(sNoDate))return null;
    const words=receiptWords(sNoDate,accounts);
    if(!words||accounts&&/微信|支付宝|饭卡|校园卡|现金|银行卡|储蓄卡/.test(words.pattern))return null;
    if(words.found.length>1)return s.includes('万')?null:parseTransfer(sNoDate,today,accounts,words,parsedDate);
    if(receiptCue(words.pattern))return receiptDraft(sNoDate,today,accounts,words,parsedDate);
    if(transferVerb.test(s)||tailPattern.test(s)||/万|充值|充到|划入/.test(s))return null;
    if(/[千百十毛角]|分钱|[零〇一二两三四五六七八九]分(?![钟鐘期享数配秒类析毫厘之别开成手裂辨散寸量甜裤熟满糖冰])/.test(s)||words.found.includes(null))return null;
    const sNum=sNoDate
      .replace(/(?<!\d)\d{1,2}:\d\d(?::\d\d)?(?!\d)/g,' ')
      .replace(/(?<![\d.])\d+(?:\s*\/\s*\d+)+\s*(?:[GTKM]B?|[gtkm]b?|寸|英寸|核|Hz|W)(?![A-Za-z\d])/g,' ')
      .replace(quantity,' ')
      .replace(/(\d{1,3}(?:,\d{3})+(?:\.\d+)?)/g,m=>m.replaceAll(',',''));
    let a=sNum.replace(/[.,。]$/,'').match(/\d+(?:\.\d+)?/g);
    if(a?.length!==1||!calc(a[0])||/^\.\d|[^\d]\.\d|\d\.{2}|\d(?!\d)(?:号|日|点|年|月|个|杯|次|分钟|分秒|分[钟鐘期享数配秒类析毫厘之别开成手裂辨散寸量甜裤熟满糖冰])/.test(sNum))return null;
    let type=!thirdPartyReceived.test(s)&&(!sendingGift.test(s)||toMeGift.test(s))&&!spent.test(words.pattern)&&/收入|工资|兼职|收到|到账|奖金|生活费|收款/.test(words.pattern)?'in':'out';
    const cat=type==='in'?incomeCategory(s):expenseCategory(s);
    const fallbackAcc=accounts?.length?(accounts.some(a=>a.id==='wx')?'wx':accounts[0].id):'wx';
    const from=words.found[0]||fallbackAcc;
    let note=sNum.replace(/前天|昨天|昨日|今天|今日|昨晚|今早|微信支付|微信|支付宝|银行卡|校园卡|饭卡|现金|支付成功|成功付款|付款|花了|花费|消费|收到|支出|收入|[，,。:：¥￥ ]/g,'').replace(/\d+(\.\d+)?(元|块钱|块)?/,'').trim().slice(0,60);
    return checkDraft({type,amount:a[0],cat,from,note:note||cat,date:parsedDate},today,accounts);
  }
  function emptyBook(){
    const rev='r_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
    return {version:1,rev,demo:false,budget:0,hidden:false,theme:'light',accounts:[],bills:[],rows:[],quick:[]};
  }
  // BEGIN historical fixtures
  function seed(today,demo=true){
    const accounts=[['wx','微信支付','零钱',182600],['ali','支付宝','余额',283607],['bank','招商银行','储蓄卡  ·  3321',487035],['school','校园卡','校园账户',38500],['cash','现金','随身钱包',18000]].map(([id,name,desc,balance])=>({id,name,desc,balance:demo?balance:0}));
    const rev='r_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
    let db={version:1,rev,demo,budget:250000,hidden:false,theme:'light',accounts,bills:[],rows:[],quick:[
      {cat:'餐饮',note:'食堂午餐',amount:1500,from:'school'},
      {cat:'饮品',note:'冰美式',amount:990,from:'ali'},
      {cat:'交通',note:'地铁',amount:400,from:'wx'}]};
    if(!demo)return db;
    db.bills=[['claude','Claude Pro',3,2000,'USD','bank'],['music','Apple Music',6,1100,'CNY','ali'],['cloud','iCloud+',9,2100,'CNY','ali'],['bili','哔哩哔哩大会员',13,2500,'CNY','wx'],['gpt','ChatGPT Plus',17,2000,'USD','bank'],['phone','手机话费',23,5900,'CNY','wx']].map(([id,name,delta,amount,currency,from])=>({id,icon:id,name,start:shift(today,delta),amount,currency,from,period:1}));
    const src=[
      ['餐饮','食堂午餐',1550,'school','12:18'],['饮品','冰美式',990,'ali','09:32'],['交通','地铁',400,'wx','08:02'],
      ['购物','运动卫衣',15900],['餐饮','晚餐 · 烤肉',8900],['学习','教材与习题册',6650],['日用','洗衣液',3200],['饮品','茉莉奶绿',1600],['娱乐','周末电影',4500],
      ['餐饮','一食堂',1850],['交通','打车',3240],['居住','宿舍电费',5000],['餐饮','水果',2780],['餐饮','晚餐',3200],['饮品','燕麦拿铁',2100],
      ['学习','打印资料',1200],['购物','书包',21800],['餐饮','室友聚餐',12600],['日用','生活用品',6850],['餐饮','早饭',850],['娱乐','展览门票',5500],['餐饮','火锅',0]];
    src[src.length-1][2]=126850-src.reduce((n,r)=>n+r[2],0);
    for(let i=0;i<2;i++){
      let end=i?today.slice(0,7)+'-01':today;
      if(i)end=shift(end,-1);
      const first=end.slice(0,7)+'-01';
      db.rows.push({id:'income'+i,type:'in',cat:'生活费',note:'本月生活费',from:'wx',date:first,time:'07:30',amount:300000});
      src.forEach(([cat,note,value,from,time],j)=>{
        const delta=Math.floor(Math.max(0,j-2)*(Number(end.slice(8))-1)/(src.length-3));
        db.rows.push({id:'s'+i+'_'+j,cat,note,type:'out',date:shift(end,-delta),time:time||pad(8+j%12)+':15',amount:i?Math.round(value*0.86):value,from:from||ids[j%3]});
      });
    }
    return db;
  }
  // END historical fixtures
  return {emptyBook,accountKind,pad,iso,dt,shift,days,span,month,cats,ids,calc,total,balances,pockets,minor,currencies,wholeCurrency,foreignValid,foreignText,chineseAmount,receiptCue,unsettled,invalidTxStatus,paymentIncomplete,invalidGrouping,amountIssue,incomeCategory,expenseCategory,tailPattern,matchesTail,transferVerb,spent,receiptWords,settlement,occurrence,cycleIndex,autoHandled,sameCharge,compareRowsDesc,paidPeriods,postDue,upcoming,dueWindow,nextPerBill,rates,cny,charge,shortages,checkDraft,parse,seed};
})();
if(typeof module!=='undefined')module.exports=F;
