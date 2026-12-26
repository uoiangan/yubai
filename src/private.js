// Plaintext and the non-extractable key live only inside this unlocked view.
// No vault transaction is routed through changeRow(), undo, search or an AI.
const Vault=(()=>{
  const BACKOFF_KEY='yubai-v1-gate-state';
  let session=null,hold=null,relockTimer,privacyTimer,failCount=0,lockedUntil=0;
  function loadBackoff(){
    try{
      const raw=localStorage.getItem(BACKOFF_KEY);
      if(!raw)return;
      const p=JSON.parse(raw);
      if(Number.isSafeInteger(p?.c)&&p.c>=0&&p.c<=100&&Number.isFinite(p?.u)){
        failCount=Math.max(failCount,p.c);
        const cap=Date.now()+60000;
        lockedUntil=Math.max(lockedUntil,Math.min(p.u,cap));
      }
    }catch{}
  }
  function saveBackoff(){
    try{
      if(!failCount&&!lockedUntil)localStorage.removeItem(BACKOFF_KEY);
      else localStorage.setItem(BACKOFF_KEY,JSON.stringify({c:failCount,u:lockedUntil}));
    }catch{}
  }
  loadBackoff();
  // Keep requests for the private ledger on-device, including the colloquial
  // names used on the setup screen and in speech input.
  const privateWords=s=>/小金[库庫]|私房[钱錢]|(?:私密|秘密|[隐隱]私|[隐隱]藏)(?:的)?(?:[储儲]蓄|空[间間]|[账賬][户戶本]|存款|存[钱錢]|[攒攢][钱錢]|[余餘][额額]|金[库庫]|存取|[记記][录錄]|口令|密[码碼]|PIN|解[锁鎖]|加密)|(?:小金[库庫]|金[库庫])(?:的)?(?:口令|密[码碼]|PIN|解[锁鎖])|(?:[攒攢][钱錢]|存[钱錢])(?:[账賬][户戶]|目[标標])/.test(s.normalize('NFKC').replace(/[\s\u200b-\u200d\uFEFF]/g,''));
  const amount=n=>(n<0?'−':'')+'¥'+amt(n);
  const subtitle=t=>`<div class="safeEyebrow">${t}</div>`;
  const pass=(id,title)=>field(title,input(id,'','至少 6 个字符','password','maxlength="64" autocapitalize="off" spellcheck="false"'));
  const notice=()=>'<div id="safeError" class="safeError" role="alert" aria-live="polite"></div>';
  const balanceStamp=(a,hint)=>{
    const [whole,dec]=amt(a).split('.');
    const scale=Math.min(1,9/amount(a).length);
    return `<div class="safeValue">${hint?subtitle(hint):''}<b class="digits" style="--digits:${scale};--mult:${scale}"><small>${a<0?'−':''}¥</small>${whole}<small>.${dec}</small></b></div>`;
  };
  function title(){
    if(!session)return '私密空间';
    return ({gate:'私密空间',home:'小金库',reconcile:'余额对账',goal:session.goal?'调整攒钱目标':'设置攒钱目标',dropGoal:'移除目标',form:session.direction==='save'?'存入小金库':'取回到日常账户',review:'核对这笔转账',verify:'最后确认',rotate:'更改口令',history:'存取记录'})[session.step];
  }
  function panel(){
    const s=session;
    if(!s)return '';
    return `<div class="inside safeView" data-step="${s.step}">${content(s)}</div>`;
  }
  function records(s,n){
    const tail=s.log.slice(-n).reverse();
    if(!tail.length)return '<div class="safeBlank">存入第一笔后，记录只在这里显示。</div>';
    return tail.map(m=>{
      const incoming=m.direction==='save';
      return `<div class="safeLine">
        ${brand(m.account,34)}<span><b>${incoming?'从':'取回至'}${E(m.name)}${incoming?'存入':''}</b><small>${E(m.stamp)}</small></span>
        <strong class="${incoming?'in':''}">${incoming?'+':'−'}${amount(m.amount)}</strong></div>`;
    }).join('');
  }
  function goalOverview(s,held){
    if(!s.goal)return `<div class="safeOverview">
      ${balanceStamp(held,'已攒下 · 人民币')}
      <div class="safeSeal">${fish(44)}</div>
      ${btn('vaultGoal','设置攒钱目标'+I('next',16),'goalLink')}</div>`;
    const {left,ratio,complete,display}=Savings.progress(held,s.goal);
    const remaining=complete?(held>s.goal?'超出 '+amount(held-s.goal):'已达成'):'还差 '+amount(left);
    const percent=complete?100:Math.min(99.9,Math.round(ratio*1000)/10);
    return `<div class="goalSummary">
        <div class="goalHead">${subtitle('已攒下 · 人民币')}${btn('vaultGoal','调整目标'+I('edit',15),'goalLink')}</div>
        ${balanceStamp(held,'')}
        <div class="goalGauge${complete?' complete':''}" role="progressbar" aria-label="攒钱进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-valuetext="${E(display+'，'+remaining)}" style="--level:${ratio}">
          <div class="goalSky" aria-hidden="true">
            <div class="goalSun"></div>
            <svg class="goalSea" viewBox="0 0 320 42" preserveAspectRatio="none">
             <path d="M0 29Q24 18 56 25T120 22T198 24T266 21Q291 14 320 21V42H0Z"/>
             <path d="M0 31Q27 23 66 30T134 28T220 26T280 25Q300 20 320 24V42H0Z"/>
             <path d="M0 34Q20 29 53 33T119 33T188 34T259 32T320 31V42H0Z"/>
            </svg>
            <div class="goalOrbit"><div class="goalSwimmer"><i></i>${fish(34,'leap')}<i></i></div></div>
            <div class="goalTrack"><i></i></div>
          </div>
        </div>
        <div class="goalCaption"><strong class="goalRate">${E(display)}</strong>
        <span class="goalTotal">目标 ${amount(s.goal)}</span></div>
        <p class="goalLeft">${complete?'目标已达成'+(held>s.goal?'，'+remaining:''):remaining}</p>
      </div>`;
  }
  // The fish and the tide share the same easing and distance. Keep the numbers
  // exact even on the very first frame, or when system motion is disabled.
  function swim(from,to){
    const gauge=$('#layer .goalGauge');
    if(!gauge||reduce()||from===to)return;
    const ms=720+480*Math.abs(to-from),timing='cubic-bezier(.31,.06,.18,1)';
    const move=x=>'translate3d('+x*100+'%,0,0)';
    animate(gauge.querySelector('.goalOrbit'),[from,to].map(x=>({transform:move(x)})),ms,timing,65);
    animate(gauge.querySelector('.goalTrack i'),[from,to].map(x=>({transform:'scaleX('+x+')'})),ms,timing,65);
    const up=to===1||from===1?15:10,tip=from>to?-1:1;
    animate(gauge.querySelector('.goalSwimmer'),[
      {transform:'translateY(0) rotate(0deg)'},
      {transform:'translateY(-'+up+'px) rotate('+(-13*tip)+'deg)',offset:.36},
      {transform:'translateY(2px) rotate('+(7*tip)+'deg)',offset:.72},
      {transform:'translateY(-1.5px) rotate(-2deg)',offset:.87},
      {transform:'translateY(0) rotate(0deg)'}],ms,'ease-in-out',65);
    animate(gauge.querySelector('.goalSea'),[{transform:'translate3d('+(-tip*3)+'%,3px,0)'},{transform:'none'}],ms,timing,65);
    if(to===1)animate(gauge.querySelector('.goalSun'),[{transform:'scale(.8)'},{transform:'scale(1.26)',offset:.55},{transform:'scale(1)'}],665,'ease-in-out',ms*.55);
  }
  function goalHint(held,raw){
    const n=F.minor(raw,'CNY');
    if(!n)return '';
    return held>=n?'已达成':'还差 '+amount(n-held);
  }
  function content(s){
    const save=s.direction==='save';
    switch(s.step){
      case 'gate':{
        const exists=!!db.savings;
        return `<div class="safeWelcome"><div class="safeSeal">${fish(52)}</div>
          <h2>${exists?'打开小金库':'设置小金库口令'}</h2>
          <p>${exists?'离开私密空间或切到后台，余额和记录会自动锁定。':'给暂时不想花的钱留一个单独的地方。日常支付、预算和报表都不会使用这笔钱。'}</p></div>
          ${pass('safePin',exists?'口令':'新口令')}${exists?'':pass('safeRepeat','再输一次')}
          ${notice()}${primary('vaultOpen',exists?'解锁':'创建小金库')}
          <p class="help">${exists?'口令仅用于本机解锁，请妥善保管。':'请使用长且独立的口令。忘记口令无法找回。记录仅保存在本机，卸载或清除应用数据后会丢失。'}</p>`;
      }
      case 'reconcile':{
        const rec=s.reconcile,held=Savings.balance(s.log);
        const entries=rec?.exact?Object.entries(rec.deltas||{}):[];
        const canApply=rec?.exact&&entries.length>0&&entries.every(([id,d])=>{
          const acc=bank(id);
          return acc&&Number.isSafeInteger(acc.balance+d)&&Math.abs(acc.balance+d)<=MAX_BAL_CENTS;
        });
        const list=entries.map(([id,d])=>{
          const acc=bank(id);
          const name=acc?E(acc.name):'已移除账户';
          return pair(name,(d>0?'+':'')+amount(d));
        }).join('');
        return `<div class="safeWelcome"><div class="safeSeal">${fish(44)}</div>
          <h2>日常账本已从备份恢复</h2>
          <p>${canApply?'检测到以下小金库存取记录尚未反映在当前日常余额中，同步后可保持资金总额守恒。':'日常账本来自较早或外部备份，无法自动推算差额。当前小金库已攒 '+amount(held)+'，请核对各日常账户余额。'}</p></div>
          ${list?`<div class="card compact">${list}</div>`:''}
          ${notice()}
          ${canApply?primary('vaultReconcileApply','同步调整日常余额'):''}
          ${btn('vaultReconcileKeep',canApply?'保留当前余额（已人工核对）':'我已核对余额，继续进入',canApply?'secondary':'primary')}`;
      }
      case 'home':{
        const held=Savings.balance(s.log);
        return `${goalOverview(s,held)}
          <div class="two safePaths">${primary('vaultMove:save','存入')}${btn('vaultMove:withdraw','取出','secondary')}</div>
          <p id="safeStatus" class="safeStatus" role="status">${E(s.status||'只调整本机账本，不会发起银行转账。')}</p>
          <div class="heading"><h3>最近存取</h3>${s.log.length>3?btn('vaultHistory','全部记录'+I('next',15),'more'):''}</div>
          ${records(s,3)}
          <div class="safeFoot">${btn('vaultChange',I('key',17)+'更改口令','textlink')}${btn('vaultLock',I('hide',17)+'立即锁定','textlink')}</div>`;
      }
      case 'goal':{
        const held=Savings.balance(s.log);
        return `<div class="goalEdit">${subtitle('目标金额 · 人民币')}
          <label class="safeInput"><span>¥</span>${input('goalAmount',s.draftGoal,'例如 10000','text','maxlength="11" inputmode="decimal" aria-label="攒钱目标金额"')}</label>
          <p class="safeLimit">已攒下 ${amount(held)}<span id="goalHint" class="goalHint" aria-live="polite">${goalHint(held,s.draftGoal)}</span></p>
          ${notice()}${primary('vaultSetGoal','保存目标')}
          ${s.goal?btn('vaultDropGoal','移除目标','goalRemove'):''}
          <p class="help">目标按小金库的余额计算。存入或取出时，进度会随之更新。</p></div>`;
      }
      case 'dropGoal':
        return `<p class="help">移除 ${amount(s.goal)} 的攒钱目标？已攒的 ${amount(Savings.balance(s.log))} 和全部存取记录都会保留。</p>
          ${notice()}${btn('vaultClearGoal','确认移除目标','primary danger')}${btn('back','保留目标','secondary')}`;
      case 'history':return records(s,s.limit)+(s.log.length>s.limit?btn('vaultMore','显示更早的记录','secondary'):'');
      case 'form':{
        const held=Savings.balance(s.log),cash=cachedBalances();
        const label=save?'从哪个账户存入':'取回到哪个账户';
        return `${subtitle(save?'存入金额 · 人民币':'取出金额 · 人民币')}
          <label class="safeInput"><span>¥</span>${input('safeMoney',s.raw,'0.00','text','maxlength="11" inputmode="decimal" aria-label="金额"')}</label>
          <div class="safeLimit">${save?'账户可存 '+amount(Math.max(0,cash[s.account])):'最多取出 '+amount(held)}</div>
          <div class="safeLabel">${label}</div>
          <div class="safeAccounts" role="group" aria-label="${label}">${db.accounts.map(a=>btn('vaultAccount:'+a.id,
            brand(a.id,31)+'<span>'+E(a.name)+'</span><small>'+amount(cash[a.id])+'</small>'+(s.account===a.id?I('check',19):'<i></i>'),
            'safeChoice'+(a.id===s.account?' selected':''),'选择 '+a.name).replace('<button','<button aria-pressed="'+(s.account===a.id)+'"')).join('')}</div>
          ${notice()}${primary('vaultReview',save?'核对存入':'核对取出')}
          <p class="help">${save?'存入后不再计入日常余额，取出时需重新输入口令。':'需要再次确认并输入口令，才能将这笔钱加回日常余额。'}</p>`;
      }
      case 'review':{
        const r=s.plan,account=bank(s.account);
        return `${balanceStamp(s.request.amount,save?'存入小金库':'从小金库取出')}
         <div class="safeRoute">${brand(account.id,34)}<strong>${save?'从':'取回至'}${E(account.name)}</strong></div>
         ${pair('该账户余额',amount(r.before)+' → '+amount(r.after))}
         ${pair('小金库余额',amount(Savings.balance(s.log))+' → '+amount(r.balance))}
         <p class="help">本次操作只调整账本余额，不产生收支记录。${save?'存入后将从日常可用金额中扣除。':'下一步还需输入口令。'}</p>
         ${notice()}${primary('vaultConfirm',save?'确认存入 '+amount(s.request.amount):'确认取出，继续验证')}
         ${btn('vaultCancel','取消这笔转账','secondary')}`;
      }
      case 'verify':
        return `${balanceStamp(s.request.amount,'即将取出')}${pair('取回至',brand(s.account,26)+E(bank(s.account).name))}
         <p class="help">取出后这笔钱会重新计入日常余额。请再次输入小金库口令。</p>
         ${pass('safePin','当前口令')}${notice()}${primary('vaultRelease','确认取出 '+amount(s.request.amount))}${btn('vaultCancel','取消取出','secondary')}`;
      case 'rotate':
        return `<p class="help">更换口令会重新加密已有的存取记录。请自行保管新口令。</p>
          ${pass('safeOld','原口令')}${pass('safePin','新口令')}${pass('safeRepeat','再输一次')}
          ${notice()}${primary('vaultRotate','更改口令')}`;
    }
  }
  function scrub(){
    for(const el of $$('#layer .safeView input[type=password]'))el.value='';
  }
  function warn(message){
    const error=$('#safeError');
    if(!error)return;
    error.textContent=message;
    error.scrollIntoView({block:'nearest'});
    respond(error,4,0,405,1);haptic('error');
  }
  function armTimer(){
    clearTimeout(relockTimer);
    if(session)relockTimer=setTimeout(lock,120000);
  }
  function enter(){
    if(session||picker||sheet||tab!=='wallet')return;
    if(loadError||storageError)return notify('当前账本无法保存，请先检查本机存储。');
    if(!globalThis.crypto?.subtle)return notify('此环境无法使用本机加密，请更新系统 WebView。');
    let disk=null;
    try{disk=localStorage.getItem(key)}catch{return notify('无法读取本机存储，请检查后重试。','','',6000)}
    if(disk!==lastSavedRaw)return notify('账本在其他窗口已变更，请刷新后再打开小金库。','','',6000);
    clearTimeout(privacyTimer);
    window.Yubai?.vaultPrivacy?.(true);
    session={step:'gate',busy:false,snapshot:disk};
    armTimer();openSheet('vault');haptic('lift');
  }
  function sealVisibleView(){
    const view=$('#layer .safeView');
    if(!view)return;
    const seal=document.createElement('div');
    seal.className='lockedSeal';seal.innerHTML=fish(52);
    view.replaceWith(seal);
  }
  function leave(){
    if(!session)return;
    clearTimeout(relockTimer);scrub();
    if(session.salt)session.salt.fill(0);
    if(Array.isArray(session.log))session.log.length=0;
    session.key=null;session=null;
    // Keep Android screenshot protection until the last closing frame.
    clearTimeout(privacyTimer);
    privacyTimer=setTimeout(()=>{if(!session)window.Yubai?.vaultPrivacy?.(false)},560);
    if(deferredResume){deferredResume=false;queueMicrotask(()=>{if(sheet!=='vault')window.yubaiResume()})}
  }
  function lock(manual=false){
    if(session){
      if(manual===true)sealVisibleView();
      dismiss();
    }
    for(const ghost of $$('.leaving')){
      const pane=ghost.querySelector('.safeView,.lockedSeal');
      if(!pane)continue;
      // Remove sensitive nodes right away. Keep only the empty moving sheet
      // and a seal for an explicit lock. Background locks are immediate.
      if(manual===true){
        if(pane.classList.contains('safeView')){
          const seal=document.createElement('div');seal.className='lockedSeal';
          seal.innerHTML=fish(52);pane.replaceWith(seal);
        }
      }else ghost.remove();
    }
  }
  function step(name,reverse=false){
    const s=session;armTimer();scrub();
    s.step=name;s.busy=false;
    const panel=$('#layer .sheet');
    const old=surfacePose(panel);
    yieldKeyboard();
    panel.style.transform='';$('#layer .scrim').style.opacity='';
    panel.getAnimations().forEach(a=>a.cancel());panel.classList.remove('nested','slide');
    panelScroll(panel).scrollTop=0;
    drawSheet();
    const h=getComputedStyle(panel).height;
    if(old.keyboard)animate(panel,[{height:old.height,transform:old.transform},{height:h,transform:'none'}],440,ease);
    animate($('#layer .safeView'),[{opacity:.33,transform:'translateX('+(reverse?-12:12)+'px)'},{opacity:1,transform:'none'}],435,settle);
    if(name==='review'){
      const confirm=$('#layer [data-a="vaultConfirm"]');
      confirm.disabled=true;
      setTimeout(()=>{if(confirm.isConnected&&s===session)confirm.disabled=false},475);
    }
  }
  function home(status='',from=null){
    const s=session;
    delete s.request;delete s.plan;delete s.raw;delete s.direction;delete s.draftGoal;
    s.status=status;step('home',!status);
    if(from!==null&&s.goal)swim(from,Savings.progress(Savings.balance(s.log),s.goal).ratio);
  }
  function hasStepBack(){return !!session&&!['gate','home','reconcile'].includes(session.step)}
  function navigateBack(){
    const s=session;
    if(!s)return false;
    if(s.busy){lock();return true}
    switch(s.step){
      case 'home':case 'gate':case 'reconcile':leave();return false;
      case 'review':delete s.plan;delete s.request;step('form',true);break;
      case 'verify':step('review',true);break;
      case 'dropGoal':step('goal',true);break;
      default:home();
    }
    return true;
  }
  function snapshotChanged(s){
    let disk=null;
    try{disk=localStorage.getItem(key)}catch{return true}
    return loadError||storageError||disk!==s.snapshot||disk!==lastSavedRaw;
  }
  function invalidate(){
    if(!session)return;
    lock();
    notify('账本在其他窗口已变更，请重新核对。','','',5000);
  }
  function persistBoth(s,envelope,accounts=db.accounts,nextRev=undefined){
    const next={...db,...(nextRev!==undefined?{rev:nextRev}:{}),savings:envelope,accounts};
    let disk=null;
    try{disk=localStorage.getItem(key)}
    catch(e){throw Error('无法读取本机存储，余额和记录均未更改。请检查后重试。',{cause:e})}
    if(loadError||storageError||disk!==s.snapshot||disk!==lastSavedRaw)throw Error('账本已变更或无法保存。请关闭并重新打开应用，未完成这笔操作。');
    const encoded=JSON.stringify(next);
    try{
      localStorage.setItem(key,encoded);
      if(localStorage.getItem(key)!==encoded)throw Error('本机存储被并发修改，请刷新后核对。');
    }
    catch(e){throw Error(e?.message?.includes('并发')?e.message:'本机保存失败，余额和记录均未更改。请检查存储空间。',{cause:e})}
    db=next;undo=null;s.snapshot=encoded;lastSavedRaw=encoded;
    bumpViewCache();checkStorageQuota(encoded.length);
  }
  function checkBackoff(){
    loadBackoff();
    if(Date.now()<lockedUntil)throw Error('口令错误次数过多，请 '+Math.ceil((lockedUntil-Date.now())/1000)+' 秒后再试');
  }
  function notePinFailure(err){
    if(err?.message?.includes('口令不正确')){
      loadBackoff();
      failCount++;
      if(failCount>=5)lockedUntil=Date.now()+Math.min(60000,2000*Math.pow(2,failCount-5));
      saveBackoff();
    }
  }
  function resetPinFailures(){failCount=0;lockedUntil=0;saveBackoff()}
  function review(s){
    const raw=$('#safeMoney').value.trim(),n=F.minor(raw,'CNY');
    if(!n)return warn('请输入正数金额，最多两位小数');
    const request={direction:s.direction,account:s.account,amount:n,stamp:now()+' '+clock()};
    try{
      const plan=Savings.plan(db,s.log,request);
      Object.assign(s,{request,plan,raw});step('review');
    }catch(e){warn(e.message)}
  }
  async function run(s,action){
    if(s.busy)return;
    s.busy=true;
    const error=$('#safeError');
    if(error)error.textContent='';
    const primary=$('#layer .safeView .primary');
    if(primary){primary.disabled=true;primary.setAttribute('aria-busy','true')}
    try{
      if(action==='vaultOpen'||action==='vaultRotate'){
        const rotate=action==='vaultRotate',create=rotate||!db.savings;
        const secret=$('#safePin').value;
        if(create&&secret!==$('#safeRepeat').value)throw Error('两次口令不一致，请重新输入');
        const prev=rotate?$('#safeOld').value:'';
        scrub();
        if(create&&(typeof secret!=='string'||secret.trim().length<6||secret.length>64))throw Error('口令需为 6 到 64 个字符');
        if(rotate){
          if(prev===secret)throw Error('新口令不能与原口令相同');
          checkBackoff();
          const verified=await Savings.unlock(prev,db.savings);
          verified.salt.fill(0);verified.log.length=0;
          resetPinFailures();
          if(session!==s)return;
        }else if(!create){
          checkBackoff();
        }
        const targetRev=rotate?(s.lastRev||db.rev||makeRev()):(db.rev||makeRev());
        const opened=create?await Savings.create(secret,rotate?s.log:[],rotate?s.goal:0,targetRev):await Savings.unlock(secret,db.savings);
        if(!create)resetPinFailures();
        if(session!==s||snapshotChanged(s)){
          opened.salt.fill(0);opened.log.length=0;
          if(session===s)invalidate();
          return;
        }
        if(create){
          try{persistBoth(s,opened.envelope,db.accounts,targetRev)}
          catch(e){opened.salt.fill(0);throw e}
        }
        if(s.salt&&s.salt!==opened.salt)s.salt.fill(0);
        Object.assign(s,{key:opened.key,log:opened.log,goal:opened.goal,salt:opened.salt,lastRev:opened.lastRev||''});
        if(!create){
          const rec=Savings.reconcile(s.log,db.rev,s.lastRev);
          if(rec.status==='mismatch'){
            s.reconcile=rec;step('reconcile');haptic('select');return;
          }
        }
        home(rotate?'已更改口令':create?'小金库已创建，试着存入第一笔。':'',rotate?null:0);
      }else if(action==='vaultReconcileApply'||action==='vaultReconcileKeep'){
        const rec=s.reconcile;
        if(!rec)return home();
        let nextAccounts=db.accounts;
        let nextRev=db.rev||makeRev();
        if(action==='vaultReconcileApply'){
          const entries=Object.entries(rec.deltas||{});
          if(!rec.exact||!entries.length)throw Error('无法自动对账，请手工核对后选择保留当前余额');
          nextAccounts=db.accounts.map(a=>{
            const d=rec.deltas[a.id];
            if(!d)return a;
            const bal=a.balance+d;
            if(!Number.isSafeInteger(bal)||Math.abs(bal)>MAX_BAL_CENTS)throw Error('调整后余额超出范围');
            return {...a,balance:bal};
          });
          nextRev=s.lastRev||makeRev();
        }
        const sealed=await Savings.seal(s.key,s.salt,s.log,s.goal,nextRev);
        if(session!==s||snapshotChanged(s)){if(session===s)invalidate();return}
        persistBoth(s,sealed,nextAccounts,nextRev);
        s.lastRev=nextRev;delete s.reconcile;
        render();
        home(action==='vaultReconcileApply'?'已按小金库记录同步日常余额。':'已标记当前余额为最新状态。',0);
      }else if(action==='vaultSetGoal'||action==='vaultClearGoal'){
        const goal=action==='vaultClearGoal'?0:F.minor($('#goalAmount').value,'CNY');
        if(goal===null)throw Error('请输入大于零的目标金额，最多 8 位整数、2 位小数');
        if(goal===s.goal){home();return}
        const from=Savings.progress(Savings.balance(s.log),s.goal).ratio;
        const sealed=await Savings.seal(s.key,s.salt,s.log,goal,s.lastRev||'');
        if(session!==s||snapshotChanged(s)){if(session===s)invalidate();return}
        persistBoth(s,sealed);
        s.goal=goal;
        home(goal?'攒钱目标已保存。':'已移除目标，余额和记录已保留。',from);
      }else{
        if(action==='vaultRelease'){
          const secret=$('#safePin').value;scrub();
          checkBackoff();
          const verified=await Savings.unlock(secret,db.savings);
          verified.salt.fill(0);verified.log.length=0;
          resetPinFailures();
          if(session!==s||snapshotChanged(s)){if(session===s)invalidate();return}
        }
        const revBefore=db.rev||makeRev(),revAfter=makeRev();
        const plan=Savings.plan(db,s.log,{...s.request,revBefore,revAfter});
        if(plan.before!==s.plan.before||plan.balance!==s.plan.balance)throw Error('余额有变化，请返回重新核对');
        const from=Savings.progress(Savings.balance(s.log),s.goal).ratio;
        const sealed=await Savings.seal(s.key,s.salt,plan.log,s.goal,revAfter);
        if(session!==s||snapshotChanged(s)){if(session===s)invalidate();return}
        persistBoth(s,sealed,plan.accounts,revAfter);
        s.log=plan.log;s.lastRev=revAfter;render();
        home(s.direction==='save'?'已存入，日常可用余额已更新。':'已取出，日常可用余额已更新。',from);
      }
      haptic('save');
    }catch(e){
      notePinFailure(e);
      if(session===s){scrub();warn(e.message)}
    }finally{
      if(session===s)s.busy=false;
      if(primary){primary.disabled=false;primary.removeAttribute('aria-busy')}
    }
  }
  function act(action,value){
    const s=session;if(!s||sheet!=='vault'||s.busy)return;
    armTimer();
    if(action==='vaultLock')return lock(true);
    if(action==='vaultOpen'&&s.step==='gate'||action==='vaultRotate'&&s.step==='rotate')return run(s,action);
    if(!s.key)return;
    if(s.step==='reconcile'&&(action==='vaultReconcileApply'||action==='vaultReconcileKeep'))return run(s,action);
    if(action==='vaultCancel'&&['review','verify'].includes(s.step))return home();
    if(action==='vaultGoal'&&s.step==='home'){
      s.draftGoal=s.goal?String(s.goal/100):'';
      return step('goal');
    }
    if(s.step==='goal'&&action==='vaultSetGoal'||s.step==='dropGoal'&&action==='vaultClearGoal')return run(s,action);
    if(s.step==='goal'&&s.goal&&action==='vaultDropGoal'){
      s.draftGoal=$('#goalAmount').value;return step('dropGoal');
    }
    if(action==='vaultHistory'&&s.step==='home'){s.limit=30;return step('history')}
    if(action==='vaultMore'&&s.step==='history'){s.limit+=30;return drawSheet()}
    if(action==='vaultChange'&&s.step==='home')return step('rotate');
    if(action==='vaultMove'&&s.step==='home'&&['save','withdraw'].includes(value)){
      if(value==='withdraw'&&!Savings.balance(s.log)){
        $('#safeStatus').textContent='还没有存入余额。';haptic('error');return;
      }
      if(!db.accounts.length){$('#safeStatus').textContent='请先在钱包添加日常账户。';return}
      const cash=cachedBalances();
      s.account=tab==='wallet'&&walletId?walletId:db.accounts.find(a=>cash[a.id]>0)?.id||db.accounts[0].id;
      s.raw='';s.direction=value;step('form');return;
    }
    if(s.step==='form'&&action==='vaultAccount'&&bank(value)){
      s.account=value;
      for(const el of $$('#layer .safeChoice')){
        const chosen=el.dataset.a==='vaultAccount:'+value;
        el.classList.toggle('selected',chosen);el.setAttribute('aria-pressed',String(chosen));
        el.lastElementChild.outerHTML=chosen?I('check',19):'<i></i>';
        if(chosen)respond(el,0,2,410,.977);
      }
      if(s.direction==='save')$('.safeLimit').textContent='账户可存 '+amount(Math.max(0,cachedBalances()[value]));
      $('#safeError').textContent='';haptic('select');return;
    }
    if(s.step==='form'&&action==='vaultReview')return review(s);
    if(s.step==='review'&&action==='vaultConfirm'&&!$('#layer [data-a="vaultConfirm"]').disabled){
      if(s.direction==='withdraw')return step('verify');
      if(s.direction==='save')return run(s,action);
    }
    if(s.step==='verify'&&s.direction==='withdraw'&&action==='vaultRelease')return run(s,action);
  }
  function cancelHold(){if(hold)clearTimeout(hold.timer);hold=null}
  document.addEventListener('pointerdown',e=>{
    if(session)armTimer();
    if(!e.isPrimary||e.button!==0||sheet||picker||!e.target.closest('.wallet h1'))return;
    cancelHold();
    hold={x:e.clientX,y:e.clientY,id:e.pointerId,timer:setTimeout(()=>{
      if(!sheet&&tab==='wallet'&&!picker){blockClick=Date.now()+360;enter()}
      cancelHold();
    },620)};
  });
  document.addEventListener('pointermove',e=>{if(hold&&Math.hypot(hold.x-e.clientX,hold.y-e.clientY)>8)cancelHold()});
  for(const name of ['pointerup','pointercancel','scroll'])document.addEventListener(name,cancelHold,true);
  window.addEventListener('blur',cancelHold);
  document.addEventListener('keydown',e=>{
    if(!session||sheet!=='vault'||session.busy||e.isComposing||e.key!=='Enter')return;
    const target=e.target;
    if(!(target instanceof HTMLInputElement)||!target.closest('#layer .safeView'))return;
    e.preventDefault();
    if(session.step==='gate'){
      if(target.id==='safePin'&&$('#safeRepeat')&&!$('#safeRepeat').value){$('#safeRepeat').focus();return}
      act('vaultOpen');
    }else if(session.step==='rotate'){
      if(target.id==='safeOld'&&$('#safePin')&&!$('#safePin').value){$('#safePin').focus();return}
      if(target.id==='safePin'&&$('#safeRepeat')&&!$('#safeRepeat').value){$('#safeRepeat').focus();return}
      act('vaultRotate');
    }else if(session.step==='goal')act('vaultSetGoal');
    else if(session.step==='form')act('vaultReview');
    else if(session.step==='verify')act('vaultRelease');
  });
  document.addEventListener('input',e=>{
    if(!session)return;
    armTimer();
    if(session.step==='goal'&&e.target.id==='goalAmount'){
      $('#goalHint').textContent=goalHint(Savings.balance(session.log),e.target.value);
      $('#safeError').textContent='';
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelHold();lock()}});
  window.addEventListener('pagehide',lock);
  window.yubaiLock=lock;
  return {title,panel,act,leave,navigateBack,hasStepBack,privateWords,invalidate,reconcilePlan:Savings.reconcile};
})();
