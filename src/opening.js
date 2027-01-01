// The large embedded stylesheet can arrive well before the app script.
// Set only the canvas colour here. The app still validates and owns the book.
const key='yubai-ledger-v1';
const VALID_THEMES=new Set(['light','dark','auto']);
function recoveryAppearance(preference){
  if(VALID_THEMES.has(preference))return preference;
  // The ledger may be unreadable. Android keeps just this display setting
  // separately to paint its own window before the document arrives.
  const remembered=NATIVE?window.Yubai?.appearanceMode?.():undefined;
  return VALID_THEMES.has(remembered)?remembered:'auto';
}
const takeOpeningLedger=(()=>{
  let cached,mode='light';
  if(!NATIVE&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    mode='paper'; // The approved browser intro owns this surface.
  }else{
    try{
      const raw=localStorage.getItem(key);
      if(raw!==null){
        cached={raw};
        cached.book=JSON.parse(raw);
      }
    }catch(error){
      // Preserve both the read error and any malformed text for recovery.
      cached={raw:cached?.raw,error};
    }
    const preference=cached&&(cached.error||!cached.book||cached.book.version!==1||
      (cached.book.theme!==undefined&&!VALID_THEMES.has(cached.book.theme)))
      ?recoveryAppearance(cached.book?.theme):cached?.book?.theme;
    if(preference==='dark'||(preference==='auto'&&
       ((NATIVE?window.Yubai?.systemDark?.():undefined)??matchMedia('(prefers-color-scheme: dark)').matches))){
      mode='dark';
    }
  }
  document.documentElement.dataset.opening=mode;
  document.querySelector('meta[name=theme-color]').content=
    mode==='paper'?'#fffbf5':mode==='dark'?'#121a26':'#edf1f6';
  return ()=>{
    const snapshot=cached;
    cached=undefined;
    return snapshot;
  };
})();
