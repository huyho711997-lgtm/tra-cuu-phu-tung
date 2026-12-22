const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const D=require('../tasco-tpax-dg.js');
const req=[{k:'gplx',l:'Bằng lái xe'},{k:'dk',l:'Đăng kiểm xe'},{k:'gcn',l:'Giấy chứng nhận bảo hiểm'},{k:'cv',l:'Cà vẹt xe'}];
function fixture({name='Người kiểm thử',phone='0000000000',share=true,failCopy=false,kind='sum',lines=[],plate='TEST',listPlate='TEST-LIST',marks={gplx:{m:'bad',note:'Chưa có bằng lái VNeID & cần bổ sung'},dk:{m:'ok',note:'Ghi chú cũ'}}}={}){
  const handlers={},copies=[],shares=[],opened=[],toasts=[],jobs=[],label={textContent:'Gửi vào chat hồ sơ'},chat={disabled:false,querySelector:()=>label};
  const bg={innerHTML:'',addEventListener:(k,fn)=>handlers[k]=fn,remove(){}};
  const ctx={openSo:'TPAX/TEST',dgGet:()=>({c:{},lines}),recBySo:{'TPAX/TEST':{bien_xe:plate}},rows:[{so_hs:'TPAX/TEST',bien_xe:listPlate}],
    dgJob:async (...args)=>{jobs.push(args);return {ok:true};},
    DG:()=>({fmt:n=>String(n),totals:()=>({sau:405000}),summaryText:()=>{throw Error('Không được gửi giá');}}),
    dgDocIssues:()=>D.docState(req,{gplx:2,dk:1,cv:1},marks),
    root:{TascoTpaxReview:{docIssues:()=>[],info:()=>({nsd:name,nsdPhone:phone}),zaloLink:p=>p?'https://zalo.me/'+p:''}},
    document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}}},
    DGI:{zalo:'<svg/>'},I:{x:'×'},svg:()=>'<svg/>',navigator:{clipboard:{writeText:async t=>{if(failCopy)throw Error('blocked');copies.push(t)}}},
    window:{open:(...a)=>opened.push(a)},tpToast:t=>toasts.push(t),swipeClose(){},clean:String,
    esc:v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
  if(share)ctx.navigator.share=async v=>shares.push(v.text);
  vm.createContext(ctx);vm.runInContext(take('  function dgZalo(kind){','  /* Hoàn tất:'),ctx);
  ctx.dgZalo(kind);
  return {bg,handlers,copies,shares,opened,toasts,jobs,click:attr=>handlers.click({target:{closest:s=>s==='['+attr+']'?(attr==='data-z-chat'?chat:{}):null}})};
}
test('cửa sổ có thẻ người nhận, ô nội dung sửa được và 3 thao tác; không gửi khi mở',async()=>{
  const f=fixture({name:'A & B'});
  assert.match(f.bg.innerHTML,/tp-dg-zperson[\s\S]*A &amp; B/);
  assert.match(f.bg.innerHTML,/aria-label="Nội dung tin nhắn"/);
  assert.match(f.bg.innerHTML,/Hồ sơ TEST \(TPAX\/TEST\)\nGiấy tờ chưa hợp lệ:\n- Bằng lái xe: Chưa có bằng lái VNeID &amp; cần bổ sung/);
  assert.doesNotMatch(f.bg.innerHTML,/Đăng kiểm xe|Giấy chứng nhận bảo hiểm|Cà vẹt xe|Ghi chú cũ|Đề xuất|Tổng duyệt|Bồi thường/);
  assert.match(f.bg.innerHTML,/data-z-copy/);assert.match(f.bg.innerHTML,/data-z-share/);assert.match(f.bg.innerHTML,/data-z-open/);
  assert.equal(f.opened.length,0);assert.equal(f.copies.length,0);assert.equal(f.jobs.length,0);
  f.handlers.input({target:{matches:()=>true,value:'Nội dung đã chỉnh'}});
  await f.click('data-z-copy');await f.click('data-z-share');await f.click('data-z-open');
  assert.deepEqual(f.copies,['Nội dung đã chỉnh','Nội dung đã chỉnh']);assert.deepEqual(f.shares,['Nội dung đã chỉnh']);
  assert.deepEqual(f.opened,[['https://zalo.me/0000000000','_blank','noopener']]);
});
test('không có số điện thoại hoặc chia sẻ hệ thống: chỉ hiện hành động dùng được; lỗi copy thông báo đúng',async()=>{
  const n=fixture({name:'',phone:'',share:false});assert.doesNotMatch(n.bg.innerHTML,/tp-dg-zperson|data-z-share|data-z-open/);assert.match(n.bg.innerHTML,/data-z-copy/);
  const f=fixture({failCopy:true});await f.click('data-z-open');assert.match(f.toasts[0],/Không sao chép được/);
});

test('nội dung thực sao chép chỉ chứa các mục bị đánh dấu chưa hợp lệ, theo thứ tự giấy tờ',async()=>{
  const f=fixture({marks:{gplx:{m:'bad',note:'Thiếu mặt sau'},dk:{m:'bad',note:'Hết hạn'},cv:{m:'ok',note:'Lý do cũ'}}});
  await f.click('data-z-copy');
  assert.deepEqual(f.copies,['Hồ sơ TEST (TPAX/TEST)\nGiấy tờ chưa hợp lệ:\n- Bằng lái xe: Thiếu mặt sau\n- Đăng kiểm xe: Hết hạn']);
});
test('không có giấy tờ đã đánh dấu chưa hợp lệ: không mở form hoặc gửi thông tin khác',()=>{
  const f=fixture({marks:{gplx:{m:'ok'},dk:{m:'ok',note:'Ghi chú cũ'}}});
  assert.equal(f.bg.innerHTML,'');assert.match(f.toasts[0],/Không có giấy tờ chưa hợp lệ hoặc hạng mục đã trả lại/);
  assert.equal(f.copies.length,0);assert.equal(f.opened.length,0);
});
test('nút gửi người trình sau duyệt vẫn là thông báo duyệt riêng',async()=>{
  const f=fixture({kind:'submitter',marks:{}});
  await f.click('data-z-copy');
  assert.match(f.copies[0],/đã được duyệt giá 405000 đ/);
  assert.doesNotMatch(f.copies[0],/Giấy tờ chưa hợp lệ/);
});

test('cả giấy tờ chưa hợp lệ và hạng mục trả lại đi chung một bản nháp cho Zalo và chat hồ sơ',async()=>{
  const f=fixture({plate:'',listPlate:'TEST-LIST',marks:{gplx:{m:'bad',note:'Thiếu mặt sau'}},lines:[
    {name:'Cản trước',returned:true,returnNote:'Không thuộc tổn thất'},
    {name:'Capo',returned:true,returnNote:'  Cần bổ sung ảnh  '},
    {name:'Cửa sau',returned:false,ok:true,returnNote:'Lý do cũ'},
    {name:'Tai xe',returned:false,ok:false},
  ]});
  const expected='Hồ sơ TEST-LIST (TPAX/TEST)\nGiấy tờ chưa hợp lệ:\n- Bằng lái xe: Thiếu mặt sau\nHạng mục duyệt giá trả lại:\n- Cản trước: Không thuộc tổn thất\n- Capo: Cần bổ sung ảnh';
  assert.doesNotMatch(f.bg.innerHTML,/Cửa sau|Tai xe|Lý do cũ|Tổng duyệt/);
  await f.click('data-z-copy');await f.click('data-z-share');await f.click('data-z-open');await f.click('data-z-chat');
  assert.deepEqual(f.copies,[expected,expected]);assert.deepEqual(f.shares,[expected]);assert.equal(f.jobs.length,1);assert.equal(f.jobs[0][0],'claim_chat');assert.equal(f.jobs[0][1].text,expected);assert.equal(f.jobs[0][2],60);
});
test('chỉ có hạng mục trả lại vẫn mở form; bỏ trả lại không đưa vào tin',async()=>{
  const f=fixture({marks:{},lines:[{name:'Cản trước',returned:true,returnNote:''},{name:'Capo',returned:false,returnNote:'Đã bỏ trả lại'}]});
  await f.click('data-z-copy');
  assert.equal(f.copies[0],'Hồ sơ TEST (TPAX/TEST)\nHạng mục duyệt giá trả lại:\n- Cản trước: Chưa ghi lý do');
  f.handlers.input({target:{matches:()=>true,value:'Nội dung đã chỉnh'}});
  await f.click('data-z-chat');assert.equal(f.jobs[0][1].text,'Nội dung đã chỉnh');
});
test('chat không cắt âm thầm phần hạng mục trả lại nếu tin dài hơn giới hạn',async()=>{
  const f=fixture({marks:{},lines:[{name:'Cản trước',returned:true,returnNote:'A'.repeat(3100)}]});
  await f.click('data-z-copy');assert(f.copies[0].length>3000);
  await f.click('data-z-chat');assert.equal(f.jobs.length,0);assert.match(f.toasts.at(-1),/vượt 3.000 ký tự/);
});
