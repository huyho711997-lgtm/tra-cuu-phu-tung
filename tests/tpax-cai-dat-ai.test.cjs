// b367: khung "Cài đặt AI & máy trung gian" làm lại: mô hình thu gọn + nút Lấy lại danh sách, máy trung gian thẻ xanh đậm, máy khác thu gọn, đổi tên tại chỗ
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),mob=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const a=src.indexOf('  const AI_IC='),code=src.slice(a,src.indexOf('  async function anSettings(){',a));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ENT=[{id:'deepseek:deepseek-flash',model:'deepseek-flash',provider:'DeepSeek'},{id:'antigravity:gemini-3-flash',model:'gemini-3-flash',provider:'Antigravity (Tailscale)'},{id:'antigravity:gemini-3-pro-high',model:'gemini-3-pro-high',provider:'Antigravity (Tailscale)'}];
const iso=m=>new Date(Date.now()-m*60000).toISOString();
const DEV=[{id:'d1',name:'Laptop',info:'Windows',version:'1.35.156',tpax_open:true,last_seen:iso(1)},{id:'d2',name:'Máy f3aa',version:'1.35.139',tpax_open:true,last_seen:iso(1500)},{id:'d3',name:'Máy <b>',last_seen:iso(3000)}];
function html(models,st){
  const ctx={an:{models},esc,I:{x:'',check:'',down:'',edit:'',reo:''}};vm.createContext(ctx);
  vm.runInContext(code+';this.h=anSettingsHtml;',ctx);
  return ctx.h(Object.assign({err:'',mdOpen:false,rlOpen:false,ed:'',rf:{busy:false,msg:'',bad:false},rl:{loading:false,devs:DEV,relay:'d1',err:''}},st));
}
test('mô hình: một dòng đang dùng, danh sách thu gọn, nhóm theo nhà cung cấp; có nút Lấy lại',()=>{
  const h=html({entries:ENT,selected:'antigravity:gemini-3-flash'},{});
  assert.match(h,/class="tp-ai-ct"><b>gemini-3-flash<\/b><small>Antigravity \(Tailscale\)<\/small>/);
  assert.match(h,/<div class="tp-ai-ml" hidden>/);assert.match(h,/data-md-tg aria-expanded="false"/);
  assert.match(h,/<h6>Antigravity<em>2<\/em><\/h6>/);assert.match(h,/<h6>DeepSeek<em>1<\/em><\/h6>/);
  assert.match(h,/data-md-rf aria-label="Lấy lại danh sách mô hình AI"/);
  assert.match(h,/data-mp="antigravity:gemini-3-flash" aria-pressed="true"/);assert.match(h,/data-mp="" aria-pressed="false"/);
  const o=html({entries:ENT,selected:'',at:Date.now()},{mdOpen:true,rf:{busy:true,msg:'Đã lấy lại',bad:false}});
  assert.match(o,/<div class="tp-ai-ml">/);assert.match(o,/<b>Tự động<\/b>/);assert.match(o,/3 mô hình đọc được ảnh · lấy lại vừa xong/);
  assert.match(o,/tp-ai-rf is-busy" data-md-rf disabled/);assert.match(o,/Đang lấy…/);assert.match(o,/class="tp-ai-msg">Đã lấy lại/);
  assert.match(html({entries:ENT,selected:'gemini:mat'},{}),/Mô hình đã chọn không còn/);
  assert.match(html({err:'Hãy đăng nhập AI nghiệp vụ'},{}),/Chưa tải được<\/b><small>Hãy đăng nhập AI nghiệp vụ/);
});
test('máy trung gian: thẻ xanh đậm cho máy đang nhận lệnh, máy khác thu gọn, bỏ chỉ định, đổi tên tại chỗ',()=>{
  const h=html({entries:ENT,selected:''},{});
  assert.match(h,/class="tp-rl-hero"><div class="tp-rl-top"><small>Đang nhận lệnh<\/small><span class="tp-rl-st is-on">/);
  assert.match(h,/<b>Laptop<\/b><button type="button" class="tp-rl-pen" data-rl-name="d1"/);
  assert.match(h,/Extension 1\.35\.156/);assert.match(h,/data-rl-tg aria-expanded="false"><span>Máy khác<\/span><em>2<\/em>/);
  assert.match(h,/<div class="tp-rl-ls" hidden>/);assert.match(h,/data-rl-set="d2">Chọn/);assert.match(h,/data-rl-set="">Bỏ chỉ định/);
  assert.match(h,/Máy &lt;b&gt;/);assert.doesNotMatch(h,/data-rl-set="d1"/);
  assert.match(html({entries:ENT},{ed:'d2',rlOpen:true}),/<form class="tp-rl-ed" data-rl-form="d2"><input type="text" maxlength="60"[^>]*value="Máy f3aa"/);
  const off=html({entries:ENT},{rl:{loading:false,devs:[Object.assign({},DEV[0],{last_seen:iso(130),tpax_open:false}),DEV[1]],relay:'d1',err:''}});
  assert.match(off,/Không hoạt động · 2 giờ trước/);assert.match(off,/class="is-warn">Chưa mở TPAX/);assert.match(off,/sẽ chờ đến khi máy này mở lại/);
  const none=html({entries:ENT},{rl:{loading:false,devs:DEV,relay:'',err:''}});
  assert.match(none,/Chưa chỉ định/);assert.match(none,/<div class="tp-rl-ls">/);assert.doesNotMatch(none,/data-rl-tg/);assert.doesNotMatch(none,/Bỏ chỉ định/);
  assert.match(html({entries:ENT},{rl:{loading:false,devs:[],relay:'',err:''}}),/Chưa máy nào báo lên/);
});
test('khung không còn dùng hộp thoại prompt của trình duyệt; có chế độ tối',()=>{
  const fn=src.slice(src.indexOf('  async function anSettings(){'),src.indexOf('  /* Thông tin AI đọc được mà TPAX đã có'));
  assert.doesNotMatch(fn,/window\.prompt/);assert.match(fn,/refreshDocModels|anModelsRefresh/);assert.match(fn,/addEventListener\('submit'/);
  assert.match(css,/html\.dark \.tp-ai-sheet \.dr-sheet\{/);assert.match(css,/\.tp-rl-hero\{/);
});
test('TascoAsk.refreshDocModels: nạp lại cấu hình, hỏi lại máy trung gian danh sách Antigravity, lỗi thì giữ danh sách cũ',async()=>{
  const s=mob.indexOf('  async function refreshDocModels(){'),body=mob.slice(s,mob.indexOf('\n  }\n',s)+4);
  assert.match(mob,/refreshDocModels:gate\(refreshDocModels\)/);
  const run=async(o)=>{
    const saved=[];const ctx={api:{me:()=>({uid:'u'})},S:{cfg:{old:1}},loadBundle:async()=>{},window:{},
      B:{Models:{listModels:o.list,parseAgyModels:n=>n,save:c=>{saved.push(c);return c;},entries:c=>(c.providers.antigravity.models||[]).map(m=>({provider:'antigravity',model:m}))}},
      cfg(){return ctx.S.cfg||(ctx.S.cfg={providers:{antigravity:{base:'https://x.ts.net',models:['a']}}});},agyBase:()=>o.base,docModels:async()=>({entries:['e'],selected:'s'})};
    vm.createContext(ctx);vm.runInContext(body+';this.f=refreshDocModels;',ctx);const r=await ctx.f();return {r,saved,ctx};
  };
  const ok=await run({base:'https://x.ts.net',list:async()=>['gemini-3-flash','gemini-3-pro-high']});
  assert.equal(ok.r.agy,2);assert.equal(ok.r.warn,'');assert.deepEqual(ok.saved[0].providers.antigravity.models,['gemini-3-flash','gemini-3-pro-high']);assert.equal(ok.r.selected,'s');
  const bad=await run({base:'https://x.ts.net',list:async()=>{throw new Error('Không kết nối được');}});
  assert.equal(bad.r.agy,null);assert.match(bad.r.warn,/Không kết nối được/);assert.equal(bad.saved.length,0);
  const empty=await run({base:'https://x.ts.net',list:async()=>[]});assert.match(empty.r.warn,/chưa liệt kê mô hình nào/);
  let called=0;const no=await run({base:'',list:async()=>{called++;return [];}});assert.equal(called,0);assert.equal(no.r.warn,'');assert.equal(no.ctx.S.cfg,null);
});
