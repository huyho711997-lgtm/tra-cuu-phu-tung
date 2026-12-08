(() => {
  'use strict';

  const APP_BUILD = /\bTascoCasePush\/1\b/.test(navigator.userAgent);
  const URL = 'https://asia-southeast1-doi-chieu-gara.cloudfunctions.net/tascoCaseDevice';
  const KEY = 'tasco_case_push_v1';
  const plugin = () => window.Capacitor?.Plugins?.PushNotifications;
  const available = () => APP_BUILD && window.Capacitor?.getPlatform?.() === 'ios' && !!plugin()?.register;
  const changed = () => window.dispatchEvent(new Event('tasco:case-push'));
  const reportKey = value => /^[0-9a-f]{32}$/.test(value?.id||'')&&/^[0-9a-f]{64}$/.test(value?.revokeKey||'');
  const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
  let saved={},queue=Promise.resolve(),version=0,busy=false,last=0,routePending=false,wired=false;
  try { const v=JSON.parse(localStorage.getItem(KEY)||'null');if(reportKey(v))saved=v; } catch(_){}
  function persist(next){
    try { localStorage.setItem(KEY,JSON.stringify(next)); } catch(_) { throw new Error('Không lưu được thiết lập trên iPhone.'); }
    saved=next;changed();
  }
  function serialize(fn){const next=queue.then(fn);queue=next.catch(()=>{});return next;}
  const enabled = uid => !!uid&&uid===saved.uid&&!saved.pending;
  function installation(){
    if(!reportKey(saved)){persist({id:hex(16),revokeKey:hex(32),uid:'',pending:false});}
    return {id:saved.id,revokeKey:saved.revokeKey};
  }
  async function endpoint(action,device,token,idToken){
    const res=await fetch(URL,{method:'POST',credentials:'omit',cache:'no-store',
      headers:{'Content-Type':'application/json',...(idToken?{Authorization:'Bearer '+idToken}:{})},
      body:JSON.stringify({action,...device,...(token?{token}:{})}),signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw new Error('Máy chủ thông báo chưa sẵn sàng hoặc phiên đăng nhập đã hết hạn (HTTP '+res.status+').');
  }
  async function flush(){
    if(!saved.pending||!reportKey(saved))return;
    const device={id:saved.id,revokeKey:saved.revokeKey};
    await endpoint('remove',device);
    if(saved.id===device.id&&saved.pending)persist({...saved,pending:false,uid:''});
  }
  async function unregister(){
    try{await plugin()?.unregister?.();}catch(_){}
  }
  function disconnect(){
    version++;routePending=false;
    if(!available()||!reportKey(saved)||(!saved.uid&&!saved.pending&&!busy))return;
    try{persist({...saved,uid:'',pending:true});}catch(_){}
    last=0;
    return serialize(async()=>{await unregister();await flush();}).catch(()=>{});
  }
  function deviceToken(push){
    return new Promise((resolve,reject)=>{
      let settled=false,timer=null;
      const watchers=[];
      const finish=(value,error)=>{
        if(settled)return;settled=true;clearTimeout(timer);
        for(const listener of watchers)Promise.resolve(listener.remove()).catch(()=>{});
        if(error)reject(error);else resolve(value);
      };
      const watch=async(event,fn)=>{const l=await push.addListener(event,fn);if(settled)await l.remove();else watchers.push(l);};
      timer=setTimeout(()=>finish(null,new Error('Chưa lấy được mã thông báo Apple. Kiểm tra kết nối và bản cài.')),12000);
      (async()=>{
        await watch('registration',({value})=>finish(value));
        await watch('registrationError',()=>finish(null,new Error('Bản cài chưa đăng ký được thông báo với Apple.')));
        if(!settled)await push.register();
      })().catch(()=>finish(null,new Error('Không đăng ký được thông báo với Apple.')));
    });
  }
  async function register(uid,ask,expected){
    if(expected!==version)throw new Error('Phiên đăng nhập đã thay đổi.');
    const push=plugin(),device=installation();
    await flush();
    const bridge=await window.TascoWeekly?.askBridge?.();
    if(expected!==version||bridge?.me?.().uid!==uid)throw new Error('Hãy đăng nhập đúng tài khoản giám định trước khi bật thông báo.');
    let p=await push.checkPermissions();
    if(ask&&p.receive!=='granted'&&p.receive!=='denied')p=await push.requestPermissions();
    if(p.receive!=='granted'){
      if(!ask&&enabled(uid)){persist({...saved,pending:true,uid:''});await unregister();await flush();}
      throw new Error('iPhone chưa cho phép thông báo TASCO. Bạn có thể bật trong Cài đặt → Thông báo.');
    }
    const token=await deviceToken(push);
    const idToken=await bridge.token();
    if(expected!==version||bridge.me().uid!==uid)throw new Error('Phiên đăng nhập đã thay đổi.');
    await endpoint('register',device,token,idToken);
    if(expected!==version||bridge.me().uid!==uid){
      // Không giữ liên kết đến tài khoản vừa đăng xuất nếu thay đổi trong lúc gửi.
      persist({...saved,pending:true,uid:''});await flush();throw new Error('Phiên đăng nhập đã thay đổi.');
    }
    try{persist({...saved,uid,pending:false});}
    catch(error){await endpoint('remove',device).catch(()=>{});await unregister();throw error;}
    last=Date.now();
  }
  function toggle(uid){
    if(!available())return Promise.reject(new Error('Cần bản TASCO iOS đã bật hỗ trợ thông báo.'));
    if(busy)return Promise.resolve('');
    busy=true;changed();
    const expected=version;
    return serialize(async()=>{
      if(enabled(uid)||saved.pending){
        version++;persist({...saved,uid:'',pending:true});last=0;await unregister();await flush();
        return 'Đã tắt thông báo hồ sơ trên iPhone này.';
      }
      await register(uid,true,expected);
      return 'Đã bật thông báo hồ sơ trên iPhone này.';
    }).finally(()=>{busy=false;changed();});
  }
  function resume(){
    if(!available()||document.hidden||busy)return;
    if(saved.pending){serialize(flush).catch(()=>{});return;}
    if(!saved.uid||Date.now()-last<86400000)return;
    const uid=saved.uid,expected=version;
    busy=true;changed();
    serialize(()=>register(uid,false,expected)).catch(()=>{}).finally(()=>{busy=false;changed();});
  }
  function openRoute(){
    if(!routePending||document.hidden||document.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending'))return;
    const shell=window.TascoAppShell;
    if(!shell||shell.page==='login'||typeof window.updateView!=='function')return;
    routePending=false;window.updateView('remote');
  }
  function wire(){
    if(wired||!available())return;wired=true;
    Promise.resolve(plugin().addListener('pushNotificationActionPerformed',({actionId,notification})=>{
      if(actionId==='tap'&&notification?.data?.route==='remote'&&saved.uid){routePending=true;openRoute();}
    })).catch(()=>{});
    new MutationObserver(openRoute).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',()=>{openRoute();resume();});
    window.addEventListener('online',resume);
    window.addEventListener('tasco:case-push-session',()=>{openRoute();resume();});
  }
  function checkOwner(uid){
    if(saved.uid&&uid&&saved.uid!==uid)disconnect();
  }
  window.TascoCasePush={available,enabled,busy:()=>busy,toggle,disconnect,checkOwner};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire,{once:true});else wire();
})();
