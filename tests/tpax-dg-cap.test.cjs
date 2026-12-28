/* b396: hồ sơ chờ cấp duyệt khác (đã duyệt LV2, chờ LV4) thì tab Duyệt giá chỉ xem, ghi rõ cấp đang chờ; lệnh ghi bị chặn. Dữ liệu dựng theo hồ sơ 64H00907, đã thay số. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);const j=src.indexOf(b,i+5);assert.ok(j>i,b);return src.slice(i,j);};
const SO='TPAX/XCG-01/2026/0000001';
const DUYET={v:1,cap:[{c:2,ai:'Hồ Quang Huy',ok:1,luc:'28/12/2026 14:38'},{c:3,ai:'Phạm Bá Hải',ok:1,luc:'28/12/2026 14:56'},{c:4,n:6,cuoi:1}],cho:4,loai:'DUYET_GIA'};
function fx({duyet=DUYET,c={cap:2,nsd_duyet:'Hồ Quang Huy'},db}={}){
  const st={c,v:{},lines:[]},inserted=[];
  const ctx={rows:[{so_hs:SO,trang_thai:'Chờ duyệt PASC',duyet}],recBySo:{[SO]:{data:{ma_trang_thai:'TPAX/TTHS/06'}}},openSo:SO,
    clean:v=>String(v??'').replace(/\s+/g,' ').trim(),plain:v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase(),
    esc:String,DGI:{lock:'<i/>'},I:{check:''},dgGet:()=>st,hsOn:()=>false,stPaint(){},stCode:r=>r?.data?.ma_trang_thai||'',
    client:{from:()=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:db||{ma:'TPAX/TTHS/06',trang_thai:'Chờ duyệt PASC',duyet}})})}};
  vm.createContext(ctx);
  vm.runInContext(take('  const isWaitingApproval=','  const pendingStatuses')+take('  const capDuyet=','  function capHtml(')+take('  function dgStage(','  /* b271/b273:')+take('  async function dgGuard(','  function dgHtml(')+';this.dgTurn=dgTurn;this.dgTurnHtml=dgTurnHtml;this.dgRo=dgRo;this.dgGuard=dgGuard;',ctx);
  return {ctx,st,inserted};
}
test('đã duyệt LV2, đang chờ LV4: chỉ xem, ghi rõ ai đã duyệt và cấp đang chờ',()=>{
  const {ctx}=fx();const w=ctx.dgTurn(SO);
  assert.equal(w.t,'Bạn đã duyệt LV2 lúc 28/12/2026 14:38, đang chờ LV4 duyệt');assert.equal(w.s,'LV2 Hồ Quang Huy 14:38 · LV3 Phạm Bá Hải 14:56 · LV4 đang chờ');
  assert.equal(ctx.dgRo(SO),true);const h=ctx.dgTurnHtml(SO);assert.match(h,/tp-dg-turn/);assert.match(h,/Chỉ xem/);
});
test('đúng lượt mình (chờ LV2) thì vẫn duyệt được; chưa tới lượt thì khóa',()=>{
  const mine={...DUYET,cap:[{c:2,ai:'Hồ Quang Huy'},{c:3},{c:4}],cho:2};
  assert.equal(fx({duyet:mine}).ctx.dgTurn(SO),null);assert.equal(fx({duyet:mine}).ctx.dgRo(SO),false);
  const early={...DUYET,cap:[{c:1,ai:'A'},{c:2,ai:'Hồ Quang Huy'}],cho:1};
  assert.equal(fx({duyet:early}).ctx.dgTurn(SO).t,'Đang chờ LV1 duyệt, chưa tới lượt LV2');
});
test('tờ trình không ghi cấp thì so tên người duyệt; không biết cấp của mình thì không khóa (giữ hành vi cũ)',()=>{
  assert.equal(fx({c:{nsd_duyet:'Hồ Quang Huy'}}).ctx.dgTurn(SO).mine,2);
  assert.equal(fx({c:{}}).ctx.dgTurn(SO),null);assert.equal(fx({duyet:null}).ctx.dgTurn(SO),null);
  assert.equal(fx({c:{cap:7}}).ctx.dgTurn(SO),null);   // cấp không có trong luồng duyệt: không đoán
});
test('trước lệnh ghi đọc lại cấp duyệt: đã qua cấp của mình thì không gửi',async()=>{
  for(const k of ['dg_save','dg_approve','dg_return'])await assert.rejects(fx().ctx.dgGuard(SO,k),/đang chờ LV4 duyệt\. Không gửi lệnh lên TPAX\./);
  const mine={...DUYET,cap:[{c:2,ai:'Hồ Quang Huy'},{c:3},{c:4}],cho:2};await fx({duyet:mine}).ctx.dgGuard(SO,'dg_approve');
});
test('màn duyệt giá và màn bồi thường đều dùng thẻ cấp duyệt; hồ sơ bồi thường đang chờ cấp khác chỉ còn nút Zalo',()=>{
  assert.match(src,/const turn=!c\.approved&&stage\.k==='wait'\?dgTurnHtml\(so\):'';\n    const lock=turn\?turn:ro\?/);
  assert.match(src,/const turn=stage\.k==='wait'&&!st\.c\?\.approved\?dgTurnHtml\(so\):'';\n    const lock=turn\?turn:/);
  assert.match(src,/const hsDone=so=>\{const st=dgGet\(so\);return !!dgTurn\(so\)\|\|/);
});
