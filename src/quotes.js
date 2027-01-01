// Client-side conversion and sentence validation. Quoted amounts are never sent to the price source.
const X=(function(F){
  const bocNames={AUD:'澳大利亚元',CAD:'加拿大元',KRW:'韩国元',THB:'泰国铢',MYR:'林吉特'};
  const names=Object.fromEntries(Object.entries(F.currencies).filter(([c])=>c!=='CNY').map(([c,label])=>[bocNames[c]||label,c]));
  const referenceOnly=new Set(['BND','BRL','CZK','ILS','INR','KHR','NPR','PKR','TWD','VND']);
  const quotationError='未读到有效报价，请重试或手填两边金额';
  function parseBoc(html,now=Date.now()){
    if(typeof html!=='string'||html.length>256*1024)throw Error(quotationError);
    const headers=Array.from(html.matchAll(/<th(?:\s[^>]*)?>([^<]+)<\/th>/ig),m=>m[1].trim()).join('/');
    if(!headers.includes('货币名称/现汇买入价/现钞买入价/现汇卖出价/现钞卖出价/中行折算价/发布日期/发布时间'))throw Error(quotationError);
    const rows={};
    for(const row of html.matchAll(/<tr(?:\s[^>]*)?>([\s\S]*?)<\/tr>/ig)){
      const cells=Array.from(row[1].matchAll(/<td(?:\s[^>]*)?>([^<]*)<\/td>/ig),m=>m[1].trim());
      if(cells.length!==8||!Object.hasOwn(names,cells[0]))continue;
      const currency=names[cells[0]],date=cells[6].replaceAll('/','-').split(/\s/)[0];
      if(!/^\d{4}-\d\d-\d\d$/.test(date)||!/^\d\d:\d\d:\d\d$/.test(cells[7])||F.iso(F.dt(date))!==date)continue;
      const time=Date.parse(date+'T'+cells[7]+'+08:00');
      if(!Number.isFinite(time)||time>now+15*60000)continue;
      const [sell,buy]=[cells[3],cells[1]],valid=v=>/^\d{1,6}(\.\d{1,8})?$/.test(v)&&+v>0;
      if(referenceOnly.has(currency)&&!sell&&!buy&&valid(cells[5])){
        if(!rows[currency]||time>rows[currency].time)rows[currency]={time,reference:cells[5]};
      }else if(valid(buy)&&valid(sell)&&+buy<=+sell&&+sell<=+buy*1.5){
        if(!rows[currency]||time>rows[currency].time)rows[currency]={time,buy,sell};
      }
    }
    if(!Object.keys(rows).length)throw Error(quotationError);
    return {provider:'boc',fetched:now,rows};
  }
  function parseDaily(data,now=Date.now()){
    const time=data?.time_last_update_unix*1000,rows={};
    if(data?.result!=='success'||data.base_code!=='CNY'||!Number.isSafeInteger(time)||time>now+15*60000)throw Error(quotationError);
    for(const c of Object.values(names)){
      const price=data.rates?.[c];
      if(typeof price==='number'&&price>0&&price<100000&&/^\d+(\.\d{1,14})?$/.test(String(price)))rows[c]={time,inverse:String(price)};
    }
    if(!Object.keys(rows).length)throw Error(quotationError);
    return {provider:'daily',fetched:now,rows};
  }
  function select(table,currency,type,now=Date.now()){
    const r=table.rows[currency];if(!r)throw Error('当前没有 '+currency+' 的可用报价，请重试或手填');
    if(!r.time||now-r.time>72*3600000||r.time>now+15*60000)throw Error('报价已过期，请核对设备时间或手填金额');
    const v=r.inverse||r.reference||(type==='in'?r.buy:r.sell);
    const [whole,frac='']=v.split('.'),base=10n**BigInt(frac.length),integer=BigInt(whole+frac);
    const n=r.inverse?base:integer,d=r.inverse?integer:100n*base;
    const method=r.inverse?'每日参考价':r.reference?'中行折算价':type==='in'?'现汇买入价':'现汇卖出价';
    return {provider:table.provider,currency,time:r.time,fetched:table.fetched,method,rate:Number(n)/Number(d),n:String(n),d:String(d)};
  }
  function convert(quote,value,known){
    if(!Number.isSafeInteger(value)||value<=0||!['amount','foreign'].includes(known))throw Error('请输入有效金额');
    const factor=known==='amount'&&F.wholeCurrency(quote.currency)?100n:1n;
    const n=BigInt(known==='amount'?quote.d:quote.n),d=BigInt(known==='amount'?quote.n:quote.d)*factor;
    const result=Number(((BigInt(value)*n+d/2n)/d)*factor);
    if(!Number.isSafeInteger(result)||result<=0||result>9999999999)throw Error('换算结果超出记账范围，请核对金额');
    return result;
  }
  const aliases={
    CNY:'人民币|人民币元|RMB|CNY|元人民币|元钱|块钱|元|块|¥|￥',USD:'美元|美金|美刀|美圆|美币|刀|USD|US$|$',
    HKD:'港元|港币|港纸|HKD|HK$',EUR:'欧元|欧币|EUR|€',JPY:'日元|日圆|日币|日圓|JPY|JP¥',
    GBP:'英镑|镑|GBP|£',AUD:'澳元|澳币|澳大利亚元|AUD|AU$|A$',CAD:'加元|加币|加拿大元|CAD|CA$|C$',
    SGD:'新加坡元|新加坡币|新币|新元|SGD|S$',CHF:'瑞士法郎|瑞郎|CHF',NZD:'新西兰元|新西兰币|纽币|纽元|NZD|NZ$',
    KRW:'韩元|韩币|韩国元|KRW|₩',THB:'泰铢|泰国铢|THB|฿',MOP:'澳门元|澳门币|澳门圆|MOP',
    TWD:'台币|新台币|台幣|新台幣|TWD|NT$',MYR:'林吉特|马来西亚林吉特|马币|马来西亚令吉|令吉|MYR',
    AED:'阿联酋迪拉姆|AED|迪拉姆|阿联酋币',BND:'文莱元|BND|文莱币',BRL:'巴西雷亚尔|BRL|雷亚尔|R$',CZK:'捷克克朗|CZK',DKK:'丹麦克朗|DKK',
    HUF:'匈牙利福林|HUF|福林',IDR:'印尼卢比|IDR|印度尼西亚卢比|印度尼西亚盾|印尼盾|印尼币',ILS:'以色列谢克尔|ILS|新谢克尔|谢克尔|₪',INR:'印度卢比|INR|印度币|₹',KHR:'柬埔寨瑞尔|KHR|柬币|៛',
    KZT:'哈萨克斯坦坚戈|KZT|坚戈|₸',MNT:'蒙古图格里克|MNT|图格里克|蒙币|₮',MUR:'毛里求斯卢比|MUR',MXN:'墨西哥比索|MXN|MX$',NOK:'挪威克朗|NOK',
    NPR:'尼泊尔卢比|NPR',PHP:'菲律宾比索|PHP|菲律宾币|菲币|₱',PKR:'巴基斯坦卢比|PKR',PLN:'波兰兹罗提|PLN|兹罗提',QAR:'卡塔尔里亚尔|QAR',
    RON:'罗马尼亚列伊|RON',RSD:'塞尔维亚第纳尔|RSD',RUB:'卢布|RUB|俄罗斯卢布|俄卢布|俄币|₽',SAR:'沙特里亚尔|SAR|沙特阿拉伯里亚尔',SEK:'瑞典克朗|SEK',
    TRY:'土耳其里拉|TRY|里拉|₺',VND:'越南盾|VND|越南币|₫',ZAR:'南非兰特|ZAR|兰特',ZMW:'赞比亚克瓦查|ZMW'
  };
  const tokenMap=Object.fromEntries(Object.entries(aliases).flatMap(([c,n])=>n.split('|').map(a=>[a.toUpperCase(),c])));
  const escape=w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const tokenPattern=new RegExp(Object.keys(tokenMap).sort((a,b)=>b.length-a.length).map(w=>/^[A-Z]{3}$/.test(w)?'(?<![A-Z])'+w+'(?![A-Z])':w==='刀'?'(?<=[0-9一二两三四五六七八九十百千])刀':escape(w)).join('|'),'gi');
  const netKeys={visa:/visa|维萨|威士卡/i,master:/master\s*(?:card|卡)?|万事达|万事達/i,amex:/amex|american\s*express|美国运通|运通|百夫长|百富长/i,cup:/银联|unionpay/i,
    jcb:/jcb/i,maestro:/maestro|万事顺/i,disc:/discover/i,diners:/diners|大来卡/i};
  function network(s){return Object.keys(netKeys).find(k=>netKeys[k].test(s))||''}
  const explicitRMB=s=>tokenize(s).includes('【CNY】');
  const withoutNetwork=s=>s.replace(netKeys[network(s)],'').replace(/^(?:我)?(?:用|刷)?(?:信用|借记)?卡/,'');
  const unsupported=/(?:卢比|比索|克朗|里亚尔|第纳尔|比特币|新谢克尔|欧分|便士|美分|(?<![a-z])(?:KWD|BTC|USDT|ETH|CLP|ARS|ISK|BDT|EGP|JOD|BHD|OMR|MMK|LAK|LKR|COP|UAH|KGS|GEL)(?![a-z]))/i;
  function currencyMatches(c,s){
    const clean=s.normalize('NFKC').trim().toUpperCase();
    return !clean||c.includes(clean)||F.currencies[c].includes(clean)||aliases[c].toUpperCase().split('|').some(w=>w.includes(clean));
  }
  const bareCnyUnits=new Set(['元','块','元钱','块钱']);
  const datePattern=/(?:\d{4}[-/年]\d{1,2}[-/月]\d{1,2}(?:日|号)?|\d{1,2}月\d{1,2}(?:日|号)?|(?<![\d/-])(?!(?:7[-/]11|24\/7)(?!\d))(?:0?[1-9]|1[0-2])[-/](?:0?[1-9]|[12]\d|3[01])(?![\dA-Za-z%/-]))/g;
  function tokenize(s,markBare=false){
    const text=s.normalize('NFKC').replace(datePattern,' ')
       .replace(/(\d{1,2}):\d\d(?::\d\d)?/g,' ').replace(/(\d)\s+刀/g,'$1刀')
       .replace(/(\d{1,3}(?:,\d{3})+(?:\.\d+)?)/g,a=>a.replaceAll(',',''));
    const moneyText=text
       .replace(/(?:尾号|末四位|尾数|卡号后四位)\s*(?:是|为)?\s*\d{4}(?!\d)(?:的)?/g,' ')
       .replace(/(?<![\d.])(?:7\s*[-/]\s*11|24\s*\/\s*7)(?!\d)/g,' ')
       .replace(/(?<![\d.])\d+(?:\s*[/+]\s*\d+)+\s*(?:[GTKM]B?|[gtkm]b?|寸|英寸|核|Hz|W)(?![A-Za-z\d])/g,' ')
       .replace(/(?:^|(?<=[^\d.]))(?:\d+|[零〇一二两三四五六七八九十百千]+)\s*(?:个(?:月|星期|季度|人)?|杯|件|张|份|瓶|顿|晚|罐|盒|本书|本|台(?!币|幣)|次|支|只|双|笔|节课|天)(?![币幣])/g,' ')
       .replace(/([\d零一二两三四五六七八九十百千])\s*欧(?=[\s,。.!；，、]|$)/g,'$1欧元')
       .replace(/(?<![a-z])RM(?=\s*\d)/gi,'MYR')
       .replace(/臺幣/g,'台幣').replace(/澳門元/g,'澳门元');
    let tagged=moneyText.replace(tokenPattern,w=>{
      const c=tokenMap[w.toUpperCase()];
      return '【'+c+(markBare&&c==='CNY'&&bareCnyUnits.has(w)?'*':'')+'】';
    });
    tagged=tagged.replace(/【CNY\*?】\s*【CNY\*?】/g,m=>m.includes('【CNY】')?'【CNY】':'【CNY*】');
    return tagged;
  }
  const relevant=s=>unsupported.test(s)||/【(?!CNY)[A-Z]{3}】/.test(tokenize(s))||/外币|购汇|换汇|结汇|外汇|美分/.test(s);
  function extract(text,today){
    const norm=text.trim().normalize('NFKC');
    if(!relevant(norm))return null;
    const issue=F.amountIssue(norm);if(issue)throw Error(issue);
    if(unsupported.test(tokenize(norm)))throw Error('暂不支持这种货币单位，请在手动记账中查看可选币种');
    const receipt=F.receiptCue(norm);
    if(receipt&&F.unsettled(norm))throw Error('请核对这笔外币是否已到账，以及收款方向');
    if(/换汇|购汇|结汇|互转|提现|取现|取出|取款|存入|存款/.test(norm)||F.transferVerb.test(norm)&&!receipt)throw Error('购汇或结汇请在钱包点外币余额，账户间转账请走转账页');
    if(F.invalidTxStatus(norm)||/汇率|又(?:买|扣|刷|花|存|付|收)|另(?:外)?(?:付|刷|扣|花|收)|再(?:付|刷|扣|花|收)|美分|手续费|[?？]|多少|查询|预算|(?:^|[^\d])[+−-]\s*\d/.test(norm))throw Error('请写一笔已发生的外币收支，不含手续费、退款或问题');
    let tagged=tokenize(norm.replace(/(?:尾号|后四位|末四位|尾数|卡号后四位)\s*(?:是|为)?\s*\d{4}(?!\d)/g,''),true);
    // Convert Chinese decimals/scaled phrases before expanding explicit units (万/千/百) via exact decimal shifting.
    tagged=tagged.replace(/(?<![0-9.点])([零〇一二两三四五六七八九十百千]+(?:点[零〇一二三四五六七八九]+)?)\s*([万千百])(?=\s*【|[。!，,\s]|$)/g,(all,cn,unit)=>{
      if(unit!=='万'&&!cn.includes('点'))return all;
      const [whole,frac]=cn.replaceAll('〇','零').split('点');
      const intVal=whole==='零'?'0':F.chineseAmount(whole);
      if(intVal==null)return all;
      return intVal+(frac?'.'+Array.from(frac,c=>'零一二三四五六七八九'.indexOf(c)).join(''):'')+unit;
    });
    tagged=tagged.replace(/(?<![0-9.点])(\d+(?:\.\d+)?)\s*([万千百])(?=\s*【|[。!，,\s]|$)/g,(all,n,unit)=>{
      const [integer,decimal='']=n.split('.'),power={万:4,千:3,百:2}[unit];
      if(decimal.length>power)return all;
      return String(Number(integer+decimal.padEnd(power,'0')));
    });
    if(/(?:\d|[零〇一二两三四五六七八九十百千])\s*[万亿]|\d[十百千]|\d(?:\.\d+)?\s*[wWkK](?=\s*【|[。!，,\s]|$)/.test(tagged))throw Error('金额或单位不明确，请重新填写');
    const currencies=[...new Set(Array.from(tagged.matchAll(/【([A-Z]{3})\*?】/g),m=>m[1]).filter(v=>v!=='CNY'))];
    if(currencies.length!==1)throw Error('请注明一种外币，例如「Visa 花了 20 美元」');
    const currency=currencies[0];
    const numStr=/\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千]+(?:点[零〇一二三四五六七八九]+)?/g;
    const tokens=[...tagged.matchAll(numStr)].filter(m=>/^\d/.test(m[0])||/【/.test(tagged.slice(m.index+m[0].length).trim()[0]||'')||/】\s*$/.test(tagged.slice(0,m.index)));
    if(!tokens.length||tokens.length>2)throw Error('请写清单笔金额，例如「20 美元，折合人民币 143 元」');
    const pair={currency,amount:null,foreign:null};
    let end=0;
    for(const [i,m] of tokens.entries()){
      const start=m.index,stop=start+m[0].length,raw=m[0];
      const left=tagged.slice(end,start),after=tagged.slice(stop,tokens[i+1]?.index);
      const prefix=left.match(/【([A-Z]{3})\*?】\s*(?:为|是|约|共|:|合计|支出|花了|消费|支付|实扣)?\s*$/);
      const suffix=after.match(/^\s*【([A-Z]{3})(\*?)】/);
      let code=suffix?.[1]||prefix?.[1];
      const bareYuan=suffix?.[1]==='CNY'&&suffix[2]==='*';
      if(prefix&&suffix&&prefix[1]!==suffix[1]){
        if(i+1<tokens.length&&/】\s*$/.test(after))code=prefix[1];
        else if(prefix[1]==='CNY'&&suffix[1]!=='CNY'&&/人民币\s*\d/.test(norm))code='CNY';
        else if(suffix[1]==='CNY'&&prefix[1]!=='CNY'&&bareYuan)code=prefix[1];
      }
      if(suffix?.[1]==='CNY'&&!prefix&&bareYuan&&pair.amount===null&&/【(?!CNY)[A-Z]{3}】\s*(?:支付|刷了|扣了|消费了?|付了)\s*$/.test(left))code=currency;
      if(!code){
        if(/折合|合计人民币|实扣|人民币|折算|相当于/.test(left)||pair.foreign&&/合|扣款|扣了|扣掉|扣除|扣的|扣去/.test(left))code='CNY';
        else if(tokens.length===1&&!/【CNY\*?】/.test(tagged))code=currency;
        else throw Error('请在每个金额旁注明币种，例如「20 美元，实扣 143 元」');
      }
      if(/[.\d]$/.test(left)||/^\.\d/.test(after)||/^(?:个|杯|笔|次|月|日(?!元)|号|年)/.test(after))throw Error('金额或单位不明确，请重新填写');
      const key=code==='CNY'?'amount':'foreign';
      if(pair[key]!==null)throw Error('检测到多个同币种金额，请一次只记一笔');
      let digits=raw;
      if(!/^\d/.test(raw)){
        const [whole,fraction]=raw.replaceAll('〇','零').split('点');
        const value=whole==='零'?'0':F.chineseAmount(whole);
        if(value==null)throw Error('中文金额不明确，请使用数字');
        digits=value+(fraction?'.'+Array.from(fraction,n=>'零一二三四五六七八九'.indexOf(n)).join(''):'');
      }
      const v=F.minor(digits,code);
      if(!v)throw Error(code+(F.wholeCurrency(code)?' 金额应为正整数':' 金额需为正数且最多两位小数'));
      pair[key]=v;
      end=stop+(suffix&&code===suffix[1]?suffix[0].length:0);
    }
    return pair;
  }
  function pickAccount(text,accounts,currency,active='',{issuer,tail}={}){
    const norm=s=>String(s||'').normalize('NFKC').replace(/\s/g,'').toLowerCase(),s=norm(text);
    const networks=Object.keys(netKeys).filter(k=>netKeys[k].test(s));
    if(networks.length>1)return '';
    const match=networks[0],mentions=w=>w&&norm(w).length>=2&&s.includes(norm(w));
    // Look for explicit names on the whole book. Removing incompatible cards
    // first would erase evidence of a conflict with the issuer or suffix.
    const labels={wx:'微信',ali:'支付宝',cash:'现金',school:'校园卡'};
    const named=accounts.filter(a=>mentions(a.name)||mentions(labels[a.id]));
    const hits=named.length?named:accounts.filter(a=>mentions(a.issuer)||mentions(a.aka));
    let eligible=hits.length?hits:accounts.filter(a=>a.id==='bank'||a.network||a.issuer||a.fx||a.card);
    if(issuer)eligible=eligible.filter(a=>a.issuer===issuer);
    if(tail)eligible=eligible.filter(a=>F.matchesTail(a,tail));
    if(match)eligible=eligible.filter(a=>a.network===match);
    if(eligible.length===1)return eligible[0].id;
    if(!hits.length&&!match&&!issuer&&!tail){
      if(active&&eligible.some(a=>a.id===active))return active;
      const candidates=eligible.filter(a=>Object.hasOwn(a.fx||{},currency));
      if(candidates.length===1)return candidates[0].id;
    }
    return '';
  }
  function interpret(text,today,ai){
    const p=extract(text,today);if(!p)throw Error('请注明原币种和金额');
    let date=F.shift(today,/前天/.test(text)?-2:/昨天|昨日|昨晚/.test(text)?-1:0);
    const stamp=text.match(/(?:(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})(?:日|号)?|(\d{1,2})月(\d{1,2})(?:日|号)?|(?<![\d/-])(?!(?:7[-/]11|24\/7)(?!\d))(0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])(?![\dA-Za-z%/-]))/);
    if(stamp){
      const y=stamp[1]||today.slice(0,4),mo=stamp[2]||stamp[4]||stamp[6],da=stamp[3]||stamp[5]||stamp[7];
      date=y+'-'+F.pad(mo)+'-'+F.pad(da);
    }
    if(date>today||F.iso(F.dt(date))!==date)throw Error('请核对记账日期');
    let type=F.receiptCue(text)?'in':'out';
    let cat='其他',note='';
    if(ai!==undefined){
      if(!ai||!['in','out'].includes(ai.type)||!F.cats[ai.type].includes(ai.cat)||typeof ai.note!=='string'||ai.note.length>60||ai.to||!(/^\d{4}-\d\d-\d\d$/.test(ai.date))||ai.date>today||F.iso(F.dt(ai.date))!==ai.date||ai.date<'1900-01-01')
        throw Error('AI 的双币草稿不完整，请核对原文或用本机识别');
      if(String(ai.currency||'').toUpperCase()!==p.currency)throw Error('AI 识别的币种与原文不一致，请检查后再试');
      for(const side of ['amount','foreign'])if(p[side]!=null&&ai[side]!=null){
        if(!['string','number'].includes(typeof ai[side])||F.minor(String(ai[side]),side==='foreign'?p.currency:'CNY')!==p[side])throw Error('AI 识别的金额与原文不同，请核对或用本机识别');
      }
      if(ai.type!==type&&(F.receiptCue(text)||/支出|花了|实扣|工资|收入|到账|收款|收到|奖金|消费|扣款|支付|刷了/.test(text)))throw Error('AI 识别的收支方向与原文不一致');
      if(ai.date!==date&&(/昨天|昨日|今天|今日|前天|昨晚/.test(text)||stamp))throw Error('AI 识别的日期和原文不一致');
      ({date,type,cat,note}=ai);
    }else{
      if(/上周|上月|上个月|前几天|去年/.test(text)&&!stamp)throw Error('请给出具体日期或用 AI 识别相对日期');
      const clean=tokenize(text).replace(/【[A-Z]{3}】/g,' ').replace(/[\d.,，。\s:：]+/g,'')
        .replace(/昨天|昨日|今天|今日|前天|昨晚|刚刚|刚才|支付了?|付了|扣款|消费了?|花了|刷了?|实扣|折合|帮忙?记一下|给我记|记账|原币|外币|币种|种类|结算|人民币|实际|扣了?|维萨卡?|万事达卡?|美国运通卡?|Visa卡?|Master\s*(?:card)?卡?|Amex卡?|招行|招商银行|银行卡|微信|支付宝|我用|用|换算|等于|^在|^合|合计|一共|相当于|折算/gi,'');
      const hint=F.parse((type==='in'?'收入':'')+clean.replace(/[零一二两三四五六七八九十百千]+/g,'')+'10元',today);
      cat=type==='in'?F.incomeCategory(text):hint?.cat||'其他';note=clean.replace(/[零一二两三四五六七八九十百千点]+/g,'').replace(/^[在从我记的付了合是]+|[了合是]+$/g,'').trim().slice(0,40);
    }
    return {...p,type,cat,note:note.trim().slice(0,60)||cat,date};
  }
  return {parseBoc,parseDaily,select,convert,relevant,extract,pickAccount,interpret,network,currencyMatches,explicitRMB,withoutNetwork};
})(typeof module!=='undefined'?require('./core.js'):F);
if(typeof module!=='undefined')module.exports=X;
