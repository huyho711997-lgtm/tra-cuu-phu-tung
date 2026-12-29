// b418-b420: dung lượng Cloud lấy tự động từ API Cloudinary; bỏ hẳn nhập tay (nút bút chì)
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../mobile.html'),'utf8');
const grab=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const src=grab('  function storageBytes(value){','  const CLD_FN=');
function make(state,saved){
  const store={k:saved==null?null:String(saved)},ls={getItem:()=>store.k,removeItem:()=>{store.k=null;}};
  const f=new Function('state','localStorage',src+';return storageCapacityInfo;')(state,ls);f.store=store;return f;
}
const user={id:'u1'};
test('hạn mức lấy từ API; số nhập tay cũ bị bỏ qua và dọn đi',()=>{
  const f=make({user,config:{},cloudinaryUsage:{ownerId:'u1',available:true,limitBytes:25e9,limitIsCredits:true}},15e9);
  assert.deepEqual(f(),{bytes:25e9,source:'credits'});
  const g=make({user,config:{},cloudinaryUsage:{ownerId:'u1',available:false,reason:'not_configured'}},15e9);
  assert.deepEqual(g(),{bytes:null,source:''});assert.equal(g.store.k,null,'xoá số nhập tay cũ');
  assert.deepEqual(make({user,config:{},cloudinaryUsage:{ownerId:'u1',available:true,limitBytes:10e9,limitIsCredits:false}},null)(),{bytes:10e9,source:'cloudinary'});
  assert.deepEqual(make({user,config:{storageLimitBytes:5e9},cloudinaryUsage:null},null)(),{bytes:5e9,source:'config'});
  assert.deepEqual(make({user:null,config:{}},15e9)(),{bytes:null,source:''});
});
test('không còn nút bút chì, khung nhập tay hay chỗ lưu số nhập tay',()=>{
  for(const k of ['data-action="storage-capacity"','function showStorageCapacity','localStorage.setItem(capacityKey'])assert.ok(!html.includes(k),k);
});
function paintWith(cld){
  const fnSrc=grab('  function storageBytes(value){','  function paintStorage(){');
  const el=()=>{const o={dataset:{},attrs:{},style:{setProperty(k,v){o.style[k]=v;}},textContent:'',hidden:false,disabled:false,title:'',
    setAttribute(k,v){o.attrs[k]=v;},removeAttribute(k){delete o.attrs[k];},replaceChildren(...n){o.textContent=n.map(x=>typeof x==='string'?x:x.textContent).join('');},querySelector:()=>el()};return o;};
  const nodes={};const card=el();card.querySelector=sel=>nodes[sel]||(nodes[sel]=el());
  const state={user:{id:'u1'},config:{},root:{querySelector:()=>card},storageUsage:{ownerId:'u1',usedBytes:4.19e9,complete:true,loading:false,error:''},cloudinaryUsage:cld?{ownerId:'u1',...cld}:null};
  new Function('state','localStorage','document',fnSrc+';paintStorageUsage();')(state,{getItem:()=>null,removeItem(){}},{createElement:()=>({textContent:''})});
  return {card,n:s=>nodes[s]};
}
test('gói credit: số đã dùng là lưu trữ, dải và % theo credit tháng',()=>{
  const {card,n}=paintWith({available:true,storageBytes:4.19e9,limitBytes:25e9,limitIsCredits:true,creditsUsed:6.2,creditsLimit:25,creditsPercent:24.8,plan:'Free'});
  assert.equal(card.dataset.mode,'credits');assert.equal(n('.cv-label').textContent,'Đã lưu');
  assert.match(n('[data-cloud-used]').textContent,/^4,19GB$/);assert.equal(n('[data-cloud-cap]').textContent,'');
  assert.equal(n('[data-cloud-left-label]').textContent,'Credit tháng');assert.equal(n('[data-cloud-remaining]').textContent,'6,2 / 25');
  assert.equal(n('[data-cloud-usage-percent]').textContent,'25%');assert.equal(n('[data-cloud-usage-track]').style['--p'],'24.8');
});
test('gói có hạn mức lưu trữ riêng: giữ Còn lại theo GB',()=>{
  const {card,n}=paintWith({available:true,storageBytes:4.19e9,limitBytes:10e9,limitIsCredits:false,creditsUsed:null,creditsLimit:null});
  assert.equal(card.dataset.mode,'storage');assert.equal(n('[data-cloud-left-label]').textContent,'Còn lại');
  assert.match(n('[data-cloud-remaining]').textContent,/^5,81GB$/);assert.equal(n('[data-cloud-cap]').textContent,'/ 10 GB');
  assert.equal(n('[data-cloud-usage-percent]').textContent,'42%');
});
test('API không trả số: chỉ hiện Đã lưu X GB và lý do ngắn',()=>{
  const {card,n}=paintWith({available:false,reason:'not_configured'});
  assert.equal(card.dataset.mode,'stored');assert.equal(n('.cv-label').textContent,'Đã lưu');
  assert.match(n('[data-cloud-used]').textContent,/^4,19GB$/);assert.equal(n('[data-cloud-cap]').textContent,'');
  assert.equal(n('[data-cloud-usage-percent]').textContent,'');
  assert.equal(n('[data-cloud-usage-note]').dataset.warning,'true');assert.equal(n('[data-cloud-usage-note]').textContent,'Máy chủ chưa cài khoá Cloudinary.');
});
