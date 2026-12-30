/* Kết quả soát giấy tờ của hồ sơ chờ duyệt LV2 (b410). Máy trung gian soát trước khi báo hồ sơ mới và lưu tpax_catalog k='soat:'+so_hs
   (extension soat-lv2.js). App chỉ hiện để tham khảo: không chặn duyệt, không sửa gì. Chỉ dựng chữ và HTML, không gọi mạng. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxSoat=api;})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  /* b430: máy trung gian soát từ kho "lấy trước". Kho đầy hoặc lỗi mạng thì không có ảnh nào, extension vẫn ghi "Hồ sơ chưa có ảnh X"
     dù TPAX có đủ (49B20165, 29/12). App không kết luận thay: mục thiếu ảnh mà máy trung gian báo chưa lấy đủ (loi), hoặc tab Giấy tờ
     của app thấy có ảnh nhóm đó (docs), thì đổi thành "Chưa lấy được ảnh X" để người duyệt biết là lỗi lấy ảnh, chưa chắc hồ sơ thiếu. */
  const NHOM=[['dkx',/đăng ký xe|cà vẹt/i],['gplx',/\bGPLX\b|bằng lái/i],['lop',/lốp|số máy|tổng thể/i],['dk',/đăng kiểm/i],['gcn',/\bGCN\b|chứng nhận bảo hiểm/i]];
  const CHUA_CO=/(hồ sơ) chưa có ảnh/i;
  const hutAnh=loi=>loi.some(s=>/chưa lấy/i.test(s));
  function sua(x,v,loi,docs){
    const s=x.s,m=x.st==='soat'&&s.match(CHUA_CO);if(!m)return x;
    const g=(NHOM.find(([,re])=>re.test(s.slice(m.index)))||[])[0],got=g&&v.anh&&v.anh[g]?Number(v.anh[g].anh)||0:null,n=g&&docs?Number(docs[g])||0:0;
    // Chỉ đổi khi chắc là lỗi lấy ảnh: app thấy ảnh nhóm đó, hoặc extension báo chưa lấy đủ và kho của nó không có ảnh nào của nhóm này
    if(!(n>0||(hutAnh(loi)&&got!==null&&got===0)))return x;
    const t=s.replace(CHUA_CO,(_,h)=>h[0]==='H'?'Chưa lấy được ảnh':'chưa lấy được ảnh');
    return {...x,s:t+(n>0?' Trên hồ sơ có '+n+' ảnh, xem ở tab Giấy tờ.':''),hut:true};
  }
  /* Bỏ kết quả hỏng hoặc của lần trình trước (trinh = duyet.trinh của danh sách hồ sơ). docs: số ảnh theo nhóm app đang thấy (có thể thiếu) */
  function of(v,trinh,docs){
    if(!v||v.v!==1||!Array.isArray(v.muc)||!v.muc.length)return null;
    if(trinh&&v.trinh&&v.trinh!==trinh)return null;
    const loi=Array.isArray(v.loi)?v.loi.map(String):[];
    const muc=v.muc.filter(x=>x&&x.t).map(x=>sua({t:String(x.t),st:x.st==='ok'?'ok':'soat',s:String(x.ly_do||'')},v,loi,docs&&typeof docs==='object'?docs:null));
    return {muc,soat:muc.filter(x=>x.st!=='ok'),ok:muc.filter(x=>x.st==='ok'),du:v.du===true,at:v.at,loi,hut:muc.filter(x=>x.hut).length};
  }
  function gio(at){const d=new Date(at);return Number.isFinite(+d)?new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',timeZone:'Asia/Ho_Chi_Minh'}).format(d).replace(/(\d{2})-(\d{2})$/,'$1/$2'):'';}
  /* b431: hàng "Soát lại" ở chân thẻ. run = {can, busy, msg}: can = hồ sơ đang chờ duyệt, gửi được lệnh soat_lv2 cho máy trung gian;
     busy = máy trung gian đang soát lại; msg = lỗi lần soát lại gần nhất. Không có quyền thì không có hàng này. */
  function runRow(run,has,I){
    if(!run||!run.can)return '';
    const b=!!run.busy;
    return (run.msg&&!b?'<p class="tp-soat-err" role="alert">'+esc(run.msg)+'</p>':'')+
      '<button type="button" class="tp-kl-more tp-soat-run'+(b?' is-busy':'')+'" data-soat-run'+(b?' disabled aria-busy="true"':'')+'>'+
      (b?'<i class="tp-docup-spin" aria-hidden="true"></i>':(I.sync||''))+
      '<span>'+(b?'Máy trung gian đang soát lại theo luật LV2…':has?'Chạy lại bản soát theo luật LV2':'Soát giấy tờ theo luật LV2')+'</span><b>'+(b?'Đang soát':has?'Soát lại':'Soát ngay')+'</b></button>';
  }
  /* icons: {ok, chev, sync}; open: đang mở phần Hợp lệ. Dùng lại thẻ kết luận .tp-kl của màn duyệt hồ sơ bồi thường. */
  function html(v,o){
    const r=of(v,o?.trinh,o?.docs),I=o?.icons||{},run=o?.run;
    if(!r){
      /* b431: chưa có bản soát cho lần trình này (hoặc bản cũ của lần trình trước): vẫn cho bấm soát */
      if(!run||!run.can)return '';
      return '<section class="tp-kl tp-soat is-none" aria-label="Kết quả soát giấy tờ"><header><div><small>Soát giấy tờ</small><strong>'+(run.busy?'Đang soát…':'Chưa có bản soát')+'</strong><small>'+(v&&v.v===1?'Bản soát hiện có là của lần trình trước.':'Máy trung gian chưa soát lần trình này.')+'</small></div></header>'+runRow(run,false,I)+'</section>';
    }
    const n=r.soat.length,t=gio(r.at);
    return '<section class="tp-kl tp-soat '+(n?'is-wait':'is-ok')+(run?.busy?' is-run':'')+'" aria-label="Kết quả soát giấy tờ"><header><div><small>Soát giấy tờ'+(t?' lúc '+esc(t):'')+'</small><strong>'+(n?n+' mục cần soát':'Tất cả hợp lệ')+'</strong>'+(o?.nguoi?'<small>Người trình: '+esc(o.nguoi)+'</small>':'')+(r.du?'':'<small>'+(r.hut?'Chưa soát trọn vẹn: máy trung gian chưa lấy được ảnh giấy tờ của '+r.hut+' mục':'Chưa soát trọn vẹn, có giấy tờ chưa đọc được')+'</small>')+'</div><em>'+r.ok.length+'/'+r.muc.length+' hợp lệ</em></header>'+
      (n?'<ul class="tp-kl-is">'+r.soat.map(x=>'<li class="is-warn"><i aria-hidden="true"></i><span><b>'+esc(x.t)+'</b><small>'+esc(x.s)+'</small></span></li>').join('')+'</ul>':'')+
      (r.ok.length?'<button type="button" class="tp-kl-more" data-soat-all aria-expanded="'+!!o?.open+'">'+(I.ok||'')+'<span>'+r.ok.length+' mục hợp lệ</span><b>'+(o?.open?'Thu gọn':'Xem')+'</b>'+(I.chev||'')+'</button>'+
        (o?.open?'<ul class="tp-kl-ok">'+r.ok.map(x=>'<li>'+(I.ok||'')+'<span>'+esc(x.t)+'<small>'+esc(x.s)+'</small></span></li>').join('')+'</ul>':''):'')+runRow(run,true,I)+'</section>';
  }
  return {of,html,gio};
});
