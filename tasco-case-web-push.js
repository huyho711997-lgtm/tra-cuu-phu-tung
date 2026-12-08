(() => {
  'use strict';
  const API = 'https://asia-southeast1-doi-chieu-gara.cloudfunctions.net/tascoCaseWebDevice';
  const DB = 'https://doi-chieu-gara-default-rtdb.asia-southeast1.firebasedatabase.app';
  const STATE = 'tasco_case_web_push_v1';
  const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  const installed = () => navigator.standalone===true || matchMedia('(display-mode: standalone)').matches;
  const available = () => !window.TASCO_NATIVE && !window.Capacitor?.isNativePlatform?.() && isSecureContext && !!navigator.serviceWorker;
  const validKey = s => typeof s==='string' && /^B[A-Za-z0-9_-]{86}$/.test(s);
  const safeUid = s => typeof s==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(s);
  const cloudKey = () => window.TASCO_CASE_WEB_PUSH_PUBLIC_KEY || '';
  let state={}, version=0, busy=false, queue=Promise.resolve(), readyReg, windows={}, discovery={}, cachedToken={};
  try { state=JSON.parse(localStorage.getItem(STATE)||'{}')||{}; } catch (_) {}
  const changed = () => window.dispatchEvent(new Event('tasco:case-web-push'));
  function save(value){localStorage.setItem(STATE,JSON.stringify(value));state=value;changed();}
  const enabled = uid => !!uid && state.uid===uid && !state.remove && window.Notification?.permission==='granted';
  const label = uid => {
    if(!validKey(cloudKey())&&safeUid(uid))void discover(uid);
    return enabled(uid)||state.remove?'Tắt thông báo hồ sơ':
      (validKey(cloudKey())||windows.uid===uid&&validKey(windows.publicKey))?'Bật thông báo hồ sơ':'Thử thông báo';
  };
  const keyBytes = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
  const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
  const serialize = task => {const next=queue.then(task);queue=next.catch(()=>{});return next;};
  const timeout = (value,ms,msg) => new Promise((resolve,reject)=>{
    const t=setTimeout(()=>reject(new Error(msg)),ms);
    Promise.resolve(value).then(resolve,reject).finally(()=>clearTimeout(t));
  });
  const registration = () => timeout(navigator.serviceWorker.ready,5000,'Chưa khởi động xong TASCO web. Mở lại và thử lại.');
  async function windowsDb(uid,path,token,init={}){
    if(!safeUid(uid)||typeof token!=='string'||!token)throw Error('Hãy đăng nhập lại Giám định từ xa.');
    const url=DB+'/caseWebPushWindows/'+uid+'/'+path+'.json?auth='+encodeURIComponent(token);
    const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000),...init});
    if(!r.ok)throw Error('Máy gửi Windows chưa sẵn sàng hoặc chưa được cấp quyền.');
    return r;
  }
  async function discover(uid){
    if(!available()||!safeUid(uid)||!window.TascoWeekly?.askBridge || discovery.uid===uid&&Date.now()-discovery.at<15000)return;
    const current={uid,at:Date.now()},seq=version;
    discovery=current;
    try{
      const bridge=await window.TascoWeekly.askBridge();
      if(seq!==version||bridge?.me?.()?.uid!==uid)return;
      const token=await bridge.token();
      const config=await (await windowsDb(uid,'config',token)).json();
      if(seq!==version||discovery!==current||bridge.me().uid!==uid)return;
      windows=config&&validKey(config.publicKey)&&Number.isFinite(config.heartbeat)?
        {uid,publicKey:config.publicKey,heartbeat:config.heartbeat}:{};
      changed();
    }catch(_){}
  }
  async function request(action,device,subscription,idToken){
    if(device.windowsUid){
      const uid=device.windowsUid;
      if(!idToken&&cachedToken.uid===uid)idToken=cachedToken.value;
      if(!idToken&&action==='remove')return false;
      if(!/^[a-f0-9]{32}$/.test(device.id))throw Error('Mã thiết bị không hợp lệ.');
      try{await windowsDb(uid,'devices/'+device.id,idToken,{
        method:action==='register'?'PUT':'DELETE',
        ...(action==='register'?{headers:{'Content-Type':'application/json'},body:JSON.stringify({
          endpoint:subscription.endpoint,keys:subscription.keys,at:{'.sv':'timestamp'}
        })}:{})
      });return true;}catch(e){if(action!=='remove')throw e;return false;}
    }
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
    let localOff=false;
    try {
      const sub=await (await registration()).pushManager.getSubscription();
      localOff=!sub||await sub.unsubscribe();
    } finally {
      const removed=await request('remove',old);
      if(!old.windowsUid||localOff||removed){if(state===old)save({});}
      else throw Error('Chưa tắt được. Sẽ thử lại khi có mạng.');
    }
  }
  function disconnect(){
    version++;windows={};discovery={};
    if(!state.id)return Promise.resolve();
    try{save({...state,uid:'',remove:true});}catch(_){state={...state,uid:'',remove:true};}
    return serialize(flush).catch(()=>{});
  }
  function checkOwner(uid){
    if(state.uid&&state.uid!==uid)disconnect();
    else if(windows.uid&&windows.uid!==uid){windows={};discovery={};}
  }
  function demo(reg){
    if(!reg.active)throw new Error('Chưa khởi động xong. Vui lòng thử lại.');
    reg.active.postMessage({type:'TASCO_CASE_PUSH_DEMO'});
    return 'Thông báo thử sau 5 giây. Về Màn hình chính hoặc khóa máy để xem.';
  }
  async function register(uid,bridge,pending,seq,useWindows){
    let sub;
    try{sub=await pending;}catch(_){throw new Error('Không đăng ký được. Kiểm tra Cài đặt → Thông báo → TASCO DLK.');}
    const device={id:state.id||random(16),revokeKey:state.revokeKey||random(32),uid:'',remove:true,...(useWindows?{windowsUid:uid}:{})};
    try {
      const sameAccount = session => seq===version && bridge?.me?.()?.uid===uid && session?.me?.()?.uid===uid;
      if(!sameAccount(bridge))throw new Error('Hãy đăng nhập lại trước khi bật thông báo.');
      // Giám định từ xa dùng sceneApi (me/url only); use the existing Firebase session bridge for its token.
      const session=typeof bridge.token==='function'?bridge:await window.TascoWeekly?.askBridge?.();
      if(!sameAccount(session)||typeof session?.token!=='function')throw new Error('Hãy đăng nhập lại Giám định từ xa trước khi bật thông báo.');
      const token=await session.token();
      if(!sameAccount(session))throw new Error('Phiên đăng nhập đã thay đổi.');
      if(useWindows)cachedToken={uid,value:token};
      save(device);
      await request('register',device,sub.toJSON(),token);
      if(!sameAccount(session))throw new Error('Phiên đăng nhập đã thay đổi.');
      save({...device,uid,remove:false});
      return 'Đã bật thông báo hồ sơ trên thiết bị này.';
    } catch(error) {
      const [local,remote]=await Promise.allSettled([sub.unsubscribe(),request('remove',device)]);
      if(state.id===device.id&&state.remove&&(!useWindows||local.value===true||remote.value===true))save({});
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
    const useWindows=!validKey(cloudKey())&&windows.uid===uid&&validKey(windows.publicKey);
    const key=useWindows?windows.publicKey:cloudKey();
    if(useWindows&&Date.now()-windows.heartbeat>180000){
      void discover(uid);
      return Promise.reject(new Error('Máy gửi Windows chưa online. Kiểm tra máy rồi thử lại.'));
    }
    if(validKey(key)){
      if(!readyReg||!uid||bridge?.me?.()?.uid!==uid)return Promise.reject(new Error('Chưa sẵn sàng. Mở lại mục Giám định từ xa rồi thử lại.'));
      // PushManager.subscribe must run in the user gesture, before awaiting token or network.
      const pending=readyReg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(key)});
      pending.catch(()=>{});
      job=()=>register(uid,bridge,pending,seq,useWindows);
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
    if(windows.uid)void discover(windows.uid);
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
