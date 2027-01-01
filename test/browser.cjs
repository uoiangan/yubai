const {spawnSync}=require('node:child_process');
const checks=['release','glass-startup','glass-follow','glass-tone','dock-symbols','dock-crossing','wallet-ink','wallet-content','wallet-return','wallet-fold','wallet-edges','wallet-reopen','wallet-reversal','wallet-clearance','wallet-viewport','row-edge','calendar-push'];
checks.push('drawer-paint','drawer-theme','drawer-resize','system-appearance','entry-continuity',
 'sentence-handoff','legacy-query','bill-link','bill-recheck','storage-order','storage-tabs',
 'report-range','ime-exit','drawer-grab','ime-return','picker-grab','ime-height','ime-held','appearance-path','palette-motion','palette-edge','bill-history','opening-paint','opening-recovery','recovery-retry','recovery-theme','palette-handoff','palette-stall','palette-work','palette-return','palette-reverse','palette-live','palette-start','palette-late','undo-lifetime','quota-notice','recovery-layout','expression-fit','expression-motion','entry-limits','entry-overflow','entry-correct','key-warning-layout','system-palette','system-covered','system-interrupt','restore-settings','restore-newer','restore-transfer','money-insert','money-pockets','assistant-clipped','budget-rollover','preview-live','palette-seam','palette-covered','palette-toolbar','palette-paper','system-strip','amount-separator','manual-units','manual-uncertain','touch-appearance','reduced-glass','palette-preference','reply-readability','assistant-accounts','share-form-return','share-editor-chain','remote-accounts','card-suffix');
for(const name of checks){
  console.log('Checking',name);
  const run=spawnSync(process.execPath,['test/'+name+'.cjs'],{stdio:'inherit',timeout:150000});
  if(run.error)throw run.error;
  if(run.status!==0)throw Error(name+' failed with exit code '+run.status);
}
console.log('PASS',checks.length,'browser suites');
