/* Read-only system document PDF relay. Private key and plaintext exist only in this app session. */
(function(root){
  const KIND='contract_pdf',TTL=10*60000,MAX=6*1024*1024;
  const bytes=s=>{if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);const raw=atob(s),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;};
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const TYPES={gcn:'Giấy chứng nhận bảo hiểm',tb:'Thông báo tai nạn',bb:'Biên bản giám định'};
  const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim();
  function matches(kind,name){
    const n=norm(name);
    return kind==='tb'?/\bthong bao tai nan\b/.test(n):kind==='bb'?/\bbien ban giam dinh\b/.test(n)&&!/\bhien truong\b/.test(n):kind==='gcn'?/\bgiay chung nhan\b|\bgcn\b/.test(n):false;
  }
  // TPAX's own "Đã bổ sung" status (D), not a fabricated photo count or a judgment of validity.
  function supplemented(rec,kind){
    return ['tb','bb'].includes(kind)&&Array.isArray(rec?.detail?.ho_so_giay_to)&&rec.detail.ho_so_giay_to.some(x=>matches(kind,x.ten)&&x.trang_thai==='D'&&x.trang_thai_xoa==='K'&&String(x.chon)==='1');
  }
  async function create(client,so,type='gcn'){
    if(!Object.prototype.hasOwnProperty.call(TYPES,type))throw Error('Loại PDF không hợp lệ.');
    const keys=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt']);
    const publicKey=await crypto.subtle.exportKey('jwk',keys.publicKey);
    const r=await client.from('tpax_jobs').insert({kind:KIND,so_hs:so,changes:{publicKey,documentType:type}}).select('id').single();
    if(r.error)throw Error(/check constraint|kind_check|23514/i.test(r.error.message||r.error.code||'')?'Máy trung gian chưa được bật tính năng PDF TPAX.':r.error.message||'Không gửi được yêu cầu đọc PDF.');
    return {id:r.data.id,so,type,key:keys.privateKey,at:Date.now()};
  }
  async function decrypt(req,envelope){
    if(!envelope||envelope.version!==1||!Array.isArray(envelope.docs)||!envelope.docs.length||envelope.docs.length>6)throw Error('TPAX chưa trả bản PDF gốc hợp lệ.');
    const type=req.type||'gcn';
    if(type!=='gcn'&&envelope.documentType!==type)throw Error('Máy trung gian chưa hỗ trợ đúng loại tài liệu PDF.');
    if(envelope.documentType&&envelope.documentType!==type)throw Error('Sai loại tài liệu PDF.');
    const keyData=await crypto.subtle.decrypt({name:'RSA-OAEP'},req.key,bytes(envelope.wrapped));
    const key=await crypto.subtle.importKey('raw',keyData,{name:'AES-GCM'},false,['decrypt']);
    let total=0;const out=[];
    for(const [i,d] of envelope.docs.entries()){
      if(typeof d.data!=='string'||d.data.length>8*1024*1024||typeof d.name!=='string')throw Error('Thông tin PDF không hợp lệ.');
      if(type!=='gcn'&&!matches(type,d.name))throw Error('Không đúng loại tài liệu đã yêu cầu.');
      const aad=new TextEncoder().encode(JSON.stringify([req.so,req.id,i,d.name,...(type==='gcn'?[]:[type])]));
      const b=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(d.iv),additionalData:aad},key,bytes(d.data));
      total+=b.byteLength;if(total>MAX||String.fromCharCode(...new Uint8Array(b,0,Math.min(5,b.byteLength)))!=='%PDF-')throw Error('TPAX không trả file PDF hợp lệ.');
      out.push({name:d.name,buffer:b});
    }
    return out;
  }
  const query=(client,req,fields)=>client.from('tpax_jobs').select(fields).eq('id',req.id).eq('kind',KIND).eq('so_hs',req.so).maybeSingle();
  async function poll(client,req,{active,onStatus=()=>{},tries=80,interval=1500}={}){
    for(let i=0;i<tries;i++){
      if(active&&!active())return {closed:true};
      if(Date.now()-req.at>TTL)return {failed:true,message:'Yêu cầu đã hết hạn, hãy lấy PDF lại.'};
      const r=await query(client,req,'status,result');if(r.error)throw Error('Chưa kiểm tra được trạng thái yêu cầu PDF.');const row=r.data;
      if(!row)return {failed:true,message:'Yêu cầu PDF không còn tồn tại.'};
      onStatus(row.status);
      if(row.status==='done'){
        const f=await query(client,req,'status,changes');if(f.error)throw Error('Chưa đọc được dữ liệu PDF.');
        if(active&&!active())return {closed:true};
        let docs;
        try{docs=await decrypt(req,f.data?.changes?.envelope);}
        catch(_){return {failed:true,message:'Bản PDF đã hết hạn hoặc không xác thực được. Hãy lấy lại tài liệu.'};}
        // The relay also expires old ciphertext. Do not block the viewer on this acknowledgement.
        Promise.resolve(client.from('tpax_jobs').update({changes:{}}).eq('id',req.id).eq('kind',KIND).eq('so_hs',req.so).eq('status','done')).catch(()=>{});
        return {docs};
      }
      if(['error','conflict'].includes(row.status))return {failed:true,message:row.result||'Máy trung gian chưa lấy được PDF.'};
      await wait(interval);
    }
    return {waiting:true,message:'Máy trung gian chưa trả PDF. Kiểm tra lại yêu cầu này, không tạo lệnh trùng.'};
  }
  // Keep only explicitly requested PDFs, in RAM, for the currently open claim.
  // Concurrent callers share one request, even if its sheet was dismissed.
  function sessionCache({now=Date.now,ttl=5*60000}={}){
    let scope='',generation=0;const entries=new Map(),jobs=new Map(),requests=new Map();
    function drop(type){const v=entries.get(type);if(v)clearTimeout(v.timer);entries.delete(type);}
    function clear(){generation++;for(const k of entries.keys())drop(k);jobs.clear();requests.clear();scope='';}
    function select(owner,so){const next=owner+'|'+so;if(scope!==next){clear();scope=next;}return generation;}
    function get(type){const v=entries.get(type);if(!v)return null;if(now()-v.at>=ttl){drop(type);return null;}return v.docs;}
    function load(client,owner,so,type,{onStatus=()=>{},refresh=false}={}){
      const gen=select(owner,so);if(refresh)drop(type);
      const cached=get(type);if(cached)return Promise.resolve({docs:cached,cached:true});
      const existing=jobs.get(type);if(existing){existing.listeners.add(onStatus);onStatus(existing.status);return existing.promise;}
      const state={status:'pending',listeners:new Set([onStatus]),promise:null};
      const active=()=>generation===gen;
      const publish=s=>{if(state.status===s)return;state.status=s;for(const fn of state.listeners)try{fn(s);}catch(_){}};
      state.promise=(async()=>{
        let req=requests.get(type);
        if(!req||now()-req.at>TTL){req=await create(client,so,type);if(!active())return {closed:true};requests.set(type,req);}
        const result=await poll(client,req,{active,onStatus:publish});
        if(!active())return {closed:true};
        if(result.failed||result.docs)requests.delete(type);
        if(result.docs){drop(type);const record={docs:result.docs,at:now(),timer:null};record.timer=setTimeout(()=>{if(entries.get(type)===record)drop(type);},ttl);record.timer.unref?.();entries.set(type,record);}
        return result;
      })().finally(()=>{if(jobs.get(type)===state)jobs.delete(type);state.listeners.clear();});
      jobs.set(type,state);return state.promise;
    }
    return {select,get,load,clear};
  }
  const api={KIND,TTL,TYPES,matches,supplemented,create,decrypt,poll,sessionCache};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxGcn=api;
})(typeof self!=='undefined'?self:globalThis);
