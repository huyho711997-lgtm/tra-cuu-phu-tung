/* b466: video trong mục "Xem Video" của hồ sơ TPAX. App gửi lệnh video -> máy trung gian (extension 1.35.218+) đọc danh sách,
   bấm vào video nào mới lấy video đó đưa lên Cloudinary (riêng tư, tự xoá sau 1 ngày). Danh sách ở tpax_catalog k='video:'+số hồ sơ. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxVideo=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const MIN=218,FRESH=23*3600000;
  const RELOAD='<svg class="ws-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>'; /* b468: icon Lấy lại, đồng bộ mục Ảnh cấp đơn */
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const mb=n=>n?(n/1048576).toFixed(1).replace('.',',')+' MB':'';
  const short=v=>{const m=/^(\d\d\/\d\d)\/\d{4}\s+(\d\d:\d\d)/.exec(v||'');return m?m[1]+' '+m[2]:String(v||'');};
  const ready=v=>Boolean(v.path&&Date.now()-Date.parse(v.up)<FRESH);
  const asked=new Set(),running=new Map();

  function tile(v,st){
    const busy=st.getting===v.bt,label=v.size?mb(v.size):short(v.ngay);
    return '<button type="button" class="tp-vd-t'+(busy?' is-busy':'')+'" data-vd-open="'+esc(v.bt)+'" aria-label="Xem video '+esc(short(v.ngay))+'"'+(busy?' aria-busy="true"':'')+'>'+(label?'<em>'+esc(label)+'</em>':'')+'</button>';
  }
  /* b469: cùng khung với "Ảnh cấp đơn" (icon, tiêu đề/phụ đề, mở rộng, nút Lấy lại) cho đồng bộ */
  function html(st){
    const list=st.v?.videos||[],busy=!!st.busy,open=!!st.open;
    const sub=st.err?st.err:st.note?st.note:busy?'Máy trung gian đang xem trên TPAX…':st.v?(list.length?list.length+' video trên TPAX'+(list.length===1&&list[0].ngay?' · '+short(list[0].ngay):''):'Chưa có video trên TPAX'):'Chưa lấy từ TPAX';
    const body=list.length?'<div class="tp-vd-list">'+list.map(v=>tile(v,st)).join('')+'</div>':'<p class="tp-ht-n">'+(busy?'Máy trung gian đang tìm video…':st.v?'Hồ sơ này chưa có video trên TPAX.':'Chưa lấy từ TPAX.')+'</p>';
    return '<section class="rb-sec rm-dv-sec tp-ht tp-cd tp-cd-gon'+(open?' is-open':'')+'"><h4><button type="button" class="tp-cd-tg" data-vd-toggle aria-expanded="'+open+'"><span class="tp-cd-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10.5 21 7.5v9l-5-3z"/></svg></span><span class="tp-cd-tt"><b>Video hồ sơ</b><small'+(st.err?' class="is-err" role="alert"':'')+'>'+esc(sub)+'</small></span><span class="tp-cd-chev" aria-hidden="true"></span></button>'
      +'<button type="button" class="tp-cd-go" data-vd-get aria-label="'+(busy?'Đang lấy danh sách video':st.v?'Lấy lại danh sách video':'Lấy danh sách video')+'"'+(busy?' disabled aria-busy="true"':'')+'>'+RELOAD+'</button></h4>'
      +'<div class="tp-cd-body" data-vd-body'+(open?'':' hidden')+'>'+body+'</div></section>';
  }

  async function read(client,so){
    const r=await client.from('tpax_catalog').select('v').eq('k','video:'+so).maybeSingle();
    if(r.error)throw Error('Chưa đọc được danh sách video đã lưu.');
    return r.data?.v||null;
  }
  /* Một lệnh cho mỗi (hồ sơ, việc, video); đang có lệnh chờ thì dùng lại */
  function send({client,so,checkRelay,wait},changes){
    const key=so+'|'+changes.op+'|'+(changes.bt||'');
    let job=running.get(key);if(job)return job;
    job=(async()=>{
      await checkRelay(MIN);
      let q=client.from('tpax_jobs').select('id').eq('kind','video').eq('so_hs',so).eq('changes->>op',changes.op).in('status',['pending','running']);
      if(changes.bt)q=q.eq('changes->>bt',changes.bt);
      const old=await q.order('created_at',{ascending:false}).limit(1).maybeSingle();
      if(old.error)throw old.error;
      let id=old.data?.id;
      if(!id){const r=await client.from('tpax_jobs').insert({kind:'video',so_hs:so,changes}).select('id').single();if(r.error)throw r.error;id=r.data.id;}
      const w=await wait(id,200,1500);if(!w.ok)throw Error(w.msg);
      return read(client,so);
    })();
    running.set(key,job);job.finally(()=>running.delete(key)).catch(()=>{});
    return job;
  }
  async function link(client,path){
    const r=await client.functions.invoke('tasco-tpax-video',{body:{action:'video-urls',paths:[path]}});
    const url=r.data?.urls?.[path];if(r.error||!url)throw Error('Chưa lấy được đường dẫn xem video.');
    return url;
  }

  /* Trình phát toàn màn hình: phát, lưu về máy, chia sẻ */
  function play(url,v,title){
    const d=root.document;d.querySelector('.tp-vd-pl')?.remove();
    const el=d.createElement('div');el.className='tp-vd-pl';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label',title);
    el.innerHTML='<div class="tp-vd-top"><button type="button" class="tp-vd-x" data-x aria-label="Đóng">✕</button><div><b>'+esc(title)+'</b><small>'+esc([v.ngay,mb(v.size)].filter(Boolean).join(' · '))+'</small></div></div>'
      +'<div class="tp-vd-scr"><video controls playsinline autoplay preload="auto" src="'+esc(url)+'"></video></div><p class="tp-vd-msg" role="status" hidden></p>'
      +'<div class="tp-vd-act"><button type="button" data-save>Lưu về máy</button><button type="button" data-share>Chia sẻ</button></div>';
    const video=el.querySelector('video'),msg=el.querySelector('.tp-vd-msg'),abort=root.AbortController?new root.AbortController():null,overflow=d.body.style.overflow;
    let file=null;
    const say=t=>{msg.textContent=t;msg.hidden=!t;};
    const close=()=>{abort?.abort();video.pause?.();video.removeAttribute('src');video.load?.();el.remove();d.body.style.overflow=overflow;d.removeEventListener('keydown',esckey);};
    const esckey=e=>{if(e.key==='Escape')close();};
    const load=async()=>{
      if(file)return file;say('Đang tải video…');
      const r=await root.fetch(url,{signal:abort?.signal});if(!r.ok)throw Error('http');
      file=new root.File([await r.blob()],'video-'+String(title).replace(/[^A-Za-z0-9]+/g,'-')+'.mp4',{type:'video/mp4'});say('');return file;
    };
    const save=f=>{const a=d.createElement('a'),u=root.URL.createObjectURL(f);a.href=u;a.download=f.name;d.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(u),30000);};
    el.onclick=async e=>{
      if(e.target.closest('[data-x]'))return close();
      const b=e.target.closest('[data-save],[data-share]');if(!b||b.disabled)return;
      b.disabled=true;
      try{
        const f=await load();
        if(b.hasAttribute('data-save'))save(f);
        else if(root.navigator.canShare?.({files:[f]}))await root.navigator.share({files:[f]});
        else{save(f);say('Máy này không chia sẻ được tệp, video đã lưu về máy.');}
      }catch(err){
        if(err?.name==='NotAllowedError')say('Video đã tải xong, chạm Chia sẻ lần nữa.');
        else if(err?.name!=='AbortError')say('Không tải được video. Hãy thử lại.');
      }
      b.disabled=false;
    };
    video.onerror=()=>say('Không phát được video. Đóng rồi bấm lấy lại.');
    d.addEventListener('keydown',esckey);d.body.appendChild(el);d.body.style.overflow='hidden';
    return close;
  }

  function mount(o){
    const {host,so,client,plate}=o;if(!host||!so)return;
    if(host._so===so)return;host._so=so;
    const st={v:null,busy:false,getting:'',err:'',note:'',open:false};
    const alive=()=>host._so===so; /* khung được chuyển chỗ khi tab vẽ lại nên vẫn vẽ lúc tạm rời trang */
    const paint=()=>{if(alive())host.innerHTML=html(st);};
    const list=async()=>{
      if(st.busy)return;st.busy=true;st.err='';asked.add(so);paint();
      try{st.v=await send(o,{op:'list'})||st.v;}catch(e){st.err=String(e?.message||'Không lấy được danh sách video.');}
      st.busy=false;paint();
    };
    const openVideo=async bt=>{
      if(st.getting)return;
      let v=st.v?.videos?.find(x=>x.bt===bt);if(!v)return;
      st.getting=bt;st.err='';st.note=ready(v)?'':'Đang lấy video, chờ một chút…';paint();
      try{
        if(!ready(v)){st.v=await send(o,{op:'get',bt})||st.v;v=st.v?.videos?.find(x=>x.bt===bt);if(!v||!ready(v))throw Error('Chưa lấy được video. Hãy thử lại.');}
        const url=await link(client,v.path);
        if(alive()&&host.isConnected)play(url,v,'Video hồ sơ · '+(plate||so));
      }catch(e){st.err=String(e?.message||'Không lấy được video.');}
      st.getting='';st.note='';paint();
    };
    host.onclick=e=>{
      const tg=e.target.closest('[data-vd-toggle]');
      if(tg){st.open=!st.open;tg.setAttribute('aria-expanded',String(st.open));tg.closest('.tp-cd').classList.toggle('is-open',st.open);const b=host.querySelector('[data-vd-body]');if(b)b.hidden=!st.open;return;}
      if(e.target.closest('[data-vd-get]')){st.open=true;return void list();}
      const b=e.target.closest('[data-vd-open]');if(b)return void openVideo(b.dataset.vdOpen);
    };
    paint();
    (async()=>{
      try{st.v=await read(client,so);}catch(e){st.err=e.message;}
      paint();
      if(alive()&&!st.v&&!st.err&&!asked.has(so))await list();
    })();
  }
  return {mount,html,play,ready};
});
