const test=require('node:test'),assert=require('node:assert');
const L=require('../tasco-tpax-login.js'),H=require('../tasco-tpax-health.js');
const fake=rows=>{const sent=[];return{sent,from:()=>({insert:o=>{sent.push(o);return{select:()=>({single:async()=>({data:{id:'j'}})})};},select:()=>({eq:()=>({maybeSingle:async()=>({data:rows.shift()||{status:'pending'}})})}),update:o=>{sent.push(o);return{eq:()=>({eq:async()=>({})})};}})};};
const quick={step:0,sleep:async()=>{}};
test('b336: lệnh đăng nhập trả kết quả, lỗi và hủy khi không ai nhận',async()=>{
  const ok=fake([{status:'done',result:'{"v":"login1","state":"captcha","id":"a"}'}]);
  assert.equal((await L.job(ok,'login_captcha',{},()=>true,quick)).id,'a');
  assert.equal(ok.sent[0].kind,'login_captcha');
  await assert.rejects(L.job(fake([{status:'error',result:'Ảnh mã đã cũ'}]),'login_submit',{},()=>true,quick),/đã cũ/);
  const late=fake([]);
  await assert.rejects(L.job(late,'login_captcha',{},()=>true,{...quick,wait:5}),/chưa nhận lệnh/);
  assert.equal(late.sent.at(-1).status,'error');
});
test('b336: màn hình không lộ mã HTML từ thông báo của máy trung gian',()=>{
  assert.ok(!L.html({step:'captcha',img:'data:image/png;base64,AA',msg:'<img onerror=1>'}).includes('<img onerror'));
  assert.ok(L.html({step:'captcha',img:'x',code:''}).includes('data-tpl="go" disabled'));
});
test('b336: đồng bộ báo hết phiên thì dải cảnh báo có nút đăng nhập',()=>{
  const now=Date.now(),devices=[{id:'d',tpax_open:true,last_seen:new Date(now).toISOString()}];
  const list=H.check({devices,relay:'d',syncErr:'TPAX không trả về dữ liệu danh sách (HTTP 428).'},now);
  assert.equal(list[0].k,'session');assert.ok(H.html(list).includes('data-tp-login'));
  assert.equal(H.check({devices,relay:'d',syncErr:''},now).length,0);
});
