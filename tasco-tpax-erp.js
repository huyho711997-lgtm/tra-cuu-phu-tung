/* b248/b249: "Ảnh và tài liệu cấp đơn" từ đơn bảo hiểm trên ERP (đơn gốc và các đơn sửa đổi bổ sung).
   App gửi lệnh erp_photos -> máy trung gian (extension 1.35.128+) đọc ERP, lưu danh sách ảnh ở tpax_catalog k='erp:'+số hồ sơ.
   Ảnh hiển thị thẳng từ kho tệp của công ty, không chép lại. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxErp=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const STORES=['https://file-cdn.baohiemtasco.vn/','https://storage.baohiemtasco.vn/','https://img-editor.baohiemtasco.vn/','https://s3-han02.fptcloud.com/core-insurance-2/','https://s3-han02.fptcloud.com/insurance-core/'],MIN=129,VER=2;
  const safe=u=>STORES.some(p=>String(u).startsWith(p)),isImg=f=>!f.k||f.k==='img';
  const RELOAD='<svg class="ws-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>'; /* b468: icon Lấy lại, đồng bộ mục Video hồ sơ */
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const day=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(v||'');return m?m[3]+'/'+m[2]+'/'+m[1]:'';};
  const running=new Map(),asked=new Set();

  const badge=c=>(c.cur?'Đơn của hồ sơ':'Đơn cũ cùng biển số')+(c.kind==='sdbs'?' · Sửa đổi bổ sung':c.kind==='goc'?' · Đơn gốc':'');
  const stateNote=c=>/cancel/i.test(c.state||'')?'Đã huỷ':/draft|to_approve|waiting/i.test(c.state||'')?'Chưa duyệt':'';
  /* Danh sách ảnh cho trình xem, chỉ nhận đường dẫn thuộc kho tệp công ty */
  function items(v){
    const out=[];
    (v?.contracts||[]).forEach((c,ci)=>{for(const f of c.files||[]){
      if(!safe(f.url)||!isImg(f))continue;
      out.push({id:'erp-'+out.length,url:f.url,preview:f.url,title:f.t||'Ảnh cấp đơn',category:badge(c)+' · '+c.name,cur:!!c.cur,con:ci});
    }});
    return out;
  }
  const docsOf=c=>(c.files||[]).filter(f=>safe(f.url)&&!isImg(f));
  /* b255: ảnh và tệp cùng một cỡ ô trong một lưới, mỗi đơn một thẻ thu gọn được */
  const docTile=f=>'<a class="tp-cd-t is-doc" href="'+esc(f.url)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" title="'+esc(f.n||f.t||'')+'"'+(f.k==='pdf'?' data-cd-pdf':'')+'><span class="tp-cd-face"><i>'+(f.k==='pdf'?'PDF':f.k==='video'?'VIDEO':'TỆP')+'</i></span><span class="tp-cd-cap">'+esc(f.t||'Tài liệu đơn')+'</span><small></small></a>';
  const imgTile=i=>'<button type="button" class="tp-cd-t" data-cd-open="'+i.id+'" aria-label="Xem '+esc(i.title)+'"><span class="tp-cd-face"><img src="'+esc(i.url)+'" alt="'+esc(i.title)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span><span class="tp-cd-cap">'+esc(i.title.replace(/^Hình (ảnh )?/,''))+'</span></button>';
  function html(st){
    const all=items(st.v),busy=!!st.busy,list=st.v?.contracts||[];
    const nDoc=list.reduce((n,c)=>n+docsOf(c).length,0);
    let body='';
    const anyCur=list.some(c=>c.cur);
    [true,false].forEach(cur=>{
      const group=list.map((c,ci)=>({c,ci})).filter(x=>!!x.c.cur===cur);if(!group.length)return;
      body+='<p class="tp-cd-grp">'+(cur?'Đơn của hồ sơ':'Đơn cũ cùng biển số')+'</p>';
      group.forEach(({c,ci})=>{
        const mine=all.filter(i=>i.con===ci),docs=docsOf(c),note=stateNote(c),n=mine.length+docs.length;
        body+='<details class="tp-cd-c"'+(cur||!anyCur?' open':'')+'><summary><span class="tp-cd-top"><em class="tp-cd-kind'+(c.kind==='sdbs'?' is-sdbs':'')+'">'+(c.kind==='sdbs'?'Sửa đổi bổ sung':c.kind==='goc'?'Đơn gốc':'Đơn bảo hiểm')+'</em><small>'+[c.created?'Tạo '+day(c.created):'',note,n+' tài liệu'].filter(Boolean).join(' · ')+'</small></span><b>'+esc(c.name)+'</b></summary>'
          +(n?'<div class="tp-cd-g">'+mine.map(imgTile).join('')+docs.map(docTile).join('')+'</div>':'<p class="tp-ht-n">Đơn này không có tài liệu trên ERP.</p>')+'</details>';
      });
    });
    if(st.v?.other)body+='<p class="tp-ht-n">Còn '+Number(st.v.other)+' tệp chưa hiển thị được ở đây, xem trên ERP.</p>';
    if(!body)body='<p class="tp-ht-n">'+(busy?'Máy trung gian đang tìm đơn trên ERP…':st.err?'':st.v?'Không tìm thấy đơn bảo hiểm trên ERP theo số hợp đồng và biển số.':'Chưa lấy tài liệu cấp đơn.')+'</p>';
    /* b261: cả phần thu gọn được, mặc định thu gọn */
    const open=!!st.open;
    /* b455: gọn thành một dòng: biểu tượng, tên, trạng thái (lỗi ghi ngay dòng phụ), nút Lấy; bấm dòng để mở danh sách như trước */
    const sub=st.err?st.err:busy?'Máy trung gian đang tìm trên ERP…':st.v?(all.length||nDoc?[all.length?all.length+' ảnh':'',nDoc?nDoc+' tệp':''].filter(Boolean).join(' · '):'Không thấy đơn trên ERP'):'Chưa lấy từ ERP';
    return '<section class="rb-sec rm-dv-sec tp-ht tp-cd tp-cd-gon'+(open?' is-open':'')+'"><h4><button type="button" class="tp-cd-tg" data-cd-toggle aria-expanded="'+open+'"><span class="tp-cd-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="3" width="15" height="18" rx="2.5"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/></svg></span><span class="tp-cd-tt"><b>Ảnh cấp đơn</b><small'+(st.err?' class="is-err" role="alert"':'')+'>'+esc(sub)+'</small></span><span class="tp-cd-chev" aria-hidden="true"></span></button>'
      +'<button type="button" class="tp-cd-go" data-cd-get aria-label="'+(busy?'Đang lấy tài liệu cấp đơn':st.v?'Lấy lại tài liệu cấp đơn':'Lấy tài liệu cấp đơn')+'"'+(busy?' disabled aria-busy="true"':'')+'>'+RELOAD+'</button></h4>'
      +'<div class="tp-cd-body" data-cd-body'+(open?'':' hidden')+'>'+body+'</div></section>';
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

  /* Cho màn chia đôi: dùng bản đã lưu, thiếu hoặc kiểu cũ mới nhờ máy trung gian lấy. force = lấy lại từ ERP. */
  async function load(o,force){
    const old=await read(o.client,o.so);
    if(!force&&old?.ver===VER)return {v:old};
    let job=running.get(o.so);
    if(!job){job=fetchNew(o);running.set(o.so,job);job.finally(()=>running.delete(o.so)).catch(()=>{});}
    try{return {v:await job||old};}catch(e){if(!old)throw e;return {v:old,err:String(e?.message||'')};}
  }

  /* host: phần tử trống trong màn chi tiết. Gọi lại nhiều lần cho cùng hồ sơ không lấy trùng. */
  function mount(o){
    const {host,so}=o;if(!host||!so)return;
    if(host._so===so)return;host._so=so;
    const st={v:null,busy:false,err:'',open:false};
    const alive=()=>host.isConnected&&host._so===so;
    const paint=()=>{if(alive())host.innerHTML=html(st);};
    const get=async()=>{
      if(st.busy)return;st.busy=true;st.err='';asked.add(so);paint();
      let job=running.get(so);
      if(!job){job=fetchNew(o);running.set(so,job);job.finally(()=>running.delete(so)).catch(()=>{});}
      try{st.v=await job||st.v;}catch(e){st.err=String(e?.message||'Không lấy được ảnh cấp đơn.');}
      st.busy=false;paint();
    };
    /* PDF mở trong app; kho nào không cho app tải về thì lần chạm sau mở bằng trình duyệt */
    const openPdf=async a=>{
      if(a.getAttribute('aria-busy'))return;a.setAttribute('aria-busy','true');st.err='';
      try{
        const r=await root.fetch(a.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:root.AbortSignal?.timeout?.(30000)});
        if(!r.ok)throw Error('http');
        const buf=await r.arrayBuffer();
        if(alive())root.TascoForms.openPrivatePdf(a.querySelector('b')?.textContent||'Tài liệu',buf,so+'|erp|'+a.href);
      }catch(_){a.dataset.cdOut='1';const s=a.querySelector('small');if(s)s.textContent='Chạm lần nữa để mở bằng trình duyệt';}
      a.removeAttribute('aria-busy');
    };
    host.onclick=e=>{
      const tg=e.target.closest('[data-cd-toggle]');
      if(tg){st.open=!st.open;tg.setAttribute('aria-expanded',String(st.open));tg.closest('.tp-cd').classList.toggle('is-open',st.open);host.querySelector('[data-cd-body]').hidden=!st.open;return;}
      if(e.target.closest('[data-cd-get]')){st.open=true;return void get();}
      const pdf=e.target.closest('[data-cd-pdf]');
      if(pdf){if(!pdf.dataset.cdOut&&root.TascoForms?.openPrivatePdf){e.preventDefault();root.TascoForms.preparePrivatePdf?.();openPdf(pdf);}return;}
      const b=e.target.closest('[data-cd-open]');if(!b)return;
      const list=items(st.v),id=b.dataset.cdOpen;if(!list.some(i=>i.id===id))return;
      if(root.TascoPhotoViewer)root.TascoPhotoViewer.open({items:list,id,total:list.length,theme:'mobile',email:'',restoreFocus(){}});else root.open(list.find(i=>i.id===id).url,'_blank');
    };
    paint();
    (async()=>{
      try{st.v=await read(o.client,so);}catch(e){st.err=e.message;}
      paint();
      /* Tự lấy một lần cho mỗi hồ sơ chưa có dữ liệu, hoặc dữ liệu kiểu cũ (chưa gồm đơn sửa đổi và PDF) */
      if(alive()&&st.v?.ver!==VER&&(!asked.has(so)||running.has(so)))await get();
    })();
  }
  return {mount,items,html,load};
});
