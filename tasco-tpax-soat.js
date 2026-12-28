/* Kết quả soát giấy tờ của hồ sơ chờ duyệt LV2 (b410). Máy trung gian soát trước khi báo hồ sơ mới và lưu tpax_catalog k='soat:'+so_hs
   (extension soat-lv2.js). App chỉ hiện để tham khảo: không chặn duyệt, không sửa gì. Chỉ dựng chữ và HTML, không gọi mạng. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxSoat=api;})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  /* Bỏ kết quả hỏng hoặc của lần trình trước (trinh = duyet.trinh của danh sách hồ sơ) */
  function of(v,trinh){
    if(!v||v.v!==1||!Array.isArray(v.muc)||!v.muc.length)return null;
    if(trinh&&v.trinh&&v.trinh!==trinh)return null;
    const muc=v.muc.filter(x=>x&&x.t).map(x=>({t:String(x.t),st:x.st==='ok'?'ok':'soat',s:String(x.ly_do||'')}));
    return {muc,soat:muc.filter(x=>x.st!=='ok'),ok:muc.filter(x=>x.st==='ok'),du:v.du===true,at:v.at,loi:Array.isArray(v.loi)?v.loi.map(String):[]};
  }
  function gio(at){const d=new Date(at);return Number.isFinite(+d)?new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',timeZone:'Asia/Ho_Chi_Minh'}).format(d).replace(/(\d{2})-(\d{2})$/,'$1/$2'):'';}
  /* icons: {ok, chev}; open: đang mở phần Hợp lệ. Dùng lại thẻ kết luận .tp-kl của màn duyệt hồ sơ bồi thường. */
  function html(v,o){
    const r=of(v,o?.trinh);if(!r)return '';
    const n=r.soat.length,I=o?.icons||{},t=gio(r.at);
    return '<section class="tp-kl tp-soat '+(n?'is-wait':'is-ok')+'" aria-label="Kết quả soát giấy tờ"><header><div><small>Soát giấy tờ'+(t?' lúc '+esc(t):'')+'</small><strong>'+(n?n+' mục cần soát':'Tất cả hợp lệ')+'</strong>'+(o?.nguoi?'<small>Người trình: '+esc(o.nguoi)+'</small>':'')+(r.du?'':'<small>Chưa soát trọn vẹn, có giấy tờ chưa đọc được</small>')+'</div><em>'+r.ok.length+'/'+r.muc.length+' hợp lệ</em></header>'+
      (n?'<ul class="tp-kl-is">'+r.soat.map(x=>'<li class="is-warn"><i aria-hidden="true"></i><span><b>'+esc(x.t)+'</b><small>'+esc(x.s)+'</small></span></li>').join('')+'</ul>':'')+
      (r.ok.length?'<button type="button" class="tp-kl-more" data-soat-all aria-expanded="'+!!o?.open+'">'+(I.ok||'')+'<span>'+r.ok.length+' mục hợp lệ</span><b>'+(o?.open?'Thu gọn':'Xem')+'</b>'+(I.chev||'')+'</button>'+
        (o?.open?'<ul class="tp-kl-ok">'+r.ok.map(x=>'<li>'+(I.ok||'')+'<span>'+esc(x.t)+'<small>'+esc(x.s)+'</small></span></li>').join('')+'</ul>':''):'')+'</section>';
  }
  return {of,html,gio};
});
