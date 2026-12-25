// b245: khối Hiện trường trong Thông tin tai nạn
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const s=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const code=s.slice(s.indexOf('  const isHtPh='),s.indexOf('  /* Chỉ thay khối này khi ảnh đổi'));
const nrm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
function fx(list,{ht='D',so='S',busy=''}={}){
  const ctx={openSo:'S',ph:{so,list,busy},esc:String,clean:v=>String(v||'').trim(),nrm,skStrip:()=>'SK',phBtn:x=>'<button data-ph-open="'+x.bt+'"></button>'};
  vm.createContext(ctx);vm.runInContext(code+';this.is=isHtPh;this.html=htHtml;',ctx);
  return {is:ctx.is,html:()=>ctx.html({detail:{ho_so:{hien_truong:ht,hien_truong_hthi:ht==='D'?'Xe đang ở hiện trường':null}}})};
}
const HT={bt:1,loai:'TC',ma_file:'TPAX/GTTL/51',nhom_anh:'Ảnh hiện trường'},TC={bt:2,loai:'TC',ma_file:'TPAX/GTTL/58',nhom_anh:'Ảnh toàn cảnh xe'};
test('chỉ nhận ảnh hiện trường, không lẫn ảnh xe, tổn thất và biên bản',()=>{
  const {is}=fx([]);assert.ok(is(HT));assert.ok(is({loai:'TC',nhom_anh:'Ảnh hiện trường'}));
  for(const x of [TC,{loai:'TT',nhom_anh:'hiện trường'},{loai:'TL',ma_file:'TPAX/GTTL/60',nhom_anh:'Biên bản giám định hiện trường'},null])assert.ok(!is(x));
});
test('có hiện trường: nhãn, tình trạng xe, đủ ảnh và mở được cả bộ',()=>{
  const h=fx([TC,HT,{...HT,bt:3}]).html();assert.match(h,/is-ok">Có hiện trường/);assert.match(h,/Xe đang ở hiện trường/);assert.match(h,/2 ảnh/);assert.match(h,/data-ph-bts="1,3"/);assert.doesNotMatch(h,/data-ph-open="2"/);
});
test('thiếu ảnh, không có hiện trường, đang tải, ảnh của hồ sơ khác',()=>{
  assert.match(fx([TC]).html(),/TPAX chưa có ảnh hiện trường/);
  const k=fx([TC],{ht:'K'}).html();assert.match(k,/is-no">Không có hiện trường/);assert.doesNotMatch(k,/tp-ht-n|Tình trạng xe/);
  assert.match(fx([HT],{ht:'K'}).html(),/1 ảnh/,'có ảnh thì vẫn hiện');
  assert.match(fx([],{busy:'list'}).html(),/SK/);assert.match(fx([],{ht:''}).html(),/Chưa rõ/);assert.doesNotMatch(fx([HT],{so:'KHAC'}).html(),/data-ph-open/);
});
