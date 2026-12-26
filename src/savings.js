// Private savings never become a normal account, row, category or budget.
// An update has two halves (the new opening balance and a sealed journal).
// The UI persists both halves together before publishing either one.
const Savings=(function(F){
  const AAD=new TextEncoder().encode('yubai:private-savings:v1');
  const max=9999999999,maxBal=999999999999;
  function validRev(v){
    return v===undefined||(typeof v==='string'&&v.length>0&&v.length<=40&&!/[\s\u0000-\u001f<>]/.test(v));
  }
  function checkStep(step){
    if(!step||!['save','withdraw'].includes(step.direction)||!Number.isSafeInteger(step.amount)||
       step.amount<=0||step.amount>max||typeof step.account!=='string'||!step.account||
       typeof step.stamp!=='string'||!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(step.stamp)||
       !validRev(step.revBefore)||!validRev(step.revAfter))
      throw Error('请核对存取方向、账户和金额');
  }
  function balance(log){
    if(!Array.isArray(log))throw Error('无法读取私密记录');
    let value=0;
    for(const item of log){
      checkStep(item);
      if(typeof item.name!=='string'||!item.name)throw Error('私密记录缺少账户名');
      value+=item.direction==='save'?item.amount:-item.amount;
      if(!Number.isSafeInteger(value)||value<0)throw Error('私密记录金额异常');
    }
    return value;
  }
  function plan(book,log,step){
    checkStep(step);
    const {account,direction,amount,stamp}=step,selected=book.accounts.find(a=>a.id===account);
    if(!selected)throw Error('请重新选择日常账户');
    const before=F.balances(book)[account],held=balance(log),delta=direction==='save'?amount:-amount;
    if(direction==='save'&&amount>before)throw Error('该账户的人民币余额不够，请减少存入金额');
    if(direction==='withdraw'&&amount>held)throw Error('取出金额不能超过已攒余额');
    if(![before-delta,selected.balance-delta,held+delta].every(Number.isSafeInteger)||
       Math.abs(before-delta)>maxBal||Math.abs(selected.balance-delta)>maxBal||held+delta>maxBal)
      throw Error('余额超出可记录的范围');
    const accounts=book.accounts.map(a=>a.id===account?{...a,balance:a.balance-delta}:a);
    const entry={account,direction,amount,stamp,name:selected.name,
      ...(step.revBefore?{revBefore:step.revBefore}:{}),
      ...(step.revAfter?{revAfter:step.revAfter}:{})};
    return {accounts,log:[...log,entry],balance:held+delta,before,after:before-delta};
  }
  function daily(book,limit,spent,reserved,days,rmbReserved=reserved,balances=null){
    if(!Number.isFinite(days)||days<=0)return 0;
    const bal=balances||F.balances(book);
    const liquid=Object.values(bal).reduce((sum,v)=>sum+v,0);
    const budgetAvail=limit-spent-reserved;
    const liquidAvail=liquid-rmbReserved;
    return Math.max(0,Math.floor(Math.min(budgetAvail,liquidAvail)/days));
  }
  function encode(arr){
    let binary='';
    for(let i=0;i<arr.length;i+=16384)binary+=String.fromCharCode(...arr.subarray(i,i+16384));
    return btoa(binary);
  }
  function decode(s){
    if(typeof s!=='string'||!s)throw Error('私密记录格式异常');
    try{return Uint8Array.from(atob(s),v=>v.charCodeAt(0))}
    catch{throw Error('私密记录格式异常')}
  }
  function available(){
    if(!globalThis.crypto?.subtle)throw Error('此环境不支持本机加密，请更新 Android 系统 WebView');
  }
  async function derive(secret,salt){
    available();
    if(typeof secret!=='string'||secret.trim().length<6||secret.length>64)throw Error('口令需为 6 到 64 个字符');
    if(salt.length!==16)throw Error('口令参数格式异常');
    const bytes=new TextEncoder().encode(secret);
    try{
      const base=await crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveKey']);
      return await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,
        {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    }finally{bytes.fill(0)}
  }
  function checkGoal(goal){
    if(!Number.isSafeInteger(goal)||goal<0||goal>max)throw Error('攒钱目标金额异常');
  }
  // All decisions use integer cents. A rounded caption must never announce
  // completion while even one cent is missing.
  function progress(saved,goal){
    checkGoal(goal);
    if(!Number.isSafeInteger(saved)||saved<0)throw Error('已攒金额异常');
    const complete=goal>0&&saved>=goal;
    const left=Math.max(0,goal-saved),ratio=goal?Math.min(1,saved/goal):0;
    const display=complete?'100%':!ratio?'0%':ratio<.001?'<0.1%':Math.min(99.9,Math.round(ratio*1000)/10)+'%';
    return {left,ratio,complete,display};
  }
  async function seal(key,salt,log,goal=0,lastRev=''){
    available();balance(log);checkGoal(goal);
    if(lastRev&&!validRev(lastRev))throw Error('账本版本标识异常');
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const body=goal||lastRev?{log,...(goal?{goal}:{}),...(lastRev?{lastRev}:{})}:log;
    const bytes=new TextEncoder().encode(JSON.stringify(body));
    try{
      const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:AAD},key,bytes);
      return {v:1,salt:encode(salt),iv:encode(iv),data:encode(new Uint8Array(encrypted))};
    }finally{bytes.fill(0)}
  }
  async function create(secret,log,goal=0,lastRev=''){
    available();
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const key=await derive(secret,salt);
    return {key,salt,log,goal,lastRev,envelope:await seal(key,salt,log,goal,lastRev)};
  }
  function reconcile(log,currentRev,lastRev){
    balance(log);
    if(!lastRev){
      if(typeof currentRev==='string'&&currentRev.startsWith('imported_')&&log.length){
        return {status:'mismatch',exact:false,deltas:{},unapplied:[]};
      }
      return {status:'ok',exact:true,deltas:{},unapplied:[]};
    }
    if(currentRev===lastRev)return {status:'ok',exact:true,deltas:{},unapplied:[]};
    if(!currentRev)return {status:'mismatch',exact:false,deltas:{},unapplied:[]};
    let start=-1;
    for(let i=log.length-1;i>=0;i--){
      if(log[i].revAfter===currentRev){start=i+1;break}
    }
    if(start===-1){
      for(let i=0;i<log.length;i++){
        if(log[i].revBefore===currentRev){start=i;break}
      }
    }
    if(start===-1)return {status:'mismatch',exact:false,deltas:{},unapplied:[]};
    const unapplied=log.slice(start);
    const deltas=Object.create(null);
    for(const item of unapplied){
      const d=item.direction==='save'?-item.amount:item.amount;
      deltas[item.account]=(deltas[item.account]||0)+d;
    }
    for(const k of Object.keys(deltas))if(!deltas[k])delete deltas[k];
    return {status:'mismatch',exact:true,deltas:{...deltas},unapplied};
  }
  async function unlock(secret,envelope){
    if(!envelope||envelope.v!==1)throw Error('私密记录版本不支持，请保留当前数据');
    const salt=decode(envelope.salt),iv=decode(envelope.iv),data=decode(envelope.data);
    if(iv.length!==12||data.length<16){salt.fill(0);throw Error('私密记录不完整，未改动账本')}
    let key,plain;
    try{
      key=await derive(secret,salt);
      try{
        plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:AAD},key,data));
      }catch(e){
        if(e.name==='OperationError')throw Error('口令不正确或私密记录已损坏，未改动账本');
        throw e;
      }
      let payload;
      try{payload=JSON.parse(new TextDecoder().decode(plain))}
      catch{throw Error('私密记录格式异常')}
      if(!payload||typeof payload!=='object')throw Error('私密记录格式异常');
      // Original journals stored the array directly. Decode them without
      // writing anything on unlock or inventing a default savings goal.
      const {log,goal=0,lastRev=''}=Array.isArray(payload)?{log:payload,goal:0,lastRev:''}:payload;
      balance(log);checkGoal(goal);
      const rev=typeof lastRev==='string'&&validRev(lastRev)?lastRev:'';
      return {key,salt,log,goal,lastRev:rev};
    }catch(e){
      salt.fill(0);
      throw e;
    }finally{plain?.fill(0)}
  }
  return {balance,plan,daily,create,unlock,seal,progress,reconcile};
})(typeof module!=='undefined'?require('./core.js'):F);
if(typeof module!=='undefined')module.exports=Savings;
