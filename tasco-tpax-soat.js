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
  /* b434: lý do của máy trung gian có khi dài cả đoạn (TBTN chép nguyên lời khai). Mỗi mục cần soát hiện một dòng tóm tắt, bấm mới mở
     lý do đầy đủ. Chỉ tách chữ để hiện, không đổi dữ liệu soat:<so> và không đổi luật (luật nằm ở extension máy trung gian). */
    // Tách lý do thành từng ý ở dấu ". " hoặc "; " nằm ngoài ngoặc và ngoặc kép (lời khai trong ngoặc kép có dấu chấm, dấu "…")
  function cau(s){
    const out=[];let buf='',p=0,q=false;
    const day=()=>{const t=buf.trim().replace(/[.;]+$/,'').trim();if(t)out.push(t);buf='';};
    for(let i=0;i<s.length;i++){
      const c=s[i];
      if(c==='"')q=!q;else if(c==='“')q=true;else if(c==='”')q=false;
      else if(!q){if(c==='(')p++;else if(c===')'&&p)p--;}
      if(!q&&!p&&(c===';'||(c==='.'&&s[i-1]!=='.'))&&(i+1>=s.length||/\s/.test(s[i+1]))){day();continue;}
      buf+=c;
    }
    day();return out;
  }
  const hoa=t=>t?t[0].toLocaleUpperCase('vi')+t.slice(1):t;
  const thuong=t=>t&&!/^.[A-ZĐ]/.test(t)?t[0].toLocaleLowerCase('vi')+t.slice(1):t;
  const KHOP=/^khớp\b/i;
  // Vài câu quen thuộc của luật LV2 có cách nói gọn hơn
  const GON=[[/quá hạn thanh toán/i,'Thu phí quá hạn thanh toán'],[/(chưa|không) đóng phí/i,'Chưa đóng phí']];
  function nhan(c){
    if(KHOP.test(c))return '';
    for(const [re,t] of GON)if(re.test(c))return t;
    // Bỏ phần trích (ngoặc kép) và giải thích (ngoặc đơn), giữ ý chính
    let t=c.replace(/"[^"]*"|“[^”]*”/g,'').replace(/\s*\([^()]*\)/g,'').replace(/\s*\([^()]*\)/g,'').replace(/\s+/g,' ').trim();
    const k=t.indexOf(':');
    if(k>0){
      const dau=t.slice(0,k).trim(),sau=t.slice(k+1).trim();
      if(/^(lệch|sai|thiếu|khác|chưa|không|hết)\b/i.test(dau)||!sau)t=dau;
      else t=dau+' '+sau.split(/,| trên | để | vì | do | so với /)[0].split(' ').slice(0,4).join(' ');
    }else{
      const a=t.split(', ')[0];if(a.length>=8)t=a;
      t=t.replace(/\s+(ngày|lúc)\s+[\d/:h ]+$/i,'');
    }
    return t.replace(/[\s,:–-]+$/,'').trim();
  }
  // Gộp các ý cùng đuôi: "Số GPLX chưa chắc khớp" + "số đăng kiểm chưa chắc khớp" -> "Số GPLX, số đăng kiểm chưa chắc khớp"
  const DUOI=/\s(chưa chắc khớp|chưa khớp|không khớp|chưa đọc được)$/i;
  function gop(ds){
    const out=[];
    for(const t of ds){
      const m=t.match(DUOI),tr=out[out.length-1],mt=tr&&tr.match(DUOI);
      if(m&&mt&&m[1].toLowerCase()===mt[1].toLowerCase())out[out.length-1]=tr.slice(0,mt.index)+', '+thuong(t.slice(0,m.index))+mt[0];
      else if(!out.some(x=>x.toLowerCase()===t.toLowerCase()))out.push(t);
    }
    return out.map(hoa);
  }
  /* Trả {gon, y, mo}: gon = dòng tóm tắt; y = các ý đầy đủ {t, khop}; mo = có phần chi tiết để mở (tóm tắt khác lý do đầy đủ) */
  function tom(s){
    const txt=String(s||'').trim(),y=cau(txt).map(t=>({t:hoa(t),khop:KHOP.test(t)}));
    if(!y.length)return {gon:txt,y:[],mo:false};
    // Lý do ngắn một ý: hiện nguyên văn, không cần mở
    if(y.length===1&&txt.length<=64)return {gon:y[0].t,y,mo:false};
    const ds=gop(y.map(x=>nhan(x.t)).filter(Boolean));
    return {gon:ds.length?ds.join(' · '):y[0].t,y,mo:true};
  }
  /* Một mục cần soát: hàng bấm được (tên + tóm tắt + mũi tên), mở ra lý do đầy đủ từng ý. mo = đang mở, vua = vừa bấm mở (chạy hiệu ứng) */
  function mucRow(x,mo,vua,I){
    const g=tom(x.s),k=esc(x.t);
    const body='<i aria-hidden="true"></i><span><b>'+k+'</b><small>'+esc(g.gon)+'</small></span>';
    if(!g.mo)return '<li class="is-warn"><div class="tp-soat-m">'+body+'</div></li>';
    return '<li class="is-warn'+(mo?' is-open':'')+'"><button type="button" class="tp-soat-m" data-soat-muc="'+k+'" aria-expanded="'+mo+'">'+body+(I.chev||'')+'</button>'+
      (mo?'<ul class="tp-soat-ct'+(vua?' is-in':'')+'">'+g.y.map(c=>'<li'+(c.khop?' class="is-khop"':'')+'>'+(c.khop&&I.ok?I.ok:'<i aria-hidden="true"></i>')+'<span>'+esc(c.t)+'</span></li>').join('')+'</ul>':'')+'</li>';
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
  /* icons: {ok, chev, sync}; open: đang mở phần Hợp lệ; mo: {tên mục: true} các mục cần soát đang mở chi tiết (b434), vua: tên mục vừa bấm mở; the: đang mở cả thẻ (mặc định thu gọn), theVua: vừa bấm mở thẻ. Dùng lại thẻ kết luận .tp-kl của màn duyệt hồ sơ bồi thường. */
  function html(v,o){
    const r=of(v,o?.trinh,o?.docs),I=o?.icons||{},run=o?.run,mo=o?.mo&&typeof o.mo==='object'?o.mo:null;
    if(!r){
      /* b431: chưa có bản soát cho lần trình này (hoặc bản cũ của lần trình trước): vẫn cho bấm soát */
      if(!run||!run.can)return '';
      return '<section class="tp-kl tp-soat is-none" aria-label="Kết quả soát giấy tờ"><header><div><small>Soát giấy tờ</small><strong>'+(run.busy?'Đang soát…':'Chưa có bản soát')+'</strong><small>'+(v&&v.v===1?'Bản soát hiện có là của lần trình trước.':'Máy trung gian chưa soát lần trình này.')+'</small></div></header>'+runRow(run,false,I)+'</section>';
    }
    const n=r.soat.length,t=gio(r.at);
    /* b434: cấp thu gọn ngoài cùng. Có mục cần soát thì mặc định chỉ hiện đầu thẻ (giờ soát, số mục, người trình, x/y hợp lệ);
       bấm đầu thẻ mở danh sách mục một dòng. the = đang mở cả thẻ, theVua = vừa bấm mở (chạy hiệu ứng). Hàng Soát lại luôn hiện. */
    const the=!n||!!o?.the;
    const dau='<small>Soát giấy tờ'+(t?' lúc '+esc(t):'')+'</small><strong>'+(n?n+' mục cần soát':'Tất cả hợp lệ')+'</strong>'+(o?.nguoi?'<small>Người trình: '+esc(o.nguoi)+'</small>':'')+(r.du?'':'<small>'+(r.hut?'Chưa soát trọn vẹn: máy trung gian chưa lấy được ảnh giấy tờ của '+r.hut+' mục':'Chưa soát trọn vẹn, có giấy tờ chưa đọc được')+'</small>');
    const em='<em>'+r.ok.length+'/'+r.muc.length+' hợp lệ</em>';
    const head=n?'<header class="tp-soat-hd"><button type="button" data-soat-the aria-expanded="'+the+'" aria-label="'+(the?'Thu gọn':'Mở')+' kết quả soát giấy tờ"><span class="tp-soat-hd-t">'+dau+'</span>'+em+(I.chev||'')+'</button></header>'
      :'<header><div>'+dau+'</div>'+em+'</header>';
    const body=(n?'<ul class="tp-kl-is tp-soat-is">'+r.soat.map(x=>mucRow(x,!!(mo&&mo[x.t]),o?.vua===x.t,I)).join('')+'</ul>':'')+
      (r.ok.length?'<button type="button" class="tp-kl-more" data-soat-all aria-expanded="'+!!o?.open+'">'+(I.ok||'')+'<span>'+r.ok.length+' mục hợp lệ</span><b>'+(o?.open?'Thu gọn':'Xem')+'</b>'+(I.chev||'')+'</button>'+
        (o?.open?'<ul class="tp-kl-ok">'+r.ok.map(x=>'<li>'+(I.ok||'')+'<span>'+esc(x.t)+'<small>'+esc(x.s)+'</small></span></li>').join('')+'</ul>':''):'');
    return '<section class="tp-kl tp-soat '+(n?'is-wait':'is-ok')+(run?.busy?' is-run':'')+(the?'':' is-gon')+'" aria-label="Kết quả soát giấy tờ">'+head+
      (n?'<div class="tp-soat-bd'+(the&&o?.theVua?' is-in':'')+'"'+(the?'':' hidden')+'>'+body+'</div>':body)+runRow(run,true,I)+'</section>';
  }
  return {of,html,gio,tom,cau};
});
