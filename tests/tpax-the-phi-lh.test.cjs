/* b268: thẻ phí cạnh nút "Hợp đồng" và thẻ nghiệp vụ VCX/TNDS cạnh biển số. Dữ liệu theo dạng thật của tpax_claims.detail, đã thay số. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const H=require('../tasco-tpax-hsbt.js');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const html=fs.readFileSync(require.resolve('../mobile.html'),'utf8'),sw=fs.readFileSync(require.resolve('../sw.js'),'utf8');
const NOW=Date.UTC(2026,11,25,21,0);
const rec=(phi,xr='20/12/2026 10:00',o={})=>({detail:{ho_so:{lh_nv:'VCX_MAIN',ngay_xr:xr,thanh_toan_phi:phi,...o.ho_so},ds_vu_tt:[{ngay_xr:xr}]},ton_that:o.tt||[]});

test('phiState: đọc đúng cả HTML của TPAX, nhiều kỳ, không có dữ liệu',()=>{
  assert.equal(H.phiState('',0,NOW).st,'none');
  assert.equal(H.phiState('Thời hạn TT 06/03/2026',0,NOW).st,'unknown');
  const p=H.phiState('<div>Thời hạn TT 16/03/2026 · Phải thu 7,235,000 · Đã thu 7,235,000 ngày 15/04/2026 · <span>Đã TT phí</span></div>',H.when('20/12/2026 10:00'),NOW);
  assert.equal(p.st,'paid');assert.equal(p.lateP,'');assert.deepEqual(p.lateDue,{due:'16/03/2026',thu:'15/04/2026'});
  const u=H.phiState('[Kỳ 1] Thời hạn TT 01/03/2026 · Đã thu 1 ngày 01/03/2026 · Đã TT phí [Kỳ 2] Thời hạn TT 01/09/2026 · Phải thu 2,000,000 · Đã thu 0 · Chưa TT phí',H.when('20/12/2026 10:00'),NOW);
  assert.equal(u.st,'unpaid');assert.equal(u.lb,'Kỳ 2');assert.equal(u.due,'01/09/2026');assert.equal(u.late,true);
});
test('phiTag: Đã TT phí xanh, thu muộn thành lưu ý, chưa TT đỏ, không dữ liệu thì không có thẻ',()=>{
  let t=H.phiTag(rec('Thời hạn TT 06/03/2026 · Phải thu 6,000,000 · Đã thu 6,000,000 ngày 26/02/2026 · Đã TT phí'),NOW);
  assert.equal(t.k,'ok');assert.equal(t.t,'Đã TT phí');assert.match(t.s,/26\/02\/2026/);
  t=H.phiTag(rec('Thời hạn TT 16/03/2026 · Phải thu 7,235,000 · Đã thu 7,235,000 ngày 15/04/2026 · Đã TT phí'),NOW);
  assert.equal(t.k,'warn');assert.equal(t.t,'Đã TT phí muộn');assert.match(t.s,/quá thời hạn thanh toán 16\/03\/2026/);
  t=H.phiTag(rec('Thời hạn TT 06/03/2026 · Đã thu 1 ngày 21/12/2026 · Đã TT phí'),NOW);
  assert.equal(t.k,'warn');assert.match(t.s,/sau ngày tổn thất/);
  t=H.phiTag(rec('Thời hạn TT 30/12/2026 · Phải thu 1,000,000 · Đã thu 0 · Chưa TT phí'),NOW);
  assert.equal(t.k,'bad');assert.equal(t.t,'Chưa TT phí');assert.match(t.s,/Thời hạn thanh toán 30\/12\/2026/);
  t=H.phiTag(rec('Thời hạn TT 01/12/2026 · Phải thu 1,000,000 · Đã thu 0 · Chưa TT phí'),NOW);
  assert.match(t.s,/Quá hạn thanh toán 01\/12\/2026 trước ngày tổn thất/);
  assert.equal(H.phiTag(rec(''),NOW),null);assert.equal(H.phiTag(rec('Thời hạn TT 06/03/2026'),NOW),null);assert.equal(H.phiTag(null,NOW),null);
});
test('dgAlerts vẫn đọc phí bằng cùng hàm (không viết trùng)',()=>{
  const s=fs.readFileSync(require.resolve('../tasco-tpax-hsbt.js'),'utf8'),body=s.slice(s.indexOf('function dgAlerts'),s.indexOf('// 3. Khai báo muộn'));
  assert.match(body,/phiState\(h\.thanh_toan_phi/);assert.doesNotMatch(body,/NO=\//);
});
test('lhGroup: VCX, TNDS, cả hai theo hạng mục tổn thất; hàng hoá và mã lạ thì không hiện',()=>{
  assert.equal(H.lhGroup(rec('x')).t,'VCX');
  assert.equal(H.lhGroup({detail:{ho_so:{lh_nv:'TNDS_BB_TS'}}}).k,'tnds');
  assert.equal(H.lhGroup(null,{lh_nv:'TNDS_TN_NG'}).t,'TNDS');
  assert.equal(H.lhGroup(rec('x','',{tt:[{lh_nv:'VCX_MAIN'},{lh_nv:'TNDS_BB_TS'}]})).t,'VCX · TNDS');
  /* danh sách nghiệp vụ của hợp đồng (detail.lh_nv) không làm hồ sơ VCX thành "cả hai" */
  assert.equal(H.lhGroup({detail:{ho_so:{lh_nv:'VCX_MAIN'},lh_nv:[{ma:'TNDS_BB',nhom:'TNDS'}]}}).k,'vcx');
  assert.equal(H.lhGroup({detail:{ho_so:{lh_nv:'TNDS_HH'}}}),null);assert.equal(H.lhGroup({detail:{ho_so:{lh_nv:'NNTX'}}}),null);assert.equal(H.lhGroup({}),null);
});
test('giao diện: chỗ đặt thẻ, ẩn khi không có dữ liệu, thoát ký tự, chế độ tối, màn hẹp',()=>{
  /* b272: thẻ VCX/TNDS nằm trong thẻ đầu xanh đậm, ngay sau viên Số HS; thanh đầu chỉ còn biển số */
  assert.match(src,/<small>Hồ sơ TPAX<\/small><h3>'\+esc\(r\.bien_xe\|\|r\.so_hs\)\+'<\/h3><\/div>'\+tpHeadMenuHtml\(\)/);
  assert.doesNotMatch(src,/tp-plate-row/);
  assert.match(src,/<\/strong><div class="tp-hero-id">'\+\(r\.so_hs\?'<button type="button" class="tp-hero-so"[^]*?<\/button>':''\)\+'<button type="button" class="tp-hero-dp" data-hero-dp[^]*?<\/div><\/div>'\+stChipHtml\(r\)\+'<span class="tp-lh-tag" data-lh-tag hidden><\/span>/);
  assert.match(src,/\(k==='hd'\?'<b class="tp-phi-tag" data-phi-tag hidden><\/b>':''\)/);
  assert.match(src,/stPaint\(so\);tagsPaint\(so\);/);assert.match(src,/inApply\(\);tagsPaint\(so\);/);
  const vm=require('node:vm'),i=src.indexOf('  const TAGI='),code=src.slice(i,src.indexOf('  function inApply'));
  const mk=()=>({hidden:true,innerHTML:'',className:'tp-phi-tag',title:'',attrs:{},setAttribute(k,v){this.attrs[k]=v;}});
  const lhEl=mk(),phiEl=mk();lhEl.className='tp-lh-tag';
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const R=rec('Thời hạn TT 30/12/2026 · Phải thu 1 · Đã thu 0 · Chưa TT phí');
  const ctx=vm.createContext({root:{TascoTpaxHsbt:H},svg:p=>'<svg>'+p+'</svg>',esc,Date,openSo:'S',recBySo:{S:R},lastRec:null,rows:[{so_hs:'S',lh_nv:'VCX_MAIN'}],
    dEl:()=>({querySelector:q=>q==='[data-lh-tag]'?lhEl:q==='[data-phi-tag]'?phiEl:null})});
  vm.runInContext(code,ctx);ctx.tagsPaint('S');
  assert.equal(lhEl.hidden,false);assert.match(lhEl.className,/tp-lh-tag is-vcx/);assert.match(lhEl.innerHTML,/<span>VCX<\/span>/);
  assert.equal(phiEl.hidden,false);assert.match(phiEl.className,/tp-phi-tag is-bad/);assert.match(phiEl.attrs['aria-label'],/Phí bảo hiểm: Chưa TT phí/);
  ctx.recBySo.S=rec('');ctx.tagsPaint('S');assert.equal(phiEl.hidden,true);assert.equal(phiEl.className,'tp-phi-tag');assert.equal(lhEl.hidden,false);
  ctx.openSo='X';ctx.recBySo.S=R;phiEl.hidden=true;ctx.tagsPaint('S');assert.equal(phiEl.hidden,true);
  ctx.openSo='S';ctx.root={};ctx.tagsPaint('S');
  for(const k of ['ok','warn','bad'])assert.ok(css.includes('.tp-phi-tag.is-'+k+'{')&&css.includes('html.dark .tp-phi-tag.is-'+k+'{'));
  for(const k of ['vcx','tnds','both'])assert.ok(css.includes('.tp-hero .tp-lh-tag.is-'+k+'{')&&css.includes('html.dark .tp-hero .tp-lh-tag.is-'+k+'{'));
  /* b272: hàng Số HS + thẻ xuống dòng khi hẹp, viên Số HS không bị cắt, thẻ cao bằng viên Số HS, nền kính mờ */
  assert.match(css,/\.tp-hero \.rm-dv-ht \.tp-hero-id\{grid-column:1\/-1;grid-row:3;display:flex;flex-wrap:wrap;/);
  assert.match(css,/\.tp-hero \.rm-dv-ht \.tp-hero-id>\.tp-hero-so\{flex:0 1 auto;min-width:0;min-height:26px;margin-top:0\}/);
  assert.match(css,/\.tp-hero \.rm-dv-ht \.tp-hero-so b\{overflow:visible;text-overflow:clip;white-space:normal/);
  assert.match(css,/\.tp-hero \.rm-dv-ht>\.tp-lh-tag\{[^}]*height:26px;[^}]*backdrop-filter:blur/);
  assert.match(css,/\.tp-lh-tag\[hidden\],\.tp-phi-tag\[hidden\]\{display:none!important\}/);assert.match(css,/@media\(max-width:360px\)\{[^}]*:has\(\.tp-phi-tag/);
});
test('phiên bản: mobile.html và sw.js cùng bản mới',()=>{
  /* b272: claims >= 272, bộ nhớ đệm >= v326 (bản sau tăng tiếp vẫn qua) */
  assert.ok(+(/tasco-tpax-claims\.js\?v=(\d+)/.exec(html)||[])[1]>=272&&+(/tasco-tpax-claims\.css\?v=(\d+)/.exec(html)||[])[1]>=272);
  assert.ok(+(/CACHE_VERSION = 'v(\d+)'/.exec(sw)||[])[1]>=326);
  /* b269: bản sau được tăng tiếp, chỉ yêu cầu không thấp hơn b268 */
  const jsV=+(/tasco-tpax-claims\.js\?v=(\d+)/.exec(html)||[])[1];assert.ok(jsV>=268,'claims.js v>=268');
  assert.ok(+(/tasco-tpax-claims\.css\?v=(\d+)/.exec(html)||[])[1]>=268,'claims.css v>=268');
  {const hv=x=>+(/tasco-tpax-hsbt\.js\?v=(\d+)/.exec(x)||[])[1];assert.ok(hv(html)>=327&&hv(sw)===hv(html),'hsbt.js v>=327');}   // b394: bản sau được tăng tiếp
  assert.ok(+(/CACHE_VERSION = 'v(\d+)'/.exec(sw)||[])[1]>=322);
});
