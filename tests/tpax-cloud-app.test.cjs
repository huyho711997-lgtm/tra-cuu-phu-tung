'use strict';
/* b130: mở hồ sơ TPAX -> ảnh lấy từ Cloudinary (máy trung gian đưa lên, giữ 1 ngày). Thiếu ảnh thì giao 1 lệnh photos_cloud,
   có ảnh nào hiện ảnh đó; extension cũ chưa hỗ trợ thì quay về làm nét theo lô (b129). */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),vm=require('vm'),path=require('path');

function load(){
  let src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  src=src.replace('await new Promise(r=>setTimeout(r,every));','await new Promise(r=>setTimeout(r,2));').replace('CL_POLL=2500','CL_POLL=3');
  src=src.replace('  root.TascoTpaxClaims={','  root.__t={phLoad,shRun,phItem,phBtn,get cl(){return cl;},get ph(){return ph;},get sh(){return sh;},set(o){openSo=o.so;client=o.client;if(o.tab)dvTab=o.tab;},close(){openSo=\'\';}};\n  root.TascoTpaxClaims={');
  const noop=()=>{};
  const document={querySelector:()=>null,querySelectorAll:()=>[],addEventListener:noop,hidden:false,documentElement:{classList:{add:noop,remove:noop,contains:()=>false}}};
  const win={document,location:{href:'https://x.test/mobile'},history:{replaceState:noop,state:null},navigator:{},MutationObserver:class{observe(){}},addEventListener:noop,
    setTimeout,clearTimeout,setInterval:(f,ms)=>{const t=setInterval(f,ms);t.unref();return t;},clearInterval,URL,File,Blob,AbortController,DOMException,console,
    localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},createImageBitmap:async()=>{throw Error('no bitmap');}};
  win.window=win;vm.createContext(win);vm.runInContext(src,win);return win;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SO='TPAX/XCG-01/2026/0008865';
const LOW='a'.repeat(5000),SHARP='b'.repeat(30000),SMALL_SHARP='c'.repeat(12000);

/* Máy chủ giả: tpax_photos (thumb), tpax_jobs (lệnh); "máy trung gian" xử lý lệnh medium bằng cách thay thumb. */
function server(photos,{fail='',onJob}={}){
  const thumbs=new Map(photos.map(p=>[p.bt,LOW])),jobs=[];
  const sharpOf=bt=>photos.find(p=>p.bt===bt).small?SMALL_SHARP:SHARP;
  const meta=()=>photos.map((p,i)=>({loai:p.loai,pos:i,bt:p.bt,so_id_dt:'1',nhom_anh:p.n||'',ten_file:'',tl:thumbs.get(p.bt).length}));
  const from=t=>{
    const st={t,f:{}};const o={};
    o.select=()=>o;o.eq=(k,v)=>{st.f[k]=v;return o;};o.order=()=>o;
    o.in=(k,v)=>Promise.resolve({data:v.map(bt=>({bt,thumb:thumbs.get(bt)})),error:null});
    o.limit=()=>Promise.resolve({data:t==='tpax_jobs'?[{created_at:new Date().toISOString()}]:[],error:null});
    o.insert=row=>{const id='j'+jobs.length;jobs.push({id,...row,status:'pending'});onJob&&onJob(row);
      const j=jobs[jobs.length-1];
      setTimeout(()=>{if(row.kind==='photos_cloud')return;if(fail){j.status='error';j.result=fail;return;}
        if(row.kind==='photos_full'&&row.changes.mode==='medium')row.changes.items.forEach(i=>thumbs.set(i.bt,sharpOf(i.bt)));
        j.status='done';j.result='Đã làm nét '+(row.changes.items||[]).length+' ảnh.';},3);
      const r={select:()=>r,single:()=>Promise.resolve({data:{id},error:null})};return r;};
    o.maybeSingle=()=>{const j=jobs.find(x=>x.id===st.f.id);return Promise.resolve({data:j?{status:j.status,result:j.result}:null});};
    return o;};
  const rpc=(n)=>Promise.resolve(n==='tpax_photos_meta'?{data:meta(),error:null}:{data:null,error:null});
  return {client:{from,rpc},jobs,thumbs};
}
const mk=(n,loai,extra={})=>Array.from({length:n},(_,i)=>({bt:(loai==='TT'?100:loai==='TL'?200:300)+i,loai,...extra}));
const until=async(f,ms=3000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms)throw Error('quá thời gian chờ');await sleep(5);}};


/* Cloudinary giả: tpax_jobs photos_cloud -> "extension" đưa dần ảnh lên; functions.invoke urls trả ảnh đã có */
function withCloud(sv,photos,{ext='ok',fnFail=false}={}){
  const up=new Map();
  const from0=sv.client.from;
  sv.client.from=t=>{const o=from0(t);if(t!=='tpax_jobs')return o;
    const ins=o.insert;o.insert=row=>{const r=ins(row);if(row.kind==='photos_cloud'){const j=sv.jobs[sv.jobs.length-1];
      setTimeout(()=>{if(ext==='old'){j.status='error';j.result='Loại yêu cầu chưa được hỗ trợ';return;}
        let k=0;const bts=row.changes.bts.slice();const tick=()=>{const b=bts.shift();if(b===undefined){j.status='done';j.result='Đã đưa '+k+' ảnh lên Cloudinary.';return;}up.set(b,true);k++;setTimeout(tick,2);};j.status='running';tick();},5);}
      return r;};
    const sel=o.select;o.select=(...a)=>{const r=sel(...a);let isIn=false;const lim=r.limit;r.in=()=>{isIn=true;return r;};r.limit=n=>isIn?Promise.resolve({data:[],error:null}):lim(n);return r;};
    return o;};
  sv.client.functions={invoke:async(name,{body})=>{sv.calls=(sv.calls||0)+1;
    if(fnFail)return {data:null,error:Object.assign(Error('Edge Function returned a non-2xx status code'),{name:'FunctionsHttpError'})};
    assert.equal(name,'tasco-tpax-cloud');assert.equal(body.action,'urls');
    return {data:{items:[...up.keys()].map(b=>({bt:b,grid:'https://res.cloudinary.com/demo/image/authenticated/s--g'+b+'--/c_limit,h_480,w_480,q_auto/tpax/x/'+b+'.jpg',view:'https://res.cloudinary.com/demo/image/authenticated/s--v'+b+'--/tpax/x/'+b+'.jpg'}))},error:null};}};
  return up;
}

test('mở hồ sơ: giao 1 lệnh photos_cloud (giấy tờ trước ở tab Giấy tờ), ảnh có trên Cloudinary hiện dần, không làm nét theo lô',async()=>{
  const win=load(),T=win.__t,photos=[...mk(6,'TT'),...mk(4,'TL')],sv=server(photos),up=withCloud(sv,photos);
  T.set({so:SO,client:sv.client,tab:'ho_so'});
  await T.phLoad(SO);
  await until(()=>!T.cl.on&&T.cl.map.size===10);
  const cj=sv.jobs.filter(j=>j.kind==='photos_cloud');
  assert.equal(cj.length,1,'một lệnh cho cả hồ sơ');
  assert.deepEqual(cj[0].changes.bts.slice(0,4),[200,201,202,203],'tab Giấy tờ: giấy tờ lên trước');
  assert.equal(sv.jobs.filter(j=>j.changes&&j.changes.mode==='medium').length,0,'không còn làm nét theo lô');
  const x=T.ph.list.find(r=>r.bt===200);
  const it=T.phItem(x);
  assert.match(it.url,/\/s--v200--\/tpax\/x\/200\.jpg$/,'trình xem mở ảnh Cloudinary');
  assert.equal(it.full,1);
  assert.match(T.phBtn(x,0,'s'),/src="https:\/\/res\.cloudinary\.com\/demo\/image\/authenticated\/s--g200--/);
  assert.match(T.phBtn(x,0,'s'),/background-image:url\(data:image\/jpeg;base64,/,'ảnh thu nhỏ làm nền khi ảnh nét chưa tải xong');
  // mở lại trong ngày: lấy ngay từ Cloudinary, không giao lệnh mới
  T.close();T.set({so:SO,client:sv.client,tab:'dg'});
  await T.phLoad(SO);await until(()=>!T.cl.on);
  assert.equal(sv.jobs.filter(j=>j.kind==='photos_cloud').length,1);
});

test('extension bản cũ chưa có lệnh photos_cloud: quay về làm nét theo lô (b129)',async()=>{
  const win=load(),T=win.__t,photos=mk(7,'TT'),sv=server(photos);withCloud(sv,photos,{ext:'old'});
  T.set({so:SO,client:sv.client,tab:'dg'});
  await T.phLoad(SO);
  await until(()=>T.cl.fb&&!T.sh.on&&T.ph.list.every(x=>x.thumb===SHARP));
  assert.equal(sv.jobs.filter(j=>j.changes&&j.changes.mode==='medium').length,2,'7 ảnh -> 2 lô làm nét');
  assert.equal(T.cl.err,'');
});

test('máy chủ chưa có hàm Cloudinary: quay về làm nét theo lô, không giao lệnh photos_cloud',async()=>{
  const win=load(),T=win.__t,photos=mk(3,'TL'),sv=server(photos);withCloud(sv,photos,{fnFail:true});
  T.set({so:SO,client:sv.client,tab:'ho_so'});
  await T.phLoad(SO);
  await until(()=>T.cl.fb&&!T.sh.on&&T.ph.list.every(x=>x.thumb===SHARP));
  assert.equal(sv.jobs.filter(j=>j.kind==='photos_cloud').length,0);
});
test('trình xem ảnh TPAX không còn hàng trạng thái dưới ảnh',()=>{
  const source=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
  const pill={},ov={classList:{add(c){ov.cls=c;}},appendChild(n){this.node=n;}};
  const ctx={};vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('  function phViewerClean('),source.indexOf('  /* b140: khung đối chiếu')),ctx);
  ctx.phViewerClean(ov,pill);assert.equal(ov.cls,'tp-view-clean');assert.equal(ov.node,pill);
  assert.match(css,/tp-view-clean \.viewer-gesture-hint[^{]*\.viewer-fit[^{]*\.tp-vp\.is-done[^{]*\{display:none!important\}/);assert.doesNotMatch(css,/tp-view-status/);
});

test('đối chiếu GPLX, Số khung và GCN gọn; giữ cảnh báo hết hạn và ô thiếu dữ liệu',()=>{
  const so='TPAX/TEST',row={bt:1,k:'gplx'},hs={so_hs:so,bien_xe:'47A00000',ten_kh:'CHỦ XE MẪU',ngay_tai_nan:'2026-12-20',gcn:'SAMPLE',so_hd:'HOP-DONG-MAU',lh_nv:'VCX',don_vi_xu_ly:'Đơn vị mẫu'};
  const cur={ten_lxe:'NGƯỜI LÁI XE MẪU CÓ HỌ TÊN DÀI',gplx_so:'000000000001',gplx_hang:'C1',gplx_hieu_luc:'01/01/2021',gplx_het_han:'01/01/2026'};
  const rec={detail:{ho_so:{so_khung:'FRAME000000000000',so_may:'ENGINE00000'}}};
  const ctx={ph:{list:[row]},reqOf:r=>({k:r.k,l:r.k}),recBySo:{[so]:rec},rows:[hs],tnCur:()=>cur,tnVal:String};
  vm.createContext(ctx);const source=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');vm.runInContext(source.slice(source.indexOf('  const dcGet='),source.indexOf('  function phOpen(bt,ctx')),ctx);
  const info=()=>JSON.parse(JSON.stringify(ctx.phDocInfo(so,{bt:1})));
  let d=info();assert.equal(d.paired,true);assert.deepEqual(d.rows.map(r=>r.l),['Họ tên lái xe','Số GPLX - hạng','Ngày cấp','Có giá trị đến']);assert.equal(d.rows[1].v,'000000000001 - Hạng C1');assert.equal(d.rows[3].s,'warn');assert.match(d.rows[3].n,/Hết hạn trước ngày tai nạn/);
  cur.gplx_hang='';d=info();assert.equal(d.rows[1].s,'miss');assert.match(d.rows[1].v,/Chưa có hạng/);
  cur.gplx_so='';assert.equal(info().rows[1].v,'');cur.gplx_hang='C';assert.match(info().rows[1].v,/Chưa có số GPLX - Hạng C/);
  row.k='sk';d=info();assert.deepEqual(d.rows.map(r=>r.l),['Số khung','Số máy']);assert.equal(d.paired,true);
  row.k='gcn';d=info();assert.deepEqual(d.rows.map(r=>r.l),['Số GCN','Loại hình','Biển số','Chủ xe']);assert.equal(d.paired,true);
  row.k='dkx';d=info();assert.equal(d.paired,false);assert.ok(d.rows.some(r=>r.l==='Biển số'));
  const mobile=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');assert.ok(mobile.includes("!d.paired&&(r.v||'').length>24"));assert.ok(mobile.includes("wide[i]?' is-wide':''"));
});

test('b264: đối chiếu Thông báo tai nạn bỏ Giờ xảy ra và Điện thoại, ô lẻ giãn cả hàng',()=>{
  const so='TPAX/TEST',row={bt:1,k:'tb'},hs={so_hs:so,bien_xe:'47A00000',ngay_tai_nan:'2026-12-20'};
  const cur={dia_diem:'Đường mẫu, Tỉnh mẫu',nguyen_nhan:'Va chạm mẫu',ten_lxe:'NGƯỜI LÁI XE MẪU',dthoai_lxe:'0900000000'};
  const rec={detail:{ho_so:{ngay_xr:'10:00 20/12/2026'}}};
  const ctx={ph:{list:[row]},reqOf:r=>({k:r.k,l:r.k}),recBySo:{[so]:rec},rows:[hs],tnCur:()=>cur,tnVal:String};
  vm.createContext(ctx);const source=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');vm.runInContext(source.slice(source.indexOf('  const dcGet='),source.indexOf('  function phOpen(bt,ctx')),ctx);
  const d=JSON.parse(JSON.stringify(ctx.phDocInfo(so,{bt:1})));
  assert.deepEqual(d.rows.map(r=>r.l),['Biển số','Ngày xảy ra','Địa điểm','Nguyên nhân','Lái xe']);
  assert.ok(!d.rows.some(r=>/Giờ xảy ra|Điện thoại/.test(r.l)));assert.equal(d.fill,true);assert.ok(!d.rows.some(r=>r.s==='miss'));
  /* các thẻ khác không bật fill */
  row.k='tem';assert.ok(!ctx.phDocInfo(so,{bt:1}).fill);
  /* b270: Đăng ký xe bỏ Nhãn hiệu (mã id), bật fill */
  row.k='dkx';const x=JSON.parse(JSON.stringify(ctx.phDocInfo(so,{bt:1})));
  assert.deepEqual(x.rows.map(r=>r.l),['Biển số','Chủ xe','Số khung','Số máy','Loại xe']);assert.equal(x.fill,true);
  /* b269: Đăng kiểm bỏ Chủ xe, thêm Số đăng kiểm (seri tem) và Hiệu lực từ */
  Object.assign(cur,{dangkiem_so:'KC 0000001',dangkiem_hieu_luc:'26/03/2026',dangkiem_het_han:'26/03/2028'});hs.ten_kh='CHỦ XE MẪU';
  row.k='dk';const k=JSON.parse(JSON.stringify(ctx.phDocInfo(so,{bt:1})));
  assert.deepEqual(k.rows.map(r=>r.l),['Biển số','Số đăng kiểm','Số khung','Số máy','Hiệu lực từ','Hiệu lực đến']);
  assert.equal(k.rows[1].v,'KC 0000001');assert.equal(k.rows[4].v,'26/03/2026');assert.equal(k.fill,true);assert.ok(!k.rows.some(r=>r.l==='Chủ xe'));
  delete cur.dangkiem_so;assert.equal(ctx.phDocInfo(so,{bt:1}).rows[1].s,'miss');
  /* chạy đúng đoạn tính ô rộng trong mobile.html */
  const mobile=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
  const a=mobile.indexOf('      const wide=d.rows.map('),b=mobile.indexOf('\n',mobile.indexOf('      if(d.fill)',a));assert.ok(a>0&&b>a);
  const layout=(vals,extra={})=>vm.runInNewContext(mobile.slice(a,b)+';wide',{d:{rows:vals.map(v=>({v})),...extra}});
  const long='171/21 Lý Thái Tổ, Phường Buôn Ma Thuột, Tỉnh Đắk Lắk';
  assert.deepEqual(Array.from(layout(['47H04864','10:00 20/12/2026',long,'Va vào xe 47A77762','ĐÀO QUỐC THUẦN'],{fill:true})),[false,false,true,false,false]);
  assert.deepEqual(Array.from(layout(['47H04864','10:00 20/12/2026',long,'Lùi xe va vào cột điện bên đường','ĐÀO QUỐC THUẦN'],{fill:true})),[false,false,true,true,true]);
  assert.deepEqual(Array.from(layout(['47H04864','10:00 20/12/2026','Ngắn','Ngắn','ĐÀO QUỐC THUẦN'],{fill:true})),[false,false,false,false,true]);
  assert.deepEqual(Array.from(layout(['A',long,'B'],{fill:true})),[true,true,true]);
  /* không fill: giữ hành vi cũ */
  assert.deepEqual(Array.from(layout(['A','B','C'])),[false,false,false]);
  assert.deepEqual(Array.from(layout(['A',long],{paired:true})),[false,false]);
});
