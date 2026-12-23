/* Lưu PHIÊN do SDK cấp, không lưu mật khẩu. Native: dự phòng trong DATA riêng của app.
 * Giữ nguyên storage key cũ để cập nhật app không bắt đăng nhập lại. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoSessionStorage=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const stores=new Set();
  const safe=(fn,fallback=null)=>{try{return fn();}catch(_){return fallback;}};
  const get=(s,k)=>safe(()=>s?.getItem(k))??null;
  const set=(s,k,v)=>safe(()=>s?.setItem(k,v));
  const del=(s,k)=>safe(()=>s?.removeItem(k));
  const decode=raw=>safe(()=>JSON.parse(raw));
  const identity=raw=>{const x=decode(raw),s=x?.currentSession||x;return s?.user?.id||s?.uid||'';};
  const expiry=raw=>{const x=decode(raw),s=x?.currentSession||x;return Number(s?.expires_at)||0;};
  function create({local,session,filesystem=()=>null,rememberKey='',now=Date.now,timeout=6500}={}){
    let queue=Promise.resolve(),modeOverride=null;
    const mem=new Map(),inflight=new Map(),sessionMem=new Map();
    const metaKey=k=>'tasco-auth-meta:'+k;
    const path=k=>'tasco-auth/'+String(k).replace(/[^\w.-]/g,'_')+'.json';
    const mode=()=>modeOverride??(rememberKey?get(local,rememberKey)!=='0':true);
    const meta=k=>decode(get(local,metaKey(k)))||{};
    const localRecord=k=>{const m=meta(k);if(m.deleted)return {at:Number(m.at)||0,value:null,deleted:true};const v=get(local,k);return v===null?null:{at:Number(m.at)||0,value:v};};
    const writeLocal=(k,value,at)=>{
      if(value===null){set(local,metaKey(k),JSON.stringify({at,deleted:true}));del(local,k);}
      else{set(local,k,value);set(local,metaKey(k),JSON.stringify({at,deleted:false}));}
    };
    const nextAt=k=>Math.max(now(),(Number(meta(k).at)||0)+1,(mem.get(k)?.at||0)+1);
    function persist(k,r){
      const fs=filesystem();if(!fs)return Promise.resolve();
      queue=queue.then(async()=>{
        try{await fs.writeFile({path:path(k),data:JSON.stringify({format:2,at:r.at,value:r.value}),directory:'DATA',encoding:'utf8',recursive:true});}
        catch(_){if(r.value===null)try{await fs.deleteFile({path:path(k),directory:'DATA'});}catch(_){}}
      });
      return queue;
    }
    async function readFile(k,wait){
      const fs=filesystem();if(!fs)return {record:null,uncertain:false};
      let id;try{
        const res=await Promise.race([Promise.resolve().then(()=>fs.readFile({path:path(k),directory:'DATA',encoding:'utf8'})).then(r=>({raw:typeof r?.data==='string'?r.data:null})).catch(e=>({raw:null,uncertain:!/(not.?found|does not exist|no such file|file_not_found)/i.test(String(e?.code||'')+' '+String(e?.message||e||''))})),new Promise(resolve=>{id=setTimeout(()=>resolve({uncertain:true}),wait);})]);
        if(res.uncertain)return {record:null,uncertain:true};
        if(!res.raw)return {record:null,uncertain:false};
        const obj=decode(res.raw);
        if(obj?.format===2&&Number.isFinite(obj.at)&&(obj.value===null||typeof obj.value==='string'))return {record:{at:obj.at,value:obj.value,deleted:obj.value===null},uncertain:false};
        // Migrating the old raw session file. Never prefer a different account based on token expiry.
        return {record:{at:0,value:res.raw},uncertain:false};
      }finally{clearTimeout(id);}
    }
    function select(localValue,file){
      if(localValue?.deleted)return localValue; // explicit logout is authoritative, even if old file deletion failed
      if(!localValue)return file;
      if(!file)return localValue;
      if(file.at>localValue.at&&file.at>0&&(localValue.at>0||file.value===null||identity(localValue.value)===identity(file.value)))return file;
      if(!file.at&&!localValue.at&&identity(localValue.value)&&identity(localValue.value)===identity(file.value)&&expiry(file.value)>expiry(localValue.value))return file;
      return localValue;
    }
    async function getItem(k){
      if(!mode())return get(session,k)??sessionMem.get(k)??null;
      const fs=filesystem(),lr=localRecord(k);
      if(!fs)return get(local,k); // shared browser tabs: no stale in-memory session or native tombstone
      if(lr?.deleted)return null;
      if(mem.has(k))return mem.get(k).value;
      if(!inflight.has(k)){
        const job=(async()=>{
          const result=await readFile(k,lr?.value?Math.min(timeout,2500):timeout);
          if(!mode())return get(session,k)??sessionMem.get(k)??null;
          if(mem.has(k))return mem.get(k).value; // a login, renewal or logout completed during read
          const current=localRecord(k),chosen=select(current,result.record);
          if(!chosen)return null; // a later getItem can retry after a native read timeout
          const record={...chosen,at:chosen.at||nextAt(k)};
          mem.set(k,record);writeLocal(k,record.value,record.at);
          if(!result.uncertain&&(!result.record||record.value!==result.record.value||record.at!==result.record.at))await persist(k,record);
          return record.value;
        })().finally(()=>inflight.delete(k));
        inflight.set(k,job);
      }
      return inflight.get(k);
    }
    function setItem(k,value){
      value=String(value);const at=nextAt(k);
      if(!mode()){
        sessionMem.set(k,value);set(session,k,value);
        const gone={at,value:null,deleted:true};mem.set(k,gone);writeLocal(k,null,at);
        return persist(k,gone);
      }
      sessionMem.delete(k);del(session,k);
      const r={at,value};mem.set(k,r);writeLocal(k,value,at);return persist(k,r);
    }
    function removeItem(k){
      const r={at:nextAt(k),value:null,deleted:true};sessionMem.delete(k);del(session,k);mem.set(k,r);writeLocal(k,null,r.at);return persist(k,r);
    }
    function setRemember(value){if(!rememberKey)return;set(local,rememberKey,value?'1':'0');modeOverride=get(local,rememberKey)===(value?'1':'0')?null:!!value;}
    const api={getItem,setItem,removeItem,setRemember,remember:mode,flush:()=>queue};
    stores.add(api);return api;
  }
  function browser(rememberKey=''){
    const root=window;
    return create({local:safe(()=>root.localStorage),session:safe(()=>root.sessionStorage),rememberKey,filesystem:()=>safe(()=>root.Capacitor?.isNativePlatform?.()&&root.Capacitor?.isPluginAvailable?.('Filesystem')?root.Capacitor.Plugins.Filesystem:null)});
  }
  // Firebase documents these refresh-token errors as invalid/revoked; HTTP 429/5xx and gateway/network failures are retryable.
  function firebaseRefreshInvalid(status,payload){
    if(status!==400&&status!==401&&status!==403)return false;
    const code=String(payload?.error?.message||'').split(/[:\s]/)[0];
    return ['TOKEN_EXPIRED','INVALID_REFRESH_TOKEN','USER_DISABLED','USER_NOT_FOUND','INVALID_GRANT'].includes(code);
  }
  return {create,browser,firebaseRefreshInvalid,flushAll:()=>Promise.all([...stores].map(s=>s.flush()))};
});
