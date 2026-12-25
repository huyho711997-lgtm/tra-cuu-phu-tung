/* b248: "Ảnh cấp đơn" lấy từ đơn bảo hiểm trên ERP.
   App gửi lệnh erp_photos -> máy trung gian (extension 1.35.128+) đọc ERP, lưu danh sách ảnh ở tpax_catalog k='erp:'+số hồ sơ.
   Ảnh hiển thị thẳng từ kho tệp của công ty, không chép lại. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxErp=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const CDN='https://file-cdn.baohiemtasco.vn/',MIN=128;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(v||'');return m?m[3]+'/'+m[2]+'/'+m[1]:'';};
  const running=new Map(),asked=new Set();

  /* Danh sách ảnh cho trình xem, chỉ nhận đường dẫn thuộc kho tệp công ty */
  function items(v){
    const out=[];
    for(const c of v?.contracts||[])for(const f of c.files||[]){
      if(!String(f.url).startsWith(CDN))continue;
      out.push({id:'erp-'+out.length,url:f.url,preview:f.url,title:f.t||'Ảnh cấp đơn',category:(c.cur?'Đơn của hồ sơ':'Đơn cũ cùng biển số')+' · '+c.name,cur:!!c.cur,con:c.name});
    }
    return out;
  }
  function html(st){
    const all=items(st.v),busy=!!st.busy;
    let body='';
    for(const c of st.v?.contracts||[]){
      const mine=all.filter(i=>i.con===c.name);
      body+='<div class="tp-cd-c"><p><em class="rb-chip '+(c.cur?'is-ok':'is-no')+'">'+(c.cur?'Đơn của hồ sơ':'Đơn cũ cùng biển số')+'</em>'+(c.created?'<small>Tạo '+day(c.created)+'</small>':'')+'</p><b>'+esc(c.name)+'</b>'
        +(mine.length?'<div class="tp-ht-g">'+mine.map(i=>'<button type="button" class="tp-ph-s" data-cd-open="'+i.id+'" aria-label="Xem '+esc(i.title)+'"><img src="'+esc(i.url)+'" alt="'+esc(i.title)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span>'+esc(i.title.replace(/^Hình (ảnh )?/,''))+'</span></button>').join('')+'</div>'
          :'<p class="tp-ht-n">Đơn này không có ảnh đính kèm trên ERP.</p>')+'</div>';
    }
    if(!body)body='<p class="tp-ht-n">'+(busy?'Máy trung gian đang tìm đơn trên ERP…':st.err?'':st.v?'Không tìm thấy đơn bảo hiểm trên ERP theo số hợp đồng và biển số.':'Chưa lấy ảnh cấp đơn.')+'</p>';
    return '<section class="rb-sec rm-dv-sec tp-ht tp-cd"><h4><span>Ảnh cấp đơn'+(all.length?' <b class="tp-ht-c">'+all.length+' ảnh</b>':'')+'</span>'
      +'<button type="button" class="tp-cd-go" data-cd-get'+(busy?' disabled aria-busy="true"':'')+'>'+(busy?'Đang lấy…':st.v?'Lấy lại':'Lấy ảnh')+'</button></h4>'
      +(st.err?'<p class="tp-cd-err" role="alert">'+esc(st.err)+'</p>':'')+body+'</section>';
  }

  async function read(client,so){
    const r=await client.from('tpax_catalog').select('v').eq('k','erp:'+so).maybeSingle();
    if(r.error)throw Error('Chưa đọc được ảnh cấp đơn đã lưu.');
    return r.data?.v||null;
  }
  async function fetchNew({client,so,checkRelay,wait}){
    await checkRelay(MIN);
    const old=await client.from('tpax_jobs').select('id').eq('kind','erp_photos').eq('so_hs',so).in('status',['pending','running']).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(old.error)throw old.error;
    let id=old.data?.id;
    if(!id){const r=await client.from('tpax_jobs').insert({kind:'erp_photos',so_hs:so,changes:{}}).select('id').single();if(r.error)throw r.error;id=r.data.id;}
    const w=await wait(id,90,1500);if(!w.ok)throw Error(w.msg);
    return read(client,so);
  }

  /* host: phần tử trống trong màn chi tiết. Gọi lại nhiều lần cho cùng hồ sơ không lấy trùng. */
  function mount(o){
    const {host,so}=o;if(!host||!so)return;
    if(host._so===so)return;host._so=so;
    const st={v:null,busy:false,err:''};
    const alive=()=>host.isConnected&&host._so===so;
    const paint=()=>{if(alive())host.innerHTML=html(st);};
    const get=async()=>{
      if(st.busy)return;st.busy=true;st.err='';asked.add(so);paint();
      let job=running.get(so);
      if(!job){job=fetchNew(o);running.set(so,job);job.finally(()=>running.delete(so)).catch(()=>{});}
      try{st.v=await job||st.v;}catch(e){st.err=String(e?.message||'Không lấy được ảnh cấp đơn.');}
      st.busy=false;paint();
    };
    host.onclick=e=>{
      if(e.target.closest('[data-cd-get]'))return void get();
      const b=e.target.closest('[data-cd-open]');if(!b)return;
      const list=items(st.v),id=b.dataset.cdOpen;if(!list.some(i=>i.id===id))return;
      if(root.TascoPhotoViewer)root.TascoPhotoViewer.open({items:list,id,total:list.length,theme:'mobile',email:'',restoreFocus(){}});else root.open(list.find(i=>i.id===id).url,'_blank');
    };
    paint();
    (async()=>{
      try{st.v=await read(o.client,so);}catch(e){st.err=e.message;}
      paint();
      /* Tự lấy một lần cho mỗi hồ sơ chưa có dữ liệu */
      if(alive()&&!st.v&&(!asked.has(so)||running.has(so)))await get();
    })();
  }
  return {mount,items,html};
});
