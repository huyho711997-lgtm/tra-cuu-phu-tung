(() => {
  'use strict';
  const $ = (host, key) => host.querySelector('[data-np="'+key+'"]');
  const names = [
    ['Giám định từ xa', [
      ['received','Gara đã gửi hồ sơ','Khi hồ sơ chuyển sang Đã gửi.'],
      ['returned','Hồ sơ được trả lại','Khi hồ sơ chuyển về Chờ gara.']
    ]],
    ['Ảnh và giấy tờ', [
      ['photos','Đã đủ ảnh yêu cầu','Khi mọi hạng mục yêu cầu đã có ảnh.'],
      ['ocr','AI đã đọc giấy tờ','Khi có kết quả đọc giấy tờ mới để đối chiếu.']
    ]]
  ];
  let profile=null, modal=null, sequence=0;
  const configFor = uid => '/caseWebPushWindows/'+encodeURIComponent(uid);
  const isAdmin=()=>window.TascoAppShell?.isAdmin?.()===true;
  const same = (m, uid) => modal===m&&isAdmin()&&m?.bridge?.me?.()?.uid===uid;
  function setUser(next){
    if(next?.id!==profile?.id||next?.role!==profile?.role)close();
    profile=next||null;
  }
  function close(){
    if(!modal)return;
    const m=modal;modal=null;sequence++;
    m.el.close();m.el.remove();
    if(m.focus?.isConnected)m.focus.focus();
  }
  function notice(m,message,fail=false){
    const n=$(m.el,'feedback');n.textContent=message;n.dataset.error=String(fail);
  }
  function lock(m,value){
    m.pending=value;
    $(m.el,'fieldset').disabled=value||!m.loaded;
    $(m.el,'save').disabled=value||!m.loaded;
  }
  async function get(m,path,init={}){
    const url=await m.bridge.url(configFor(m.uid)+path);
    if(!same(m,m.uid))throw Error('Phiên Giám định từ xa đã thay đổi.');
    const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000),...init});
    if(!r.ok)throw Error('Không kết nối được Cài đặt thông báo. Vui lòng thử lại.');
    return r.json();
  }
  async function load(m){
    const own=++sequence;lock(m,true);notice(m,'Đang tải thiết lập…');
    try{
      m.bridge=await window.TascoWeekly?.askBridge?.();
      if(own!==sequence||modal!==m)return;
      m.uid=m.bridge?.me?.()?.uid;
      if(!m.uid)throw Error('Mở Giám định từ xa và đăng nhập trước khi chỉnh thông báo.');
      const [config,raw]=await Promise.all([get(m,'/config'),get(m,'/preferences')]);
      if(!same(m,m.uid))return;
      if(!config?.publicKey)throw Error('Tài khoản Giám định từ xa này chưa có bộ gửi thông báo.');
      const value=TascoNoticePreferences.normalize(raw);
      for(const [key,enabled] of Object.entries(value))m.el.querySelector('[name="'+key+'"]').checked=enabled;
      m.loaded=true;
      const online=Number.isFinite(config.heartbeat)&&Date.now()-config.heartbeat>=-60000&&Date.now()-config.heartbeat<180000;
      const lamp=$(m.el,'status');lamp.textContent=online?'Bộ gửi đang hoạt động':'Bộ gửi chưa trực tuyến';lamp.dataset.online=String(online);
      notice(m,'Áp dụng cho hồ sơ của tài khoản này trên thiết bị đã bật chuông.');
    }catch(e){
      if(modal===m){notice(m,e?.message||'Không tải được thiết lập thông báo.',true);$(m.el,'retry').hidden=false;}
    }finally{if(modal===m)lock(m,false);}
  }
  async function save(m){
    if(!m.loaded||m.pending||!same(m,m.uid))return;
    const data={};
    for(const [,rows] of names)for(const [key] of rows)data[key]=m.el.querySelector('[name="'+key+'"]').checked;
    lock(m,true);notice(m,'Đang lưu…');
    try{
      await get(m,'/preferences',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if(same(m,m.uid))notice(m,'Đã lưu cài đặt thông báo.');
    }catch(e){if(modal===m)notice(m,e?.message||'Không lưu được. Thử lại nhé.',true);}
    finally{if(modal===m)lock(m,false);}
  }
  function open(){
    if(!isAdmin()||modal)return;
    const el=document.createElement('dialog');
    el.className='np-dialog';el.setAttribute('aria-labelledby','npTitle');
    el.innerHTML='<form class="np-sheet">'+
      '<header class="np-head"><div><small>THIẾT LẬP ADMIN</small><h2 id="npTitle">Thông báo</h2></div><button type="button" data-np="close" class="np-close" aria-label="Đóng">×</button></header>'+
      '<div class="np-body"><p class="np-status" data-np="status">Bộ gửi TASCO web</p>'+
      '<fieldset data-np="fieldset" disabled aria-label="Loại thông báo">'+names.map(([group,rows])=>
        '<section class="np-group"><h3>'+group+'</h3>'+rows.map(([key,title,desc])=>
          '<label class="np-row"><span><b>'+title+'</b><small>'+desc+'</small></span><span class="np-switch"><input type="checkbox" role="switch" name="'+key+'" aria-label="'+title+'"><i aria-hidden="true"></i></span></label>'
        ).join('')+'</section>').join('')+'</fieldset>'+
      '<p class="np-feedback" data-np="feedback" role="status"></p></div>'+
      '<footer class="np-foot"><button type="button" data-np="retry" hidden>Thử lại</button><button type="submit" data-np="save" disabled>Lưu thiết lập</button></footer></form>';
    const m={el,focus:document.activeElement,loaded:false,pending:false};modal=m;
    document.body.append(el);el.showModal();$(el,'close').focus();
    $(el,'close').onclick=close;
    $(el,'retry').onclick=()=>{$(el,'retry').hidden=true;load(m);};
    el.addEventListener('cancel',e=>{e.preventDefault();close();});
    el.addEventListener('click',e=>{if(e.target===el)close();});
    el.querySelector('form').onsubmit=e=>{e.preventDefault();save(m);};
    load(m);
  }
  window.TascoNoticeAdmin={setUser,open};
})();
