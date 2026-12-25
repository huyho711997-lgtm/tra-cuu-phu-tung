const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('tasco-tpax-claims.js','utf8'),css=fs.readFileSync('tasco-tpax-claims.css','utf8');
function fixture({working=false,busy='',msg='',error=''}={}){
 let html='old count';const pb={get firstChild(){return html?{}:null;},get innerHTML(){return html;},set innerHTML(v){html=v;},replaceChildren(){html='';}};
 const ctx={phWorking:()=>working,ph:{so:'CASE',busy,msg},sh:{so:'CASE',err:error},cl:{so:'CASE'},phLdPut:b=>b.innerHTML='PROGRESS',esc:String};vm.createContext(ctx);
 vm.runInContext(s.slice(s.indexOf('  function ttPhotoBar('),s.indexOf('  function phPaint()')),ctx);return {pb,ctx};
}
test('đã có ảnh: không hiện dòng đếm, làm nét nền không làm dòng xuất hiện lại',()=>{
 for(const working of [false,true]){const {pb,ctx}=fixture({working});ctx.ttPhotoBar(pb,54);assert.equal(pb.innerHTML,'');}
 assert.match(css,/\.tp-tt-pb:empty\{display:none\}/);
});
test('thiếu ảnh hoặc đang tải danh sách: vẫn có nút tải, tiến trình và lỗi',()=>{
 let f=fixture({working:true,busy:'list'});f.ctx.ttPhotoBar(f.pb,54);assert.equal(f.pb.innerHTML,'PROGRESS');
 f=fixture();f.ctx.ttPhotoBar(f.pb,0);assert.match(f.pb.innerHTML,/data-ph-load/);
 f=fixture({msg:'⚠ lỗi',error:'mạng'});f.ctx.ttPhotoBar(f.pb,0);assert.match(f.pb.innerHTML,/⚠ lỗi/);assert.match(f.pb.innerHTML,/Chưa làm nét được ảnh/);
});
test('bỏ ghi chú dưới hạng mục, giữ nút tải ảnh thực tế trong menu ⋯',()=>{
 assert.doesNotMatch(s,/Hạng mục không thu hồi không hiển thị nhãn riêng/);
 assert.doesNotMatch(s,/ảnh theo hạng mục<\/span>/);
 assert.match(s,/item\('data-ph-load aria-label="Tải lại ảnh từ TPAX"'/);
 assert.match(s,/if\(e\.target\.closest\('\[data-ph-load\]'\)\)return phStart\(\)/);
 assert.match(s,/data-ttf=/);assert.match(s,/data-hmph=/);
});
test('b203: nhãn biểu tượng của TPAX đọc theo mã, mỗi hạng mục có nút thêm ảnh gửi lệnh append',()=>{
 const ctx={I:{edit:'',addph:''},esc:String,ttNewBtn:()=>'',ttRenameRows:r=>r.ton_that};vm.createContext(ctx);
 vm.runInContext(s.slice(s.indexOf('  function tonThatHtml('),s.indexOf('  // Keep decoded image elements')),ctx);
 const i='<i class="fas fa-check" title="x"></i>',h=(pa,th,ch)=>({ten:'A',hang_muc:'H',thay_the_sc:pa,thay_the_sc_ten:i,thu_hoi:th,thu_hoi_ten:i,chinh_hang:ch,chinh_hang_ten:i});
 let o=ctx.tonThatHtml({ton_that:[h('T','C','C'),h('S','K','K'),h('S','K','C')]});
 assert.match(o,/<b>1<\/b><span>Thay thế[^]*<b>2<\/b><span>Sửa chữa[^]*<b>1<\/b><span>Thu hồi/);assert.match(o,/Không chính hãng/);
 assert.equal((o.match(/data-ttadd="/g)||[]).length,3);
 o=ctx.tonThatHtml({ton_that:[{ten:'A',thay_the_sc:'S',thay_the_sc_ten:'Thay thế',thu_hoi_ten:'Không thu hồi'}]});assert.match(o,/is-thay">Thay thế/,'nhãn chữ vừa sửa trên app được ưu tiên');
 assert.match(s,/kind:'tt_photo',loai:'TT',ma:h\.hang_muc,\s*changes:paths=>\(\{hang_muc:h\.hang_muc,[^}]*create:false,append:true,paths\}\)/);
});
