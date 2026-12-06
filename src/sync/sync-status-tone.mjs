// The tone describes this device's verified state, never a peer acknowledgement.
export function syncStatusTone(status){
 if(['clean','saved','written','accepted','accepted-deferred','exported'].includes(status))return 'success';
 if(['conflict','damaged','recovery','unsaved','error','joinBlocked','conflictLimit'].includes(status))return 'danger';
 if(['preparing','joining','awaitingTransfer','waiting','draft','draftReview','editing','different','selecting','paused','notes','conflictPending','conflictDraft','rotation','selection','settings','queued','held','predecessor','capacity','pending'].includes(status))return 'warning';
 return 'neutral';
}
export function paintSyncStatus(element,status){const tone=syncStatusTone(status);element.dataset.syncTone=tone;
 element.style.color=tone==='neutral'?'var(--text-muted, #999)':'var(--kg-sync-'+tone+', '+({success:'#77d69a',danger:'#ff8b83',warning:'#f5c36b'})[tone]+')';return tone;
}
