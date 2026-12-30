/* b440: Gửi gara. Danh sách hồ sơ "Đã duyệt bảo lãnh" và nội dung sẽ gửi (PASC + bảo lãnh) qua Zalo phụ trên máy trung gian.
   b441: "Gửi ngay" tạo lệnh guarantee_send (changes.gara) cho máy trung gian (extension 1.35.200, gara-send-jobs.js). Tự gửi vẫn khoá. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxGaraSend=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const STATUS='TPAX/TTHS/11',TEST_TO='Tài khoản chính',KIND='guarantee_send',MIN_EXT=200;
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
  /* Trạng thái gửi từ lệnh mới nhất của hồ sơ (đã gửi thành công một lần thì luôn là "Đã gửi") */
  function sendState(jobs){
    const list=jobs||[],done=list.find(j=>j.status==='done');
    if(done)return{k:'sent',text:done.result||'Đã gửi.'};
    const j=list[0];
    if(!j)return{k:'new',text:''};
    if(j.status==='pending'||j.status==='running')return{k:'wait',text:'Máy trung gian đang gửi…',id:j.id};
    return{k:String(j.result||'').startsWith('CẦN KIỂM TRA')?'check':'fail',text:j.result||'Chưa gửi được.'};
  }
  const BTN={new:'Gửi ngay',fail:'Gửi lại',check:'Đã xem Zalo, gửi lại',wait:'Đang gửi…',sent:'Đã gửi'};
  const cardHtml=c=>'<button type="button" class="gs-c" data-gs-so="'+esc(c.so_hs)+'"><span class="gs-h"><b>'+esc(c.bien_xe||c.so_hs)+'</b><em class="'+(c.sent?'is-sent':c.gara?'':'is-warn')+'">'+(c.sent?'Đã gửi':c.gara?'Đã duyệt bảo lãnh':'Chưa chọn gara')+'</em></span><span class="gs-g">'+esc(c.gara||'—')+'</span><small>Ngày mở '+esc(dmy(c.ngay_mo)||'—')+'</small></button>';
  const listHtml=list=>list.length?'<p class="gs-count">'+list.length+' hồ sơ đã duyệt bảo lãnh</p><div class="gs-list">'+list.map(cardHtml).join('')+'</div>':'<p class="gs-empty">Chưa có hồ sơ đã duyệt bảo lãnh.</p>';
  const detailHtml=(c,st={k:'new',text:''})=>'<div class="gs-dim" data-gs-back></div><div class="gs-sh" role="dialog" aria-modal="true" aria-label="Gửi gara '+esc(c.bien_xe||c.so_hs)+'"><div class="gs-shh"><i class="gs-grab"></i><b>'+esc(c.bien_xe||c.so_hs)+'</b><small>'+esc(c.gara||'Chưa chọn gara')+'</small></div><div class="gs-shb">'
    +'<section class="gs-sec"><span class="gs-k">NGƯỜI NHẬN</span><p class="gs-row"><b>'+TEST_TO+'</b><small>thay cho gara khi thử</small></p></section>'
    +'<section class="gs-sec"><span class="gs-k">TỆP GỬI KÈM · LẤY TỪ TPAX KHI GỬI</span>'+fileNames(c).map(n=>'<p class="gs-file"><i>PDF</i><span>'+esc(n)+'</span></p>').join('')+'</section>'
    +'<section class="gs-sec"><span class="gs-k">LỜI NHẮN</span><p class="gs-msg">'+esc(message(c))+'</p></section>'
    +(st.text?'<p class="gs-state is-'+st.k+'" role="status">'+esc(st.text)+'</p>':'')
    +'</div><div class="gs-ft"><button type="button" class="gs-ghost" data-gs-claim="'+esc(c.so_hs)+'">Mở hồ sơ</button><button type="button" class="gs-go" data-gs-send="'+esc(c.so_hs)+'"'+(st.k==='wait'||st.k==='sent'?' disabled':'')+'>'+BTN[st.k]+'</button></div></div>';

  /* ctx: {client, openClaim(so), checkRelay(minPatch)} */
  let cur=null;
  function open(ctx){
    if(cur)return;
    const el=root.document.createElement('div');el.className='gs-ov';el.setAttribute('role','region');el.setAttribute('aria-label','Gửi gara');
    el.innerHTML='<header class="gs-nav"><button type="button" data-gs-x aria-label="Quay lại">'+BACK+'</button><b>TASCO DLK · GỬI GARA</b></header><div class="gs-body"><div class="gs-hero"><div><b>Tự gửi</b><small>Phương án sửa chữa và bảo lãnh thanh toán</small></div><span class="gs-sw" role="switch" aria-checked="false" aria-disabled="true" aria-label="Tự gửi, chưa bật"></span></div><p class="gs-test">Đang thử: tin chỉ gửi vào “'+TEST_TO+'”, chưa gửi cho gara.</p><div data-gs-list><div class="gs-sk"></div><div class="gs-sk"></div></div></div><div data-gs-detail></div>';
    root.document.body.appendChild(el);
    const S=cur={el,list:[],jobs:new Map(),so:'',note:new Map()},q=s=>el.querySelector(s),alive=()=>cur===S;
    const stateOf=so=>S.note.get(so)||sendState(S.jobs.get(so));
    const paintList=()=>{if(S.loaded)q('[data-gs-list]').innerHTML=listHtml(S.list.map(c=>({...c,sent:stateOf(c.so_hs).k==='sent'})));};
    const detail=so=>{S.so=so;const c=S.list.find(x=>x.so_hs===so);q('[data-gs-detail]').innerHTML=c?detailHtml(c,stateOf(so)):'';};
    const repaint=so=>{paintList();if(S.so===so)detail(so);};
    const loadJobs=async so=>{
      let b=ctx.client.from('tpax_jobs').select('id,so_hs,status,result,created_at').eq('kind',KIND).eq('changes->>gara','1');
      if(so)b=b.eq('so_hs',so);
      const r=await b.order('created_at',{ascending:false}).limit(500);
      if(r.error)throw r.error;
      const m=new Map();for(const j of r.data||[]){if(!m.has(j.so_hs))m.set(j.so_hs,[]);m.get(j.so_hs).push(j);}
      if(so)S.jobs.set(so,m.get(so)||[]);else S.jobs=m;
    };
    /* Theo dõi lệnh đang chạy; đóng màn thì thôi theo dõi (lệnh vẫn chạy trên máy trung gian) */
    const watch=async so=>{
      for(let i=0;i<120&&alive()&&stateOf(so).k==='wait';i++){
        await new Promise(ok=>root.setTimeout(ok,2000));
        try{await loadJobs(so);}catch(_){continue;}
        if(alive())repaint(so);
      }
    };
    const send=async so=>{
      const before=stateOf(so);if(before.k==='wait'||before.k==='sent')return;
      S.note.set(so,{k:'wait',text:'Đang kiểm tra máy trung gian…'});repaint(so);
      try{
        await ctx.checkRelay(MIN_EXT);
        await loadJobs(so);
        const now=sendState(S.jobs.get(so));
        if(now.k!=='wait'&&now.k!=='sent'){
          const changes=before.k==='check'?{gara:1,daKiemTra:1}:{gara:1};
          const r=await ctx.client.from('tpax_jobs').insert({kind:KIND,so_hs:so,changes,before:{}}).select('id,status,result').single();
          if(r.error)throw r.error;
          S.jobs.set(so,[r.data,...(S.jobs.get(so)||[])]);
        }
        S.note.delete(so);if(!alive())return;repaint(so);void watch(so);
      }catch(e){S.note.set(so,{k:before.k==='check'?'check':'fail',text:'Chưa gửi: '+(e.message||e)});if(alive())repaint(so);}
    };
    el.addEventListener('click',e=>{
      e.stopPropagation();
      const on=s=>e.target.closest(s);
      if(on('[data-gs-x]'))return close();
      if(on('[data-gs-back]'))return detail('');
      const c=on('[data-gs-so]');if(c){detail(c.dataset.gsSo);if(stateOf(c.dataset.gsSo).k==='wait')void watch(c.dataset.gsSo);return;}
      const g=on('[data-gs-send]');if(g)return void send(g.dataset.gsSend);
      const o=on('[data-gs-claim]');if(o){const so=o.dataset.gsClaim;close();ctx.openClaim(so);}
    });
    (async()=>{
      try{
        const r=await ctx.client.from('tpax_claims').select('so_hs,bien_xe,gara,ngay_mo').eq('in_zone',true).eq('ma_trang_thai',STATUS).order('ngay_mo',{ascending:false}).limit(200);
        if(r.error)throw r.error;if(!alive())return;
        S.list=r.data||[];
        await loadJobs().catch(()=>{}); /* thiếu lịch sử gửi vẫn xem được; máy trung gian tự chặn gửi trùng */
        if(!alive())return;S.loaded=true;paintList();
      }catch(e){if(alive())q('[data-gs-list]').innerHTML='<p class="gs-empty">Chưa đọc được dữ liệu: '+esc(e.message||e)+'</p>';}
    })();
  }
  function close(){if(cur){cur.el.remove();cur=null;}}
  return {STATUS,TEST_TO,MIN_EXT,sendState,message,fileNames,listHtml,detailHtml,open,close};
});
