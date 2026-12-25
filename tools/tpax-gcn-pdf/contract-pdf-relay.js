/* TPAX relay: read electronic certificates and system BBGD/TB tai nạn only; never approve or change a claim.
   Install in extension folder, import into background.js, dispatch in the main job lane. */
(function(root){
  'use strict';
  const KIND='contract_pdf',MAX=6*1024*1024,MAX_DOCS=6,TTL=10*60000;
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s);};
  const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  async function seal(jwk,docs,code,jobId,type='gcn'){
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
      const aad=new TextEncoder().encode(JSON.stringify([code,jobId,out.length,name,...(type==='gcn'?[]:[type])]));
      const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,bytes);
      out.push({name,iv:b64(iv),data:b64(new Uint8Array(cipher))});
    }
    if(!out.length)throw Error('Không tìm thấy giấy chứng nhận điện tử PDF của hồ sơ.');
    return {version:1,documentType:type,wrapped:b64(new Uint8Array(wrapped)),docs:out};
  }
  // MAIN world: same Approved paging + read-only rowClick as the existing extension.
  async function openCase(code,soId){
    const wait=async(fn,ms)=>{const end=Date.now()+ms;while(Date.now()<end){try{if(fn())return true;}catch(_){}await new Promise(r=>setTimeout(r,300));}return false;};
    if(!await wait(()=>typeof rowClick==='function'&&typeof layDieuKienTimKiem==='function'&&typeof _approvedService!=='undefined',30000))return {error:'Phiên TPAX chưa sẵn sàng hoặc đã hết hạn.'};
    const j=await _approvedService.paging({...layDieuKienTimKiem(),so_hs:code,trang_thai:'',trang:1,so_dong:50});
    const rows=(j?.data_info?.data||[]).filter(r=>r?.so_hs===code&&String(r.so_id)===soId);
    if(!rows.length)return {notFound:true,error:'Hồ sơ chưa có trong màn Phê duyệt của TPAX (chưa trình duyệt).'};
    rowClick(rows[0]); // opens detail only; identical so_hs + so_id
    const same=()=>window._objChiTietPheDuyet?.so_hs===code&&String(window.ho_so_chi_tiet?.to_trinh?.so_id)===soId;
    if(!await wait(()=>same()&&document.querySelector('#divToanBoThongTinHoSo a,#divToanBoThongTinHoSo button'),30000))return {error:'TPAX chưa mở đúng thông tin hồ sơ.'};
    return {ok:true};
  }
  function sameCase(code,soId){return window._objChiTietPheDuyet?.so_hs===code&&String(window.ho_so_chi_tiet?.to_trinh?.so_id)===soId;}
  // Isolated world: use the existing page-hook and targeted contract-document menu.
  async function readCerts(type='gcn'){
    if(!['gcn','tb','bb'].includes(type))return {error:'Loại PDF không hợp lệ.'};
    const sleep=ms=>new Promise(r=>setTimeout(r,ms)),wait=async(fn,ms=7000)=>{const until=Date.now()+ms;while(Date.now()<until){const v=fn();if(v)return v;await sleep(200);}return null;};
    const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim();
    const shown=n=>!!n&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0&&getComputedStyle(n).visibility!=='hidden';
    const txt=n=>String(n?.innerText||n?.textContent||'').trim();
    const find=(scope,re)=>[...scope.querySelectorAll('a,button,li,td,th,span,div')].find(n=>shown(n)&&re.test(norm(txt(n)))&&!Array.from(n.children).some(c=>shown(c)&&re.test(norm(txt(c)))));
    const cert=n=>{const v=norm(n);return type==='tb'?/\bthong bao tai nan\b/.test(v):type==='bb'?/\bbien ban giam dinh\b/.test(v)&&!/\bhien truong\b/.test(v):/\bgiay chung nhan\b|\bgcn\b/.test(v);};
    const label=type==='tb'?'Thông báo tai nạn':type==='bb'?'Biên bản giám định':'Giấy chứng nhận điện tử';
    const link=document.querySelector('#divToanBoThongTinHoSo a,#divToanBoThongTinHoSo button');
    if(!shown(document.querySelector('#modalXemToanBoThongTinHoSo'))){
      if(!link)return {error:'Không thấy mục Xem toàn bộ thông tin hồ sơ.'};
      link.click();
    }
    const modal=await wait(()=>{const m=document.querySelector('#modalXemToanBoThongTinHoSo');return shown(m)?m:null;},12000);
    if(!modal)return {error:'Không mở được thông tin hồ sơ TPAX.'};
    const overview=await wait(()=>modal.querySelector('#execOverviewContent [data-case-tab="files"]')||find(modal,/^ho so giay to\s*\/\s*hinh anh$/));
    if(!overview)return {error:'Không thấy tab hồ sơ giấy tờ/hình ảnh.'};
    overview.click();let entries=[];
    const modern=modal.querySelector('#execOverviewContent');
    if(modern){
      const filter=await wait(()=>modern.querySelector('[data-case-pane="files"] [data-case-filter="'+(type==='gcn'?'4':'0')+'"]'));
      if(!filter)return {error:'Không thấy mục tài liệu '+label+'.'};
      filter.click();
      const getEntries=()=>{
        const groups=[...modern.querySelectorAll('.eo-files-group')].filter(n=>shown(n));
        const inGroup=re=>groups.filter(n=>re.test(norm(txt(n)))).flatMap(heading=>[...(heading.nextElementSibling?.children||[])].map(row=>({name:txt(row.querySelector('.eo-file-name,.eo-doc-open span')),el:row.querySelector(type==='gcn'?'[data-case-hop-dong]':'[data-case-open-doc]')}))).filter(r=>r.el&&cert(r.name));
        if(type==='gcn')return inGroup(/^tai lieu cap don\b/);
        // Existing PDF documents first. A generated print is the fallback only if no actual document matches.
        const existing=inGroup(/^giay to\b/);return existing.length?existing:inGroup(/^mau in\b/);
      };
      entries=await wait(()=>{const a=getEntries();return a.length?a:null;})||[];
    }else{
      const menu=await wait(()=>find(modal,type==='gcn'?/^thong tin tai lieu hop dong$/:/^thong tin tai lieu pdf$/));
      if(!menu)return {error:'Không thấy thông tin tài liệu '+label+'.'};
      menu.click();
      const header=await wait(()=>find(modal,/^ten tai lieu$/));
      if(!header||!window.tpaxDocsFull?.readPdfRows)return {error:'Không đọc được danh sách tài liệu PDF.'};
      entries=window.tpaxDocsFull.readPdfRows(header).filter(r=>r.el&&cert(r.name));
    }
    if(!entries.length)return {error:'Không thấy PDF hệ thống: '+label+'.'};
    if(entries.length>6)return {error:'Hồ sơ có quá nhiều tài liệu PDF để xem trong một lần.'};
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
    for(const e of entries){const data=await capture(e.el);if(!data)return {error:'TPAX chưa trả PDF hợp lệ: '+label+'.'};len+=data.length;if(len>8*1024*1024)return {error:'Tổng dung lượng PDF vượt 6 MB.'};docs.push({name:e.name,data});}
    return {docs};
  }
  // Only reuse the private tab created by this relay, never the user's TPAX tab.
  // The PDF lane is serial, so capture hooks cannot overlap.
  let warm=null;
  const ready=()=>document.readyState!=='loading'&&typeof rowClick==='function'&&typeof layDieuKienTimKiem==='function'&&typeof _approvedService!=='undefined';
  async function evict(){const w=warm;warm=null;if(w){clearTimeout(w.timer);await chrome.tabs.remove(w.id).catch(()=>{});}}
  // MAIN world, chỉ đọc: in tờ trình của phương án đang chờ, cùng lệnh in mà màn Trình duyệt TPAX dùng để xem trước.
  async function printPasc(code,soId,type){
    if(typeof window.Service!=='function'||typeof CommonService!=='function')return {skip:true};
    try{
      const call=async(u,b)=>{const s=new window.Service(false);s.showErrorMsg=false;const r=await s.postData('/CarClaim/CarCompensation/'+u,b);if(r?.state_info?.status!=='OK')throw r;return r.data_info;};
      const base={ma_doi_tac:'TASCO',so_id:soId},h=(await call('layThongTinChiTietHoSo',base))?.ho_so;
      if(h?.so_hs!==code||String(h.so_id)!==soId)return {error:'TPAX trả hồ sơ khác hồ sơ yêu cầu.'};
      const list=await call('layDSPhuongAn',base)||[],p=[...list].reverse().find(x=>x.da_duyet==='K')||list[list.length-1];
      if(!p)return {error:'Hồ sơ chưa có phương án trên TPAX.'};
      const kem=type==='pascbt',pdf=await new CommonService().InPdf({ma_mau_in:kem?'ESCS_TO_TRINH_BOI_THUONG':'ESCS_TO_TRINH_PHUONG_AN_SUA_CHUA',so_id:h.so_id,loai:'XE_TRINH_DUYET_DUYET_GIA',ma_doi_tac:h.ma_doi_tac,ma_doi_tac_ql:h.ma_doi_tac_ql,hanh_dong:kem?'PHUONG_AN_BOI_THUONG':'PHUONG_AN',...(kem?{}:{so_id_pa:[String(p.so_id_pa)]})});
      if(typeof pdf!=='string'||!pdf)return {error:'TPAX không in được tờ trình.'};
      return {docs:[{name:kem?'Tờ trình bồi thường':'Tờ trình phương án',data:pdf}]};
    }catch(e){return {status:Number(e?.status)||0,error:'TPAX không in được tờ trình: '+String(e?.state_info?.message_body||e?.message||(e?.status?'HTTP '+e.status:'')).slice(0,200)};}
  }
  // 1.35.118: MAIN world, chỉ đọc. Lấy thẳng tài liệu theo so_id, không cần hồ sơ có trong màn Phê duyệt.
  // Màn đó chỉ liệt kê hồ sơ đã trình, nên hồ sơ còn đang giám định không bao giờ tìm thấy ở đó.
  async function directDocs(code,soId,type){
    if(typeof window.Service!=='function')return {skip:true};
    const label=type==='tb'?'Thông báo tai nạn':type==='bb'?'Biên bản giám định':'Giấy chứng nhận điện tử';
    try{
      const call=async(u,b)=>{const s=new window.Service(false);s.showErrorMsg=false;const r=await s.postData('/CarClaim/'+u,b);if(r?.state_info?.status!=='OK')throw r;return r.data_info;};
      const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim();
      const h=(await call('CarCompensation/layThongTinChiTietHoSo',{ma_doi_tac:'TASCO',so_id:soId}))?.ho_so;
      if(h?.so_hs!==code||String(h.so_id)!==soId)return {error:'TPAX trả hồ sơ khác hồ sơ yêu cầu.'};
      const gcn=type==='gcn';
      if(gcn&&!h.so_id_hd)return {error:'Hồ sơ chưa gắn hợp đồng bảo hiểm trên TPAX.'};
      const base=gcn?{ma_doi_tac:h.ma_doi_tac,ma_chi_nhanh:h.ma_chi_nhanh_ql,so_id:h.so_id_hd,so_id_dt:h.so_id_dt}:{ma_doi_tac:h.ma_doi_tac,ma_chi_nhanh:h.ma_chi_nhanh,so_id:h.so_id};
      const list=await call('CarInvestigation/getfilesthumnail',gcn?{...base,pm:'BH'}:base);
      const hit=x=>{const v=norm(x.nhom_anh||x.ten_file);return type==='tb'?/\bthong bao tai nan\b/.test(v):type==='bb'?/\bbien ban giam dinh\b/.test(v)&&!/\bhien truong\b/.test(v):x.loai==='GCN'||/\bgiay chung nhan\b|\bgcn\b/.test(v);};
      const rows=(Array.isArray(list)?list:[]).filter(x=>String(x?.extension||'').toLowerCase()==='.pdf'&&hit(x));
      if(!rows.length)return {error:'TPAX chưa có PDF '+label+' của hồ sơ này.'};
      if(rows.length>6)return {error:'Hồ sơ có quá nhiều tài liệu PDF để xem trong một lần.'};
      const docs=[];let len=0;
      for(const x of rows){
        const f=await call('CarInvestigation/getfiles',gcn?{...base,bt:String(x.bt??''),ma_file:x.ma_file||'',pm:x.ma_file?'API':''}:{so_id:h.so_id,bt:x.bt});
        const data=String(f?.duong_dan||'').replace(/^data:[^,]*,/,'');
        if(!data.startsWith('JVBERi'))return {error:'TPAX chưa trả PDF hợp lệ: '+label+'.'};
        len+=data.length;if(len>8*1024*1024)return {error:'Tổng dung lượng PDF vượt 6 MB.'};
        docs.push({name:x.nhom_anh||x.ten_file||label,data});
      }
      return {docs};
    }catch(e){return {status:Number(e?.status)||0,error:'TPAX không trả tài liệu: '+String(e?.state_info?.message_body||e?.message||(e?.status?'HTTP '+e.status:'')).slice(0,200)};}
  }
  // 428/401: TPAX đã hủy phiên (Service.js của TPAX tự đăng xuất khi gặp 428), không phải gọi quá dày. 427: kho phiên TPAX chập chờn.
  const SESSION_DEAD='Phiên đăng nhập TPAX trên máy trung gian đã hết. Hãy đăng nhập lại claim.tpax.vn trên máy đó rồi lấy lại.';
  const dead=st=>st===428||st===401;
  // Chạy một hàm CHỈ ĐỌC ở tab TPAX đầu tiên dùng được. 427 thử lại tối đa 2 lần; 428/401 thử tab khác rồi thử lại đúng 1 lần.
  async function readInTabs(tabs,func,args,pause=sleep){
    let last=null;
    for(let turn=0;turn<3;turn++){
      if(turn)await pause(turn*1500);
      last=null;
      for(const tab of tabs.slice(0,3)){
        let r=null;try{r=(await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func,args}))?.[0]?.result;}catch(_){}
        if(!r||r.skip)continue;
        if(r.docs?.length)return r;
        last=r;if(!dead(r.status))break;
      }
      if(!last||!(last.status===427||(dead(last.status)&&turn<1)))break;
    }
    if(last&&dead(last.status))return {session:true,error:SESSION_DEAD+' (mã '+last.status+')'};
    if(last?.status===427)return {session:true,error:'TPAX đang xác nhận lại phiên làm việc (mã 427). Chờ khoảng một phút rồi lấy lại.'};
    return last;
  }
  // 1.35.133: MAIN world, chỉ đọc. Tài liệu bồi thường là các PDF TPAX đã lưu trong tài liệu hồ sơ sau khi duyệt
  // (BM.TPAX.XCG.01.07/08/10/13/14 và GCN). Không in mới, không duyệt/lưu/gửi gì.
  async function btDocs(code,soId){
    if(typeof window.Service!=='function')return {skip:true};
    try{
      const call=async(u,b)=>{const s=new window.Service(false);s.showErrorMsg=false;const r=await s.postData('/CarClaim/'+u,b);if(r?.state_info?.status!=='OK')throw r;return r.data_info;};
      const h=(await call('CarCompensation/layThongTinChiTietHoSo',{ma_doi_tac:'TASCO',so_id:soId}))?.ho_so;
      if(h?.so_hs!==code||String(h.so_id)!==soId)return {error:'TPAX trả hồ sơ khác hồ sơ yêu cầu.'};
      const list=await call('CarInvestigation/getfilesthumnail',{ma_doi_tac:h.ma_doi_tac,ma_chi_nhanh:h.ma_chi_nhanh,so_id:h.so_id});
      const slotOf=x=>{const n=String(x.nhom_anh||x.ten_file||'');const m=n.match(/BM\.TPAX\.XCG\.(01\.(?:07|08|10|13|14))\b/i);if(m)return m[1];return /^\s*giấy chứng nhận/i.test(n.normalize('NFC'))?'gcn':'';};
      const pick={};
      for(const x of Array.isArray(list)?list:[]){
        if(String(x?.extension||'').toLowerCase()!=='.pdf')continue;
        const k=slotOf(x);if(!k)continue;
        if(!pick[k]||Number(x.bt)>Number(pick[k].bt))pick[k]=x; // duyệt lại sinh bản mới: lấy bản sau cùng
      }
      const docs=[];let len=0;
      for(const k of ['gcn','01.07','01.08','01.13','01.14','01.10']){
        const x=pick[k];if(!x)continue;
        const f=await call('CarInvestigation/getfiles',{so_id:h.so_id,bt:x.bt});
        const data=String(f?.duong_dan||'').replace(/^data:[^,]*,/,'');
        if(!data.startsWith('JVBERi'))return {error:'TPAX chưa trả PDF hợp lệ: '+(x.nhom_anh||x.ten_file)+'.'};
        len+=data.length;if(len>8*1024*1024)return {error:'Tổng dung lượng PDF vượt 6 MB.'};
        docs.push({name:String(x.nhom_anh||x.ten_file),data});
      }
      if(!docs.length)return {error:'TPAX chưa có tài liệu bồi thường của hồ sơ này.'};
      return {docs};
    }catch(e){return {status:Number(e?.status)||0,error:'TPAX không trả tài liệu: '+String(e?.state_info?.message_body||e?.message||(e?.status?'HTTP '+e.status:'')).slice(0,200)};}
  }
  // 1.35.135: MAIN world, chỉ đọc. TB tai nạn (BM.01.01) và biên bản xác định thiệt hại (BM.01.04) TPAX không lưu trong hồ sơ,
  // chỉ in ra khi xem. Dùng đúng lệnh in của nút xem mẫu trên TPAX; không lưu, không ký, không gửi.
  async function printForm(code,soId,type){
    if(typeof window.Service!=='function'||typeof CommonService!=='function')return {skip:true};
    const label=type==='tb'?'Thông báo tai nạn':'Biên bản giám định';
    try{
      const s=new window.Service(false);s.showErrorMsg=false;
      const r=await s.postData('/CarClaim/CarCompensation/layThongTinChiTietHoSo',{ma_doi_tac:'TASCO',so_id:soId});
      if(r?.state_info?.status!=='OK')throw r;
      const h=r.data_info?.ho_so;
      if(h?.so_hs!==code||String(h.so_id)!==soId)return {error:'TPAX trả hồ sơ khác hồ sơ yêu cầu.'};
      const pdf=await new CommonService().InPdf({ma_mau_in:type==='tb'?'ESCS_TBTN_YCBT':'ESCS_BBGD_XAC_DINH_THIET_HAI_XCG',ma_doi_tac:h.ma_doi_tac||'',ma_doi_tac_ql:h.ma_doi_tac_ql||'',nv:'XE',so_id:h.so_id,so_id_hd:h.so_id_hd||0,so_id_dt:h.so_id_dt||0});
      if(typeof pdf!=='string'||!pdf.startsWith('JVBERi'))return {error:'TPAX không in được '+label+'.'};
      return {docs:[{name:label,data:pdf}]};
    }catch(e){return {status:Number(e?.status)||0,error:'TPAX không in được '+label+': '+String(e?.state_info?.message_body||e?.message||(e?.status?'HTTP '+e.status:'')).slice(0,200)};}
  }
  async function run(job,tabs,{request,auth},patchJob){
    const started=Date.now(),code=String(job.so_hs||''),id=String(job.id||''),type=job.changes?.documentType||'gcn';
    if(!['gcn','tb','bb','pasc','pascbt','btdocs'].includes(type))throw Error('Loại PDF không hợp lệ.');
    if(!/^TPAX\/[A-Z0-9-]+\/\d{4}\/\d+$/.test(code)||!id)throw Error('Mã hồ sơ không hợp lệ.');
    if(!(Date.now()-Date.parse(job.created_at)<TTL))throw Error('Yêu cầu xem PDF đã hết hạn; hãy mở lại trên app.');
    const cl=await request('/rest/v1/tpax_claims?so_hs=eq.'+encodeURIComponent(code)+'&select=so_id',{headers:auth});
    const soId=String(cl?.[0]?.so_id||'');if(!soId)throw Error('Không xác định được đúng hồ sơ TPAX.');
    if(!tabs?.length)throw Error('Máy trung gian chưa mở TPAX.');
    if(type==='btdocs'){
      const r=await readInTabs(tabs,btDocs,[code,soId]);
      if(!r?.docs?.length)throw Error(r?.error||'Trang TPAX trên máy trung gian chưa nạp xong. Hãy F5 tab claim.tpax.vn.');
      // Hồ sơ chưa lưu GCN trong tài liệu hồ sơ: lấy bản theo hợp đồng.
      if(r.docs.length<MAX_DOCS&&!r.docs.some(d=>/^\s*giấy chứng nhận/i.test(d.name.normalize('NFC')))){
        const g=await readInTabs(tabs,directDocs,[code,soId,'gcn']);
        if(g?.docs?.[0])r.docs.unshift({name:'Giấy chứng nhận bảo hiểm',data:g.docs[0].data});
      }
      await patchJob(id,{changes:{envelope:await seal(job.changes?.publicKey,r.docs,code,id,type)}});
      return 'Đã lấy '+r.docs.length+' tài liệu bồi thường từ TPAX.';
    }
    if(type==='pasc'||type==='pascbt'){
      const r=await readInTabs(tabs,printPasc,[code,soId,type]);
      if(!r?.docs?.length)throw Error(r?.error||'Trang TPAX trên máy trung gian chưa nạp xong. Hãy F5 tab claim.tpax.vn.');
      await patchJob(id,{changes:{envelope:await seal(job.changes?.publicKey,r.docs,code,id,type)}});
      return 'Đã lấy '+r.docs[0].name+' PDF từ TPAX.';
    }
    const names={gcn:'giấy chứng nhận PDF',tb:'Thông báo tai nạn PDF',bb:'Biên bản giám định PDF'};
    // Thử lần lượt các tab TPAX đang mở; tab nào chưa nạp xong thì bỏ qua. Trả câu kết quả nếu lấy được.
    let directError='';
    const direct=async()=>{
      const r=await readInTabs(tabs,directDocs,[code,soId,type]);
      if(r?.session)throw Error(r.error); // mất phiên: mở thêm tab cũng chỉ ra màn đăng nhập
      if(!r?.docs?.length){directError=r?.error||'';return '';}
      const envelope=await seal(job.changes?.publicKey,r.docs,code,id,type);
      await patchJob(id,{changes:{envelope}});
      return 'Đã lấy '+envelope.docs.length+' '+names[type]+' từ TPAX. Đọc trực tiếp, tổng '+((Date.now()-started)/1000).toFixed(1)+'s.';
    };
    // Giấy chứng nhận thuộc hợp đồng: đọc thẳng trước. TB/BB vẫn ưu tiên màn hồ sơ vì còn bản mẫu in ở đó.
    if(type==='gcn'){const done=await direct();if(done)return done;}
    if(type==='tb'||type==='bb'){ // PDF đã lưu trong hồ sơ trước; chưa lưu thì in từ mẫu, không cần mở màn Phê duyệt. Không được nữa mới mở màn như cũ.
      const done=await direct();if(done)return done;
      const r=await readInTabs(tabs,printForm,[code,soId,type]);
      if(r?.docs?.length){
        await patchJob(id,{changes:{envelope:await seal(job.changes?.publicKey,r.docs,code,id,type)}});
        return 'Đã in '+names[type]+' từ mẫu TPAX.';
      }
    }
    const url='https://claim.tpax.vn/Manager/Approved?so_hs='+encodeURIComponent(code);
    const isApproved=value=>{try{const u=new URL(value);return u.origin==='https://claim.tpax.vn'&&u.pathname.toLowerCase()==='/manager/approved';}catch(_){return false;}};
    const execute=async(tabId,func,world,args=[])=> (await chrome.scripting.executeScript({target:{tabId},world,func,args}))?.[0]?.result;
    let reused=false,tabId=null,ok=false;
    if(warm&&warm.code===code&&warm.soId===soId&&Date.now()<warm.until){
      clearTimeout(warm.timer);
      try{const tab=await chrome.tabs.get(warm.id);if(!tab.active&&isApproved(tab.url)&&await execute(tab.id,sameCase,'MAIN',[code,soId])){tabId=tab.id;reused=true;warm=null;}}catch(_){}
    }
    if(tabId==null){
      await evict();
      const tab=await chrome.tabs.create({url,active:false});tabId=tab.id;
    }
    const begin=Date.now();let nav=0,open=0,read=0;
    try{
      if(!reused){
        // Start once the TPAX functions are available; don't wait for unrelated page images/assets.
        for(let i=0;i<120;i++){
          const t=await chrome.tabs.get(tabId);
          if(isApproved(t.url)){try{if(await execute(tabId,ready,'MAIN'))break;}catch(_){}if(t.status==='complete')break;}else if(t.status==='complete'&&t.url&&t.url!=='about:blank')break;
          await sleep(250);
        }
        nav=Date.now()-begin;
        {const t=await chrome.tabs.get(tabId);if(t.status==='complete'&&!isApproved(t.url))throw Error(SESSION_DEAD);} // bị chuyển sang màn đăng nhập
        const opened=await execute(tabId,openCase,'MAIN',[code,soId]);
        if(opened?.notFound){ // hồ sơ chưa trình duyệt
          if(type!=='gcn'){const done=await direct();if(done)return done;}
          throw Error(directError||opened.error);
        }
        if(!opened?.ok)throw Error(opened?.error||'TPAX chưa mở hồ sơ.');
      }
      open=Date.now()-begin-nav;
      if(!await execute(tabId,sameCase,'MAIN',[code,soId]))throw Error('Hồ sơ đã thay đổi, không đọc tài liệu.');
      const t=Date.now(),result=await execute(tabId,readCerts,'ISOLATED',[type]);read=Date.now()-t;
      if(!result?.docs?.length)throw Error(result?.error||'Chưa nhận được PDF từ TPAX.');
      if(!await execute(tabId,sameCase,'MAIN',[code,soId]))throw Error('Hồ sơ đã thay đổi, không chuyển tài liệu.');
      const envelope=await seal(job.changes?.publicKey,result.docs,code,id,type);
      await patchJob(id,{changes:{envelope}});
      ok=true;
      const sec=n=>(n/1000).toFixed(1);
      return 'Đã lấy '+envelope.docs.length+' '+names[type]+' từ TPAX. '+(reused?'Phiên nhanh':'Mở phiên')+' · trang '+sec(nav)+'s, hồ sơ '+sec(open)+'s, PDF '+sec(read)+'s, tổng '+sec(Date.now()-started)+'s.';
    }finally{
      if(ok){const record={id:tabId,code,soId,until:Date.now()+45000,timer:null};record.timer=setTimeout(()=>{if(warm===record)evict();},45000);record.timer.unref?.();warm=record;}
      else await chrome.tabs.remove(tabId).catch(()=>{});
    }
  }
  // 1.35.123: PDF giấy chứng nhận theo hợp đồng cho lệnh "lưu GCN vào mục giấy tờ" (kho-gia-cloud.js). Chỉ đọc; TPAX trả chậm thì thử lại một lần.
  async function readGcn(tabs,code,soId){
    let error='';
    for(let turn=0;turn<2;turn++){
      const r=await readInTabs(tabs,directDocs,[code,soId,'gcn']);
      if(r?.docs?.length)return r.docs;
      error=r?.error||error;if(r?.session)break;
      if(!/^TPAX không trả tài liệu/.test(error))break;
    }
    throw Error(error||'Trang TPAX trên máy trung gian chưa nạp xong. Hãy F5 tab claim.tpax.vn.');
  }
  let lastPrune=0;
  async function prune(request,auth){
    if(Date.now()-lastPrune<60000)return;lastPrune=Date.now();
    await request('/rest/v1/tpax_jobs?kind=eq.'+KIND+'&status=in.(done,error,conflict)&created_at=lt.'+encodeURIComponent(new Date(Date.now()-TTL).toISOString())+'&changes=neq.%7B%7D',{method:'PATCH',headers:{...auth,Prefer:'return=minimal'},body:JSON.stringify({changes:{}})});
  }
  const api={KIND,run,prune,seal,openCase,directDocs,readGcn,readInTabs,btDocs,printForm,sameCase,readCerts};if(typeof module==='object'&&module.exports)module.exports=api;else root.tpaxContractPdf=api;
})(typeof self!=='undefined'?self:globalThis);
