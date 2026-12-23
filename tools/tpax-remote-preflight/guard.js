// Native read/manage endpoints verified against CarInvestigationService.js and its form.
async function remotePrereqInTab(item,mode,input) {
  const s=v=>String(v??'').trim();
  const norm=v=>s(v).toUpperCase().replace(/[^A-Z0-9]/g,'');
  const post=async(path,body)=>{
    const r=await fetch(path,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json; charset=utf-8','X-Requested-With':'XMLHttpRequest'},body:JSON.stringify(body)});
    if(!r.ok)throw Error('TPAX không trả dữ liệu (HTTP '+r.status+').');
    const j=await r.json();
    if(j.state_info?.status!=='OK')throw Error('TPAX không xác nhận yêu cầu. Kiểm tra hồ sơ trên TPAX.');
    return j;
  };
  const read=async()=>{
    const j=await post('/CarClaim/CarInvestigation/getdetail',{ma_doi_tac:item.ma_doi_tac_ql,so_id:item.so_id});
    const d=j.data_info;
    const h=d?.ho_so;
    if(!h||s(h.so_id)!==s(item.so_id)||s(h.so_hs)!==item.so_hs)throw Error('TPAX trả về khác hồ sơ nhận.');
    if(!Array.isArray(d.lan_gd)||!Array.isArray(d.nguoi_dd))throw Error('Chưa đọc được dữ liệu phân công giám định.');
    const rounds=d.lan_gd.filter(r=>r&&/^\d+$/.test(s(r.lan_gd))&&s(r.so_id)===s(item.so_id));
    rounds.sort((a,b)=>s(b.lan_gd).length-s(a.lan_gd).length||s(b.lan_gd).localeCompare(s(a.lan_gd)));
    const latest=rounds[0];
    const detail=latest&&['GDCT','HDCT'].includes(s(latest.hinh_thuc))?latest:null;
    const round=detail?s(detail.lan_gd):'';
    // TPAX's form hienThiGaraLanGD uses round.gara, then ho_so.gara.
    const garage=Boolean(detail&&s(detail.gara||h.gara));
    const person=Boolean(detail&&d.nguoi_dd.some(p=>p&&s(p.lan_gd)===round&&s(p.tham_gia_gd)==='GDCT'&&s(p.dai_dien)&&s(p.ten)));
    const state=s(h.ma_trang_thai);
    if(!state)throw Error('TPAX chưa xác nhận mã trạng thái hồ sơ.');
    return {h,detail,summary:{v:1,id:s(item.so_id),state,status:state==='TPAX/TTHS/04',round,person,garage}};
  };
  const roles=async partner=>{
    const j=await post('/Admin/CommonCategory/GetAll',{});
    if(!Array.isArray(j.data_info))throw Error('Chưa đọc được danh mục đại diện.');
    return j.data_info.filter(x=>x?.ma_doi_tac===partner&&x.nhom==='MOI_QUAN_HE'&&x.nv==='XE'&&x.ma!=='QH.0003'&&x.ma&&x.ten).map(x=>({k:s(x.ma).slice(0,32),l:s(x.ten).slice(0,60)})).slice(0,3);
  };
  let current=await read();
  if(mode==='savePerson'){
    if(!current.summary.status||!current.summary.round||current.summary.round!==s(input?.round))throw Error('Trạng thái hoặc lần giám định đã thay đổi. Kiểm tra lại.');
    if(current.summary.person)throw Error('Lần giám định đã có người tham gia. Không thêm trùng.');
    const allowed=await roles(s(current.h.ma_doi_tac));
    const role=s(input?.role),name=s(input?.name),phone=s(input?.phone),email=s(input?.email),address=s(input?.address),note=s(input?.note);
    if(!allowed.some(x=>x.k===role)||!name||name.length>120||phone.length>20||(phone&&!/^[0-9+ .()-]{7,20}$/.test(phone))||email.length>120||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||address.length>300||note.length>500)throw Error('Thông tin người đại diện chưa hợp lệ.');
    // Re-read after the category request, before a single add-only write.
    current=await read();
    if(!current.summary.status||current.summary.round!==s(input.round)||current.summary.person)throw Error('Hồ sơ đã đổi hoặc đã có người tham gia. Không lưu trùng.');
    await post('/CarClaim/CarInvestigation/savepersoninvolve',{ma_doi_tac:s(current.h.ma_doi_tac),so_id:item.so_id,lan_gd:current.summary.round,bt:'',dai_dien:role,ten:name,dien_thoai:phone,email,dia_chi:address,tham_gia_gd:'GDCT',loi_khai_nhan_chung:note});
    current=await read();
    if(!current.summary.person||current.summary.round!==s(input.round))throw Error('TPAX chưa xác nhận người tham gia sau khi lưu. Kiểm tra trực tiếp trước khi thử lại.');
  }
  if(mode==='check'&&!current.summary.person&&current.summary.status&&current.summary.round){
    try{current.summary.roles=await roles(s(current.h.ma_doi_tac));}catch(_){current.summary.roles=[];}
  }
  return current.summary;
}
function remotePrereqOK(x){return x?.v===1&&x.status===true&&x.person===true&&x.garage===true&&/^\d+$/.test(x.round||'');}
async function runRemotePrereq(job,tabs,request,auth,mode) {
  const c=job.changes||{},t=c.target;
  if(!t||job.so_hs!==t.so_hs||!/^TPAX\/[A-Z0-9-]+\/\d{4}\/\d{3,}$/.test(t.so_hs)||!/^\d+$/.test(t.so_id||''))throw Error('Chưa xác định đúng hồ sơ nhận.');
  // Check selected immutable identity for all read and write requests.
  const r=await request('/rest/v1/tpax_claims?so_hs=eq.'+encodeURIComponent(job.so_hs)+'&select=so_hs,so_id,bien_xe,in_zone,ma_doi_tac,ma_doi_tac_ql',{headers:auth});
  const row=Array.isArray(r)&&r.length===1?r[0]:null;
  const plate=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(!row||row.in_zone!==true||String(row.so_id)!==t.so_id||row.so_hs!==t.so_hs||plate(row.bien_xe)!==t.plate)throw Error('Hồ sơ nhận đã thay đổi. Chọn lại.');
  if(mode==='savePerson'&&(typeof c.src!=='string'||!c.src.startsWith('remote:')||t.confirmed!==true))throw Error('Chưa xác nhận lưu đại diện cho hồ sơ nhận.');
  if(mode==='savePerson')await verifyRemoteTarget({...job,kind:'doc_upload'},request,auth);
  const item={so_hs:row.so_hs,so_id:row.so_id,ma_doi_tac_ql:row.ma_doi_tac_ql||row.ma_doi_tac};
  if(!item.ma_doi_tac_ql)throw Error('Thiếu mã đối tác TPAX.');
  // Writes are never retried in a second tab after invocation.
  if(mode==='savePerson'){
    const tab=tabs[0];if(!tab)throw Error('Chưa mở TPAX.');
    const out=await chrome.scripting.executeScript({target:{tabId:tab.id},func:remotePrereqInTab,args:[item,mode,c.person]});
    const x=out?.[0]?.result;if(!x||x.id!==t.so_id)throw Error('Chưa xác nhận kết quả lưu. Kiểm tra trực tiếp trên TPAX.');
    return x;
  }
  for(const tab of tabs.slice(0,3)){
    try{const o=await chrome.scripting.executeScript({target:{tabId:tab.id},func:remotePrereqInTab,args:[item,mode,null]});const x=o?.[0]?.result;if(x&&x.id===t.so_id&&x.v===1)return x;}catch(_){}
  }
  throw Error('Chưa kiểm tra được điều kiện phân công trực tiếp từ TPAX. Không đẩy dữ liệu.');
}
async function enforceRemotePrereq(job,tabs,request,auth){
  if(!['doc_upload','tt_photo','accident_edit'].includes(job.kind)||typeof job.changes?.src!=='string'||!job.changes.src.startsWith('remote:'))return;
  const x=await runRemotePrereq(job,tabs,request,auth,'guard');
  if(!remotePrereqOK(x))throw Error('Chưa đủ điều kiện TPAX: '+[!x.status?'chưa Chờ giám định chi tiết':'',!x.round?'chưa có lần giám định chi tiết hiện tại':'',!x.person?'chưa có bên tham gia lần GD chi tiết':'',!x.garage?'chưa chọn gara giám định':''].filter(Boolean).join('; ')+'.');
}
