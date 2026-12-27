const test=require('node:test'),assert=require('node:assert/strict'),M=require('../tasco-tpax-mail.js');
const row={bien_xe:'50E-491.50',so_hs:'TPAX/XCG-01/2026/0011028',gara:'Gara A'};
test('mẫu xin ảnh cấp đơn: đúng người nhận, tiêu đề là biển số, không CC, không nội dung',()=>{assert.deepEqual(M.template('opes',row),{to:'claimxcg@opes.com.vn',subject:'50E49150',body:''});});
test('mẫu khác để trống người nhận',()=>{for(const k of ['bs','bg','gt']){const t=M.template(k,row);assert.equal(t.to,'');assert.match(t.body,/Trân trọng/);assert.ok(M.check(t).err);}});
test('soát thư trước khi gửi',()=>{assert.equal(M.check({to:'a@b.vn, c@d.vn',subject:'x',body:''}).mail.to,'a@b.vn; c@d.vn');assert.equal(M.check({to:'a',subject:'x'}).at,'to');assert.equal(M.check({to:'a@b.vn',subject:' '}).at,'subject');assert.equal(M.check({to:'a@b.vn',subject:'x',body:'y'.repeat(1501)}).at,'body');});
test('chỉ chủ hộp thư',async()=>{const c=id=>({auth:{getSession:async()=>({data:{session:{user:{id}}}})}});assert.equal(await M.isOwner(c(M.OWNER)),true);assert.equal(await M.isOwner(c('z')),false);});
