/* b235: hiện cấp duyệt ở danh sách hồ sơ */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i+5));};
const ctx={clean:String,plain:t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase(),esc:String,hue:()=>1,gname:String,dmy:String,I:{chev:'',check:'✓'}};
vm.createContext(ctx);vm.runInContext(take('  const isWaitingApproval=','  const pendingStatuses')+take('  const capDuyet=','  function infoHtml('),ctx);
const D={cho:3,cap:[{c:2,ok:1,ai:'A'},{c:3,n:6},{c:4,n:6,cuoi:1}]};
test('LV2 xong, chờ LV3, còn LV4',()=>{
  const h=ctx.card({so_hs:'S',trang_thai:'Chờ duyệt HSBT',duyet:D});
  assert.match(h,/<em class="is-ok">✓LV2<\/em><i><\/i><em class="is-cur">Chờ LV3<\/em><i><\/i><em class="">LV4<\/em>/);
  assert.match(h,/aria-label="Cấp duyệt: LV2 đã duyệt, LV3 đang chờ duyệt, LV4 chưa tới lượt"/);
});
test('hết chờ duyệt, ĐNTT hoặc chưa có dữ liệu thì không hiện',()=>{
  for(const r of [{trang_thai:'Đã duyệt bảo lãnh',duyet:D},{trang_thai:'Chờ duyệt ĐNTT',duyet:D},{trang_thai:'Chờ duyệt PASC'},{trang_thai:'Chờ duyệt PASC',duyet:{}}])assert.doesNotMatch(ctx.card({so_hs:'S',...r}),/dr-lv/);
});
