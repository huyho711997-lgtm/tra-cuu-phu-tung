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
