// Transform entire SVG images. Animating a path inside an SVG makes WebView
// recalculate the drawing's bounds on every frame. All parts stay mounted.
const dockMarks={
  home:'<path class="dockFill" stroke-width="2.05" d="M4.1 10.1Q4.1 9.35 4.74 8.83L10.95 3.86Q12 3.04 13.05 3.86L19.26 8.83Q19.9 9.35 19.9 10.1V18.62Q19.9 20.4 18.08 20.4H14.52V14.25Q14.52 13.62 13.9 13.62H10.1Q9.48 13.62 9.48 14.25V20.4H5.92Q4.1 20.4 4.1 18.62Z"/>',
  calendar:'<rect x="3.45" y="4.95" width="17.1" height="15.95" rx="2.65" fill="none"/><path fill="none" d="M7.75 2.92V6.6m8.5-3.68V6.6M4 9.25H20"/>'+
    '<path class="dockFill" stroke="none" fill-rule="evenodd" d="M3.45 9.25H20.55V18Q20.55 20.9 17.9 20.9H6.1Q3.45 20.9 3.45 18ZM6.72 13a1.08 1.08 0 1 0 2.16 0a1.08 1.08 0 1 0-2.16 0M10.92 13a1.08 1.08 0 1 0 2.16 0a1.08 1.08 0 1 0-2.16 0M15.12 13a1.08 1.08 0 1 0 2.16 0a1.08 1.08 0 1 0-2.16 0M6.72 17a1.08 1.08 0 1 0 2.16 0a1.08 1.08 0 1 0-2.16 0M10.92 17a1.08 1.08 0 1 0 2.16 0a1.08 1.08 0 1 0-2.16 0M15.12 17a1.08 1.08 0 1 0 2.16 0a1.08 1.08 0 1 0-2.16 0"/>'+
    '<path class="dockDots" stroke-width="2.12" d="M7.8 13h.01M12 13h.01M16.2 13h.01M7.8 17h.01M12 17h.01M16.2 17h.01"/>',
  report:[10.5,16.5,6.8].map((h,i)=>'<rect class="dockFill" x="'+(3.15+6.7*i)+'" y="'+(20.2-h)+'" width="4.3" height="'+h+'" rx="1.15" stroke-width="1.65"/>'),
  wallet:['<path fill="none" d="M2.8 11V7.5Q2.8 5.5 5.05 5.22L15.9 3.83Q18.16 3.6 18.16 5.65V8"/>',
    '<rect x="2.8" y="7.95" width="18.4" height="12.16" rx="2.85" fill="none"/>'+
    '<path class="dockFill" stroke="none" fill-rule="evenodd" d="M5.6 7.95H18.4Q21.2 7.95 21.2 10.8V17.25Q21.2 20.11 18.4 20.11H5.6Q2.8 20.11 2.8 17.25V10.8Q2.8 7.95 5.6 7.95ZM15.25 14a1.57 1.57 0 1 0 3.14 0a1.57 1.57 0 1 0-3.14 0"/>'+
    '<circle class="dockDots" cx="16.82" cy="14" r="1.42" stroke="none"/>']
};
function dockIcon(n){
  const svg=paths=>`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const parts=dockMarks[n];
  return `<span aria-hidden="true" class="dockIcon dock-${n}">${Array.isArray(parts)?parts.map(svg).join(''):svg(parts)}</span>`;
}

const iconAlias={settings:'gear'};
function I(n,size=22,weight=1.85){
  const key=Object.hasOwn(iconAlias,n)?iconAlias[n]:n;
  const solid=weight===2.2?key+'_solid':'';
  const d=(solid&&Object.hasOwn(paths,solid)?paths[solid]:'')||(Object.hasOwn(paths,key)?paths[key]:'');
  if(!d)throw new Error('未知图标 '+n);
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 960 960" fill="currentColor"><path transform="translate(0 960) scale(1 -1)" d="${d}"/></svg>`;
}
const cmap={餐饮:['food','#386aa3'],饮品:['coffee','#567992'],交通:['train','#427dbd'],购物:['bag','#5d7194'],日用:['basket','#477793'],学习:['book','#55699c'],娱乐:['film','#5573a3'],订阅:['sub','#376899'],通讯:['phone','#467db3'],医疗:['health','#566b8c'],居住:['home','#396b89'],其他:['dots','#64768b'],生活费:['wallet','#317663'],工资:['coin','#356f69'],奖金:['gift','#2e7266'],兼职:['job','#39736d'],红包:['gift','#437464'],转账:['move','#4f6990'],购汇:['exchange','#47718d'],结汇:['exchange','#435f8a']};
const serviceColors={claude:'#da7454',music:'#f52f5b',cloud:'#2899ff',gpt:'#1d262c',bili:'#fa77a4',phone:'#3177e7',generic:'#325f96',wx:'#09bb68',ali:'#1677fc',bank:'#d63948',school:'#6373cf',cash:'#be873b'};
const catalog={claude:'Claude Pro',music:'Apple Music',cloud:'iCloud+',gpt:'ChatGPT Plus',bili:'哔哩哔哩大会员',phone:'手机话费',generic:'自定义'};
const logos={wx:'wx',ali:'ali',bank:'bank-cmb',claude:'claude',music:'music',gpt:'gpt',bili:'bili',cloud:'cloud',deepseek:'deepseek',kimi:'kimi',gemini:'gemini',openai:'gpt',qwen:'qwen',glm:'glm'};
function brand(k,size=42){
  const institution=issuerOf(bank(k));if(institution)return issuerMark(institution,size);
  const art=Object.hasOwn(logos,k)?logos[k]:'',color=Object.hasOwn(serviceColors,k)?serviceColors[k]:serviceColors.generic;
  const symbol={school:'school',cash:'cash',phone:'phone',generic:'sub'};
  return `<span aria-hidden="true" class="brand ${art?'official logo-'+art:'generic'}" style="--c:${color};--sz:${size}px">${art?`<span class="art art-${art}"></span>`:I(Object.hasOwn(symbol,k)?symbol[k]:'card',Math.round(size*.65))}</span>`;
}
function ci(cat,size=39){
  const [n,c]=Object.hasOwn(cmap,cat)?cmap[cat]:cmap.其他;
  return `<b class="category" style="--c:${c};--sz:${size}px">${I(n,Math.round(size*.56),cat==='其他'?3:2)}</b>`;
}
