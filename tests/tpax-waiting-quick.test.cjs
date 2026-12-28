const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
function fixture(){
  const labels=['Chờ duyệt PASC','Chờ duyệt bảo lãnh','Chờ phê duyệt hồ sơ','Đang chờ lãnh đạo duyệt','Đã duyệt PASC','Chờ giám định','Chờ trình duyệt PASC','Hoàn thành'];
  const rows=labels.map((trang_thai,i)=>({trang_thai,gdv:i%2?'khac':'huy.hq',so_hs:String(i),_s:'bien '+i}));
  const nodes={};const node=()=>({textContent:'',value:'',innerHTML:'',focus(o){this.focused=o;},classList:{toggle(){}},setAttribute(k,v){this[k]=v;},querySelector(s){return this[s]||(this[s]=node());}});
  const $=s=>nodes[s]||(nodes[s]=node());
  const bg=node();bg.querySelectorAll=()=>[];bg.remove=()=>{};bg.addEventListener=(_,fn)=>bg.click=fn;
  const ctx={rows,q:'bien 0',gdv:'huy.hq',gdvInit:false,sts:new Set(['Chờ duyệt PASC']),pendingOnly:false,shown:120,
    ov:{},$,status:null,loading:false,err:'',openSo:'',card:r=>'<b>'+r.so_hs+'</b>',gname:x=>x,DEFAULT_GDV:'huy.hq',I:{check:'✓',x:'×'},hue:()=>0,document:{createElement:()=>bg,body:{appendChild(){}}}};
  vm.createContext(ctx);vm.runInContext(take('  const esc=','  const money=')+take('  const isWaitingApproval=','  function card(')+take('  function paint(){','  /* ---------- trường chi tiết')+take('  function pick(kind){','  /* ---------- tài liệu đính kèm'),ctx);
  return {ctx,$,bg,rows,ids:()=>Array.from(ctx.filtered(),r=>r.so_hs)};
}
test('một chạm bỏ bộ lọc giới hạn: tất cả GĐV, từ khóa và trạng thái chờ duyệt',()=>{
  const {ctx,$,ids}=fixture();assert.deepEqual(ids(),['0']);$('[data-tp-q]').value='bien 0';
  ctx.quickWaiting();assert.equal(ctx.gdv,'');assert.equal(ctx.gdvInit,true);assert.equal(ctx.q,'');assert.equal($('[data-tp-q]').value,'');
  assert.equal(ctx.shown,60);assert.deepEqual(ids(),['0','1','2','3']);
  assert.equal($('[data-tp-waiting]')['aria-pressed'],'true');assert.equal($('[data-tp-waiting]').querySelector('[data-tp-wait-count]').textContent,4);
  assert.equal($('[data-pick=st] span').textContent,'Chờ duyệt');
  assert.equal($('[data-tp-count]').textContent,'4 hồ sơ phù hợp');
  ctx.quickWaiting();assert.equal(ctx.pendingOnly,false);assert.equal(ids().length,8);
});
test('đồng bộ thêm trạng thái mới và thu hẹp bằng GĐV/tìm kiếm, bấm nhanh sẽ trở về toàn Zone',()=>{
  const {ctx,$,rows,ids}=fixture();ctx.quickWaiting();
  rows.push({trang_thai:'CHỜ DUYỆT HSBT',gdv:'khac',so_hs:'8',_s:'bien 8'});
  ctx.paint();assert.equal($('[data-tp-waiting]').querySelector('[data-tp-wait-count]').textContent,5);
  assert.deepEqual(ids(),['0','1','2','3','8']);
  ctx.gdv='khac';ctx.q='bien 8';ctx.paint();assert.deepEqual(ids(),['8']);
  assert.equal($('[data-tp-waiting]')['aria-pressed'],'false');
  ctx.quickWaiting();assert.equal(ids().length,5);
});
test('mở bộ chọn trạng thái vẫn hiện đúng tập chờ duyệt và chọn thủ công không bị chế độ nhanh ghi đè',()=>{
  const {ctx,bg,ids}=fixture();ctx.quickWaiting();ctx.pick('st');
  assert.match(bg.innerHTML,/aria-selected="true" data-v="Chờ duyệt PASC"/);
  assert.match(bg.innerHTML,/aria-selected="false" data-v="Đã duyệt PASC"/);
  const click=v=>bg.click({target:{closest:s=>s==='[data-v]'?{dataset:{v}}:null}});
  click('Chờ duyệt PASC');assert.equal(ctx.pendingOnly,false);assert.deepEqual(ids(),['1','2','3']);
  click('');assert.equal(ctx.sts.size,0);assert.equal(ids().length,8);
});
test('nút trực tiếp nằm sau bộ lọc và trước danh sách; sự kiện được nối vào chế độ nhanh',()=>{
  const el={innerHTML:'',setAttribute(){},addEventListener(){}};
  const ctx={ov:null,document:{createElement:()=>el,body:{appendChild(){}},getElementById:()=>null},$:()=>({addEventListener(){}}),handle(){},onChange(){},clearSearch(){},tpRefreshListHtml(){return '<div data-tp-count></div>';},tpSyncBtnHtml(){return '';},tpCfgBtnHtml(){return '';},tpHealthBtnHtml(){return '';}};
  vm.createContext(ctx);
  vm.runInContext(take('  const svg=','  const CATS=')+take('  function build(){','  function open(){')+'\nbuild();',ctx);
  assert.match(el.innerHTML,/<button[^>]*data-tp-waiting aria-pressed="false"/);
  assert.ok(el.innerHTML.indexOf('data-pick="st"')<el.innerHTML.indexOf('data-tp-waiting'));
  assert.ok(el.innerHTML.indexOf('data-tp-waiting')<el.innerHTML.indexOf('data-tp-count'));
  const toolbar=el.innerHTML.match(/<div class="dr-filters tp-compact-filters"[^>]*>[\s\S]*?<\/div>/)[0];
  assert.equal((toolbar.match(/<button /g)||[]).length,3);assert.match(toolbar,/data-tp-wait-count/);assert.match(toolbar,/Chờ duyệt/);
  assert.match(src,/if\(e\.target\.closest\('\[data-tp-waiting\]'\)\)return quickWaiting\(\)/);
});

test('xóa nhanh chỉ từ khóa, giữ bộ lọc và cập nhật nút kể cả khi bấm chờ duyệt',()=>{
  const {ctx,$,ids}=fixture();ctx.gdv='';ctx.sts.clear();ctx.paint();
  assert.equal($('[data-tp-q-clear]').hidden,false);assert.deepEqual(ids(),['0']);
  ctx.gdv='huy.hq';ctx.clearSearch();assert.equal(ctx.q,'');assert.equal(ctx.gdv,'huy.hq');
  assert.deepEqual(ids(),['0','2','4','6']);assert.equal(ctx.shown,60);
  assert.equal($('[data-tp-q]').value,'');assert.equal($('[data-tp-q]').focused.preventScroll,true);
  assert.equal($('[data-tp-q-clear]').hidden,true);
  ctx.quickWaiting();ctx.q='bien 1';ctx.paint();assert.equal($('[data-tp-q-clear]').hidden,false);
  ctx.clearSearch();assert.equal(ctx.pendingOnly,true);assert.deepEqual(ids(),['0','1','2','3']);
  ctx.q='bien 2';ctx.paint();ctx.quickWaiting();assert.equal($('[data-tp-q-clear]').hidden,true);
  assert.match(src,/data-tp-q-clear aria-label="Xóa nội dung tìm kiếm" hidden/);
});

test('loại Chờ duyệt DNTT khỏi số đếm và kết quả nhanh, vẫn chọn thủ công được',()=>{
  const {ctx,$,bg,rows,ids}=fixture();
  rows.push({trang_thai:'Chờ duyệt DNTT',gdv:'huy.hq',so_hs:'9',_s:'bien 9'},
    {trang_thai:'CHỜ DUYỆT  DNTT',gdv:'khac',so_hs:'10',_s:'bien 10'},
    {trang_thai:'Đang chờ duyệt DNTT',gdv:'khac',so_hs:'11',_s:'bien 11'});
  ctx.quickWaiting();
  assert.deepEqual(ids(),['0','1','2','3']);
  assert.equal($('[data-tp-waiting]').querySelector('[data-tp-wait-count]').textContent,4);
  assert.match($('[data-tp-waiting]')['aria-label'],/trừ DNTT/);
  ctx.pick('st');
  assert.match(bg.innerHTML,/aria-selected="false" data-v="Chờ duyệt DNTT"/);
  bg.click({target:{closest:s=>s==='[data-v]'?{dataset:{v:'Chờ duyệt DNTT'}}:null}});
  assert.equal(ctx.pendingOnly,false);assert.deepEqual(ids(),['0','1','2','3','9']);
  ctx.pick('st');bg.click({target:{closest:s=>s==='[data-v]'?{dataset:{v:''}}:null}});
  assert.ok(ids().includes('9'));assert.ok(ids().includes('10'));assert.ok(ids().includes('11'));
});
