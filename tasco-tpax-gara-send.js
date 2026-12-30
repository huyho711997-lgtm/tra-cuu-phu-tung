/* b440: Gửi gara. Danh sách hồ sơ "Đã duyệt bảo lãnh" và nội dung sẽ gửi (PASC + bảo lãnh) qua Zalo phụ trên máy trung gian.
   Bản này chỉ ĐỌC tpax_claims và soạn sẵn. Chưa gửi gì: nút gửi và Tự gửi khoá cho tới khi extension nhận lệnh. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxGaraSend=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const STATUS='TPAX/TTHS/11',TEST_TO='Tài khoản chính';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const svg=(p,w=2)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const BACK=svg('<path d="m15 5-7 7 7 7"/>',2.4);
  const dmy=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(v||'');return m?m[3]+'/'+m[2]+'/'+m[1]:'';};
  /* Lời nhắn chỉ có biển số: không tên chủ xe, số điện thoại hay giá */
  const message=c=>'Em gửi Anh/Chị thông báo duyệt phương án sửa chữa và bảo lãnh thanh toán của xe '+(c.bien_xe||c.so_hs)+'.';
  /* Cùng cách đặt tên tệp với nút "Gửi bảo lãnh" của extension */
  function fileNames(c){
    const tail=[c.bien_xe,String(c.so_hs||'').split('/').pop()].filter(Boolean).join('_').replace(/[\\/:*?"<>|\s]+/g,'_');
    return ['TB_duyet_PASC_'+tail+'.pdf','Bao_lanh_thanh_toan_'+tail+'.pdf'];
  }
  const cardHtml=c=>'<button type="button" class="gs-c" data-gs-so="'+esc(c.so_hs)+'"><span class="gs-h"><b>'+esc(c.bien_xe||c.so_hs)+'</b><em class="'+(c.gara?'':'is-warn')+'">'+(c.gara?'Đã duyệt bảo lãnh':'Chưa chọn gara')+'</em></span><span class="gs-g">'+esc(c.gara||'—')+'</span><small>Ngày mở '+esc(dmy(c.ngay_mo)||'—')+'</small></button>';
  const listHtml=list=>list.length?'<p class="gs-count">'+list.length+' hồ sơ đã duyệt bảo lãnh</p><div class="gs-list">'+list.map(cardHtml).join('')+'</div>':'<p class="gs-empty">Chưa có hồ sơ đã duyệt bảo lãnh.</p>';
  const detailHtml=c=>'<div class="gs-dim" data-gs-back></div><div class="gs-sh" role="dialog" aria-modal="true" aria-label="Gửi gara '+esc(c.bien_xe||c.so_hs)+'"><div class="gs-shh"><i class="gs-grab"></i><b>'+esc(c.bien_xe||c.so_hs)+'</b><small>'+esc(c.gara||'Chưa chọn gara')+'</small></div><div class="gs-shb">'
    +'<section class="gs-sec"><span class="gs-k">NGƯỜI NHẬN</span><p class="gs-row"><b>'+TEST_TO+'</b><small>thay cho gara khi thử</small></p></section>'
    +'<section class="gs-sec"><span class="gs-k">TỆP GỬI KÈM · LẤY TỪ TPAX KHI GỬI</span>'+fileNames(c).map(n=>'<p class="gs-file"><i>PDF</i><span>'+esc(n)+'</span></p>').join('')+'</section>'
    +'<section class="gs-sec"><span class="gs-k">LỜI NHẮN</span><p class="gs-msg">'+esc(message(c))+'</p></section>'
    +'</div><div class="gs-ft"><button type="button" class="gs-ghost" data-gs-claim="'+esc(c.so_hs)+'">Mở hồ sơ</button><button type="button" class="gs-go" disabled>Gửi ngay · chưa bật</button></div></div>';

  /* ctx: {client, openClaim(so)} */
  let cur=null;
  function open(ctx){
    if(cur)return;
    const el=root.document.createElement('div');el.className='gs-ov';el.setAttribute('role','region');el.setAttribute('aria-label','Gửi gara');
    el.innerHTML='<header class="gs-nav"><button type="button" data-gs-x aria-label="Quay lại">'+BACK+'</button><b>TASCO DLK · GỬI GARA</b></header><div class="gs-body"><div class="gs-hero"><div><b>Tự gửi</b><small>Phương án sửa chữa và bảo lãnh thanh toán</small></div><span class="gs-sw" role="switch" aria-checked="false" aria-disabled="true" aria-label="Tự gửi, chưa bật"></span></div><p class="gs-test">Chưa gửi được: máy trung gian chưa cập nhật phần gửi. Khi thử, tin chỉ vào “'+TEST_TO+'”.</p><div data-gs-list><div class="gs-sk"></div><div class="gs-sk"></div></div></div><div data-gs-detail></div>';
    root.document.body.appendChild(el);
    const S=cur={el,list:[]},q=s=>el.querySelector(s),alive=()=>cur===S;
    const detail=so=>{const c=S.list.find(x=>x.so_hs===so);q('[data-gs-detail]').innerHTML=c?detailHtml(c):'';};
    el.addEventListener('click',e=>{
      e.stopPropagation();
      const on=s=>e.target.closest(s);
      if(on('[data-gs-x]'))return close();
      if(on('[data-gs-back]'))return detail('');
      const c=on('[data-gs-so]');if(c)return detail(c.dataset.gsSo);
      const o=on('[data-gs-claim]');if(o){const so=o.dataset.gsClaim;close();ctx.openClaim(so);}
    });
    (async()=>{
      try{
        const r=await ctx.client.from('tpax_claims').select('so_hs,bien_xe,gara,ngay_mo').eq('in_zone',true).eq('ma_trang_thai',STATUS).order('ngay_mo',{ascending:false}).limit(200);
        if(r.error)throw r.error;if(!alive())return;
        S.list=r.data||[];q('[data-gs-list]').innerHTML=listHtml(S.list);
      }catch(e){if(alive())q('[data-gs-list]').innerHTML='<p class="gs-empty">Chưa đọc được dữ liệu: '+esc(e.message||e)+'</p>';}
    })();
  }
  function close(){if(cur){cur.el.remove();cur=null;}}
  return {STATUS,TEST_TO,message,fileNames,listHtml,detailHtml,open,close};
});
