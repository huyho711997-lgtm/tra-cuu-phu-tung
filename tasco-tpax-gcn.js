/* Read-only system document PDF relay. Private key and plaintext exist only in this app session. */
(function(root){
  const KIND='contract_pdf',TTL=10*60000,MAX=6*1024*1024;
  const bytes=s=>{if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);const raw=atob(s),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;};
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const TYPES={gcn:'Giấy chứng nhận bảo hiểm',tb:'Thông báo tai nạn',bb:'Biên bản giám định',pasc:'Tờ trình phương án',pascbt:'Tờ trình bồi thường',btdocs:'Tài liệu bồi thường',bg:'Báo giá'};
  const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim();
  /* b279: "Tài liệu bồi thường" của TPAX (sinh ra sau khi duyệt). Một lệnh contract_pdf loại btdocs trả tối đa 6 PDF; app xếp vào đúng ô theo tên.
     Mẫu cụ thể xét trước, GCN xét sau cùng để không nuốt tên mẫu khác. */
  const BT_DOCS=[
    {k:'gcn',label:'Giấy chứng nhận bảo hiểm',rx:/\bgiay chung nhan\b|\bgcn\b/},
    {k:'0107',label:'BM.TPAX.XCG.01.07 Đề xuất phương án sửa chữa',rx:/\b01\.07\b|de xuat phuong an sua chua/},
    {k:'0108',label:'BM.TPAX.XCG.01.08 Thông báo duyệt phương án sửa chữa',rx:/\b01\.08\b|thong bao duyet phuong an/},
    {k:'0113',label:'BM.TPAX.XCG.01.13 Thông báo giải quyết bồi thường',rx:/\b01\.13\b|thong bao giai quyet boi thuong/},
    {k:'0114',label:'BM.TPAX.XCG.01.14 Bảo lãnh thanh toán',rx:/\b01\.14\b|bao lanh thanh toan/},
    {k:'0110',label:'BM.TPAX.XCG.01.10 Tờ trình bồi thường',rx:/\b01\.10\b|^to trinh boi thuong$/}];
  function btSlot(name){const n=norm(name);const hit=BT_DOCS.slice(1).find(x=>x.rx.test(n))||(BT_DOCS[0].rx.test(n)?BT_DOCS[0]:null);return hit?hit.k:'';}
  /* Ô tài liệu cố định theo thứ tự TPAX; doc = PDF đã lấy (nếu có). Tên trùng ô thì lấy bản đầu. */
  function btSlots(docs){return BT_DOCS.map(x=>({k:x.k,label:x.label,doc:(Array.isArray(docs)?docs:[]).find(d=>d&&btSlot(d.name)===x.k)||null}));}
  function matches(kind,name){
    const n=norm(name);
    /* b390: bg = các PDF trong mục Báo giá (máy trung gian chọn theo mã mục TPAX/GTTL/19). Tên tệp do gara đặt tuỳ ý nên không lọc theo tên. */
    if(kind==='bg')return true;
    return kind==='tb'?/\bthong bao tai nan\b/.test(n):kind==='bb'?/\bbien ban giam dinh\b/.test(n)&&!/\bhien truong\b/.test(n):kind==='pasc'?/^to trinh phuong an$/.test(n):kind==='pascbt'?/^to trinh boi thuong$/.test(n):kind==='btdocs'?!!btSlot(name):kind==='gcn'?/\bgiay chung nhan\b|\bgcn\b/.test(n):false;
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
  /* b463: đường dẫn GCN điện tử máy trung gian đã lưu (tpax_catalog 'gcnurl:'+số hồ sơ): tải thẳng, không phải xếp hàng. Bất kỳ trục trặc nào đều quay về lệnh cũ. */
  const LINK_ROOTS=['https://s3-han02.fptcloud.com/core-insurance-2/','https://s3-han02.fptcloud.com/insurance-core/'],LINK_TTL=24*3600000;
  async function linked(client,so){
    try{
      const r=await client.from('tpax_catalog').select('v').eq('k','gcnurl:'+so).maybeSingle(),v=r.data?.v;
      if(v?.ver!==1||!(Date.now()-Date.parse(v.at)<LINK_TTL)||!Array.isArray(v.docs)||!v.docs.length||v.docs.length>6)return null;
      if(!v.docs.every(d=>LINK_ROOTS.some(p=>String(d.url).startsWith(p))))return null;
      const docs=await Promise.all(v.docs.map(async d=>{
        const res=await fetch(d.url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
        if(!res.ok)throw Error('http');
        const buffer=await res.arrayBuffer();
        if(String.fromCharCode(...new Uint8Array(buffer,0,Math.min(5,buffer.byteLength)))!=='%PDF-')throw Error('pdf');
        return {name:String(d.name||TYPES.gcn),buffer};
      }));
      if(docs.reduce((n,d)=>n+d.buffer.byteLength,0)>MAX)return null;
      Object.defineProperty(docs,'total',{value:docs.length});
      return docs;
    }catch(_){return null;}
  }
  const query=(client,req,fields)=>client.from('tpax_jobs').select(fields).eq('id',req.id).eq('kind',KIND).eq('so_hs',req.so).maybeSingle();
  /* b392: máy trung gian trả một lệnh PDF trong 2-4 giây, nên 15 giây đầu hỏi mỗi 0,6 giây (trước 1,5 giây làm trễ trung bình 0,75 giây/lệnh), sau đó thưa lại */
  const POLL_FAST=600,POLL_SLOW=1500,POLL_FAST_N=25;
  async function poll(client,req,{active,onStatus=()=>{},tries=90,interval=null}={}){
    for(let i=0;i<tries;i++){
      if(active&&!active())return {closed:true};
      if(Date.now()-req.at>TTL)return {failed:true,message:'Yêu cầu đã hết hạn, hãy lấy PDF lại.'};
      const r=await query(client,req,'status,result');if(r.error)throw Error('Chưa kiểm tra được trạng thái yêu cầu PDF.');const row=r.data;
      if(!row)return {failed:true,message:'Yêu cầu PDF không còn tồn tại.'};
      onStatus(row.status);
      if(row.status==='done'){
        const f=await query(client,req,'status,changes');if(f.error)throw Error('Chưa đọc được dữ liệu PDF.');
        if(active&&!active())return {closed:true};
        let docs;const env=f.data?.changes?.envelope;
        try{docs=await decrypt(req,env);}
        catch(_){return {failed:true,message:'Bản PDF đã hết hạn hoặc không xác thực được. Hãy lấy lại tài liệu.'};}
        // The relay also expires old ciphertext. Do not block the viewer on this acknowledgement.
        Promise.resolve(client.from('tpax_jobs').update({changes:{}}).eq('id',req.id).eq('kind',KIND).eq('so_hs',req.so).eq('status','done')).catch(()=>{});
        /* b390: envelope.total = số PDF trong mục (có thể nhiều hơn số tệp gửi về do giới hạn 6 tệp / 6 MB); gắn vào mảng để bộ nhớ đệm giữ cùng */
        const total=Math.max(docs.length,Number(env?.total)||0);Object.defineProperty(docs,'total',{value:total});
        return {docs,total};
      }
      if(['error','conflict'].includes(row.status))return {failed:true,message:row.result||'Máy trung gian chưa lấy được PDF.'};
      await wait(interval??(i<POLL_FAST_N?POLL_FAST:POLL_SLOW));
    }
    return {waiting:true,message:'Máy trung gian chưa trả PDF. Kiểm tra lại yêu cầu này, không tạo lệnh trùng.'};
  }
  // A short, bounded RAM cache belongs to this signed-in user, keyed by exact claim and document type.
  // Leaving a detail cancels only its own pending read jobs; completed PDFs remain reusable for 5 minutes.
  function sessionCache({now=Date.now,ttl=5*60000,maxBytes=12*1024*1024}={}){
    let ownerScope='',currentSo='',generation=0,totalBytes=0;const entries=new Map(),jobs=new Map(),requests=new Map(),misses=new Map();
    /* b392: máy trung gian mất ~17 giây mới báo "Không thấy PDF hệ thống" và trong lúc đó các lệnh khác phải xếp hàng (96 lần / 3 ngày).
       Nhớ câu trả lời "không có" theo hồ sơ + loại trong 10 phút; Lấy lại (refresh) thì hỏi lại. */
    const MISS_TTL=10*60000,MISS_RX=/Không thấy PDF hệ thống|chưa có tài liệu bồi thường/i;
    const keyOf=type=>currentSo+'|'+type;
    function drop(key){const v=entries.get(key);if(v){clearTimeout(v.timer);totalBytes-=v.size;entries.delete(key);}}
    function cancel(client,req){
      if(!client||!req)return;
      // Never interrupt a running TPAX operation, or alter another job. The relay expires abandoned ciphertext.
      try{Promise.resolve(client.from('tpax_jobs').update({status:'error',changes:{},result:'Đã đóng hồ sơ trước khi đọc PDF.',done_at:new Date().toISOString()}).eq('id',req.id).eq('kind',KIND).eq('so_hs',req.so).eq('status','pending')).catch(()=>{});}catch(_){}
    }
    function leave(){generation++;for(const v of requests.values())cancel(v.client,v.req);jobs.clear();requests.clear();currentSo='';}
    function clear(){leave();for(const key of entries.keys())drop(key);misses.clear();ownerScope='';}
    function select(owner,so){if(ownerScope!==owner){clear();ownerScope=owner;}if(currentSo!==so){leave();currentSo=so;}return generation;}
    function get(type){const key=keyOf(type),v=entries.get(key);if(!v)return null;if(now()-v.at>=ttl){drop(key);return null;}return v.docs;}
    function load(client,owner,so,type,{onStatus=()=>{},refresh=false}={}){
      const gen=select(owner,so),key=keyOf(type);if(refresh){drop(key);misses.delete(key);}
      const cached=get(type);if(cached)return Promise.resolve({docs:cached,cached:true});
      const miss=misses.get(key);if(miss&&now()-miss.at<MISS_TTL)return Promise.resolve({failed:true,message:miss.message,cached:true});
      const existing=jobs.get(type);if(existing){existing.listeners.add(onStatus);onStatus(existing.status);return existing.promise;}
      const state={status:'pending',listeners:new Set([onStatus]),promise:null};
      const active=()=>generation===gen;
      const publish=s=>{if(state.status===s)return;state.status=s;for(const fn of state.listeners)try{fn(s);}catch(_){}};
      state.promise=(async()=>{
        let req=requests.get(type)?.req;
        const direct=type==='gcn'&&!refresh&&!req?await linked(client,so):null;
        if(!active())return {closed:true};
        if(!direct&&(!req||now()-req.at>TTL)){req=await create(client,so,type);if(!active()){cancel(client,req);return {closed:true};}requests.set(type,{client,req});}
        const result=direct?{docs:direct,total:direct.length}:await poll(client,req,{active,onStatus:publish});
        if(!active())return {closed:true};
        if(result.failed||result.docs)requests.delete(type);
        if(result.failed&&MISS_RX.test(result.message||''))misses.set(key,{message:result.message,at:now()});else if(result.docs)misses.delete(key);
        if(result.docs){
          const size=result.docs.reduce((n,d)=>n+d.buffer.byteLength,0);
          drop(key);while(entries.size&&(totalBytes+size>maxBytes||entries.size>=6))drop(entries.keys().next().value);
          if(size<=maxBytes){const record={docs:result.docs,size,at:now(),timer:null};record.timer=setTimeout(()=>{if(entries.get(key)===record)drop(key);},ttl);record.timer.unref?.();entries.set(key,record);totalBytes+=size;}
        }
        return result;
      })().finally(()=>{if(jobs.get(type)===state)jobs.delete(type);state.listeners.clear();});
      jobs.set(type,state);return state.promise;
    }
    return {select,get,load,clear,leave};
  }
  const api={KIND,TTL,TYPES,BT_DOCS,btSlot,btSlots,matches,supplemented,create,decrypt,poll,sessionCache};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxGcn=api;
})(typeof self!=='undefined'?self:globalThis);
