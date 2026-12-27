const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function fixture(enabled){
  const row={so_hs:'TPAX/TEST',bien_xe:'48A30764',gara:'Gara mẫu',pt_hoan_thanh:40,trang_thai:'Đã giám định chi tiết'};
  const el={innerHTML:'',addEventListener(){}};const calls=[];
  const ctx={svg:()=>'<svg/>',ov:null,root:enabled?{TascoRemote:{create:p=>calls.push(['create',p])},tascoGo:v=>calls.push(['go',v])}:{},
    rows:[row],openSo:'',dvTab:'',edSec:0,edBusy:false,
    document:{createElement:()=>el,body:{appendChild(){}},documentElement:{classList:{add(){}}}},
    I:{back:'<svg/>',imgs:'<svg/>',up:'<svg/>',gear:'<svg/>'},RMI:'<svg/>',refreshIcons:{reload:'<svg/>',sync:'<svg/>'},tpRefreshControls(){},TI:{},esc:String,gname:()=>'',dmy:()=>'',closeDetail(){},inSeg:()=>'',inApply(){},tagsPaint(){},inView:'hd',onChange(){},paintFiles(){},loadExtra(){},phLoad(){},lgLoad(){},
    recBySo:{[row.so_hs]:{data:{}}},tnVals:{},edOver:{},remotePrefill:r=>({bienSo:r.bien_xe,gara:r.gara}),close:()=>calls.push(['close'])};
  ctx.dpHtml=()=>'';ctx.stChipHtml=r=>'<em class="rb-chip">'+r.trang_thai+'</em>';
  vm.createContext(ctx);
  vm.runInContext(take('  function tpHeadMenuHtml(){','  function closeDetail()')+take('  async function remoteNew(){','  /* ---------- Xem tất cả ảnh/tệp'),ctx);
  ctx.openDetail(row.so_hs);
  return {el,ctx,calls};
}
test('lịch sử, chat và nút ba chấm trong header, 8 công cụ nằm trong menu ẩn',()=>{
  const {el}=fixture(true),header=el.innerHTML.match(/<header[\s\S]*?<\/header>/)[0],body=el.innerHTML.split('</header>')[1];
  assert.match(header,/data-head-toggle[\s\S]*aria-expanded="false"/);
  assert.match(header,/data-head-menu hidden/);
  assert.equal((header.match(/class="tp-head-item"/g)||[]).length,8);
  assert.match(header,/data-mail-new[^>]* hidden/);   /* b352: thư, chỉ hiện với chủ hộp thư */
  assert.doesNotMatch(header,/data-an-settings|data-sy-menu/);   /* b343: hai mục cài đặt đã ra nút bánh răng ngoài danh sách */
  assert.equal((header.match(/class="rb-ic/g)||[]).length,5);
  assert.match(header,/data-btd-head[\s\S]*data-lg-open="ls"[\s\S]*data-lg-open="chat"[\s\S]*data-head-toggle/);
  assert.match(header,/data-rm-new aria-label="Tạo hồ sơ giám định từ xa"/);
  assert.equal((el.innerHTML.match(/data-rm-new/g)||[]).length,1);
  assert.doesNotMatch(body,/data-rm-new|tp-rmnew/);
  for(const attr of ['data-dclose','data-all-open','data-up-open','data-ph-load'])assert.ok(header.includes(attr));
  assert.match(body,/data-dp="duyet"/);
  assert.doesNotMatch(fixture(false).el.innerHTML,/data-rm-new/);
  assert.equal((fixture(false).el.innerHTML.match(/class="tp-head-item"/g)||[]).length,7);
});
test('nút vẫn mở form điền sẵn, không tự lưu',async()=>{
  const {ctx,calls}=fixture(true);
  assert.match(source,/if\(e\.target\.closest\('\[data-rm-new\]'\)\)return remoteNew\(\);/);
  await ctx.remoteNew();
  assert.deepEqual(calls,[['create',{bienSo:'48A30764',gara:'Gara mẫu'}],['close'],['go','remote']]);
});
test('animation giữa màn hình chỉ hiện trong khi các lượt tải đang chạy, không bị lượt cũ ảnh hưởng',()=>{
  const surface=()=>{
    const title={textContent:''},sheet={inert:false},events={};
    const box={hidden:true,querySelector:()=>title,addEventListener:(k,fn,opt)=>{assert.equal(opt.passive,false);assert.equal(events[k],undefined);events[k]=fn;}};
    return {title,sheet,box,events,querySelector:s=>s==='.rb-sheet'?sheet:s==='[data-tp-load]'?box:null};
  };
  const el=surface(),{title,sheet,box,events}=el;let current=el;
  const ctx={openSo:'A',dEl:()=>current,clearTimeout,setTimeout};vm.createContext(ctx);vm.runInContext(take('  const TP_PILL_OK=','  async function loadExtra('),ctx);
  const a=ctx.tpLoadBegin('A','Đang tải hồ sơ'),b=ctx.tpLoadBegin('A','Đang tải ảnh');
  assert.equal(box.hidden,false);assert.equal(sheet.inert,true);assert.equal(title.textContent,'Đang tải hồ sơ');
  for(const type of ['wheel','touchmove']){let prevented=false;events[type]({preventDefault:()=>prevented=true});assert.equal(prevented,true);}
  const old=ctx.tpLoadBegin('B','Không được hiện');old();assert.equal(title.textContent,'Đang tải hồ sơ');
  a();assert.equal(box.hidden,false);assert.equal(sheet.inert,true);assert.equal(title.textContent,'Đang tải ảnh');
  b();assert.equal(box.hidden,true);assert.equal(sheet.inert,false);b();assert.equal(box.hidden,true);
  const late=ctx.tpLoadBegin('A','Lượt cũ');current=surface();ctx.openSo='B';
  const next=ctx.tpLoadBegin('B','Lượt mới');late();assert.equal(current.box.hidden,false);assert.equal(current.sheet.inert,true);
  next();assert.equal(current.box.hidden,true);assert.equal(current.sheet.inert,false);
  assert.match(source,/class="tp-load-overlay" data-tp-load role="status" aria-live="polite" hidden/);
  assert.match(take('  async function loadExtra(','  let dvTab='),/finally\{stop\(failed\);\}/);
  assert.match(take('  async function phLoad(','  \/\* b130:'),/finally\{stop\(failed\);\}/);
  assert.match(take('  async function phStart(','  \/\* Trình xem ảnh dùng chung'),/finally\{stop\(ph\.so===so&&/);
});
test('chỉ đọc lịch sử sửa tai nạn, không lấy kết quả đồng bộ ảnh làm banner',async()=>{
  const rows=[{kind:'photos_list',status:'done',result:'Đã lấy 94 ảnh',created_at:new Date().toISOString()},{kind:'accident_edit',status:'done',result:'Đã sửa',created_at:new Date().toISOString()}],messages=[],watch=[],filters={};
  const query={select(){return this},eq(k,v){filters[k]=v;return this},order(){return this},limit(){return Promise.resolve({data:rows.filter(x=>x.kind===filters.kind).slice(0,1)})}};
  const ctx={client:{from(){return query}},openSo:'A',edState:{},edMsg:(...a)=>messages.push(a),edWatch:(...a)=>watch.push(a)};
  vm.createContext(ctx);vm.runInContext(take('  async function edLast(','  /* ---------- tab Tổn thất'),ctx);
  await ctx.edLast('A');assert.equal(filters.kind,'accident_edit');assert.equal(messages.length,0);
  rows[1].status='error';rows[1].result='Lỗi kiểm thử';await ctx.edLast('A');assert.equal(messages[0][1],'err');
  rows[1].status='pending';rows[1].id='job';await ctx.edLast('A');assert.equal(watch[0][0],'job');
});
test('sửa thành công chỉ báo tạm, lỗi giữ lại',()=>{
  const el={textContent:'',hidden:false,className:''},toast=[];
  const ctx={openSo:'A',edState:{},tpToast:v=>toast.push(v),dEl:()=>({querySelectorAll:()=>[el]})};vm.createContext(ctx);vm.runInContext(take('  function edMsg(','  function edPaint('),ctx);
  ctx.edMsg('Kỹ thuật thành công','ok');assert.equal(el.hidden,true);assert.equal(ctx.edState.txt,'');assert.equal(toast.length,1);
  ctx.edMsg('Không ghi được','err');assert.equal(el.hidden,false);assert.equal(el.textContent,'Không ghi được');assert.match(el.className,/is-err/);
});
test('Bổ sung ở header, năm tab chính và đường mở phần còn thiếu vẫn hoạt động',()=>{
  const {el,ctx}=fixture(true),header=el.innerHTML.match(/<header[\s\S]*?<\/header>/)[0],tabbar=el.innerHTML.match(/<div class="rm-dtabs tp-tabs-five"[\s\S]*?<\/div>/)[0];
  assert.match(header,/data-go-tab="bo_sung" data-bs-head/);assert.match(header,/data-cnt="bo_sung" hidden/);
  assert.ok(header.indexOf('data-up-open')<header.indexOf('data-bs-head'));
  assert.equal((tabbar.match(/data-tab="/g)||[]).length,5);assert.doesNotMatch(tabbar,/bo_sung/);
  assert.match(el.innerHTML,/data-dp="bo_sung"/);
  const bs={classList:{toggle:(k,v)=>bs.active=v},setAttribute:(k,v)=>bs[k]=v},pane={dataset:{dp:'bo_sung'},hidden:true};
  const main={dataset:{tab:'tai_nan'},classList:{toggle:(k,v)=>main.active=v},setAttribute(){}};
  ctx.dEl=()=>({querySelector:s=>s==='[data-bs-head]'?bs:null,querySelectorAll:s=>s==='[data-tab]'?[main]:[pane]});
  vm.runInContext(take('  function setTab(k){','  function openDetail('),ctx);
  ctx.setTab('bo_sung');assert.equal(bs.active,true);assert.equal(bs['aria-pressed'],'true');assert.equal(pane.hidden,false);assert.equal(main.active,false);
  ctx.setTab('tai_nan');assert.equal(bs.active,false);assert.equal(pane.hidden,true);assert.equal(main.active,true);
  assert.match(source,/const g=e.target.closest\('\[data-go-tab\]'\);if\(g\)return setTab\(g.dataset.goTab\)/);
});

test('nút ba chấm bật/tắt, chọn mục đóng và chuyển tiếp, chạm ngoài chỉ đóng',()=>{
  const {ctx}=fixture(true),events=[];
  const button={setAttribute:(k,v)=>button[k]=v,focus:()=>events.push('trigger')};
  const item={focus:()=>events.push('item')};
  const panel={hidden:true,contains:t=>t===item,querySelector:()=>item};
  const el={querySelector:s=>s==='[data-head-menu]'?panel:s==='[data-head-toggle]'?button:null};
  const e=(target,selector)=>({target:Object.assign(target,{closest:s=>s===selector?target:null})});
  assert.equal(ctx.tpHeadClick(el,e(button,'[data-head-toggle]')),true);
  assert.equal(panel.hidden,false);assert.equal(button['aria-expanded'],'true');
  assert.equal(ctx.tpHeadClick(el,e(item,'.tp-head-item')),false);assert.equal(panel.hidden,true);
  assert.deepEqual(events,['item','trigger']);
  ctx.tpHeadClick(el,e(button,'[data-head-toggle]'));
  assert.equal(ctx.tpHeadClick(el,e({},'')),true);assert.equal(panel.hidden,true);
  ctx.tpHeadClick(el,e(button,'[data-head-toggle]'));ctx.tpHeadClick(el,e(button,'[data-head-toggle]'));
  assert.equal(panel.hidden,true);assert.equal(button['aria-expanded'],'false');
  assert.equal(ctx.tpHeadClick(el,e({},'')),false);
  assert.match(source,/if\(e.key==='Escape'\)\{e.preventDefault\(\);e.stopPropagation\(\);tpHeadMenuSet\(el,false,true\)/);
  assert.match(source,/if\(tpHeadClick\(el,e\)\)return;if\(e.target===el\)closeDetail\(\);else handle\(e\)/);
});
