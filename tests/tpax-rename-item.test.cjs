'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('tasco-tpax-claims.js','utf8'),css=fs.readFileSync('tasco-tpax-claims.css','utf8');
function context(extra={}){const c={plain:t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase(),...extra};vm.runInNewContext(src.slice(src.indexOf('  let ttNameCatalog='),src.indexOf('  function ttEdit(ix)')),c);return c;}
test('picker filters to valid car catalog codes, rejects ambiguous code, supports accentless search',()=>{
 const c=context(),list=c.ttRenameOptions([{ma:'A',ten:'Ốp cản trước',scope:'car',loai:'PHU'},{ma:'B',ten:'Cửa sau',scope:'car',loai:'CHINH'},{ma:'C',ten:'Giấy tờ',scope:'car',loai:'TAI_LIEU'},{ma:'D',ten:'Xe máy',scope:'motorcycle',loai:'CHINH'},{ma:'X',ten:'Tên 1',scope:'car',loai:'CHINH'},{ma:'X',ten:'Tên 2',scope:'car',loai:'PHU'}]);
 assert.equal(list.length,2);assert.equal(c.ttRenameSearch(list,'op can')[0].ma,'A');assert.equal(c.ttRenameSearch(list,'cua sau')[0].ma,'B');
});
test('name edit limited to before PASC, exact identified vehicle item',()=>{
 const c=context(),rec={detail:{ho_so:{ma_trang_thai:'TPAX/TTHS/04',so_id:123}}},h={bt:1,hang_muc:'OLD',so_id_doi_tuong:'10',loai:'TT',lh_nv:'VCX_MAIN'};
 assert.ok(c.ttRenameEligible(rec,h));assert.ok(!c.ttRenameEligible(rec,{...h,lh_nv:'TNDS_BB_TS'}));
 assert.ok(!c.ttRenameEligible(rec,{...h,bt:undefined}));assert.ok(!c.ttRenameEligible({detail:{ho_so:{ma_trang_thai:'LOCK',so_id:123}}},h));
});
test('choosing name never enqueues, save projects name and same photos before background job',async()=>{
 const so='CASE',h={bt:9,hang_muc:'A',ten:'Old',loai:'TT',so_id_doi_tuong:'10',lh_nv:'VCX_MAIN'},rec={ton_that:[h]},photo={bt:77,loai:'TT',so_id_dt:'10',ma_file:'A',thumb:'same'};
 const jobs=[],versions=[],painted=[],notices=[];let resolveGate,resolveWait;
 const c={openSo:so,lastRec:rec,recBySo:{[so]:rec},ph:{so},TT_MD:[],dEl:()=>null,tpToast:t=>notices.push(t),tpRefreshRelay:n=>{versions.push(n);return new Promise(r=>resolveGate=r)},client:{from:k=>({insert:v=>{jobs.push(v);return {select:()=>({single:async()=>({data:{id:'J'}})})};}})},phWait:()=>new Promise(r=>resolveWait=r)};
 vm.runInNewContext(src.slice(src.indexOf('  const ttRenameTasks='),src.indexOf('  function tonThatHtml(rec)')),c);
 c.ttRenameStart(so,{dry:false,from:'A',to:'B',name:'New',bt:9,object_id:'10',lh_nv:'VCX_MAIN',patch:{}});
 assert.equal(jobs.length,0);assert.equal(c.ttRenameRows(rec,so)[0].ten,'New');assert.equal(rec.ton_that[0].ten,'Old');
 const p=c.ttRenamePhoto(photo,so,rec);assert.equal(p.ma_file,'B');assert.equal(p.bt,77);assert.equal(p.thumb,'same');assert.equal(photo.ma_file,'A');
 assert.equal(c.ttRenamePhoto({...photo,so_id_dt:'OTHER'},so,rec).ma_file,'A');
 assert.equal(c.ttRenamePhoto(photo,'OTHER',rec).ma_file,'A');
 resolveGate();await new Promise(setImmediate);assert.equal(jobs.length,1);assert.equal(versions[0],108);assert.equal(jobs[0].changes.rename.dry,false);
 assert.match(src,/ttCloseEdit\(bg\);ttRenameStart\(so,payload\)/);assert.match(src,/ttRenamePhoto\(x\)/);assert.match(css,/\.tp-rename-picker\.is-keyboard/);assert.match(css,/safe-area-inset-top/);
});
test('native compensation row type CHINH is eligible before PASC and exact search ranks first',()=>{
 const c=context(),rec={detail:{ho_so:{ma_trang_thai:'TPAX/TTHS/04',so_id:123}}},h={bt:1,hang_muc:'OLD',so_id_doi_tuong:'10',loai:'CHINH',lh_nv:'VCX_MAIN'};
 assert.ok(c.ttRenameEligible(rec,h));assert.equal(c.ttRenameSearch([{ma:'Z',ten:'Miếng ốp cản sau trái'},{ma:'A',ten:'Ốp cản sau trái'}],'op can sau trai')[0].ma,'A');
});
test('failed unsent job reverts projection and never queues retry',async()=>{
 const so='CASE',rec={ton_that:[{bt:9,hang_muc:'A',ten:'Old',loai:'TT',so_id_doi_tuong:'10',lh_nv:'VCX_MAIN'}]},notices=[];
 const c={openSo:so,lastRec:rec,recBySo:{[so]:rec},dEl:()=>null,tpToast:t=>notices.push(t),tpRefreshRelay:async()=>{throw Error('Máy offline')}};
 vm.runInNewContext(src.slice(src.indexOf('  const ttRenameTasks='),src.indexOf('  function tonThatHtml(rec)')),c);
 c.ttRenameStart(so,{dry:false,from:'A',to:'B',name:'New',bt:9,object_id:'10',lh_nv:'VCX_MAIN',patch:{}});assert.equal(c.ttRenameRows(rec,so)[0].ten,'New');await new Promise(setImmediate);assert.equal(c.ttRenameRows(rec,so)[0].ten,'Old');assert.equal(notices[0],'Máy offline');
});
test('source committed warning retains name projection rather than reverting a saved rename',async()=>{
 const so='CASE',rec={ton_that:[{bt:9,hang_muc:'A',ten:'Old',loai:'TT',so_id_doi_tuong:'10',lh_nv:'VCX_MAIN'}]},notices=[];
 const c={openSo:so,lastRec:rec,recBySo:{[so]:rec},dEl:()=>null,tpToast:t=>notices.push(t),tpRefreshRelay:async()=>{},loadExtra:async()=>true,phLoad:async()=>true,client:{from:()=>({insert:()=>({select:()=>({single:async()=>({data:{id:'J'}})})}),select:()=>({eq:()=>({maybeSingle:async()=>({data:{status:'error',result:'TPAX đã đổi tên; cần kiểm tra ảnh.'}})})})})},phWait:async()=>({ok:false,msg:'warn'})};
 vm.runInNewContext(src.slice(src.indexOf('  const ttRenameTasks='),src.indexOf('  function tonThatHtml(rec)')),c);
 c.ttRenameStart(so,{dry:false,from:'A',to:'B',name:'New',bt:9,object_id:'10',lh_nv:'VCX_MAIN',patch:{}});await new Promise(setImmediate);
 assert.equal(c.ttRenameRows(rec,so)[0].ten,'New');assert.match(notices[0],/TPAX đã đổi tên/);
});
test('pending name matches unique logical row when TPAX changes sequential row ID',()=>{
 const so='CASE',h={bt:10,inspection_bt:3,hang_muc:'A',ten:'Old',loai:'TT',so_id_doi_tuong:'10',lh_nv:'VCX_MAIN'},rec={ton_that:[h]},c={openSo:so,lastRec:rec,recBySo:{[so]:rec},dEl:()=>null,tpToast(){},tpRefreshRelay:()=>new Promise(()=>{})};
 vm.runInNewContext(src.slice(src.indexOf('  const ttRenameTasks='),src.indexOf('  function tonThatHtml(rec)')),c);
 c.ttRenameStart(so,{dry:false,from:'A',to:'B',name:'New',bt:10,inspection_bt:3,object_id:'10',lh_nv:'VCX_MAIN',patch:{}});
 assert.equal(c.ttRenameRows(rec,so)[0].ten,'New');
 const updated={ton_that:[{...h,bt:11,inspection_bt:4}]};
 assert.equal(c.ttRenameRows(updated,so)[0].ten,'New');
 const duplicate={ton_that:[h,{...h,bt:11}]};
 assert.ok(c.ttRenameRows(duplicate,so).every(x=>x.ten==='Old'));
 assert.match(src,/inspection_bt:h\.inspection_bt==null/);
 assert.match(src,/await tpRefreshRelay\(108\)/);
 assert.match(css,/\.tp-tte-options/);
});
test('catalog search caches unicode normalization and caps results without losing exact matches',()=>{
 let calls=0;const c=context({plain:t=>{calls++;return String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}});
 const list=[...Array.from({length:10000},(_,i)=>({ma:'P'+i,ten:'Ốp cản sau trái mẫu '+i})),{ma:'EXACT',ten:'Ốp cản sau trái'}];
 assert.equal(c.ttRenameSearch(list,'op can sau trai')[0].ma,'EXACT');
 const initial=calls;
 for(let i=0;i<20;i++)assert.equal(c.ttRenameSearch(list,'op can').length,60);
 assert.equal(calls-initial,20);
});
test('b426: tab TPAX chưa ở màn Hồ sơ giám định trả tên cũ, báo rõ cách xử lý và giữ thông báo lâu',async()=>{
 const so='TPAX/XCG-01/2026/0010317',rec={ton_that:[{bt:9,hang_muc:'A',ten:'Old',loai:'TT',so_id_doi_tuong:'10',lh_nv:'VCX_MAIN'}]},notices=[];
 const c={openSo:so,lastRec:rec,recBySo:{[so]:rec},dEl:()=>null,tpToast:(t,ms)=>notices.push({t,ms}),tpRefreshRelay:async()=>{},loadExtra:async()=>true,phLoad:async()=>true,
  client:{from:()=>({insert:()=>({select:()=>({single:async()=>({data:{id:'J'}})})}),select:()=>({eq:()=>({maybeSingle:async()=>({data:{status:'error',result:'Trang TPAX chưa nạp chức năng đổi tên.'}})})})})},phWait:async()=>({ok:false,msg:'x'})};
 vm.runInNewContext(src.slice(src.indexOf('  const ttRenameTasks='),src.indexOf('  function tonThatHtml(rec)'))+';this.ttRenameMsg=ttRenameMsg;',c);
 c.ttRenameStart(so,{dry:false,from:'A',to:'B',name:'New',bt:9,object_id:'10',lh_nv:'VCX_MAIN',patch:{}});
 await new Promise(setImmediate);await new Promise(setImmediate);
 assert.equal(c.ttRenameRows(rec,so)[0].ten,'Old');
 assert.equal(notices.length,1);assert.match(notices[0].t,/Chưa đổi tên, TPAX chưa ghi gì/);assert.match(notices[0].t,/Hồ sơ giám định/);assert.ok(notices[0].t.includes(so));assert.equal(notices[0].ms,9000);
 assert.equal(c.ttRenameMsg('Không chạy được đổi tên trong tab TPAX.',so),c.ttRenameMsg('Trang TPAX chưa nạp chức năng đổi tên.',so));
 assert.equal(c.ttRenameMsg('Tên mới đã có trên cùng xe. Không gộp hai hạng mục.',so),'Tên mới đã có trên cùng xe. Không gộp hai hạng mục.');
 assert.match(src,/function tpToast\(t,ms\)\{if\(root\.toast&&!ms\)/);
});
