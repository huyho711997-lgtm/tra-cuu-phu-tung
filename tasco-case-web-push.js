(() => {
  'use strict';
  const API = 'https://asia-southeast1-doi-chieu-gara.cloudfunctions.net/tascoCaseWebDevice';
  const STATE = 'tasco_case_web_push_v1';
  const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  const installed = () => navigator.standalone===true || matchMedia('(display-mode: standalone)').matches;
  const available = () => !window.TASCO_NATIVE && !window.Capacitor?.isNativePlatform?.() && isSecureContext && !!navigator.serviceWorker;
  const publicKey = () => window.TASCO_CASE_WEB_PUSH_PUBLIC_KEY || '';
  const live = () => /^B[A-Za-z0-9_-]{86}$/.test(publicKey());
  let state={}, version=0, busy=false, queue=Promise.resolve(), readyReg;
  try { state=JSON.parse(localStorage.getItem(STATE)||'{}')||{}; } catch (_) {}
  const changed = () => window.dispatchEvent(new Event('tasco:case-web-push'));
  function save(value){localStorage.setItem(STATE,JSON.stringify(value));state=value;changed();}
  const enabled = uid => !!uid && state.uid===uid && !state.remove && window.Notification?.permission==='granted';
  const label = uid => !live()?'Thử thông báo':(enabled(uid)?'Tắt':'Bật')+' thông báo hồ sơ';
  const keyBytes = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
  const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
  const serialize = task => {const next=queue.then(task);queue=next.catch(()=>{});return next;};
  const timeout = (value,ms,msg) => new Promise((resolve,reject)=>{
    const t=setTimeout(()=>reject(new Error(msg)),ms);
    Promise.resolve(value).then(resolve,reject).finally(()=>clearTimeout(t));
  });
  const registration = () => timeout(navigator.serviceWorker.ready,5000,'Chưa khởi động xong TASCO web. Mở lại và thử lại.');
  async function request(action,device,subscription,idToken){
    const res=await fetch(API,{
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
      headers:{'Content-Type':'application/json',...(idToken?{Authorization:'Bearer '+idToken}:{})},
      body:JSON.stringify({action,id:device.id,revokeKey:device.revokeKey,...(subscription?{subscription}: {})}),
      signal:AbortSignal.timeout(10000)
    });
    if(!res.ok)throw new Error(res.status===403?'Tài khoản này chưa được tham gia thử nghiệm.':'Chưa kết nối được bộ gửi thông báo. Vui lòng thử lại.');
  }
  async function flush(){
    if(!state.remove || !state.id)return;
    const old=state;
    try {
      const sub=await (await registration()).pushManager.getSubscription();
      if(sub)await sub.unsubscribe();
    } finally {
      await request('remove',old);
      if(state===old)save({});
    }
  }
  function disconnect(){
    version++;
    if(!state.id)return Promise.resolve();
    try{save({...state,uid:'',remove:true});}catch(_){state={...state,uid:'',remove:true};}
    return serialize(flush).catch(()=>{});
  }
  function checkOwner(uid){if(state.uid&&state.uid!==uid)disconnect();}
  function demo(reg){
    if(!reg.active)throw new Error('Chưa khởi động xong. Vui lòng thử lại.');
    reg.active.postMessage({type:'TASCO_CASE_PUSH_DEMO'});
    return 'Thông báo thử sau 5 giây. Về Màn hình chính hoặc khóa máy để xem.';
  }
  async function register(uid,bridge,pending,seq){
    let sub;
    try{sub=await pending;}catch(_){throw new Error('Không đăng ký được. Kiểm tra Cài đặt → Thông báo → TASCO DLK.');}
    const device={id:state.id||random(16),revokeKey:state.revokeKey||random(32),uid:'',remove:true};
    try {
      if(seq!==version || bridge?.me?.()?.uid!==uid)throw new Error('Hãy đăng nhập lại trước khi bật thông báo.');
      const token=await bridge.token();
      if(seq!==version || bridge.me().uid!==uid)throw new Error('Phiên đăng nhập đã thay đổi.');
      save(device);
      await request('register',device,sub.toJSON(),token);
      if(seq!==version||bridge.me().uid!==uid)throw new Error('Phiên đăng nhập đã thay đổi.');
      save({...device,uid,remove:false});
      return 'Đã bật thông báo hồ sơ trên thiết bị này.';
    } catch(error) {
      await Promise.allSettled([sub.unsubscribe(), request('remove',device)]);
      throw error;
    }
  }
  function toggle(uid,bridge){
    if(!available())return Promise.reject(new Error('Dùng TASCO web từ Safari.'));
    if(IS_IOS&&!installed())return Promise.reject(new Error('Trong Safari, bấm Chia sẻ → Thêm vào MH chính, rồi mở biểu tượng TASCO DLK mới.'));
    if(!('Notification' in window)||!('PushManager' in window))return Promise.reject(new Error('Tính năng cần iOS 16.4 trở lên hoặc trình duyệt có hỗ trợ thông báo.'));
    if(busy)return Promise.resolve('');
    if(enabled(uid)||state.remove)return disconnect().then(()=>state.remove?'Đã yêu cầu tắt; sẽ thử lại khi có mạng.':'Đã tắt thông báo hồ sơ trên thiết bị này.');
    const seq=version;
    let job;
    if(live()){
      if(!readyReg||!uid||bridge?.me?.()?.uid!==uid)return Promise.reject(new Error('Chưa sẵn sàng. Mở lại mục Giám định từ xa rồi thử lại.'));
      // PushManager.subscribe must run in the user gesture, before awaiting token or network.
      const pending=readyReg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(publicKey())});
      pending.catch(()=>{});
      job=()=>register(uid,bridge,pending,seq);
    }else{
      const ask=Notification.permission==='default'?Notification.requestPermission():Promise.resolve(Notification.permission);
      job=async()=>{
        if(await ask!=='granted')throw new Error('Chưa được phép thông báo. Kiểm tra Cài đặt → Thông báo → TASCO DLK.');
        return demo(await registration());
      };
    }
    busy=true;changed();
    return serialize(job).finally(()=>{busy=false;changed();});
  }
  function resume(){
    if(!available()||busy||document.hidden)return;
    if(state.remove)serialize(flush).catch(()=>{});
    else if(state.uid && 'Notification' in window && Notification.permission!=='granted')disconnect();
  }
  function openRoute(){
    const url=new URL(location.href);
    if(url.searchParams.get('case-notice')!=='1'||document.hidden||document.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending'))return;
    if(!window.TascoAppShell?.page||window.TascoAppShell.page==='login'||typeof window.updateView!=='function')return;
    url.searchParams.delete('case-notice');history.replaceState(history.state,'',url);
    window.updateView('remote');
  }
  if(available()){
    navigator.serviceWorker.ready.then(reg=>{readyReg=reg;});
    new MutationObserver(openRoute).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    window.addEventListener('online',resume);document.addEventListener('visibilitychange',()=>{openRoute();resume();});
    document.addEventListener('DOMContentLoaded',()=>{openRoute();resume();},{once:true});
    window.addEventListener('tasco:case-web-push-session',openRoute);
    navigator.serviceWorker.addEventListener('message',e=>{
      if(e.data?.type!=='TASCO_OPEN_CASE_NOTICES')return;
      const url=new URL(location.href);url.searchParams.set('case-notice','1');history.replaceState(history.state,'',url);openRoute();
    });
  }
  window.TascoCaseWebPush={available,enabled,label,busy:()=>busy,toggle,disconnect,checkOwner};
})();
