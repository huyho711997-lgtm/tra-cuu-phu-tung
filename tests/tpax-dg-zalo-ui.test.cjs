const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
function fixture({name='Người kiểm thử',phone='0000000000',share=true,failCopy=false}={}){
  const handlers={},copies=[],shares=[],opened=[],toasts=[];
  const bg={innerHTML:'',addEventListener:(k,fn)=>handlers[k]=fn,remove(){}};
  const ctx={openSo:'TPAX/TEST',dgGet:()=>({c:{},lines:[]}),recBySo:{'TPAX/TEST':{bien_xe:'TEST'}},
    DG:()=>({fmt:n=>String(n),totals:()=>({sau:405000}),summaryText:()=>'Đề xuất 500.000 đ\nDuyệt 450.000 đ & giảm 45.000 đ'}),
    root:{TascoTpaxReview:{docIssues:()=>[],info:()=>({nsd:name,nsdPhone:phone}),zaloLink:p=>p?'https://zalo.me/'+p:''}},
    document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}}},
    DGI:{zalo:'<svg/>'},I:{x:'×'},svg:()=>'<svg/>',navigator:{clipboard:{writeText:async t=>{if(failCopy)throw Error('blocked');copies.push(t)}}},
    window:{open:(...a)=>opened.push(a)},tpToast:t=>toasts.push(t),swipeClose(){},clean:String,
    esc:v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
  if(share)ctx.navigator.share=async v=>shares.push(v.text);
  vm.createContext(ctx);vm.runInContext(take('  function dgZalo(kind){','  /* Hoàn tất:'),ctx);
  ctx.dgZalo('sum');
  return {bg,handlers,copies,shares,opened,toasts,click:attr=>handlers.click({target:{closest:s=>s==='['+attr+']'?{}:null}})};
}
test('cửa sổ có thẻ người nhận, ô nội dung sửa được và 3 thao tác; không gửi khi mở',async()=>{
  const f=fixture({name:'A & B'});
  assert.match(f.bg.innerHTML,/tp-dg-zperson[\s\S]*A &amp; B/);
  assert.match(f.bg.innerHTML,/aria-label="Nội dung tin nhắn"/);
  assert.match(f.bg.innerHTML,/Duyệt 450\.000 đ &amp; giảm 45\.000 đ/);
  assert.match(f.bg.innerHTML,/data-z-copy/);assert.match(f.bg.innerHTML,/data-z-share/);assert.match(f.bg.innerHTML,/data-z-open/);
  assert.equal(f.opened.length,0);assert.equal(f.copies.length,0);
  f.handlers.input({target:{matches:()=>true,value:'Nội dung đã chỉnh'}});
  await f.click('data-z-copy');await f.click('data-z-share');await f.click('data-z-open');
  assert.deepEqual(f.copies,['Nội dung đã chỉnh','Nội dung đã chỉnh']);assert.deepEqual(f.shares,['Nội dung đã chỉnh']);
  assert.deepEqual(f.opened,[['https://zalo.me/0000000000','_blank','noopener']]);
});
test('không có số điện thoại hoặc chia sẻ hệ thống: chỉ hiện hành động dùng được; lỗi copy thông báo đúng',async()=>{
  const n=fixture({name:'',phone:'',share:false});assert.doesNotMatch(n.bg.innerHTML,/tp-dg-zperson|data-z-share|data-z-open/);assert.match(n.bg.innerHTML,/data-z-copy/);
  const f=fixture({failCopy:true});await f.click('data-z-open');assert.match(f.toasts[0],/Không sao chép được/);
});
