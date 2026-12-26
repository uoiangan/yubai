// The same path data is consumed by the Android vector-drawable build step.
const fishMarks={
  leap:typeof module!=='undefined'?require('../tools/leap.cjs').mark:leapSpec,
  shoal:{name:'轻游',caption:'一尾小鱼',paths:[
    'M9.5 20C14.9 11.4 24.8 6 35.1 12.7C36.7 13.75 37.8 15.2 39 17.1C33.6 26.3 23.7 30.6 13 24.5C21.5 25.1 26.6 22.6 30.2 19.1C23.6 22.2 17.6 22.4 9.5 20ZM30.2 13.9A1.8 1.8 0 1 0 30.2 17.5A1.8 1.8 0 1 0 30.2 13.9Z',
    'M9.8 21.2Q8.5 14.4 1 13.9Q5.3 21.8 1.6 29.9Q8.5 29.8 10.7 22.7Z']},
  dawn:{name:'初白',caption:'日出水面',paths:[
    'M6.9 19.2A13.3 13.3 0 0 1 33.5 19.2Q28 21.6 22.6 18.8C15.6 15.2 11.7 16.9 6.9 19.2Z',
    'M2 23.2C8.7 23.2 10.3 18.5 20 22.1C29.8 25.8 32 21.3 38 21.3V25.7C31.9 25.7 29.9 30.1 19.1 26.2C10.4 23.1 8.9 27.5 2 27.5Z',
    'M7.2 30.1C11.7 28.5 13.4 27.3 19.2 29.5C22.7 30.7 25.3 31.9 31.7 30.4C26.2 36.1 13 36.1 7.2 30.1Z']},
  ledger:{name:'小白',caption:'藏在账页里的鱼',paths:[
    'M8 5H31Q35 5 35 9V31Q35 35 31 35H8Q4 35 4 31V9Q4 5 8 5ZM14.8 20C19 14.7 25.4 14.2 30 20C25.4 25.8 19 25.3 14.8 20ZM14.8 20L10.5 16V24ZM24.9 18.6A1 1 0 1 0 24.9 20.6A1 1 0 1 0 24.9 18.6ZM10 10H23V12.5H10ZM10 27.5H29V30H10Z']},
  loop:{name:'回澜',caption:'相接的两笔收支',paths:[
    'M5.3 20.2A14.8 14.8 0 0 1 30.6 9.7L35.1 5.2V18.3H22L26.5 13.8A9.1 9.1 0 0 0 11 20.2Z',
    'M34.7 19.8A14.8 14.8 0 0 1 9.4 30.3L4.9 34.8V21.7H18L13.5 26.2A9.1 9.1 0 0 0 29 19.8Z']},
  classic:{name:'原版',caption:'保留最早的鱼白',paths:['M6 24Q7 8 26 6Q36 5 38 11Q32 29 12 27Q25 23 29 14Q19 24 6 24ZM28 11a1.75 1.75 0 1 0 .001 3.5A1.75 1.75 0 1 0 28 11Z','M10 25C8 31 6 34 1 35L3.3 28 0 22Q6 21 10 25M14 28q5 1 9-1-4 6-11 5Z']}
};
if(typeof module!=='undefined')module.exports=fishMarks;
function brandMark(){return Object.hasOwn(fishMarks,db.mark)?db.mark:'leap'}
function fish(size=34,id=brandMark()){
  const m=fishMarks[id];
  return `<svg class="fishMark ${id==='leap'?'leapLogo':''}" width="${size}" height="${size}" viewBox="${m.box||'0 0 40 40'}" aria-hidden="true">${m.paths.map((d,i)=>`<path fill="${m.colors?.[i]||'currentColor'}" fill-rule="evenodd" d="${d}"/>`).join('')}</svg>`;
}
function markPanel(){
  const active=brandMark();
  return `<div class="inside markPanel"><div class="markStage"><div class="logotype">${fish(47,active)}鱼白</div>${fish(44,active)}</div>
   ${Object.entries(fishMarks).map(([id,{name,caption}])=>btn('mark:'+id,`<span class="markExample">${fish(33,id)}</span><span>${name}<small>${caption}</small></span>${id===active?I('check',22):''}`,'markChoice '+(id===active?'chosen':''))).join('')}
   ${btn('playLeap','重播「跃白」开屏','textlink leapAgain')}<p class="help">开屏使用「跃白」。完整重播后回到首页，点按可跳过。</p>
   ${NATIVE&&window.Yubai?.setLauncher?btn('syncMark','桌面图标也用这一款','secondary')+'<p class="help">仅在你点按后切换。系统可能返回桌面，图标位置和刷新时间取决于启动器。</p>':''}</div>`;
}
function selectMark(v){
  if(!Object.hasOwn(fishMarks,v))return;
  if(!saveBook({...db,mark:v}))return;
  frame();render();drawSheet();haptic();
  const prior=historyStack.at(-1);
  if(prior?.name==='settings')prior.el.querySelector('.identity b').innerHTML=fish(40);
  animate($('.markStage .logotype'),[{transform:'translateY(4px)',opacity:.4},{transform:'none',opacity:1}],300);
}
