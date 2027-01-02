'use strict';
/* b276: màn Đẩy lên TPAX của giám định từ xa: thẻ chờ xanh đậm đồng bộ với Lưu & duyệt, và ô chọn gara từ danh mục trong hệ thống */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P=require('../tasco-remote-push.js');
const js=fs.readFileSync(__dirname+'/../tasco-tpax-claims.js','utf8'),css=fs.readFileSync(__dirname+'/../tasco-tpax-claims.css','utf8'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
const part=(a,b)=>{const i=js.indexOf(a);assert.ok(i>0,a);const j=js.indexOf(b,i);assert.ok(j>i,b);return js.slice(i,j);};

test('danh mục gara: gộp cách ghi, ưu tiên tên trên TPAX, gợi ý theo gara hồ sơ nguồn',()=>{
  const L=P.garageList({tpax:['CÔNG TY TNHH CARPLA ĐẮK LẮK','Carpla Đắk Lắk','Carpla Đắk Lắk','Gara Toyota Đắk Lắk','Toyota Đắk Lắk','',null],
    manage:['Carpla Đắk Lắk','Honda Ô tô Đắk Lắk','  '],hints:['Carpla Đắk Lắk',undefined]});
  assert.deepEqual(L.tpax.map(x=>[x.name,x.n]),[['Carpla Đắk Lắk',3],['Gara Toyota Đắk Lắk',2]]);
  assert.deepEqual(L.manage.map(x=>x.name),['Honda Ô tô Đắk Lắk'],'Quản lý gara bỏ gara đã có trên TPAX');
  assert.deepEqual(L.sug.map(x=>x.name),['Carpla Đắk Lắk']);
  assert.equal(P.garaKey('Garage Ô tô Carpla - Đắk Lắk'),'carpla dak lak');
  /* gợi ý một phần tên: hồ sơ nguồn ghi ngắn, TPAX ghi dài hơn */
  assert.deepEqual(P.garageList({tpax:['Carpla Đắk Lắk - Buôn Ma Thuột'],hints:['Carpla']}).sug.map(x=>x.name),['Carpla Đắk Lắk - Buôn Ma Thuột']);
  assert.deepEqual(P.garageList({tpax:['Toyota Đắk Lắk'],hints:['Carpla']}).sug,[]);
  assert.deepEqual(P.garageList({}).tpax,[]);
});

test('thẻ chờ chuẩn bị: từng bước chờ / đang chạy / xong, đồng hồ, vòng xoay giữ nhịp qua các lần vẽ lại',()=>{
  const src=part('  const RP_FX=','  function rpHtml(');
  const ctx={RP:()=>P,I:{up:'<svg/>'},esc:s=>String(s),Date,setInterval:()=>1,clearInterval:()=>{}};
  vm.runInNewContext(src+';this.fx=rpFxHtml;this.clk=rpFxClock;',ctx);
  const m={st:'load',fx:'prep',step:'prereq',msg:'Đang kiểm tra điều kiện phân công giám định trực tiếp từ TPAX…',src:{kase:{hangMucYeuCauAnh:[{tenHangMuc:'Đăng ký xe'}]}},bg:{isConnected:true,querySelector:()=>null}};
  ctx.clk(m);assert.ok(m.fxT0>0);assert.equal(m.fxKind,'load:prep');
  const out=ctx.fx(m);
  assert.match(out,/class="tp-load-card tp-dg-runcard tp-rp-fxcard is-busy"/);
  assert.match(out,/<span class="tp-load-orbit" aria-hidden="true"><i style="animation-delay:-\d+ms">/);
  assert.match(out,/<li class="is-ok"><i aria-hidden="true"><\/i><span>Tìm hồ sơ TPAX/);
  assert.match(out,/<li class="is-run"><i aria-hidden="true" style="animation-delay:-\d+ms"><\/i><span>Kiểm tra điều kiện phân công giám định/);
  assert.match(out,/<li class="is-wait"><i aria-hidden="true"><\/i><span>Xem giấy tờ, ảnh đã có trên TPAX/);
  assert.ok(!out.includes('Tra mã hạng mục'),'không có ảnh tổn thất thì không có bước tra mã');
  assert.match(out,/data-rp-fx-time>0:0\d</);
  m.fxShown=true;assert.match(ctx.fx(m),/tp-rp-fxcard is-busy is-still/);
  m.st='ready';ctx.clk(m);assert.equal(m.fxT0,0);assert.equal(m.fxKind,'');
  /* lưu đại diện có bộ bước riêng */
  const p={st:'load',fx:'person',step:'save',msg:'',src:{kase:{}},bg:m.bg};ctx.clk(p);
  assert.match(ctx.fx(p),/Đang lưu lên TPAX[\s\S]*is-ok[^]*Đối chiếu hồ sơ nhận[\s\S]*is-run[^]*Lưu bên tham gia trên TPAX/);
});

test('màn đẩy dùng thẻ chờ mới, không còn vòng xoay mảnh trên nền trắng; bước được đánh dấu theo luồng sẵn có',()=>{
  assert.ok(js.includes("if(m.st==='load')return head+'<div class=\"tp-vb tp-rp\">'+hero+rpFxHtml(m)+'</div>';"));
  assert.ok(!js.includes('tp-rp-wait'),'bỏ khung chờ cũ');
  for(const s of ["m.fx='prep';m.step='find'","m.step='read'","m.step='prereq'","m.step='have'","m.step='codes'","m.fx='person';m.step='check'","m.step='save'"])assert.ok(js.includes(s),s);
  assert.match(js,/function rpPaint\(m\)\{if\(m\.dead\|\|!m\.bg\.isConnected\)return;rpFxClock\(m\);/);
  assert.match(js,/class="tp-rp-live is-send tp-rp-livecard"[^\n]*tp-rp-live-bar[^\n]*data-rp-fx-time/);
  /* lệnh không đổi: vẫn đúng các lệnh tpax_jobs cũ */
  assert.ok(js.includes("insert({kind:'photos_list',so_hs:m.so,changes})"));
  assert.match(css,/\.tp-rp-fxcard\.is-still\{animation:none\}/);
  assert.match(css,/\.tp-rp-live\.is-send\.tp-rp-livecard\{[^}]*linear-gradient\(145deg,#21496e,#10243d 80%\)/);
});

test('gara giám định: ô chọn mở danh mục có tìm kiếm, điền sẵn gợi ý, lưu lên TPAX',()=>{
  const card=part('  function rpPrereqCard(m){','  async function rpSavePerson(m){');
  assert.ok(!card.includes("fld('garage'"),'không còn ô gõ trống');
  assert.match(card,/class="tp-rp-gsel'\+\(g\?' is-set':''\)\+'" data-rp-gara aria-haspopup="dialog"/);
  assert.match(card,/Gợi ý theo hồ sơ nguồn/);
  assert.match(card,/data-rp-gara-save'\+\(g\?'':' disabled'\)/);
  assert.ok(card.includes("fld('gdNgay'")&&card.includes("fld('gdGio'"),'nhập ngày giờ khi TPAX đang trống');
  assert.ok(js.includes("tpax_garage:'save'")&&js.includes('data-rp-gara-pick'),'lưu gara và chọn đúng tên trong danh mục');
  const pk=part('  function rpPickGarage(m){','  /* src = {id, kase');
  for(const s of ['Gợi ý theo hồ sơ','Dùng tên “','rpPickerViewport(bg)','swipeClose(bg,close',"m.prGaraAuto=false"])assert.ok(pk.includes(s),s);
  const ld=part('  function rpGaraLoad(){','  function rpPickGarage(m){');
  /* b475: chỉ còn danh mục gara giám định của máy trung gian (tpax_catalog); không đọc gara trên hồ sơ và Quản lý gara */
  assert.ok(ld.includes("client.from('tpax_catalog').select('v').eq('k','gara_giam_dinh')"));
  assert.ok(!ld.includes("tpax_claims")&&!ld.includes('tasco_rescue_garages')&&!ld.includes('rows.map'));
  assert.ok(!pk.includes("grp('Quản lý gara'")&&!pk.includes('Gara khác trên hồ sơ TPAX'));
  assert.ok(js.includes("if(!await rpCheckPrereq(m)){m.st='prereq';rpGaraKick(m);return rpPaint(m);}"));
  assert.ok(js.includes("if(e.target.closest('[data-rp-gara]'))return void rpPickGarage(m);"));
  assert.match(css,/\.tp-rp-gsel\{[^}]*min-height:58px/);
});

test('rpGaraKick điền gợi ý khớp TPAX khi chưa có tên, không ghi đè tên người dùng đã chọn',async()=>{
  const src=part('  let rpGaraP=null','  function rpPickGarage(m){');
  let paints=0;
  /* b475: chỉ còn danh mục TPAX (tpax_catalog); gợi ý khớp tên trong danh mục */
  const cat={items:[{ten:'CÔNG TY TNHH CARPLA ĐẮK LẮK',lk:true,ma:'G1'},{ten:'Toyota Đắk Lắk',lk:true,ma:'G2'}],at:new Date().toISOString()};
  const ctx={RP:()=>P,rows:[],client:{from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{v:cat}})})})})},
    clean:s=>String(s??'').trim(),rpPaint:()=>paints++,Date,Promise,setTimeout};
  vm.runInNewContext(src+';this.kick=rpGaraKick;',ctx);
  const m={st:'prereq',prereq:{garage:false},prDraft:{},src:{kase:{tenGara:'Carpla Đắk Lắk'}}};
  ctx.kick(m);assert.equal(m.garaBusy,true);
  await new Promise(r=>setTimeout(r,10));
  assert.equal(m.prDraft.garage,'CÔNG TY TNHH CARPLA ĐẮK LẮK');assert.equal(m.prGaraAuto,true);assert.equal(m.garaBusy,false);assert.ok(paints>=1);
  const m2={st:'prereq',prereq:{garage:false},prDraft:{garage:'Toyota Đắk Lắk'},src:{kase:{tenGara:'Carpla Đắk Lắk'}}};
  ctx.kick(m2);assert.equal(m2.prDraft.garage,'Toyota Đắk Lắk');assert.ok(!m2.garaBusy);
});

test('phiên bản b277: bộ nhớ đệm và tham số tệp',()=>{
  const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');
  /* b278: bản sau tăng tiếp, chỉ yêu cầu không thấp hơn b277 / v331 */
  const v=re=>+((re.exec(html)||[])[1]);
  assert.ok(v(/tasco-tpax-claims\.css\?v=(\d+)/)>=277&&v(/tasco-tpax-claims\.js\?v=(\d+)/)>=277&&html.includes('tasco-remote-push.js?v=384-dm-gara'));
  assert.ok(+((/const CACHE_VERSION = 'v(\d+)';/.exec(sw)||[])[1])>=331&&sw.includes("./tasco-remote-push.js?v=384-dm-gara"));
});

test('b277: danh mục gara TPAX liên kết / chưa liên kết đứng trước, giữ mã và địa chỉ, gợi ý ưu tiên danh mục',()=>{
  const cat={at:'2026-12-25T16:00:00Z',items:[{ma:'G1',ten:'CÔNG TY TNHH CARPLA ĐẮK LẮK',lk:true,dia_chi:'Buôn Ma Thuột'},{ma:'G2',ten:'Gara Minh Phát',lk:false},{ma:'G3',ten:'Gara Hoà Bình'},{ten:''},null,'x']};
  assert.equal(P.garaCatalog(cat).length,3);assert.equal(P.garaCatalog(cat)[2].lk,null);
  assert.deepEqual(P.garaCatalog(null),[]);
  const L=P.garageList({catalog:cat,tpax:['Carpla Đắk Lắk','Carpla Đắk Lắk','Toyota Đắk Lắk'],manage:['Minh Phát','Honda Đắk Lắk'],hints:['Carpla Đắk Lắk']});
  assert.equal(L.hasCatalog,true);
  assert.deepEqual(L.lk.map(x=>[x.name,x.ma,x.dia_chi,x.n]),[['CÔNG TY TNHH CARPLA ĐẮK LẮK','G1','Buôn Ma Thuột',2]],'tên theo danh mục TPAX, vẫn đếm số hồ sơ');
  assert.deepEqual(L.nlk.map(x=>x.name),['Gara Minh Phát']);
  assert.deepEqual(L.cat.map(x=>x.name),['Gara Hoà Bình']);
  assert.deepEqual(L.tpax,[],'có danh mục TPAX thì không trộn tên lấy từ hồ sơ');
  assert.deepEqual(L.manage,[]);
  assert.deepEqual(L.sug.map(x=>x.kind),['lk']);
  assert.equal(P.garageList({tpax:['Toyota']}).hasCatalog,false);
});

test('b277: ô chọn đọc danh mục gara_giam_dinh, chia nhóm Liên kết / Chưa liên kết, báo khi chưa đồng bộ',()=>{
  const ld=part('  function rpGaraLoad(){','  function rpPickGarage(m){');
  assert.ok(ld.includes("client.from('tpax_catalog').select('v').eq('k','gara_giam_dinh').maybeSingle()"));
  assert.ok(ld.includes('catalog:cat'));
  const pk=part('  function rpPickGarage(m){','  /* src = {id, kase');
  for(const s of ["grp('Gara liên kết',L.lk)","grp('Gara chưa liên kết',L.nlk)",'class="tp-rp-gnote"','Đang lấy danh mục gara từ TPAX','<small class="is-lk">Liên kết</small>','<small class="is-nlk">Chưa liên kết</small>','tp-rp-gaddr',"L.lk.concat(L.nlk,L.cat)"])assert.ok(pk.includes(s),s);
  assert.match(css,/\.tp-rp-gnote\{/);
  assert.ok(fs.existsSync(__dirname+'/../docs/tpax-gara-catalog.md'));
});
