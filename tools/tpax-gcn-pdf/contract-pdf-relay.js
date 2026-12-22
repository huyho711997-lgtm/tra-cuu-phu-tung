/* TPAX relay: read electronic insurance certificates only; never approve or change a claim.
   Install in extension folder, import into background.js, dispatch in the main job lane. */
(function(root){
  'use strict';
  const KIND='contract_pdf',MAX=6*1024*1024,MAX_DOCS=6,TTL=10*60000;
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s);};
  const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  async function seal(jwk,docs,code,jobId){
    if(!jwk||jwk.kty!=='RSA'||typeof jwk.n!=='string'||jwk.n.length<340||jwk.n.length>700||jwk.e!=='AQAB'||jwk.d)throw Error('Khóa xem tài liệu không hợp lệ.');
    const pub=await crypto.subtle.importKey('jwk',jwk,{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
    const raw=await crypto.subtle.exportKey('raw',key);
    const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},pub,raw);
    const out=[];let total=0;
    for(const d of docs){
      const bytes=unb64(d.data);total+=bytes.byteLength;
      if(bytes.length<5||String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('TPAX không trả file PDF hợp lệ.');
      if(total>MAX||out.length>=MAX_DOCS)throw Error('Tài liệu vượt dung lượng xem tạm thời (6 MB).');
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const name=String(d.name||'Giấy chứng nhận điện tử').slice(0,150);
      const aad=new TextEncoder().encode(JSON.stringify([code,jobId,out.length,name]));
      const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,bytes);
      out.push({name,iv:b64(iv),data:b64(new Uint8Array(cipher))});
    }
    if(!out.length)throw Error('Không tìm thấy giấy chứng nhận điện tử PDF của hồ sơ.');
    return {version:1,wrapped:b64(new Uint8Array(wrapped)),docs:out};
  }
  // MAIN world: same Approved paging + read-only rowClick as the existing extension.
  async function openCase(code,soId){
    const wait=async(fn,ms)=>{const end=Date.now()+ms;while(Date.now()<end){try{if(fn())return true;}catch(_){}await new Promise(r=>setTimeout(r,300));}return false;};
    if(!await wait(()=>typeof rowClick==='function'&&typeof layDieuKienTimKiem==='function'&&typeof _approvedService!=='undefined',30000))return {error:'Phiên TPAX chưa sẵn sàng hoặc đã hết hạn.'};
    const j=await _approvedService.paging({...layDieuKienTimKiem(),so_hs:code,trang_thai:'',trang:1,so_dong:50});
    const rows=(j?.data_info?.data||[]).filter(r=>r?.so_hs===code&&String(r.so_id)===soId);
    if(!rows.length)return {error:'Không tìm thấy đúng hồ sơ trong danh sách TPAX.'};
    rowClick(rows[0]); // opens detail only; identical so_hs + so_id
    const same=()=>window._objChiTietPheDuyet?.so_hs===code&&String(window.ho_so_chi_tiet?.to_trinh?.so_id)===soId;
    if(!await wait(()=>same()&&document.querySelector('#divToanBoThongTinHoSo a,#divToanBoThongTinHoSo button'),30000))return {error:'TPAX chưa mở đúng thông tin hồ sơ.'};
    return {ok:true};
  }
  function sameCase(code,soId){return window._objChiTietPheDuyet?.so_hs===code&&String(window.ho_so_chi_tiet?.to_trinh?.so_id)===soId;}
  // Isolated world: use the existing page-hook and targeted contract-document menu.
  async function readCerts(){
    const sleep=ms=>new Promise(r=>setTimeout(r,ms)),wait=async(fn,ms=7000)=>{const until=Date.now()+ms;while(Date.now()<until){const v=fn();if(v)return v;await sleep(200);}return null;};
    const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim();
    const shown=n=>!!n&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0&&getComputedStyle(n).visibility!=='hidden';
    const txt=n=>String(n?.innerText||n?.textContent||'').trim();
    const find=(scope,re)=>[...scope.querySelectorAll('a,button,li,td,th,span,div')].find(n=>shown(n)&&re.test(norm(txt(n)))&&!Array.from(n.children).some(c=>shown(c)&&re.test(norm(txt(c)))));
    const cert=n=>/\bgiay chung nhan\b|\bgcn\b/.test(norm(n));
    const link=document.querySelector('#divToanBoThongTinHoSo a,#divToanBoThongTinHoSo button');
    if(!link)return {error:'Không thấy mục Xem toàn bộ thông tin hồ sơ.'};
    link.click();
    const modal=await wait(()=>{const m=document.querySelector('#modalXemToanBoThongTinHoSo');return shown(m)?m:null;},12000);
    if(!modal)return {error:'Không mở được thông tin hồ sơ TPAX.'};
    const overview=await wait(()=>modal.querySelector('#execOverviewContent [data-case-tab="files"]')||find(modal,/^ho so giay to\s*\/\s*hinh anh$/));
    if(!overview)return {error:'Không thấy tab hồ sơ giấy tờ/hình ảnh.'};
    overview.click();let entries=[];
    const modern=modal.querySelector('#execOverviewContent');
    if(modern){
      const filter=await wait(()=>modern.querySelector('[data-case-pane="files"] [data-case-filter="4"]'));
      if(!filter)return {error:'Không thấy tài liệu cấp đơn.'};
      filter.click();
      const heading=await wait(()=>[...modern.querySelectorAll('.eo-files-group')].find(n=>shown(n)&&/^tai lieu cap don\b/.test(norm(txt(n)))));
      if(!heading?.nextElementSibling)return {error:'Không tìm thấy giấy chứng nhận điện tử trong tài liệu cấp đơn.'};
      entries=[...heading.nextElementSibling.children].map(row=>({name:txt(row.querySelector('.eo-file-name,.eo-doc-open span')),el:row.querySelector('[data-case-hop-dong]')})).filter(r=>r.el&&cert(r.name));
    }else{
      const menu=await wait(()=>find(modal,/^thong tin tai lieu hop dong$/));
      if(!menu)return {error:'Không thấy thông tin tài liệu hợp đồng.'};
      menu.click();
      const header=await wait(()=>find(modal,/^ten tai lieu$/));
      if(!header||!window.tpaxDocsFull?.readPdfRows)return {error:'Không đọc được danh sách tài liệu hợp đồng.'};
      entries=window.tpaxDocsFull.readPdfRows(header).filter(r=>r.el&&cert(r.name));
    }
    if(!entries.length)return {error:'Không thấy giấy chứng nhận điện tử trong hồ sơ.'};
    if(entries.length>6)return {error:'Hồ sơ có quá nhiều giấy chứng nhận để xem trong một lần.'};
    // Arm only while reading the chosen GCN row; accept only PDF signature, or same-origin file.
    async function capture(el){
      return new Promise(resolve=>{
        const id='gcn_'+Date.now()+'_'+Math.random().toString(36).slice(2);let done=false,timer;
        const finish=v=>{if(done)return;done=true;clearTimeout(timer);window.removeEventListener('message',on);window.postMessage({source:'TPAX_EXPORTER_CMD',type:'DISARM',id},location.origin);resolve(v);};
        const read=async blob=>{if(!blob||blob.size>6*1024*1024||(await blob.slice(0,5).text())!=='%PDF-')return finish(null);const reader=new FileReader();reader.onload=()=>finish(String(reader.result).split(',')[1]||null);reader.onerror=()=>finish(null);reader.readAsDataURL(blob);};
        async function on(e){
          const m=e.data;if(e.source!==window||m?.source!=='TPAX_EXPORTER_CAPTURE'||m.id!==id||done)return;
          try{
            if(m.type==='ARMED')el.click();
            else if(m.type==='PDF'&&typeof m.dataUrl==='string'&&m.dataUrl.length<9*1024*1024)await read(await(await fetch(m.dataUrl)).blob());
            else if(m.type==='URL'){const u=new URL(m.url,location.origin);if(u.origin!==location.origin)return;const r=await fetch(u,{credentials:'same-origin',redirect:'error'});if(r.ok)await read(await r.blob());}
          }catch(_){/* wait for blob or timeout */}
        }
        window.addEventListener('message',on);timer=setTimeout(()=>finish(null),20000);
        window.postMessage({source:'TPAX_EXPORTER_CMD',type:'ARM',id,ttl:25000},location.origin);
      });
    }
    const docs=[];let len=0;
    for(const e of entries){const data=await capture(e.el);if(!data)return {error:'TPAX chưa trả PDF hợp lệ cho một giấy chứng nhận.'};len+=data.length;if(len>8*1024*1024)return {error:'Tổng dung lượng PDF vượt 6 MB.'};docs.push({name:e.name,data});}
    return {docs};
  }
  async function run(job,tabs,{request,auth},patchJob){
    const code=String(job.so_hs||''),id=String(job.id||'');
    if(!/^TPAX\/[A-Z0-9-]+\/\d{4}\/\d+$/.test(code)||!id)throw Error('Mã hồ sơ không hợp lệ.');
    if(!(Date.now()-Date.parse(job.created_at)<TTL))throw Error('Yêu cầu xem PDF đã hết hạn; hãy mở lại trên app.');
    const cl=await request('/rest/v1/tpax_claims?so_hs=eq.'+encodeURIComponent(code)+'&select=so_id',{headers:auth});
    const soId=String(cl?.[0]?.so_id||'');if(!soId)throw Error('Không xác định được đúng hồ sơ TPAX.');
    if(!tabs?.length)throw Error('Máy trung gian chưa mở TPAX.');
    const tab=await chrome.tabs.create({url:'https://claim.tpax.vn/Manager/Approved?so_hs='+encodeURIComponent(code),active:false});
    const execute=async(func,world,args=[])=> (await chrome.scripting.executeScript({target:{tabId:tab.id},world,func,args}))?.[0]?.result;
    try{
      for(let i=0;i<60;i++){if((await chrome.tabs.get(tab.id)).status==='complete')break;await sleep(500);}
      const opened=await execute(openCase,'MAIN',[code,soId]);if(!opened?.ok)throw Error(opened?.error||'TPAX chưa mở hồ sơ.');
      if(!await execute(sameCase,'MAIN',[code,soId]))throw Error('Hồ sơ đã thay đổi, không đọc tài liệu.');
      const result=await execute(readCerts,'ISOLATED');
      if(!result?.docs?.length)throw Error(result?.error||'Chưa nhận được PDF từ TPAX.');
      if(!await execute(sameCase,'MAIN',[code,soId]))throw Error('Hồ sơ đã thay đổi, không chuyển tài liệu.');
      const envelope=await seal(job.changes?.publicKey,result.docs,code,id);
      // The requester's ephemeral private key never leaves app memory; no clear PDF written to disk/db.
      await patchJob(id,{changes:{envelope}});
      return 'Đã lấy '+envelope.docs.length+' giấy chứng nhận PDF từ TPAX.';
    }finally{await chrome.tabs.remove(tab.id).catch(()=>{});}
  }
  let lastPrune=0;
  async function prune(request,auth){
    if(Date.now()-lastPrune<60000)return;lastPrune=Date.now();
    await request('/rest/v1/tpax_jobs?kind=eq.'+KIND+'&status=in.(done,error,conflict)&created_at=lt.'+encodeURIComponent(new Date(Date.now()-TTL).toISOString())+'&changes=neq.%7B%7D',{method:'PATCH',headers:{...auth,Prefer:'return=minimal'},body:JSON.stringify({changes:{}})});
  }
  const api={KIND,run,prune,seal,openCase,sameCase,readCerts};if(typeof module==='object'&&module.exports)module.exports=api;else root.tpaxContractPdf=api;
})(typeof self!=='undefined'?self:globalThis);
