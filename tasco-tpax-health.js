/* b294: dải cảnh báo máy trung gian trên màn Hồ sơ TPAX, để biết trước khi bấm lệnh.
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
  const html=list=>list.map(x=>x.k==='session'?'<div class="tp-hl-login"><i>'+LOCK+'</i><span><b>'+esc(x.t)+'</b><small>'+esc(x.x)+'</small></span><button type="button" data-tp-login data-since="'+esc(x.since||'')+'">Đăng nhập</button></div>':'<div class="tp-hl-i">'+ICON+'<span><b>'+esc(x.t)+'</b><small>'+esc(x.x)+'</small></span></div>').join('');
  let timer=0,run=0;
  async function refresh(el,client,id){
    try{
      const since=new Date(Date.now()-RECENT).toISOString();
      const [d,r,j,y]=await Promise.all([client.from('tpax_devices').select('id,name,tpax_open,last_seen').order('last_seen',{ascending:false}).limit(20),
        client.from('tpax_relay').select('device_id').eq('k','relay').maybeSingle(),
        client.from('tpax_jobs').select('kind,status,result,created_at').gte('created_at',since).order('created_at',{ascending:false}).limit(60),
        client.from('tpax_sync_status').select('last_ok_at,last_error').eq('key','claims').maybeSingle()]);
      if(id!==run||d.error||r.error||j.error)return;   // không đọc được thì giữ nguyên, không báo nhầm
      const list=check({devices:d.data||[],relay:r.data?.device_id||'',jobs:j.data||[],syncAt:y.data?.last_ok_at||'',syncErr:y.data?.last_error||'',syncOk:y.data?.last_ok_at||''});
      el.innerHTML=html(list);el.hidden=!list.length;
    }catch(_){}
  }
  function stop(){run++;clearInterval(timer);timer=0;}
  function start(el,client){
    stop();if(!el||!client)return;
    el.onclick=ev=>{const b=ev.target.closest?.('[data-tp-login]');if(b)root.TascoTpaxLogin?.open(client,{since:b.dataset.since,onDone:()=>setTimeout(()=>start(el,client),4000)});};
    const id=run,go=()=>{if(!root.document?.hidden)refresh(el,client,id);};
    timer=setInterval(go,EVERY);go();
  }
  const api={check,html,start,stop};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxHealth=api;
})(typeof window!=='undefined'?window:globalThis);
