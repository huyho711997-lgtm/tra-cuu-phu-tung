// b418: hạn mức dung lượng Cloud lấy theo API Cloudinary trước, số tự nhập chỉ dùng khi API chưa trả được
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../mobile.html'),'utf8');
const grab=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const src=grab('  function storageBytes(value){','  function storageCapacity(){');
function make(state,saved){
  const ls={getItem:()=>saved==null?null:String(saved)};
  return new Function('state','localStorage',src+';return storageCapacityInfo;')(state,ls);
}
const user={id:'u1'};
test('API có hạn mức thì dùng API dù đã tự nhập',()=>{
  const info=make({user,config:{},cloudinaryUsage:{ownerId:'u1',available:true,limitBytes:25e9,limitIsCredits:true}},15e9)();
  assert.deepEqual(info,{bytes:25e9,source:'credits'});
  const info2=make({user,config:{},cloudinaryUsage:{ownerId:'u1',available:true,limitBytes:10e9,limitIsCredits:false}},15e9)();
  assert.deepEqual(info2,{bytes:10e9,source:'cloudinary'});
});
test('API chưa có (lỗi, tài khoản khác, không có hạn mức) thì mới dùng số tự nhập, rồi cấu hình',()=>{
  assert.deepEqual(make({user,config:{},cloudinaryUsage:{ownerId:'u1',available:false}},15e9)(),{bytes:15e9,source:'manual'});
  assert.deepEqual(make({user,config:{},cloudinaryUsage:{ownerId:'u2',available:true,limitBytes:25e9}},15e9)(),{bytes:15e9,source:'manual'});
  assert.deepEqual(make({user,config:{},cloudinaryUsage:{ownerId:'u1',available:true,limitBytes:null}},15e9)(),{bytes:15e9,source:'manual'});
  assert.deepEqual(make({user,config:{storageLimitBytes:5e9},cloudinaryUsage:null},null)(),{bytes:5e9,source:'config'});
  assert.deepEqual(make({user:null,config:{}},15e9)(),{bytes:null,source:''});
});
test('hạn mức từ API thì ẩn và khoá nút bút chì, không mở khung tự nhập',()=>{
  assert.match(html,/setting\.disabled=!state\.user\|\|capAuto;setting\.hidden=capAuto;/);
  assert.match(html,/function showStorageCapacity\(\)\{\n.*\n    \{const src=storageCapacityInfo\(\)\.source;if\(src==='cloudinary'\|\|src==='credits'\)return;\}/);
  assert.match(html,/\.cloud-vault \.cv-limit\[hidden\]\{display:none\}/);
});
// b419: gói credit hiện "Đã lưu X GB" + credit đã dùng trong tháng; gói có hạn mức lưu trữ giữ "Còn lại"
function paintWith(cld,saved){
  const fnSrc=grab('  function storageBytes(value){','  function showStorageCapacity(){');
  const el=()=>{const o={dataset:{},attrs:{},style:{setProperty(k,v){o.style[k]=v;}},textContent:'',hidden:false,disabled:false,title:'',
    setAttribute(k,v){o.attrs[k]=v;},removeAttribute(k){delete o.attrs[k];},replaceChildren(...n){o.textContent=n.map(x=>typeof x==='string'?x:x.textContent).join('');},querySelector:()=>el()};return o;};
  const nodes={};const card=el();card.querySelector=sel=>nodes[sel]||(nodes[sel]=el());
  const state={user:{id:'u1'},config:{},root:{querySelector:()=>card},storageUsage:null,cloudinaryUsage:cld?{ownerId:'u1',available:true,...cld}:null};
  const doc={createElement:()=>({textContent:''})};
  new Function('state','localStorage','document',fnSrc+';paintStorageUsage();')(state,{getItem:()=>saved==null?null:String(saved)},doc);
  return {card,n:s=>nodes[s]};
}
test('gói credit: số đã dùng là lưu trữ, dải và % theo credit tháng, không quy credit ra GB',()=>{
  const {card,n}=paintWith({storageBytes:4.19e9,limitBytes:25e9,limitIsCredits:true,creditsUsed:6.2,creditsLimit:25,creditsPercent:24.8,plan:'Free'},15e9);
  assert.equal(card.dataset.mode,'credits');
  assert.equal(n('.cv-label').textContent,'Đã lưu');
  assert.match(n('[data-cloud-used]').textContent,/^4,19GB$/);
  assert.equal(n('[data-cloud-cap]').textContent,'');
  assert.equal(n('[data-cloud-left-label]').textContent,'Credit tháng');
  assert.equal(n('[data-cloud-remaining]').textContent,'6,2 / 25');
  assert.equal(n('[data-cloud-usage-percent]').textContent,'25%');
  assert.equal(n('[data-cloud-usage-track]').style['--p'],'24.8');
  assert.equal(n('[data-action="storage-capacity"]').hidden,true);
});
test('gói có hạn mức lưu trữ riêng: giữ "Còn lại" theo GB',()=>{
  const {card,n}=paintWith({storageBytes:4.19e9,limitBytes:10e9,limitIsCredits:false,creditsUsed:null,creditsLimit:null},null);
  assert.equal(card.dataset.mode,'storage');
  assert.equal(n('[data-cloud-left-label]').textContent,'Còn lại');
  assert.match(n('[data-cloud-remaining]').textContent,/^5,81GB$/);
  assert.equal(n('[data-cloud-cap]').textContent,'/ 10 GB');
  assert.equal(n('[data-cloud-usage-percent]').textContent,'42%');
});
