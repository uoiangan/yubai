// Display choices are independent of the ledger's currencies and never connect to an issuer.
const issuers={
  cmb:['招商银行','CMB','招行','cinnabar'],boc:['中国银行','BOC','中行','wine'],icbc:['工商银行','ICBC','工行','ember'],
  ccb:['建设银行','CCB','建行','navy'],abc:['农业银行','ABC','农行','bamboo'],comm:['交通银行','BOCOM','交行','sapphire'],
  psbc:['邮储银行','PSBC','邮政储蓄银行','pine'],citic:['中信银行','CITIC','中信','cinnabar'],spdb:['浦发银行','SPDB','浦东发展','indigo'],
  cib:['兴业银行','CIB','兴业','marine'],pingan:['平安银行','PAB','平安口袋','amber'],cmbc:['民生银行','CMBC','民生','jade'],cgb:['广发银行','CGB','广发','wine'],
  nbb:['宁波银行','NBCB','宁波','amber'],shb:['上海银行','BOS','上海','sapphire'],hxb:['华夏银行','HXB','华夏','clay'],bjb:['北京银行','BOB','北京','cinnabar'],
  hsbc:['汇丰银行','HSBC','汇丰','silver'],sc:['渣打银行','SC','渣打','marine'],dbs:['星展银行','DBS','星展','ink'],bochk:['中银香港','BOCHK','中银香港','wine'],
  esun:['玉山银行','E.SUN','玉山','jade'],ocbc:['华侨银行','OCBC','华侨永亨','ember'],uob:['大华银行','UOB','大华','navy'],
  amex:['美国运通','AMEX','运通 百夫长','silver'],citi:['花旗银行','Citi','花旗','navy'],chase:['大通银行','Chase','摩根大通','marine'],
  boaus:['美国银行','BofA','美银','sapphire'],rbc:['加拿大皇家银行','RBC','皇家银行','sapphire'],capital:['第一资本','Capital One','第一资本','plum'],
  anz:['澳新银行','ANZ','澳新','jade'],cba:['澳洲联邦银行','CommBank','联邦银行','amber'],westpac:['西太平洋银行','Westpac','西太平洋','wine'],
  wise:['Wise','Wise','Wise','pine'],revolut:['Revolut','Revolut','Revolut','ink']
};
const networks={
  visa:['Visa','net-visa'],master:['Mastercard','net-master'],cup:['银联','net-cup'],amex:['美国运通','bank-amex'],
  maestro:['Maestro 万事顺','net-maestro'],jcb:['JCB','net-jcb'],diners:['大来卡','net-diners'],disc:['Discover','net-disc'],
  word:['自填文字',''],none:['无角标','']
};
const swatches={
  gold:['曜金','#4a412f','#121516','#f3d6a4'],ink:['墨色','#424746','#111919','#e5ebe9'],silver:['银灰','#849094','#384447','#f2efdf'],
  navy:['深海','#344770','#111d35','#c9dbff'],sapphire:['钴蓝','#3e74c9','#152b75','#cee4ff'],marine:['海湾','#338c9d','#103c5c','#cde8e5'],
  jade:['青瓷','#519d93','#115651','#d7fff0'],bamboo:['松绿','#4e8676','#1b453a','#e8f4de'],pine:['杉林','#397057','#0c302a','#ebe9ad'],
  amber:['琥珀','#d39146','#804016','#fff2c5'],clay:['陶红','#ca8768','#81382e','#ffe1bd'],cinnabar:['朱砂','#d74847','#83172d','#ffebcc'],
  wine:['酒酿','#9d4959','#4a142a','#f1c7b9'],ember:['赤金','#b03531','#571715','#ffe08b'],rose:['蔷薇','#b46c85','#683850','#fce1ef'],
  plum:['暮紫','#8f63b0','#3d285b','#f1dff8'],indigo:['靛青','#706eac','#302d63','#d7ccff'],mist:['烟青','#637d83','#273d45','#e4d8cb']
};
const archiveSkins=Object.keys(skins).filter(k=>!Object.hasOwn(finishes,k));
for(const [k,[label,c1,c2]] of Object.entries(swatches)){finishes[k]=[c1,c2];skins[k]=label}
const cardArt={
  anzplat:['anz','visa','冰岭晴雪'],
  rbcelite:['rbc','master','晚霞归帆'],rbccash:['rbc','master','海港新城'],rbcblack:['rbc','master','墨金绸缎'],
  esunblue:['esun','visa','碧海轻舟'],esunred:['esun','master','霞映长桥'],esungreen:['esun','master','青山日出'],esunsky:['esun','master','暮紫远山'],
  capitalmagenta:['capital','visa','蔷薇流光'],amexmetal:['amex','amex','银灰涟漪'],
  dbs0:['dbs','visa','紫罗星环'],dbs2:['dbs','visa','雾都清晨'],dbs3:['dbs','amex','蓝夜雪峰'],
  dbs4:['dbs','visa','鎏金弦月'],dbs5:['dbs','amex','暖砂丘陵'],dbs6:['dbs','master','翡翠海湾'],dbs7:['dbs','master','海蓝织纹'],
  dbs8:['dbs','master','赤沙落日'],dbs9:['dbs','visa','樱色远航'],dbs10:['dbs','amex','冰蓝星轨'],
  dbs11:['dbs','visa','夜港灯火'],dbs12:['dbs','master','霞光映雪'],dbs13:['dbs','visa','金色沙海'],dbs14:['dbs','cup','月下归帆']
};
const artCode=k=>'sample-'+k;
for(const [k,[id,,name]] of Object.entries(cardArt))skins[artCode(k)]=issuers[id][0]+' · '+name;
const sample=id=>id?.startsWith('sample-')?cardArt[id.slice(7)]:null;
const legacyBank=code=>code==='sunflower'?'cmb':code?.startsWith('icbc')?'icbc':archiveSkins.includes(code)?'boc':'';
function inferIssuer(name){
  const s=String(name||'').trim().toLowerCase();
  if(!s)return '';
  return Object.keys(issuers).find(id=>{
    const [n,en,short]=issuers[id];
    return s.includes(n.toLowerCase())||s===en.toLowerCase()||short.split(' ').some(t=>s===t||s===t+'卡'||s===t+'银行');
  })||'';
}
function issuerOf(a){
  if(!a)return '';
  const explicit=a.skin==='atelier'?a.design?.issuer:'';
  if(explicit&&Object.hasOwn(issuers,explicit))return explicit;
  return sample(a.skin)?.[0]||legacyBank(a.skin)||inferIssuer(a.name)||(a.id==='bank'?'cmb':'');
}
function issuerMark(code,size){
  return `<span class="brand official issuer issuer-${code}" style="--sz:${size}px" aria-hidden="true"><span class="art art-bank-${code}"></span></span>`;
}
function networkMark(id,label=''){
  if(id==='none')return '';
  if(id==='word')return `<b class="netWord">${E(label)}</b>`;
  if(!Object.hasOwn(networks,id))return '';
  return `<span aria-label="${networks[id][0]}" class="networkIcon net-${id} art art-${networks[id][1]}"></span>`;
}
function starterDesign(id,code='',variant=0){
  if(!Object.hasOwn(issuers,id))id='cmb';
  const company=id==='amex'?'amex':(['sc','hsbc','dbs','esun','anz','boaus','citi','wise','chase','capital'].includes(id)?'visa':['rbc','cba','westpac','revolut'].includes(id)?'master':'cup');
  const net=code||company;
  return {issuer:id,network:net,tone:variant===1?'gold':variant===2?'mist':id==='cmb'&&!variant?'gold':issuers[id][3],
    motif:variant===1?'tide':variant===2?'ridge':id==='cmb'?'sun':'tide',word:'',series:''};
}
function resolveDesign(d){
  const valid=(list,key,undo)=>Object.hasOwn(list,key)?key:undo;
  return {issuer:valid(issuers,d?.issuer,'cmb'),network:valid(networks,d?.network,'cup'),tone:d?.tone==='photo'?'photo':valid(swatches,d?.tone,'gold'),
    motif:['tide','ridge','sun','none'].includes(d?.motif)?d.motif:'sun',word:String(d?.word||'').slice(0,14),series:String(d?.series||'').slice(0,18)};
}
function cardDesign(a){return a.design?resolveDesign(a.design):starterDesign(issuerOf(a))}
function designStyle(d,photo){
  const [,x,y,line]=swatches[d.tone]||swatches.ink;
  return `--c1:${x};--c2:${y};--line-color:${line};`+(d.tone==='photo'&&validPhoto(photo)?'background-image:linear-gradient(130deg,#0b131991,transparent 58%,#07151a60),url('+photo+');background-size:cover;background-position:center':'');
}
const motifCache={};
function cardMotif(name){
  if(name==='none')return '';
  if(motifCache[name])return motifCache[name];
  let paths='';
  if(name==='sun'){
    for(let j=0;j<44;j++)paths+=`<ellipse cx="429" cy="168" rx="152" ry="39" transform="rotate(${(j*180/44).toFixed(2)} 429 168)"/>`;
    for(const r of [32,35,69,133])paths+=`<circle cx="429" cy="168" r="${r}"/>`;
    for(let j=0;j<54;j++){
      const theta=j*2.399963,r=3.87*Math.sqrt(j);
      paths+=`<circle cx="${(429+r*Math.cos(theta)).toFixed(2)}" cy="${(168+r*Math.sin(theta)).toFixed(2)}" r="1.38" stroke="none" fill="currentColor"/>`;
    }
  }else if(name==='ridge'){
    for(let j=0;j<30;j++)paths+=`<path d="M-20 ${204+5*j} Q104 ${60+10*j} 263 ${161+5*j} T600 ${98+3*j}"/>`;
  }else{
    for(let j=0;j<34;j++)paths+=`<path d="M-20 ${135+2.3*j} C132 ${58+6*j} ${213+j*4} ${405-j*2} 591 ${28+7.7*j}"/>`;
  }
  return motifCache[name]=`<svg class="cardMotif motif-${name}" viewBox="0 0 560 353" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1">${paths}</svg>`;
}
function designInk(d,accountName='',mini=false){
  const [name,letters]=issuers[d.issuer],showLine=d.tone!=='photo';
  return `${showLine?cardMotif(d.motif):''}<span class="inkHeader">${issuerMark(d.issuer,34)}<span><b>${name}</b><small>${letters}</small></span></span>
    <span class="inkFooter"><span>${E(d.series||(!mini&&accountName&&accountName!==name?accountName:''))}</span>${networkMark(d.network,d.word)}</span>`;
}
function designThumb(d,small=false){
  return `<span class="${small?'coverThumb':'coverFace'} designSurface" style="${designStyle(d,accountPhoto)}">${designInk(d,'',true)}</span>`;
}
function coverPreview(id){
  const face=skinOf({id:current,skin:id,photo:accountPhoto});
  return `<span class="coverFace ${face.cls}" style="${face.css}">${face.plain?fish(33):''}</span>`;
}
function designName(d){return issuers[d.issuer][0]+' · '+(d.network==='word'?d.word:d.network==='none'?'自搭':networks[d.network][0])}
let accountDesign=null;
function setupCover(a){
  accountSkin=preferredSkin(a);accountPhoto=a?.photo||'';
  accountDesign=a?cardDesign(a):starterDesign('cmb');
}
function startCoverPicker(){
  const issued=issuerOf(bank(current))||inferIssuer($('#aName')?.value);
  picker.originalPhoto=accountPhoto;
  picker.bank='';picker.page='banks';picker.network='';picker.query='';
  picker.design=resolveDesign(accountSkin==='atelier'?accountDesign:starterDesign(issued||'cmb',sample(accountSkin)?.[1]));
  if(swatches[accountSkin])picker.design.tone=accountSkin;
  if(accountSkin==='photo'&&validPhoto(accountPhoto))picker.design.tone='photo';
}
function paletteGrid(){
  const ids=[...(accountPhoto?['photo']:[]),'auto',...Object.keys(swatches)];
  return `<div class="photoBlock">${btn('photo',I('photo',20)+'从相册选择','photoBtn')}
    <p>仅存本机缩略图，避免使用真实银行卡照片。</p></div>
    <div class="coverGrid">${ids.map(id=>btn('chooseValue:'+id,coverPreview(id)+
      `<span>${id==='auto'?'账户原色':id==='photo'?'相册照片':skins[id]}${picker.value===id?I('check',17):''}</span>`,'coverChoice '+(picker.value===id?'chosen':''))).join('')}</div>
    ${btn('oldSkins','经典插画'+I('next',18),'archiveLink')}`;
}
function cardChoices(ids,legacy=false){
  return `<div class="coverGrid">${ids.map(id=>{
    const row=sample(id),name=row?row[2]:skins[id],chosen=id===picker.value;
    return btn('chooseValue:'+id,coverPreview(id)+`<span>${name}${chosen?I('check',17):''}</span>${row?'<small>'+networks[row[1]][0]+'</small>':''}`,'coverChoice '+(chosen?'chosen':''),name);
  }).join('')}</div>`;
}
function bankOptions(id,net=''){
  const official=Object.keys(cardArt).filter(k=>cardArt[k][0]===id&&(!net||cardArt[k][1]===net)).map(artCode);
  const def=starterDesign(id),networksForBank=net?[net]:[...new Set([def.network,'visa','master','cup'])].slice(0,3);
  const styles=networksForBank.map((n,i)=>{
    const d=starterDesign(id,n,i);
    if(i===1&&def.tone==='gold')d.tone='cinnabar';
    return d;
  });
  return {official,styles};
}
function issuerRows(choosing=false){
  const n=picker.network||'',q=serviceKey(picker.query);
  const ids=Object.keys(issuers).filter(id=>!q||serviceKey(issuers[id].slice(0,3).join(' ')+id).includes(q));
  const optsCache=new Map();
  if(!choosing){
    for(const id of ids)optsCache.set(id,bankOptions(id,n));
    if(n)ids.sort((a,b)=>optsCache.get(b).official.length-optsCache.get(a).official.length);
  }
  if(!ids.length)return '<p class="help">没有匹配的银行。可使用简称或英文名搜索。</p>';
  return ids.map(id=>{
    const [name,abbr]=issuers[id];
    let right='';
    if(choosing)right=picker.design.issuer===id?I('check',21):'';
    else {
      const {styles,official}=optsCache.get(id);
      const deck=official.length&&n?official.slice(0,2):[...official.slice(0,1),...styles.slice(0,official.length?1:2)];
      right=`<span class="issuerCount">${official.length?official.length+' 张插画 · ':''}${styles.length} 种配色</span><span class="issuerPreview">${deck.reverse().map(d=>typeof d==='string'?coverPreview(d):`<span class="coverFace designSurface" style="${designStyle(d)}"></span>`).join('')}</span>${I('next',17)}`;
    }
    return btn((choosing?'setIssuer:':'issuer:')+id,issuerMark(id,38)+`<span class="issuerName">${name}<small>${abbr}</small></span>${right}`,'issuerRow');
  }).join('');
}
function bankSearch(choose=false){
  return `<div class="searchbox">${I('search',19)}${input('bankSearch',picker.query,'搜索银行名称或简称','search','aria-label="搜索银行名称或简称" maxlength="35"')}</div>
  ${choose?'':`<div class="filterRail">${['','visa','master','cup','amex','jcb','maestro','disc','diners'].map(n=>btn('filterNetwork:'+n,n?networks[n][0]:'全部',picker.network===n?'chosen':'')).join('')}</div>`}
  <div class="issuerList">${issuerRows(choose)}</div>`;
}
function bankCollection(){
  const id=picker.bank,{official,styles}=bankOptions(id,picker.network);
  return `<div class="collectionHead">${issuerMark(id,42)}<b>${issuers[id][0]}</b>${btn('makeBank:'+id,I('brush',17)+'自己搭配','manualLink')}</div>
    ${official.length?'<h3>鱼白插画</h3>'+cardChoices(official):''}
    <h3>鱼白配色</h3>
    <div class="coverGrid">${styles.map((d,i)=>btn('preset:'+i,designThumb(d)+`<span>${swatches[d.tone][0]}</span><small>${networks[d.network][0]}</small>`,'coverChoice')).join('')}</div>
    <p class="help">插画和配色由鱼白设计，仅用于个人记账。更换卡面不会改变账户名称、余额或结算方式。</p>`;
}

function renderMakerPreview(){
  const d=picker.design;
  return `<div class="designSurface makerFace" style="${designStyle(d,accountPhoto)}">${designInk(d,$('#aName')?.value||bank(current)?.name||'')}</div>`;
}
function customSkin(){
  const d=picker.design;
  return `<div class="maker">
    <div id="liveFace" class="liveFace">${renderMakerPreview()}</div>
    ${btn('chooseIssuer',issuerMark(d.issuer,27)+'<span>发卡行</span><b>'+issuers[d.issuer][0]+'</b>'+I('next',18),'makerIssuer')}
    <div class="makerTitle"><b>底色</b>${btn('makerPhoto',I('photo',16)+'相册底图','manualLink')}</div>
    <div class="paintDots">${Object.entries(swatches).map(([id,[name,x,y]])=>btn('tone:'+id,`<span style="background:linear-gradient(135deg,${x},${y})">${id===d.tone?I('ok',18):''}</span>`,id===d.tone?'chosen':'',name).replace('<button',`<button aria-pressed="${id===d.tone}"`)).join('')}</div>
    ${d.tone==='photo'?'<p class="subnote">相册底图只保存在本机。不要使用真实银行卡照片。</p>':segment('motif',[['sun','日轮'],['tide','潮汐'],['ridge','远山'],['none','素面']],d.motif)}
    <div class="makerTitle networkTitle"><b>右下角标</b>${d.network==='word'?input('networkText',d.word,'自填角标，如 百事通','text','maxlength="14" aria-label="自填角标"'):d.network==='amex'?btn('centurion',I('brush',16)+'百夫长 · 墨色搭配','manualLink centuryChoice'):'<small>'+networks[d.network][0]+'</small>'}</div>
    <div class="networkChoices">${Object.entries(networks).map(([id,[name]])=>btn('network:'+id,(id==='none'?'不显示':id==='word'?'自填':networkMark(id)),d.network===id?'chosen':'',name)).join('')}</div>
    ${field('卡片系列',input('seriesText',d.series,'选填，例如 百夫长','text','maxlength="18"'))}
    <div class="makerSave">${primary('useDesign',picker.quick?'使用这张卡面':'选好卡面')}</div></div>`;
}
function skinPicker(){
  if(!picker.page)startCoverPicker();
  const leaf=picker.bank||picker.page==='issuer'||picker.page==='legacy';
  const tab=leaf?'':`<div class="skinTabs">${segment('skinTab',[['banks','按银行'],['colors','配色相册'],['maker','自由搭配']],picker.page)}</div>`;
  const html=picker.bank?bankCollection():picker.page==='banks'?bankSearch():picker.page==='issuer'?bankSearch(true):
    picker.page==='colors'?paletteGrid():picker.page==='legacy'?'<p class="help">经典卡面沿用原有编号，图片已换成鱼白插画。</p>'+cardChoices(archiveSkins):customSkin();
  return tab+`<div class="skinBody page-${picker.page} ${picker.bank?'collection':''}">${html}</div>
    ${NATIVE?'':'<input id="customArt" type="file" accept="image/png,image/jpeg,image/webp" hidden>'}`;
}
function insideSkin(){return picker?.id==='skin'&&(picker.bank||['legacy','issuer'].includes(picker.page))}
function returnPicker(){
  if(!insideSkin()){closePicker();return}
  const panel=$('#pickerLayer .picker'),veil=$('#pickerLayer .scrim');
  const pose=panel?.style.transform||'',alpha=veil&&veil.style.opacity?getComputedStyle(veil).opacity:'';
  if(panel&&pose){panel.style.transform='';animate(panel,[{transform:pose},{transform:'none'}],460,spring)}
  if(veil&&alpha){veil.style.opacity='';animate(veil,[{opacity:alpha},{opacity:1}],380)}
  if(picker.bank){picker.bank='';picker.page='banks'}
  else if(picker.page==='legacy')picker.page='colors';
  else if(picker.page==='issuer'){picker.page='maker';picker.query=''}
  drawPicker();
  $('.skinBody').scrollTop=picker.lastY||0;
  animate($('.skinBody'),[{opacity:.45,transform:'translateX(-18px)'},{opacity:1,transform:'none'}],445,settle);haptic();
}
function saveDesign(d){
  d=resolveDesign(d);
  if(d.network==='word'&&!d.word.trim())return notify('请填写角标，或选择不显示');
  if((d.word+' '+d.series).replace(/[\s\-]/g,'').match(/\d{10,}/))return notify('请不要填写真实卡号');
  if(d.tone==='photo'&&!validPhoto(accountPhoto))return notify('请重新选择本机照片');
  accountDesign={...d,word:d.word.trim(),series:d.series.trim()};chooseValue('atelier');
}
function cardAction(a,v){
  if(picker?.id!=='skin')return;
  const y=$('.skinBody').scrollTop,d=picker.design;
  let keep=false;
  switch(a){
    case 'skinTab':if(picker.page===v)return;picker.page=v;picker.bank='';picker.query='';break;
    case 'issuer':picker.lastY=y;picker.bank=v;break;
    case 'filterNetwork':{
      if(picker.network===v)return;
      picker.network=v;
      const pane=$('.pick-skin'),list=pane.querySelector('.issuerList');
      pane.querySelectorAll('.filterRail button').forEach(b=>b.classList.toggle('chosen',b.dataset.a==='filterNetwork:'+v));
      styleFilters(pane,true);
      list.innerHTML=issuerRows(false);
      pane.querySelector('.filterRail .chosen').scrollIntoView({block:'nearest',inline:'nearest',behavior:reduce()?'instant':'smooth'});
      respond(list,0,6,443,1,0,.53);haptic();return;
    }
    case 'oldSkins':picker.lastY=y;picker.page='legacy';break;
    case 'makeBank':picker.bank='';picker.design=starterDesign(v,picker.network);picker.page='maker';break;
    case 'preset':return saveDesign(bankOptions(picker.bank,picker.network).styles[+v]);
    case 'chooseIssuer':picker.lastY=y;picker.page='issuer';picker.query='';break;
    case 'setIssuer':d.issuer=v;return returnPicker();
    case 'centurion':d.network='amex';d.tone='ink';d.motif='tide';d.series='百夫长';keep=true;break;
    case 'network':d.network=v;keep=true;break;
    case 'motif':{
      if(d.motif===v)return;
      d.motif=v;
      const face=$('#liveFace .makerFace');
      if(face&&d.tone!=='photo'){
        face.querySelector('.cardMotif')?.remove();
        if(v!=='none')face.insertAdjacentHTML('afterbegin',cardMotif(v));
        const seg=$('.maker [data-segment="motif"]');
        if(seg){
          const prevPose=typeof lensPose==='function'?lensPose(seg.querySelector('i')):null;
          const idx=['sun','tide','ridge','none'].indexOf(v);
          seg.style.setProperty('--which',idx);
          seg.querySelectorAll('button').forEach(b=>{
            const on=b.dataset.a==='motif:'+v;
            b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on));
          });
          if(prevPose&&typeof settleSegment==='function')settleSegment(seg,prevPose);
        }
        animate($('#liveFace'),[{opacity:.74,transform:'scale(.989)'},{opacity:1,transform:'none'}],390,spring);
        haptic();return;
      }
      keep=true;break;
    }
    case 'tone':{
      if(d.tone===v)return;
      const wasPhoto=d.tone==='photo';
      d.tone=v;
      const face=$('#liveFace .makerFace');
      if(face&&!wasPhoto&&v!=='photo'&&Object.hasOwn(swatches,v)){
        const [,c1,c2,line]=swatches[v];
        face.style.setProperty('--c1',c1);face.style.setProperty('--c2',c2);face.style.setProperty('--line-color',line);
        $$('.maker .paintDots button').forEach(b=>{
          const on=b.dataset.a==='tone:'+v;
          b.classList.toggle('chosen',on);
          b.setAttribute('aria-pressed',String(on));
          b.firstElementChild.innerHTML=on?I('ok',18):'';
        });
        animate($('#liveFace'),[{opacity:.74,transform:'scale(.989)'},{opacity:1,transform:'none'}],390,spring);
        haptic();return;
      }
      keep=true;break;
    }
    case 'makerPhoto':return requestPhoto();
    case 'useDesign':return saveDesign(d);
  }
  drawPicker();
  const pane=$('.skinBody');
  if(keep){
    if(a==='network'||a==='centurion')styleFilters(pane,true);
    pane.scrollTop=y;
    animate($('#liveFace'),[{opacity:.74,transform:'scale(.989)'},{opacity:1,transform:'none'}],390,spring);
  }else animate(pane,[{opacity:.35,transform:'translateX(16px)'},{opacity:1,transform:'none'}],455,settle);
  $('.pick-skin .filterRail .chosen')?.scrollIntoView({block:'nearest',inline:'nearest'});haptic();
}
function editLiveDesign(el){
  if(el.id==='bankSearch'){
    picker.query=el.value;$('.issuerList').innerHTML=issuerRows(picker.page==='issuer');
  }else if(el.id==='networkText'||el.id==='seriesText'){
    const isNet=el.id==='networkText';
    picker.design[isNet?'word':'series']=el.value;
    const footer=$('#liveFace .inkFooter');
    if(!footer){$('#liveFace').innerHTML=renderMakerPreview();return}
    if(isNet){
      const w=footer.querySelector('.netWord');
      if(w)w.textContent=el.value;
      else footer.insertAdjacentHTML('beforeend',networkMark('word',el.value));
    }else{
      const s=footer.firstElementChild,d=picker.design,[name]=issuers[d.issuer];
      const acctName=$('#aName')?.value||bank(current)?.name||'';
      if(s)s.textContent=d.series||(acctName&&acctName!==name?acctName:'');
    }
  }
}
