/* b279: Tài liệu bồi thường (PDF TPAX sau khi duyệt). Chỉ đọc, PDF giữ trong bộ nhớ phiên. Dữ liệu giả, không đặt lệnh thật. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G=require('../tasco-tpax-gcn.js');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);const j=src.indexOf(b,i+5);assert.ok(j>i,b);return src.slice(i,j);};
const NAMES=['Giấy chứng nhận bảo hiểm','BM.TPAX.XCG.01.07 Đề xuất phương án sửa chữa','BM.TPAX.XCG.01.08 Thông báo duyệt phương án sửa chữa','BM.TPAX.XCG.01.13 Thông báo giải quyết bồi thường','BM.TPAX.XCG.01.14 Bảo lãnh thanh toán','BM.TPAX.XCG.01.10 Tờ trình bồi thường'];
const doc=name=>({name,buffer:new ArrayBuffer(3000)});
test('xếp PDF vào đúng 6 ô theo tên TPAX, mẫu cụ thể trước GCN',()=>{
  assert.deepEqual(NAMES.map(G.btSlot),['gcn','0107','0108','0113','0114','0110']);
  assert.equal(G.btSlot('Tờ trình bồi thường'),'0110');assert.equal(G.btSlot('Ảnh tổng thể'),'');
  assert.ok(NAMES.every(n=>G.matches('btdocs',n)));assert.equal(G.matches('btdocs','Biên bản giám định'),false);
  const s=G.btSlots([doc(NAMES[4]),doc(NAMES[0])]);assert.deepEqual(s.map(x=>!!x.doc),[true,false,false,false,true,false]);
  assert.equal(G.TYPES.btdocs,'Tài liệu bồi thường');
});
function setup({status='Đã duyệt bảo lãnh',loads={}}={}){
  const SO='TPAX/XCG-01/2026/0011111',calls=[],paints={n:0};
  const ctx={root:{TascoTpaxGcn:G,TascoForms:{preparePrivatePdf(){},openPrivatePdf:(n,b,id)=>calls.push(['open',n,id])}},openSo:SO,dvTab:'duyet',
    rows:[{so_hs:SO,trang_thai:status,bien_xe:'47A78866'}],recBySo:{},clean:s=>String(s||'').trim(),esc:String,svg:p=>'<svg>'+p+'</svg>',
    isWaitingApproval:t=>/^chờ .*duyệt/i.test(t),TI:{hop_dong:'<svg h/>'},DGI:{sync:'<svg s/>',warn:'<svg w/>'},I:{chev:'<svg c/>'},
    dgPaint(){paints.n++;},tpToast(){},setTimeout:fn=>fn(),gcnSession:async()=>'owner',client:{},
    gcnCache:{load:async(_c,_o,_so,type,opt)=>{calls.push(['load',type,!!opt?.refresh]);const r=loads[type];return typeof r==='function'?r():r||{failed:true,message:'TPAX chưa có PDF.'};}}};
  vm.createContext(ctx);vm.runInContext(take('  const btdS=new Map(),btdAuto=new Set();','  /* ---------- Sửa thông tin tai nạn'),ctx);
  return {ctx,SO,calls,paints};
}
const flush=()=>new Promise(r=>setImmediate(r));
test('hồ sơ đã duyệt: tự lấy một lần bằng lệnh btdocs, hiện đủ tài liệu, bấm để xem',async()=>{
  const {ctx,SO,calls}=setup({loads:{btdocs:{docs:NAMES.map(doc)}}});
  ctx.btdHtml(SO);await flush();
  assert.deepEqual(calls.filter(c=>c[0]==='load').map(c=>c[1]),['btdocs','tb','bb']);
  const h=ctx.btdHtml(SO);
  assert.match(h,/Tài liệu bồi thường/);assert.match(h,/6\/8 tài liệu/);assert.equal((h.match(/class="is-has"/g)||[]).length,6);
  assert.equal((h.match(/data-btd-share=/g)||[]).length,6);assert.match(h,/Lấy lại/);
  ctx.btdHtml(SO);await flush();assert.equal(calls.filter(c=>c[0]==='load').length,3);   // không tự lấy lại
  ctx.btdOpen('0114');assert.deepEqual(calls.at(-1),['open',NAMES[4],SO+'|btd-0114']);
});
test('extension chưa có btdocs: lấy tạm GCN và Tờ trình bồi thường, các mẫu khác ghi cần cập nhật extension',async()=>{
  const {ctx,SO,calls}=setup({loads:{btdocs:{failed:true,message:'Loại PDF không hợp lệ.'},gcn:{docs:[doc('Giấy chứng nhận điện tử')]},pascbt:{docs:[doc('Tờ trình bồi thường')]}}});
  await ctx.btdLoad(SO,true);
  assert.deepEqual(calls.filter(c=>c[0]==='load').map(c=>c[1]),['btdocs','tb','bb','gcn','pascbt']);   // b392: tb, bb gửi ngay cùng btdocs
  const h=ctx.btdHtml(SO);
  assert.match(h,/2\/8 tài liệu/);assert.match(h,/BM\.TPAX\.XCG\.01\.10 Tờ trình bồi thường<\/b><small>PDF gốc/);
  assert.doesNotMatch(h,/Cần cập nhật extension|docs\//);assert.match(h,/chưa lấy được các mẫu 01\.07, 01\.08, 01\.13, 01\.14/);
});
test('lỗi khác thì báo đúng câu của máy trung gian',async()=>{
  const a=setup({loads:{btdocs:{failed:true,message:'Máy trung gian chưa mở TPAX.'}}});
  await a.ctx.btdLoad(a.SO);const h=a.ctx.btdHtml(a.SO);assert.match(h,/Chưa lấy được/);assert.match(h,/Máy trung gian chưa mở TPAX\./);assert.doesNotMatch(h,/is-has/);
});
for(const status of ['Chờ duyệt PASC','Đã giám định chi tiết','Đang giám định','Từ chối duyệt',''])
test('b289: trạng thái "'+status+'" vẫn mở được; không tự lấy nền, mở bảng mới lấy',async()=>{
  const none={failed:true,message:'TPAX chưa có tài liệu bồi thường của hồ sơ này.'};
  const {ctx,SO,calls}=setup({status,loads:{btdocs:none,gcn:{docs:[doc('GCN điện tử 123.pdf')]},tb:{docs:[doc('Thông báo tai nạn')]},bb:{docs:[doc('Biên bản giám định')]}}});
  assert.match(ctx.btdHtml(SO),/Tài liệu bồi thường/);ctx.btdKick(SO);await flush();assert.equal(calls.length,0);   // chỉ vẽ / chuyển tab thì không gọi máy trung gian
  await ctx.btdOpened(SO);
  assert.deepEqual(calls.map(c=>c[1]),['btdocs','tb','bb','gcn']);
  const h=ctx.btdHtml(SO);
  assert.match(h,/3\/8 tài liệu/);assert.equal((h.match(/<li /g)||[]).length,3);assert.doesNotMatch(h,/Chưa có trên TPAX|is-none|01\.07/);assert.match(h,/Hồ sơ chưa duyệt xong: 5 mẫu chưa có trên TPAX/);assert.doesNotMatch(h,/Chưa lấy được|tp-btd-msg/);
  ctx.btdOpen('gcn');assert.deepEqual(calls.at(-1),['open','Giấy chứng nhận bảo hiểm',SO+'|btd-gcn']);
  const n=calls.length;await ctx.btdOpened(SO);assert.equal(calls.length,n);   // mở lại ngay: dùng bản vừa lấy
});
test('b289: bản lấy lúc chưa duyệt được lấy lại khi hồ sơ đã duyệt; bản lỗi mở lại thì thử lại',async()=>{
  let docs=null;
  const {ctx,SO,calls}=setup({status:'Chờ duyệt bồi thường',loads:{btdocs:()=>docs?{docs}:{failed:true,message:'Máy trung gian chưa mở TPAX.'}}});
  await ctx.btdOpened(SO);assert.match(ctx.btdHtml(SO),/Chưa lấy được/);
  docs=[doc(NAMES[1])];await ctx.btdOpened(SO);assert.match(ctx.btdHtml(SO),/1\/8 tài liệu/);
  docs=NAMES.map(doc);ctx.rows[0].trang_thai='Đã duyệt bồi thường';await ctx.btdOpened(SO);
  assert.match(ctx.btdHtml(SO),/6\/8 tài liệu/);assert.doesNotMatch(ctx.btdHtml(SO),/Hồ sơ chưa duyệt xong/);
  assert.deepEqual(calls.filter(c=>c[1]==='btdocs').map(c=>c[2]),[false,true,true]);
});
test('nối vào luồng: duyệt xong đọc lại trạng thái thì lấy tài liệu; khối nằm đầu tab Duyệt giá và màn bồi thường',()=>{
  assert.match(src,/if\(fresh&&openSo===so&&typeof btdKick==='function'\)btdKick\(so,true\);/);
  assert.match(src,/data-btd-head aria-label="Tài liệu bồi thường"[^>]*hidden>/);assert.match(src,/if\(e\.target\.closest\('\[data-btd-head\]'\)\)return btdSheet\(\);/);
  assert.match(src,/btdAuto\.add\(so\);return void btdLoad\(so,true\);/);
  assert.doesNotMatch(src,/hs\.top\+btd|return btd\+/);
  for(const r of [/\.tp-btd\{/,/\.tp-btd-pdf\{/,/html\.dark \.tp-btd-pdf/,/prefers-reduced-motion:reduce\)\{\.tp-btd/])assert.match(css,r);
  assert.ok(fs.existsSync(require.resolve('../docs/tpax-tai-lieu-boi-thuong.md')));
});

test('b282: thông báo tai nạn và biên bản giám định nằm trong bảng, bấm xem được',async()=>{
  const {ctx,SO,calls}=setup({loads:{btdocs:{docs:NAMES.map(doc)},tb:{docs:[doc('Thông báo tai nạn')]},bb:{docs:[doc('Biên bản giám định')]}}});
  await ctx.btdLoad(SO);const h=ctx.btdHtml(SO);
  assert.equal((h.match(/data-btd-share=/g)||[]).length,8);assert.match(h,/8\/8 tài liệu/);
  ctx.btdOpen('bb');assert.deepEqual(calls.at(-1),['open','Biên bản giám định',SO+'|btd-bb']);
});

test('b391: mẫu chưa có trên TPAX bị ẩn khỏi danh sách, chỉ còn một dòng ghi chú đếm; dòng lỗi lấy vẫn hiện',async()=>{
  const {ctx,SO}=setup({loads:{btdocs:{docs:[doc(NAMES[0]),doc(NAMES[5])]},tb:{docs:[doc('Thông báo tai nạn')]},bb:{failed:true,message:'Máy trung gian chưa mở TPAX.'}}});
  await ctx.btdLoad(SO);const h=ctx.btdHtml(SO);
  assert.equal((h.match(/class="is-has"/g)||[]).length,3);assert.doesNotMatch(h,/01\.07|01\.08|01\.13|01\.14|Chưa có trên TPAX/);
  assert.match(h,/Biên bản giám định<\/b><small>Máy trung gian chưa mở TPAX\./);
  assert.match(h,/<p class="tp-btd-note">4 mẫu chưa có trên TPAX\.<\/p>/);
  const all=setup({loads:{btdocs:{docs:NAMES.map(doc)},tb:{docs:[doc('Thông báo tai nạn')]},bb:{docs:[doc('Biên bản giám định')]}}});
  await all.ctx.btdLoad(all.SO);assert.doesNotMatch(all.ctx.btdHtml(all.SO),/tp-btd-note/);
});

test('b392: gửi btdocs, tb, bb cùng lúc (không đợi lệnh trước xong), tệp về trước hiện trước',async()=>{
  const gate={},open=t=>new Promise(r=>{gate[t]=r;});
  const {ctx,SO,calls}=setup({loads:{btdocs:()=>open('btdocs'),tb:()=>open('tb'),bb:()=>open('bb')}});
  const p=ctx.btdLoad(SO);await flush();
  assert.deepEqual(calls.filter(c=>c[0]==='load').map(c=>c[1]),['btdocs','tb','bb']);   // cả 3 lệnh đã tạo trước khi lệnh nào xong
  gate.tb({docs:[doc('Thông báo tai nạn')]});await flush();
  let h=ctx.btdHtml(SO);assert.match(h,/Đã về 1 tài liệu, đang lấy tiếp/);assert.match(h,/Thông báo tai nạn<\/b><small>PDF gốc/);assert.match(h,/data-btd-share="tb"/);
  gate.btdocs({docs:NAMES.map(doc)});await flush();assert.match(ctx.btdHtml(SO),/Đã về 7 tài liệu/);
  gate.bb({failed:true,message:'Máy trung gian chưa mở TPAX.'});await p;
  h=ctx.btdHtml(SO);assert.match(h,/7\/8 tài liệu/);assert.match(h,/Biên bản giám định<\/b><small>Máy trung gian chưa mở TPAX\./);
});
test('b392: hỏi trạng thái lệnh PDF dày lúc đầu (0,6 giây), thưa dần (1,5 giây)',()=>{
  const g=fs.readFileSync(require.resolve('../tasco-tpax-gcn.js'),'utf8');
  assert.match(g,/POLL_FAST=600,POLL_SLOW=1500/);assert.match(g,/await wait\(interval\?\?\(i<POLL_FAST_N\?POLL_FAST:POLL_SLOW\)\);/);
});
