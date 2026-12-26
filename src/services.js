const serviceGroups={
  'AI 工具':{
    gpt:'ChatGPT Plus|OpenAI|GPT|ChatGPT Pro',claude:'Claude Pro|Claude|Claude Code|Claude Max|Anthropic',gemini:'Gemini|Google AI|谷歌AI',deepseek:'DeepSeek|深度求索',
    kimi:'Kimi|月之暗面',qwen:'千问|通义千问|Qwen',glm:'智谱清言|智谱|GLM|智谱AI',doubao:'豆包|字节豆包',yuanbao:'腾讯元宝|元宝',xunfei:'讯飞星火|星火',
    copilot:'Microsoft Copilot|Copilot Pro|微软Copilot',perplexity:'Perplexity|Perplexity Pro',grok:'Grok|SuperGrok|xAI',
    cursor:'Cursor|Cursor Pro',suno:'Suno|Suno AI',openrouter:'OpenRouter',hugging:'Hugging Face|HuggingFace Pro'
  },
  '云服务':{
    cloud:'iCloud+|iCloud|苹果云|苹果云盘',baidudrive:'百度网盘|百度云|百度SVIP',alidrive:'阿里云盘|阿里网盘',quark:'夸克网盘|夸克',pan123:'123云盘|123网盘',
    xcloud:'小米云服务|小米云|小米云空间',mobilecloud:'中国移动云盘|移动云盘|和彩云',qqdrive:'腾讯微云|微云',tianyi:'天翼云盘|天翼云',
    xunlei:'迅雷会员|迅雷云盘|迅雷',googleone:'Google One|谷歌云端硬盘会员',gdrive:'Google Drive|谷歌云盘',onedrive:'OneDrive|微软云盘',dropbox:'Dropbox',
    tcloud:'腾讯云|Tencent Cloud',chinesecloud:'阿里云|Alibaba Cloud',aws:'AWS|Amazon Web Services|亚马逊云'
  },
  '视频':{
    bili:'哔哩哔哩大会员|哔哩哔哩|B站|B站大会员|bilibili|大会员|b站年度大会员',tencentv:'腾讯视频|腾讯VIP',iqiyi:'爱奇艺|iQIYI',youku:'优酷视频|优酷',
    mango:'芒果 TV|芒果|芒果TV',migu:'咪咕视频|咪咕',netflix:'Netflix|奈飞|网飞',tv:'Apple TV+|苹果TV|Apple TV',disney:'Disney+|迪士尼',prime:'Prime Video|亚马逊视频',youtube:'YouTube Premium|YouTube|油管'
  },
  '音乐播客':{
    music:'Apple Music|苹果音乐',qqmusic:'QQ音乐|绿钻',wyy:'网易云音乐|网易云|黑胶VIP|黑胶会员',kugou:'酷狗音乐|酷狗',kuwo:'酷我音乐|酷我',spotify:'Spotify|声破天',youtubemusic:'YouTube Music',xmly:'喜马拉雅',redbook:'小宇宙',audible:'Audible'
  },
  '效率学习':{
    notion:'Notion|Notion AI',github:'GitHub Copilot|GitHub',jet:'JetBrains|PyCharm|IntelliJ IDEA|WebStorm',ms365:'Microsoft 365|Office 365|微软365',wps:'WPS 会员|WPS',grammarly:'Grammarly',duolingo:'多邻国|Duolingo',canva:'Canva|可画',figma:'Figma',jianying:'剪映专业版|剪映',pics:'醒图',adobe:'Adobe Express|Adobe',wechatread:'微信读书|无限卡',zhihu:'知乎盐选|知乎'
  },
  '生活通讯':{
    jd:'京东 PLUS|京东',taobao:'淘宝 88VIP|淘宝|88VIP',meituan:'美团会员|美团',keep:'Keep 会员|Keep',sams:'山姆会员|山姆',weibo:'微博会员|微博',qq:'QQ 会员|QQ超级会员|QQ',kuaishou:'快手',douyin:'抖音',xiaohongshu:'小红书',cmcc:'中国移动|移动话费',chinaunicom:'中国联通|联通话费',ctcc:'中国电信|电信话费',phone:'手机话费',generic:'自定义'
  }
};
const serviceIndex=Object.assign({},...Object.values(serviceGroups));
const serviceKey=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·\-_.]/g,'');
const serviceWords=Object.entries(serviceIndex).flatMap(([key,names])=>names.split('|').map(n=>[key,serviceKey(n)])).sort((a,b)=>b[1].length-a[1].length);
for(const [id,names] of Object.entries(serviceIndex)){
  catalog[id]=names.split('|')[0];
  if(!['generic','phone'].includes(id))logos[id]='svc-'+id;
}
logos.openai=logos.gpt;
Object.assign(serviceColors,{
 deepseek:'#466af4',kimi:'#232634',gemini:'#708eea',glm:'#476a89',doubao:'#c68a7d',qwen:'#6257df',yuanbao:'#15ac85',copilot:'#707ddd',
 perplexity:'#3c9292',cursor:'#37342d',xunfei:'#03a6da',openrouter:'#7fae34',suno:'#f47772',hugging:'#efa633',github:'#38353e',notion:'#242321',
 gdrive:'#379564',googleone:'#5080de',tcloud:'#2578dc',onedrive:'#1679da',xcloud:'#2789fa',baidudrive:'#4976e4',alidrive:'#8963f4',tianyi:'#2d98d2',chinesecloud:'#ff701b',
 netflix:'#b33337',iqiyi:'#00b762',youku:'#159eeb',mango:'#ed6816',youtube:'#e83444',tv:'#222831',music:'#e74065',wyy:'#eb404c',qqmusic:'#0fb66f',
 spotify:'#2eb561',tencentv:'#12ae8b',figma:'#6464da',wechatread:'#328ce8',taobao:'#f9621d',jd:'#cf293a',zhihu:'#3875df',weibo:'#f19748'
});
function matchService(name){
  const s=serviceKey(name);
  if(!s)return '';
  const pair=serviceWords.find(([k,w])=>k!=='generic'&&(s===w||w.length>=2&&s.includes(w)));
  return pair?.[0]||'';
}
function billIcon(b){return b.icon==='generic'&&!b.iconLocked?matchService(b.name)||'generic':b.icon}
function serviceStrip(){
  const current=billForm.icon;
  const ids=[...new Set([current,...db.bills.map(billIcon),'claude','music','bili','gpt','cloud','generic','phone'])].slice(0,7);
  return `<div class="serviceStrip">${btn('pick:service',brand(current,45)+`<span>${E(catalog[current]||'自定义')}<small>选择订阅图标</small></span><em>全部图标</em>`+I('next',17),'openServices','选择订阅图标').replace('<button','<button id="service" value="'+E(current)+'"')}
  <div class="serviceList">${ids.map(id=>btn('icon:'+id,brand(id,36),current===id?'chosen':'',catalog[id])).join('')}</div></div>`;
}
function setServiceIcon(id,automatic=false){
  if(!Object.hasOwn(catalog,id))return;
  const name=$('#bName'),old=billForm.icon;
  if(!automatic){
    if(!name.value.trim()||name.value.trim()===catalog[old])name.value=id==='generic'?'':catalog[id].slice(0,28);
    billForm.iconLocked=true;
    if(picker?.id==='service')closePicker();
    haptic('select');
  }
  billForm.icon=id;
  $('.serviceStrip').outerHTML=serviceStrip();
}
function serviceGrid(){
  const q=serviceKey(picker.query);
  const entries=q?Object.keys(serviceIndex).filter(id=>id.includes(q)||serviceKey(serviceIndex[id]).includes(q)):Object.keys(serviceGroups[picker.group]);
  return entries.length?entries.map(id=>btn('icon:'+id,brand(id,46)+'<span>'+E(catalog[id])+'</span>',id===billForm.icon?'chosen':'',catalog[id])).join(''):`<p class="help">没有找到匹配项，可以使用自定义图标。</p>${btn('icon:generic',brand('generic',44)+'<span>自定义</span>')}`;
}
function serviceLibrary(){
  picker.group??=Object.keys(serviceGroups).find(name=>Object.hasOwn(serviceGroups[name],billForm.icon)&&billForm.icon!=='generic')||'AI 工具';
  return `<div class="serviceCatalog">
  <div class="searchbox">${I('search',19)}${input('serviceSearch',picker.query,'搜索名称，例如 B 站、千问、云盘','search','maxlength="40" aria-label="搜索订阅图标"')}</div>
  <div class="filterRail">${Object.keys(serviceGroups).map(name=>btn('serviceGroup:'+name,name,name===picker.group?'chosen':'')).join('')}</div>
  <div class="serviceGrid">${serviceGrid()}</div></div>`;
}
function serviceGroup(name){
  picker.query='';picker.group=name;$('#serviceSearch').value='';
  $$('.serviceCatalog .filterRail button').forEach(b=>b.classList.toggle('chosen',b.dataset.a==='serviceGroup:'+name));
  styleFilters($('.serviceCatalog'),true);
  $('.serviceCatalog .filterRail .chosen').scrollIntoView({inline:'nearest',block:'nearest',behavior:reduce()?'instant':'smooth'});
  $('.serviceGrid').innerHTML=serviceGrid();$('.serviceGrid').scrollTop=0;
  animate($('.serviceGrid'),[{opacity:.28,transform:'translateY(7px)'},{opacity:1,transform:'none'}],402,settle);haptic();
}
