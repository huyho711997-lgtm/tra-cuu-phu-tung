// Chặn lệnh đẩy hồ sơ từ xa của app cũ hoặc đích không còn đúng; không ảnh hưởng lệnh TPAX khác.
async function verifyRemoteTarget(job,request,auth) {
  const c=job?.changes||{};
  if(!['doc_upload','accident_edit','tt_photo'].includes(job?.kind)||typeof c.src!=='string'||!c.src.startsWith('remote:'))return;
  const t=c.target;
  const plate=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const date=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||''));return m?m[3]+'/'+m[2]+'/'+m[1]:'';};
  if(!t||t.confirmed!==true||t.so_hs!==job.so_hs||!/^TPAX\/[A-Z0-9-]+\/\d{4}\/\d{3,}$/.test(t.so_hs)||!/^\d+$/.test(t.so_id||'')||!t.plate||t.plate!==plate(t.plate))
    throw Error('Chưa xác nhận đúng hồ sơ nhận. Mở lại app bản mới, chọn số hồ sơ TPAX rồi đẩy lại.');
  const r=await request('/rest/v1/tpax_claims?so_hs=eq.'+encodeURIComponent(job.so_hs)+'&select=so_hs,so_id,bien_xe,ngay_tai_nan,in_zone',{headers:auth});
  const row=Array.isArray(r)&&r.length===1?r[0]:null;
  if(!row||row.in_zone!==true||row.so_hs!==t.so_hs||String(row.so_id)!==t.so_id||plate(row.bien_xe)!==t.plate||date(row.ngay_tai_nan)!==t.date)
    throw Error('Hồ sơ nhận đã đổi thông tin. Không đẩy dữ liệu; chọn lại hồ sơ TPAX.');
  const conflict=!t.source_so||t.source_so!==t.so_hs||!t.source_date||!t.date||t.source_date!==t.date;
  if(conflict&&t.override!==true)throw Error('Chưa xác nhận khác biệt mã/ngày tổn thất. Không đẩy dữ liệu.');
}

function remoteAccidentChanges(job) {
  const c=job?.changes||{};
  return typeof c.src==='string'&&c.src.startsWith('remote:')?Object.fromEntries(Object.entries(c).filter(([key])=>key!=='src'&&key!=='target')):c;
}
function verifyRemoteSoId(job,soId) {
  if(typeof job?.changes?.src==='string'&&job.changes.src.startsWith('remote:')&&['doc_upload','accident_edit','tt_photo'].includes(job.kind)&&String(soId)!==job.changes?.target?.so_id)throw Error('ID hồ sơ nhận đã thay đổi. Không đẩy dữ liệu.');
}
