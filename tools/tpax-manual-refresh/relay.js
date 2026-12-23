// User-requested read from TPAX; only the existing Supabase mirror is updated.
// Reuse the worker and its current zone/window configuration; never submit TPAX changes.
const TPAX_SYNC_ZONE='TPAX/SYNC/ZONE';
async function waitManualSyncIdle(){
  const deadline=Date.now()+120000;
  while(hosoRunning&&Date.now()<deadline)await new Promise(r=>setTimeout(r,1000));
  if(hosoRunning)throw Error('Máy trung gian đang đồng bộ. Hãy chờ lượt hiện tại hoàn tất.');
}
async function syncManualClaim(job,tabs,auth){
  const so=String(job.so_hs||'');
  if(!/^TPAX\/[A-Z0-9-]+\/\d{4}\/\d{3,}$/.test(so))throw Error('Số hồ sơ không hợp lệ.');
  await waitManualSyncIdle();
  hosoRunning=true;
  try{
    const cfg=await hosoConfig(),now=new Date(),from=new Date(now.getTime()-Math.max(30,Number(cfg.days)||365)*86400000);
    const found=await request('/rest/v1/tpax_claims?so_hs=eq.'+encodeURIComponent(so)+'&in_zone=eq.true&select=so_hs,so_id,bien_xe',{headers:auth});
    const saved=Array.isArray(found)&&found.length===1?found[0]:null;
    if(!saved?.so_id)throw Error('Hồ sơ không còn trong Zone đang đồng bộ.');
    let row=null;
    for(const tab of tabs.slice(0,3)){
      try{
        const out=await chrome.scripting.executeScript({target:{tabId:tab.id},func:hosoFetchInTab,args:[String(cfg.scope||'ZONE'),hosoYmd(from),hosoYmd(now),so]});
        const got=out?.[0]?.result;
        if(!got||got.error||!Array.isArray(got.rows)||got.rows.length<Number(got.total||0))continue;
        const exact=got.rows.filter(r=>String(r.so_hs||'').trim()===so&&String(r.so_id)===String(saved.so_id));
        if(exact.length===1){row=exact[0];break;}
      }catch(_){}
    }
    if(!row)throw Error('TPAX chưa trả hồ sơ đúng mã và ID. Không cập nhật nhầm.');
    const rec=hosoRow(row,new Date().toISOString());
    const plate=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
    if(rec.so_hs!==so||String(rec.so_id)!==String(saved.so_id)||plate(rec.bien_xe)!==plate(saved.bien_xe))throw Error('Biển số hoặc ID hồ sơ đã thay đổi. Không cập nhật nhầm.');
    const item={so_hs:so,so_id:row.so_id,ma_doi_tac:row.ma_doi_tac,ma_chi_nhanh:row.ma_chi_nhanh};
    if(!item.ma_doi_tac||!item.ma_chi_nhanh)throw Error('Thiếu mã đối tác hoặc chi nhánh.');
    let result=null;
    for(const tab of tabs.slice(0,3)){
      try{
        const o=await chrome.scripting.executeScript({target:{tabId:tab.id},func:hosoDetailInTab,args:[[item]]});
        const d=o?.[0]?.result,detail=d?.out?.[so];
        if(detail?.ho_so?.so_hs===so&&String(detail.ho_so.so_id)===String(saved.so_id)){result=d;break;}
      }catch(_){}
    }
    if(!result)throw Error('Chưa đọc được chi tiết đúng hồ sơ từ TPAX.');
    const at=new Date().toISOString(),patch={...rec,row_hash:hosoHash(row),synced_at:at,detail:result.out[so],detail_at:at};
    const tRows=result.out[so].lh_nv;
    const tt=Array.isArray(tRows)&&tRows.some(x=>x?.ma)&&Object.prototype.hasOwnProperty.call(result.tt||{},so)&&Array.isArray(result.tt[so]);
    if(tt){patch.ton_that=result.tt[so];patch.ton_that_at=at;}
    const updated=await request('/rest/v1/tpax_claims?so_hs=eq.'+encodeURIComponent(so)+'&so_id=eq.'+encodeURIComponent(saved.so_id)+'&in_zone=eq.true&select=so_hs,so_id',{method:'PATCH',headers:{...(await freshAuth(auth)),Prefer:'return=representation'},body:JSON.stringify(patch)});
    if(!Array.isArray(updated)||updated.length!==1||updated[0].so_hs!==so||String(updated[0].so_id)!==String(saved.so_id))throw Error('Hồ sơ đã thay đổi trong lúc đồng bộ.');
    return {v:1,scope:'case',so,partial:!tt,at};
  }finally{hosoRunning=false;}
}
async function runManualTpaxSync(job,tabs,auth){
  const mode=job.changes?.tpax_sync_now;
  if(mode==='case')return syncManualClaim(job,tabs,auth);
  if(mode!=='zone'||job.so_hs!==TPAX_SYNC_ZONE)throw Error('Phạm vi đồng bộ không hợp lệ.');
  await waitManualSyncIdle();
  const old=(await chrome.storage.local.get(HOSO_STATE))[HOSO_STATE]||{};
  // A scheduled sync that completed after this request is already fresh.
  if(!old.error&&old.lastOk&&Date.parse(old.lastOk)>=Date.parse(job.created_at))return {v:1,scope:'zone',total:Number(old.total)||0,at:old.lastOk};
  const w=await hosoSync('manual');
  if(!w?.ok||w.skipped)throw Error(w?.error||'TPAX chưa xác nhận đồng bộ danh sách.');
  return {v:1,scope:'zone',total:Number(w.total)||0,at:new Date().toISOString()};
}
