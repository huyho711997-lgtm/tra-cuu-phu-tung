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
