/* b294 (b392 gom vào nút trên thanh đầu): cảnh báo máy trung gian trên màn Hồ sơ TPAX, để biết trước khi bấm lệnh.
   Chỉ ĐỌC tpax_devices / tpax_relay / tpax_jobs; không gửi lệnh nào, không đụng phần gia hạn phiên.
   Hết phiên và lỗi ERP chỉ nhận ra từ lệnh gần nhất: lệnh sau chạy được thì cảnh báo tự tắt. */
(function(root){'use strict';
  const STALE=10*60e3,RECENT=6*3600e3,EVERY=60e3;
  /* Lệnh chạy được chứng tỏ phiên TPAX còn sống (erp_photos chỉ dùng ERP nên không tính) */
  const TPAX_KIND=/^(dg_|pasc_|case_back|contract_pdf|claim_log|photos_list)/;
  const SESSION=/Phiên đăng nhập TPAX[^.]*hết|phiên đăng nhập[^.]*có thể đã hết hạn|phiên TPAX[^.]*đã hết|\(mã 42[78]\)/i;
  const ERP=/Không kết nối được ERP/i;
  const DEAD=/HTTP (401|427|428)|phiên TPAX hết hạn/i;
  const text=v=>typeof v==='string'?v:JSON.stringify(v||'');
  const hm=t=>new Date(t).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});
  /* jobs: mới nhất đứng đầu. Trả về danh sách vấn đề, rỗng là ổn. */
  function check({devices=[],relay='',jobs=[],syncAt='',syncErr='',syncOk=''},now=Date.now()){
    const out=[],add=(k,t,x)=>out.push({k,t,x});
    const fresh=d=>now-new Date(d.last_seen)<STALE;
    const dev=relay?devices.find(d=>d.id===relay):devices.find(d=>fresh(d)&&d.tpax_open)||devices.find(fresh)||devices[0];
    if(!dev||!fresh(dev)){add('off','Máy trung gian mất kết nối',dev?'Thấy lần cuối '+hm(dev.last_seen)+'. Kiểm tra máy còn bật, có mạng và trình duyệt đang mở.':'Chưa thấy máy trung gian báo lên.');return out;}
    if(!dev.tpax_open)add('tab','Máy trung gian chưa mở TPAX','Mở tab claim.tpax.vn trên máy đó rồi đăng nhập.');
    const recent=jobs.filter(j=>now-new Date(j.created_at)<RECENT&&(j.status==='done'||j.status==='error'||j.status==='conflict'));
    const last=(kind,hit)=>recent.find(j=>kind.test(j.kind)&&(j.status==='done'||hit.test(text(j.result))));
    const s=last(TPAX_KIND,SESSION);
    /* Đồng bộ TPAX tự động chạy được sau lúc lỗi cũng chứng tỏ đã đăng nhập lại */
    if(s&&s.status!=='done'&&!(syncAt&&new Date(syncAt)>new Date(s.created_at)))add('session','Hết phiên đăng nhập TPAX','Lỗi lúc '+hm(s.created_at)+'. Đăng nhập lại claim.tpax.vn trên máy trung gian.');
    /* b336: đồng bộ tự động đang báo phiên hết thì hiện ngay, không chờ một lệnh bị lỗi; kèm nút đăng nhập từ app */
    if(DEAD.test(syncErr)){const i=out.findIndex(x=>x.k==='session');if(i>=0)out.splice(i,1);add('session','Phiên TPAX đã hết',(syncOk?'Từ '+hm(syncOk)+' · ':'')+'đồng bộ đang dừng');out.at(-1).since=syncOk;}
    const e=last(/^erp_photos$/,ERP);
    if(e&&e.status!=='done')add('erp','Máy trung gian không vào được ERP','Lỗi lúc '+hm(e.created_at)+'. Ảnh cấp đơn chưa lấy được.');
    return out;
  }
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4M12 17.2v.1"/></svg>';
  const LOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M4 4l16 12"/></svg>';
  const TAB='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M7 6.5h.1M10 6.5h.1"/></svg>';
  const ERPI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z"/><path d="M4 7v5c0 1.7 3.6 3 8 3M20 7v3"/><path d="M4 12v5c0 1.7 3.6 3 8 3"/><path d="m16 15 5 5M21 15l-5 5"/></svg>';
  /* b392: cảnh báo không còn là dải chiếm chỗ dưới thẻ đầu; gom vào nút tam giác trên thanh đầu (cạnh nút Cài đặt),
     bấm mở bảng xem đủ nội dung, giờ lỗi và nút Đăng nhập như dải cũ. Mất kết nối / hết phiên là mức đỏ, còn lại mức vàng. */
  const BAD=/^(off|session)$/;
  const tone=list=>list.some(x=>BAD.test(x.k))?'bad':'warn';
  const row=x=>{
    const bad=BAD.test(x.k),ic=x.k==='session'?LOCK:x.k==='off'?OFF:x.k==='tab'?TAB:x.k==='erp'?ERPI:ICON;
    return '<div class="tp-hb-row'+(bad?' is-bad':'')+'"><i>'+ic+'</i><span><b>'+esc(x.t)+'</b><small>'+esc(x.x)+'</small></span>'+
      (x.k==='session'?'<button type="button" data-tp-login data-since="'+esc(x.since||'')+'">Đăng nhập</button>':'')+'</div>';
  };
  const html=(list,at)=>!list.length?'':'<div class="tp-hb-h"><small class="tp-head-caption">Máy trung gian</small><em class="is-'+tone(list)+'">'+list.length+' cảnh báo</em></div>'+
    list.map(row).join('')+'<p class="tp-hb-f">'+(at?'Kiểm tra lúc '+esc(hm(at))+'. ':'')+'Tự kiểm tra lại mỗi phút, lỗi hết thì nút cảnh báo tự ẩn.</p>';
  const label=list=>list.length?'Cảnh báo máy trung gian: '+list.length+' lỗi':'Máy trung gian ổn';
  let timer=0,run=0,box=null,menu=null,last=[],lastAt=0,cli=null;
  const btnOf=()=>box?.querySelector('[data-tp-health-btn]');
  function setOpen(on){
    if(!menu||!box)return;
    on=!!on&&last.length>0;
    if(on){
      menu.innerHTML=html(last,lastAt);
      /* bảng nằm ngoài header như menu Cài đặt; canh theo nút cảnh báo */
      const b=btnOf()?.getBoundingClientRect?.(),p=menu.parentElement?.getBoundingClientRect?.();
      if(b&&p)menu.style.top=Math.round(b.bottom-p.top+8)+'px';
    }
    menu.hidden=!on;btnOf()?.setAttribute('aria-expanded',String(on));
  }
  function paint(){
    if(!box)return;
    const b=btnOf();box.hidden=!last.length;
    if(b){b.dataset.tone=tone(last);b.setAttribute('aria-label',label(last));const n=b.querySelector('[data-tp-health-n]');if(n)n.textContent=last.length>9?'9+':String(last.length);}
    if(!last.length)setOpen(false);else if(menu&&!menu.hidden)menu.innerHTML=html(last,lastAt);
  }
  async function refresh(client,id){
    try{
      const since=new Date(Date.now()-RECENT).toISOString();
      const [d,r,j,y]=await Promise.all([client.from('tpax_devices').select('id,name,tpax_open,last_seen').order('last_seen',{ascending:false}).limit(20),
        client.from('tpax_relay').select('device_id').eq('k','relay').maybeSingle(),
        client.from('tpax_jobs').select('kind,status,result,created_at').gte('created_at',since).order('created_at',{ascending:false}).limit(60),
        client.from('tpax_sync_status').select('last_ok_at,last_error').eq('key','claims').maybeSingle()]);
      if(id!==run||d.error||r.error||j.error)return;   // không đọc được thì giữ nguyên, không báo nhầm
      last=check({devices:d.data||[],relay:r.data?.device_id||'',jobs:j.data||[],syncAt:y.data?.last_ok_at||'',syncErr:y.data?.last_error||'',syncOk:y.data?.last_ok_at||''});
      lastAt=Date.now();paint();
    }catch(_){}
  }
  function onBtn(){setOpen(menu?.hidden);}   // không chặn nổi bọt: trang tự đóng menu Cài đặt nếu đang mở
  function onMenu(ev){
    const b=ev.target.closest?.('[data-tp-login]');if(!b)return;
    const c=cli,el=box;setOpen(false);
    root.TascoTpaxLogin?.open(c,{since:b.dataset.since,onDone:()=>setTimeout(()=>start(el,c),4000)});
  }
  /* bấm ra ngoài hoặc Esc thì đóng bảng */
  function onDoc(ev){if(menu&&!menu.hidden&&!menu.contains(ev.target)&&!box?.contains(ev.target))setOpen(false);}
  function onKey(ev){if(ev.key==='Escape'&&menu&&!menu.hidden){setOpen(false);btnOf()?.focus?.();}}
  function stop(){
    run++;clearInterval(timer);timer=0;setOpen(false);
    btnOf()?.removeEventListener('click',onBtn);menu?.removeEventListener('click',onMenu);
    root.document?.removeEventListener('click',onDoc,true);root.document?.removeEventListener('keydown',onKey);
    box=menu=cli=null;
  }
  /* el: khung nút trên thanh đầu [data-tp-health]; bảng chi tiết là [data-tp-health-menu] cùng trang */
  function start(el,client){
    stop();if(!el||!client)return;
    box=el;cli=client;menu=el.closest?.('#tpaxPage')?.querySelector('[data-tp-health-menu]')||null;
    paint();
    btnOf()?.addEventListener('click',onBtn);menu?.addEventListener('click',onMenu);
    root.document?.addEventListener('click',onDoc,true);root.document?.addEventListener('keydown',onKey);
    const id=run,go=()=>{if(!root.document?.hidden)refresh(client,id);};
    timer=setInterval(go,EVERY);go();
  }
  const api={check,html,tone,label,start,stop};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxHealth=api;
})(typeof window!=='undefined'?window:globalThis);
