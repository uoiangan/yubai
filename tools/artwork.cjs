'use strict';

// IDs are stable across editions. The badges use a small hand-drawn alphabet,
// so they don't depend on installed fonts, brand artwork or external resources.
const banks={
  abc:'AB jade',amex:'AX azure',anz:'AN ocean',bjb:'BJ rose',boaus:'BA cobalt',boc:'BC wine',bochk:'HK berry',
  capital:'CO plum',cba:'CB gold',ccb:'CC cobalt',cgb:'CG berry',chase:'CH ocean',cib:'CI blue',citi:'CT navy',
  citic:'ZX rust',cmb:'CM red',cmbc:'MS jade',comm:'JT blue',dbs:'DB ink',esun:'ES teal',hsbc:'HS red',
  hxb:'HX rust',icbc:'IC berry',nbb:'NB gold',ocbc:'OC rose',pingan:'PA amber',psbc:'PS pine',rbc:'RB cobalt',
  revolut:'RV ink',sc:'SC ocean',shb:'SH navy',spdb:'SP iris',uob:'UO navy',westpac:'WP wine',wise:'WI pine'
};
const services={
  gpt:'GP pine',claude:'CL rust',gemini:'GE iris',deepseek:'DS blue',kimi:'KI ink',qwen:'QW violet',glm:'GL cobalt',
  doubao:'DB blue',yuanbao:'YB jade',xunfei:'XF ocean',copilot:'CP iris',perplexity:'PX teal',grok:'GR ink',
  cursor:'CU navy',suno:'SU berry',openrouter:'OR slate',hugging:'HF amber',
  cloud:'IC azure',baidudrive:'BD blue',alidrive:'AD violet',quark:'QK iris',pan123:'123 ocean',xcloud:'MI amber',
  mobilecloud:'MC teal',qqdrive:'WY ocean',tianyi:'TY cobalt',xunlei:'XL azure',googleone:'G1 rose',gdrive:'GD pine',
  onedrive:'OD blue',dropbox:'DX cobalt',tcloud:'TC ocean',chinesecloud:'AL amber',aws:'AW slate',
  bili:'BL pink',tencentv:'TX blue',iqiyi:'IQ jade',youku:'YK ocean',mango:'MG amber',migu:'MG rose',
  netflix:'NF wine',tv:'TV ink',disney:'DN navy',prime:'PV azure',youtube:'YT red',
  music:'AM rose',qqmusic:'QM jade',wyy:'WY red',kugou:'KG azure',kuwo:'KW gold',spotify:'SP pine',
  youtubemusic:'YM berry',xmly:'XM rust',redbook:'YZ violet',audible:'AU amber',
  notion:'NO ink',github:'GH slate',jet:'JB plum',ms365:'365 blue',wps:'WP red',grammarly:'GM jade',
  duolingo:'DL leaf',canva:'CA teal',figma:'FG violet',jianying:'JY ink',pics:'XT pink',adobe:'AE rust',
  wechatread:'WR blue',zhihu:'ZH cobalt',
  jd:'JD red',taobao:'TB amber',meituan:'MT gold',keep:'KP plum',sams:'SM navy',weibo:'WB rust',qq:'QQ blue',
  kuaishou:'KS amber',douyin:'DY ink',xiaohongshu:'XH rose',cmcc:'YD ocean',chinaunicom:'LT berry',ctcc:'DX navy'
};
const networks={cup:'YL teal',diners:'DC blue',disc:'DI amber',jcb:'JC jade',maestro:'MA iris',master:'MC rust',visa:'VI navy'};
const wallets={wx:'WX jade',ali:'AL azure'};
const tones={
  jade:'2dab87 076557',pine:'31987c 174b4c',leaf:'61a757 226146',teal:'39a6ad 095467',ocean:'328fbd 1a4a79',
  azure:'50aaf1 1963b0',blue:'548ce6 194fad',cobalt:'4575ce 16337e',navy:'456497 122641',
  iris:'728fee 483c98',violet:'9b79e4 4e3cad',plum:'a874c7 653571',pink:'ef8aa9 b23968',
  berry:'d86779 842544',wine:'b44c5f 501a37',red:'de5c5b 981e34',rose:'ee637c b32650',
  amber:'eb9340 b04c1d',gold:'d8a44e 8c581c',rust:'d97a53 963b27',slate:'668396 2e435c',ink:'4f586b 131a29'
};

// Pen coordinates are 8 × 12. Consistent spacing keeps pairs legible at 28 px.
const letters={
  A:'M0 12 4 0 8 12M1.5 8H6.5',B:'M0 0H4.5A3 3 0 0 1 4.5 6H0M4.5 6A3 3 0 0 1 4.5 12H0V0',
  C:'M8 2Q7 0 4.5 0Q0 0 0 6T4.5 12Q7 12 8 10',D:'M0 0H3Q8 0 8 6T3 12H0Z',
  E:'M8 0H0V12H8M0 6H6',F:'M8 0H0V12M0 6H6',G:'M8 2Q7 0 4.5 0Q0 0 0 6T4.5 12Q7 12 8 10V7H5',
  H:'M0 0V12M8 0V12M0 6H8',I:'M1 0H7M4 0V12M1 12H7',J:'M2 0H8V8Q8 12 4 12Q0 12 0 9',
  K:'M0 0V12M8 0 0 7M3.5 4 8 12',L:'M0 0V12H8',M:'M0 12V0L4 7 8 0V12',N:'M0 12V0L8 12V0',
  O:'M4 0Q0 0 0 6T4 12T8 6T4 0Z',P:'M0 12V0H4.5A3.5 3.5 0 0 1 4.5 7H0',
  Q:'M4 0Q0 0 0 6T4 12T8 6T4 0ZM5 9 9 13',R:'M0 12V0H4.5A3.5 3.5 0 0 1 4.5 7H0M4 7 8 12',
  S:'M7.5 1.5C5-1 0-.2 0 3C0 7 8 5 8 9C8 12.5 3 13 0 10.5',T:'M0 0H8M4 0V12',
  U:'M0 0V8A4 4 0 0 0 8 8V0',V:'M0 0 4 12 8 0',W:'M0 0 1 12 4 5 7 12 8 0',X:'M0 0 8 12M8 0 0 12',
  Y:'M0 0 4 6 8 0M4 6V12',Z:'M0 0H8L0 12H8',
  1:'M1 3 4 0V12M1 12H7',2:'M0 3C1-1 8-1 8 3Q8 5 6 6.5L0 12H8',3:'M0 0H8L3.5 5C10 4 9 15 0 11',
  5:'M8 0H1L.5 5C9 2 11 15 0 11',6:'M7 0Q0 0 0 8A4 4 0 1 0 1 5'
};
const svg=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const gradient=(id,colors,dx=0)=>`<linearGradient id="${id}" x2="${dx}" y2="1">${colors.map((color,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${color}"/>`).join('')}</linearGradient>`;
function badge(spec,kind){
  const [name,tone]=spec.split(' '),wide=kind==='net',bank=kind==='bank';
  const w=wide?160:100,scale=wide?4:name.length===3?2.2:3.1;
  const monogram=Array.from(name,(c,i)=>`<path transform="translate(${12*i})" d="${letters[c]}"/>`).join('');
  const detail=bank?'M-10 64Q31 117 112 64L112 102H-10Z':'M-8 68Q29 96 110 72L110 104H-8Z';
  return svg(w,100, `<defs>${gradient('bg',tones[tone].split(' '),.82)}</defs>`+
    `<rect width="${w}" height="100" rx="${wide?16:0}" fill="url(#bg)"/>`+
    (wide?'':`<path fill="#fff" opacity=".12" d="${detail}"/><circle cx="15" cy="-57" r="83" fill="#fff" opacity=".08"/>`)+
    `<g fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" transform="translate(${w/2} 50) scale(${scale}) translate(${2-6*name.length} -6)">${monogram}</g>`);
}

// A 800 × 504 print area matches the wallet. Crop-friendly skies keep the
// upper strip quiet for the account label, including when cards overlap.
// Colours: zenith, horizon, light, distant, middle, foreground.
const palettes={
  honey:'8e4827 f8c977 fff2be d38247 a35333 562d29',blossom:'a35c89 ffc5bb fff2cf e88998 b75575 682f5b',
  dawn:'685485 ffc198 fff2bf db8071 8f4762 4c355c',glacier:'446588 cfe9eb fffceb 8dafc6 517b9e 223e64',
  iris:'403b89 e4acd7 fff3de b67fbf 71549f 372962',fire:'963e3e ffbd6a fff1bb e77c50 b34148 602138',
  ocean:'125581 90ddd6 fff1de 43abb4 20758b 0f395d',pine:'295966 c7e8b7 f9ffcc 73afa0 3e7775 144652',
  slate:'333f54 acbbc5 ffeccc 8193a1 515d72 212b42',sand:'a26745 f8dec2 fff6d3 dba981 a56c54 573f44',
  night:'101b3b 4977a2 ffe3ac 3b5c83 213b64 0a1832',moon:'242638 847591 f6e6cc 73627e 413b59 1c192e',
  jade:'0b3b48 68c5b4 fceeb7 4f9f93 216c70 103b49',ink:'252938 867462 ffd492 6f5949 403941 161925'
};
const covers={
  'sample-anzplat':'peak glacier 1','sample-rbcelite':'bay dawn 2','sample-rbccash':'city ocean 1','sample-rbcblack':'silk ink 2',
  'sample-esunblue':'bay ocean 1','sample-esunred':'city fire 2','sample-esungreen':'peak pine 3','sample-esunsky':'peak iris 2',
  'sample-capitalmagenta':'silk blossom 0','sample-amexmetal':'silk slate 1',
  'sample-dbs0':'orbit iris 0','sample-dbs2':'city slate 3','sample-dbs3':'peak night 2','sample-dbs4':'orbit ink 1',
  'sample-dbs5':'dune sand 1','sample-dbs6':'bay jade 2','sample-dbs7':'silk ocean 3','sample-dbs8':'dune fire 3',
  'sample-dbs9':'bay blossom 0','sample-dbs10':'orbit glacier 3','sample-dbs11':'city night 2','sample-dbs12':'peak dawn 0',
  'sample-dbs13':'dune honey 2','sample-dbs14':'bay night 3',
  sunflower:'orbit honey 2',bocbili:'city blossom 0',icbcg1:'silk fire 3',icbcbj1:'city honey 2',
  panda2:'dune pine 0',panda1:'peak sand 1',east1:'silk glacier 2',east2:'bay honey 3',
  bocm1:'orbit ocean 0',gwall1:'peak slate 3',gwall2:'dune moon 2',world:'orbit night 1'
};
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const disk=(x,y,r,c,a=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${a}"/>`;
const shape=(d,c,a=1)=>`<path d="${d}" fill="${c}" opacity="${a}"/>`;
const line=(d,c,w,a)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" opacity="${a}" fill="none"/>`;
const hill=(d,c,a)=>shape(d+'V510H-10Z',c,a);

function landscape(spec){
  const [kind,palette,key]=spec.split(' '),v=Number(key);
  const colors=palettes[palette].split(' '),[sky,,glow,far,mid,near]=colors.map(c=>'#'+c);
  const x=[242,535,326,605][v],y=[185,196,170,212][v];
  let s=`<defs>${gradient('sky',colors.slice(0,2))}${gradient('water',[colors[3],colors[5]])}</defs>`+
    '<rect width="800" height="504" fill="url(#sky)"/>';
  const sun=()=>disk(x,y,115,glow,.06)+disk(x,y,85,glow,.1)+disk(x,y,61,glow);
  const stars=()=>repeat(29,i=>disk((i*193+v*67)%795,22+(i*i*31+v*71)%183,[1,2,1,1.5][i%4],glow,.68));
  const water=()=>'<path d="M0 330H800V504H0Z" fill="url(#water)"/>'+
    line(repeat(20,i=>`M${x-10-i*3+(i*47)%41} ${333+i*7}h${16+(i*37)%79}`),glow,3,.52)+
    line(repeat(24,i=>`M${(i*237+v*37)%780} ${342+(i*41)%157}h${22+(i*47)%68}`),glow,2,.19);
  if(kind==='peak'){
    const a=v%2?242:565;
    s+=stars()+sun()+hill('M0 228 130 295 233 230 337 283 500 254 650 321 800 188',far);
    s+=hill(`M0 346 ${a-158} 231 ${a-117} 252 ${a} 118 ${a+72} 192 ${a+111} 182 ${a+240} 285 800 320`,mid);
    s+=shape(`M${a} 118l72 74 39-10 129 103-151-69-20 22-41-45 7 33-55 15Z`,far);
    s+=shape(`M${a} 118l52 53-27-9-4 19-20-16-26 46-3-19-46 13Z`,glow);
    s+=hill('M0 233 100 301 270 341 428 369 593 317 713 305 800 264',near,.72);
    s+=hill('M0 350Q174 391 348 431Q578 402 800 321',near);
    s+=line('M0 356Q174 397 348 437Q578 408 800 327M0 376Q160 410 255 439',glow,2,.35);
  }else if(kind==='bay'){
    const t=v%2?236:540;
    s+=stars()+sun()+hill('M0 229Q90 245 158 301L208 286Q322 345 407 305T650 271L762 213L800 215',far);
    s+=hill('M0 280L121 309L186 298L338 337L590 318L713 276L800 261',mid)+water();
    s+=`<g transform="translate(${t} 370)">`+shape('M-57 0H62L40 15H-35Z',near)+
      shape('M-3-10V-138Q-29-100-53-10Z',glow)+shape('M5-9V-113L57-23Z',glow,.81)+
      line('M-41 20H53M-28 27H27',glow,2,.56)+'</g>';
    s+=hill('M0 408Q68 411 182 472L330 516H485Q632 456 800 425',near);
  }else if(kind==='city'){
    s+=stars()+sun();
    for(const layer of [0,1]){
      const tops=repeat(26,i=>{
        const height=35+(i*i*19+v*i*23+layer*31)%118+(i===5+4*v?80:0);
        return `M${32*i} 334v-${height}h${29-layer*3}v${height}Z`;
      });
      s+=`<g transform="translate(${-layer*16})">`+shape(tops,layer?mid:far)+'</g>';
    }
    s+=line(repeat(62,i=>`M${(i*89)%795} ${319-((i*19)%51)}h${i%3?5:10}`),glow,4,.7)+water();
    s+=line('M0 422Q154 430 240 280Q390 504 627 299Q714 421 800 430',near,6,1)+
      shape('M0 401H800V420H0ZM233 264H247V504H233ZM620 279H634V504H620Z',near);
  }else if(kind==='dune'){
    const a=v*38;
    s+=sun()+hill(`M0 235Q${200+a} 416 503 259T811 214`,far);
    s+=hill(`M0 329Q${126+a} 194 369 329T800 292`,mid);
    s+=hill(`M0 330Q${194+a} 189 546 410Q${210+a} 355 0 440H800`,glow,.17);
    s+=hill(`M0 424Q210 453 ${476+a} 349T800 356`,near);
    s+=line(repeat(12,i=>`M0 ${423+i*8}Q210 ${452+i*8} ${476+a} ${348+i*5}T800 ${355+i*13}`),glow,1.6,.31);
  }else if(kind==='orbit'){
    s+=`<rect width="800" height="504" fill="${near}" opacity=".52"/>`+stars();
    s+=`<g transform="translate(${x} ${y+60}) rotate(${v*19-38})">`+
      disk(0,0,181,glow,.09)+disk(0,0,143,far,.52)+disk(0,0,104,glow)+disk(22,-11,100,sky);
    s+=`<g fill="none" stroke="${glow}" stroke-width="1.8" opacity=".64">`+
      repeat(9,i=>`<ellipse rx="${231+12*i}" ry="${60+i*7}" transform="rotate(${i*2-4})"/>`)+
      '</g>'+disk(-245,-24,15,glow)+disk(225,88,8,glow)+'</g>';
  }else if(kind==='silk'){
    const a=v*47;
    s+=hill('M0 0Q218 273 442 121T800 54',near,.48)+hill('M0 353C254 646 481 120 800 294',near,.62);
    s+=line(repeat(34,i=>`M-15 ${112+i*8}C${203+a} ${665-i*11} ${489-a} ${-93+i*17} 815 ${148+i*9}`),glow,2,.59);
    s+=line(repeat(12,i=>`M-20 ${172+i*18}Q${264+a} ${-108+i*20} 521 ${155+i*12}T820 ${181+i*18}`),glow,1.5,.31);
  }else throw Error('Unknown illustration '+kind);
  return svg(800,504,s);
}

const entries=new Map();
for(const [kind,group] of [['bank',banks],['svc',services],['net',networks],['',wallets]]){
  for(const [id,spec] of Object.entries(group))entries.set((kind?kind+'-':'')+id+'.svg',()=>badge(spec,kind));
}
for(const [id,spec] of Object.entries(covers))entries.set(id+'.svg',()=>landscape(spec));
const files=Object.freeze([...entries.keys()].sort());
function loadArtwork(name){
  if(!entries.has(name))throw Error('Unknown artwork');
  return {name,id:name.slice(0,-4),type:'svg+xml',data:Buffer.from(entries.get(name)(),'utf8')};
}
module.exports={files,loadArtwork};
