const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const D=require('../tasco-tpax-dg.js');
const S=require('../tasco-tpax-sync.js');

const SO='TPAX/XCG-01/2026/0007884',SDT='20261223023719';
const hm=(stt,code,ten,pa,dx,duyet)=>({stt,hang_muc:code,ten_hang_muc:ten,lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,thay_the_sc:pa,muc_do_ten:'Vỡ',
  tien_vtu_dx:dx[0],tien_nhan_cong_dx:dx[1],tien_khac_dx:dx[2],tien_vtu_duyet:duyet[0],tien_nhan_cong_duyet:duyet[1],tien_khac_duyet:duyet[2],tien_giam_gia:0,tien_gd:0});
const V=()=>({so_hs:SO,hang_muc:[
  hm(1,'HM1','Cản trước','T',[1000000,200000,300000],[1000000,200000,300000]),
  hm(2,'HM2','Đèn pha trái','T',[2000000,100000,0],[2000000,100000,0]),
  hm(3,'HM3','Ca lăng','S',[0,150000,250000],[0,150000,250000])],
  bang_gia:{vcx:{pt_giam_gia_vtu:0,pt_giam_gia_nhan_cong:0,pt_giam_gia_khac:0,pt_khau_hao:0}},tinh_toan:{ls_duyet:{}}});
const REQ=[{k:'gplx',l:'Bằng lái xe',re:/bang lai|\bgplx\b/},{k:'dk',l:'Đăng kiểm xe',re:/dang kiem/,not:/\btem\b/},{k:'tem',l:'Tem đăng kiểm',re:/\btem\b/},{k:'bg',l:'Báo giá',re:/bao gia|du toan/}];
const m4=(vt,nc,son)=>({x:0,nc,vt,son});
const ext=(id,name,pa,a,more)=>Object.assign({id,name,sub:'Vỡ',pa,p:a,a,q:m4(0,0,0),sourceA:a,d:0,d0:0,dr:0,src:'table',ok:false,returned:false},more||{});
const payload=()=>({version:1,key:SO,tpax:SO,pasc:'',returnReason:'',reviewHistory:[{at:1,lines:[]}],
  lines:[ext('lmxy1jlei3','Cản trước','Thay thế',m4(1000000,200000,300000)),ext('abcde12fgh','Đèn pha trái','Thay thế',m4(2000000,100000,0)),ext('qwerty9z1x','Ca lăng','Sửa chữa',m4(0,150000,250000))],
  docs:[{id:'img:bang lai xe',name:'Bằng lái xe',kind:'img',st:'',note:''},{id:'img:bang lai xe mat sau',name:'Bằng lái xe mặt sau',kind:'img',st:'',note:''},
    {id:'img:tem dang kiem',name:'Tem đăng kiểm',kind:'img',st:'ok',note:''},{id:'img:dang kiem xe',name:'Đăng kiểm xe',kind:'img',st:'',note:''},
    {id:'print:bm.tpax.xcg.01.07 de xuat phuong an sua chua',name:'BM.TPAX.XCG.01.07 Đề xuất phương án sửa chữa',kind:'print',st:'ok',note:''}]});
const LINE_KEYS=new Set(['id','name','sub','pa','p','a','q','sourceA','d','d0','dr','src','ok','returned','returnNote']);
const DOC_KEYS=new Set(['id','name','kind','st','note']);
const onlyKnown=p=>{p.lines.forEach(l=>Object.keys(l).forEach(k=>assert.ok(LINE_KEYS.has(k),'trường lạ ở dòng: '+k)));p.docs.forEach(d=>Object.keys(d).forEach(k=>assert.ok(DOC_KEYS.has(k),'trường lạ ở giấy tờ: '+k)));};

test('id giấy tờ giống cách extension đặt',()=>{
  assert.equal(S.fold('Báo giá/dự toán sửa chữa'),'bao gia du toan sua chua');
  assert.equal(S.fold('BM.TPAX.XCG.01.07 Đề xuất phương án sửa chữa'),'bm.tpax.xcg.01.07 de xuat phuong an sua chua');
  assert.equal(S.paCode('Thay thế'),'T');assert.equal(S.paTxt('S'),'Sửa chữa');
});

test('ghép dòng theo tên + mức độ, trùng tên theo thứ tự, rồi chỉ theo tên',()=>{
  const rows=[{id:'a',name:'Cửa',sub:'Móp'},{id:'b',name:'Cửa',sub:'Móp'},{id:'c',name:'Gương',sub:'Vỡ'}];
  const e=[{id:'1',name:'cửa',sub:'móp'},{id:'2',name:'Gương',sub:'Xước'},{id:'3',name:'Cửa',sub:'Móp'}];
  const p=S.matchLines(e,rows).map(x=>x.row.id+'='+x.ext.id).sort();
  assert.deepEqual(p,['a=1','b=3','c=2']);
});

test('kéo về lần đầu: lấy phần đã duyệt trên máy tính vào app (giá, giảm đều, duyệt, trả lại, giấy tờ)',()=>{
  const rows=D.toRows(V()),p=payload();
  p.lines[1]=Object.assign(p.lines[1],{a:m4(1800000,100000,0),d:190000,dr:0.1,ok:true});
  p.lines[2]=Object.assign(p.lines[2],{returned:true,returnNote:'Không liên quan vụ'});
  p.docs[1].st='bad';p.docs[1].note='Hết hạn';p.docs[3].st='ok';
  const r=S.pullApply({rows,marks:{},payload:p,base:null,D,req:REQ,remoteAt:'2026-12-22T08:00:00Z',localAt:''});
  assert.equal(r.applied,2);
  assert.equal(rows[1].a.vt,1800000);assert.equal(rows[1].ok,true);assert.equal(D.discount(rows[1]),190000);
  assert.equal(rows[2].returned,true);assert.equal(rows[2].returnNote,'Không liên quan vụ');
  assert.deepEqual([r.marks.gplx.m,r.marks.gplx.note],['bad','Hết hạn']);
  assert.equal(r.marks.dk.m,'ok');assert.equal(r.marks.tem.m,'ok');
  assert.equal(r.marks.bg,undefined);
  /* đẩy lên ngay sau đó: không có gì khác -> không ghi */
  assert.equal(S.buildPayload({so:SO,rows,marks:r.marks,prev:p,base:r.base,D,req:REQ}).changed,false);
});

test('kéo về lần đầu khi app có phần sửa mới hơn: giữ phần của app; cũ hơn: lấy bản máy tính',()=>{
  const p=payload();p.lines[0]=Object.assign(p.lines[0],{a:m4(900000,200000,300000),ok:true});
  let rows=D.toRows(V());D.setAmount(rows[0],'vt',800000);
  let r=S.pullApply({rows,marks:{gplx:{m:'ok',at:'2026-12-22T09:00:00Z'}},payload:Object.assign(p,{}),base:null,D,req:REQ,remoteAt:'2026-12-22T08:00:00Z',localAt:'2026-12-22T09:00:00Z'});
  assert.equal(r.kept,1);assert.equal(rows[0].a.vt,800000);assert.equal(r.marks.gplx.m,'ok');
  rows=D.toRows(V());D.setAmount(rows[0],'vt',800000);
  r=S.pullApply({rows,marks:{},payload:p,base:null,D,req:REQ,remoteAt:'2026-12-22T10:00:00Z',localAt:'2026-12-22T09:00:00Z'});
  assert.equal(r.applied,1);assert.equal(rows[0].a.vt,900000);assert.equal(rows[0].ok,true);
});

test('đẩy lên: chỉ đổi dòng app đã sửa, giữ id dòng và các khoá khác, không thêm trường lạ',()=>{
  const rows=D.toRows(V()),p=payload();
  const r=S.pullApply({rows,marks:{},payload:p,base:null,D,req:REQ,remoteAt:'2026-12-22T08:00:00Z'});
  D.setAmount(rows[2],'son',200000);rows[2].ok=true;D.quick(rows[0],10);
  const marks={gplx:{m:'bad',note:'Mờ'},bg:{m:'ok'}};
  const b=S.buildPayload({so:SO,rows,marks,prev:p,base:r.base,D,req:REQ});
  assert.equal(b.changed,true);
  const L=b.payload.lines;
  assert.deepEqual(L.map(l=>l.id),['lmxy1jlei3','abcde12fgh','qwerty9z1x']);
  assert.equal(L[2].a.son,200000);assert.equal(L[2].ok,true);assert.equal(L[2].pa,'Sửa chữa');
  assert.equal(L[0].dr,0.1);assert.equal(L[0].d,150000);
  assert.deepEqual(L[1],p.lines[1]);
  assert.deepEqual(Object.keys(L[2].a),['x','nc','vt','son']);
  assert.deepEqual(b.payload.reviewHistory,p.reviewHistory);
  /* giấy tờ: áp cho mọi mặt của cùng loại; Báo giá chưa có trên extension -> thêm mục đúng tên nhóm TPAX */
  const d=b.payload.docs;
  assert.deepEqual(d.slice(0,2).map(x=>[x.st,x.note]),[['bad','Mờ'],['bad','Mờ']]);
  assert.deepEqual(d[d.length-1],{id:'img:bao gia du toan sua chua',name:'Báo giá/dự toán sửa chữa',kind:'img',st:'ok',note:''});
  onlyKnown(b.payload);
  /* bản gốc không bị sửa */
  assert.equal(p.lines[2].a.son,250000);assert.equal(p.docs[0].st,'');
});

test('đẩy lên: dòng máy tính mới đổi sau lần kéo (app chưa đụng) giữ nguyên',()=>{
  const rows=D.toRows(V()),p=payload();
  const r=S.pullApply({rows,marks:{},payload:p,base:null,D,req:REQ,remoteAt:'2026-12-22T08:00:00Z'});
  const p2=payload();p2.lines[1]=Object.assign(p2.lines[1],{a:m4(1500000,100000,0),ok:true});
  D.setAmount(rows[0],'nc',100000);
  const b=S.buildPayload({so:SO,rows,marks:{},prev:p2,base:r.base,D,req:REQ});
  assert.equal(b.payload.lines[1].a.vt,1500000);assert.equal(b.payload.lines[1].ok,true);
  assert.equal(b.payload.lines[0].a.nc,100000);
});

test('hồ sơ chưa có trên máy tính: tạo bản đúng định dạng extension',()=>{
  const rows=D.toRows(V());rows[1].ok=true;D.setAmount(rows[0],'vt',900000);
  let n=0;const rnd=()=>((n++*7)%36)/36;
  const b=S.buildPayload({so:SO,rows,marks:{gplx:{m:'ok'}},prev:null,base:{lines:{},docs:{}},D,req:REQ,rnd});
  assert.equal(b.changed,true);
  const p=b.payload;
  assert.deepEqual([p.version,p.key,p.tpax,p.pasc,p.returnReason],[1,SO,SO,'','']);
  assert.equal(p.lines.length,2);
  p.lines.forEach(l=>assert.match(l.id,/^[a-z][a-z0-9]{9}$/));
  assert.notEqual(p.lines[0].id,p.lines[1].id);
  assert.deepEqual(p.lines[0].sourceA,{x:0,nc:200000,vt:1000000,son:300000});
  assert.equal(p.lines[0].src,'table');
  assert.deepEqual(p.docs,[{id:'img:bang lai xe',name:'Bằng lái xe',kind:'img',st:'ok',note:''}]);
  onlyKnown(p);
});

test('ghi lên Supabase: sửa có điều kiện revision, hết khớp = xung đột; chưa có dòng thì thêm',async()=>{
  const calls=[];
  const q=res=>{const o={_f:[],update(v){calls.push(['update',v]);return o;},insert(v){calls.push(['insert',v]);return o;},eq(k,v){o._f.push([k,v]);return o;},select(){return o;},single(){return Promise.resolve(res());},then(f,r){return Promise.resolve(res()).then(f,r);}};return o;};
  let next=()=>({data:[{revision:8,updated_at:'x'}],error:null});
  S.setClient({auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}})},from(){const o=q(()=>next());calls.push(['f',o._f]);return o;}});
  let r=await S.saveRow(SO,{lines:[]},7);
  assert.equal(r.ok,true);assert.equal(r.row.revision,8);
  assert.equal(calls[1][0],'update');assert.equal(calls[1][1].revision,8);
  assert.deepEqual(calls[0][1],[['user_id','u1'],['claim_code',SO],['revision',7]]);
  next=()=>({data:[],error:null});
  r=await S.saveRow(SO,{lines:[]},7);assert.equal(r.conflict,true);
  calls.length=0;next=()=>({data:{revision:1,updated_at:'y'},error:null});
  r=await S.saveRow(SO,{lines:[]},null);
  assert.equal(r.ok,true);assert.deepEqual(calls[1],['insert',{user_id:'u1',claim_code:SO,payload:{lines:[]},revision:1}]);
  next=()=>({data:null,error:{code:'23505',message:'duplicate key'}});
  r=await S.saveRow(SO,{lines:[]},null);assert.equal(r.conflict,true);
  S.setClient(null);
});

test('app nạp file đồng bộ trước claims.js; tab Duyệt giá có thanh đồng bộ',()=>{
  const html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
  const a=html.indexOf('<script src="tasco-tpax-sync.js'),b=html.indexOf('<script src="tasco-tpax-claims.js');
  assert.ok(a>0&&b>a);
  const js=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  assert.match(js,/notices\+\(typeof syBarHtml===.function.\?syBarHtml\(so\):..\)\+seg/);
  assert.match(js,/function tpCfgSet[\s\S]*?syMenuItem\(item\)[\s\S]*?data-an-settings/);
  assert.match(js,/setInterval\(\(\)=>syTick\(false\),SY_POLL\)/);
  assert.match(js,/if\(st\.v\)syPull\(so\);/);
  assert.ok(!/password[^;]{0,40}localStorage|localStorage[^;]{0,60}password/i.test(js),'không lưu mật khẩu');
  const sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
  assert.match(sw,/tasco-tpax-sync\.js\?v=3/);
});

test('Realtime: nghe theo user_id, chỉ báo claim_code + revision, huỷ được',async()=>{
  let filt=null,removed=0,handler=null;
  const ch={on(ev,f,cb){filt=f;handler=cb;return ch;},subscribe(cb){cb('SUBSCRIBED');return ch;}};
  S.setClient({auth:{getSession:async()=>({data:{session:{access_token:'t',user:{id:'u9'}}}})},realtime:{setAuth(){}},channel:()=>ch,removeChannel(){removed++;}});
  const got=[],sts=[];
  const off=await S.watch(c=>got.push(c),s=>sts.push(s));
  assert.deepEqual(filt,{event:'*',schema:'public',table:'tpax_review_sync',filter:'user_id=eq.u9'});
  handler({new:{claim_code:SO,revision:5,updated_at:'z',payload:{big:1}}});
  assert.deepEqual(got,[{claim_code:SO,revision:5,updated_at:'z'}]);assert.deepEqual(sts,['SUBSCRIBED']);
  off();assert.equal(removed,1);
  S.setClient(null);
});
