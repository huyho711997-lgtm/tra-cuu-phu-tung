// b428: khung chat AI nghiệp vụ không để tin nhắn lộ dưới ô nhập; viên kính thanh dưới không lệch sau khi thanh ẩn/hiện.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');

test('nền chặn dưới ô nhập kéo xuống đáy màn hình, đủ cao khi thanh tự ẩn',()=>{
  const rule=html.match(/\.ak-comp-wrap::after\{([^}]*)\}/);
  assert.ok(rule,'có lớp nền ::after cho .ak-comp-wrap');
  assert.match(rule[1],/top:100%/);
  assert.match(rule[1],/height:calc\(84px \+ env\(safe-area-inset-bottom,0px\)\)/,'cao bằng khoảng chừa cho thanh dưới');
  assert.match(rule[1],/background:var\(--ws-bg\)/);
  assert.match(rule[1],/pointer-events:none/,'không chặn thao tác cuộn');
  assert.match(html,/html\.kb-open \.ak-comp-wrap::after\{display:none\}/,'bàn phím mở thì khung sát đáy, bỏ lớp nền');
  // Khoảng chừa của khung nhập vẫn là 84px như lúc thêm lớp nền (đổi một bên phải đổi cả hai).
  assert.match(html,/\.ak-comp-wrap\{position:fixed;[^}]*bottom:calc\(84px \+ env\(safe-area-inset-bottom,0px\)\)/);
});

function motionScript(){
  const m=html.match(/<script id="tascoNavigationMotion">([\s\S]*?)<\/script>/);assert.ok(m);return m[1];
}
function rig(scale){
  // Thanh rộng 358px, 6 mục 57.67px, padding 6px; scale là tỉ lệ thanh đang co (1 = đứng yên, .94 = đang ẩn).
  const W=358,H=60,pad=6,bw=(W-12)/6,cx=16+W/2;
  const sc=v=>cx+(v-cx)*scale;
  const props={},listeners={};
  const mk=(i)=>({hidden:false,getBoundingClientRect:()=>{const l=16+pad+i*bw;return {left:sc(l),width:bw*scale,top:780+7*scale,height:46*scale};},matches:()=>true});
  const items=[0,1,2,3,4,5].map(mk);
  const indicator={style:{setProperty:(k,v)=>{props[k]=v;}},getBoundingClientRect:()=>({left:0,width:0}),animate:null};
  const glow={style:{setProperty(){}}};
  const nav={dataset:{},style:{display:'flex'},offsetWidth:W,offsetHeight:H,clientLeft:0,clientTop:0,
    getBoundingClientRect:()=>({left:sc(16),width:W*scale,top:780,height:H*scale}),
    querySelector:s=>s==='.ws-nav-indicator'?indicator:s==='.ws-nav-glow'?glow:s.includes('aria-current')?items[5]:null,
    addEventListener:(t,f)=>{listeners[t]=f;}};
  const raf=[];
  const win={matchMedia:()=>({matches:true}),requestAnimationFrame:f=>{raf.push(f);return raf.length;},addEventListener(){}};
  const ctx={window:win,document:{getElementById:()=>nav,fonts:null,documentElement:{dataset:{}}},Math,Array,Number};
  vm.runInNewContext(motionScript(),ctx);
  const flush=()=>{while(raf.length)raf.shift()();};
  return {props,flush,setScale:s=>{scale=s;},listeners,nav};
}

test('vị trí viên kính đo lúc thanh đang co (ẩn/hiện) vẫn đúng như lúc thanh đứng yên',()=>{
  const still=rig(1);still.flush();
  const shrunk=rig(.94);shrunk.flush();
  assert.ok(still.props['--nav-selection-x'],'đã đặt vị trí viên kính');
  assert.equal(parseFloat(shrunk.props['--nav-selection-x']).toFixed(2),parseFloat(still.props['--nav-selection-x']).toFixed(2),'mục ngoài cùng bên phải không lệch');
  assert.equal(shrunk.props['--nav-selection-width'],still.props['--nav-selection-width']);
  assert.equal(parseFloat(shrunk.props['--nav-selection-y']).toFixed(2),parseFloat(still.props['--nav-selection-y']).toFixed(2));
});

test('thanh ẩn/hiện xong (hết transform) thì đo lại viên kính',()=>{
  const r=rig(1);r.flush();
  assert.equal(typeof r.listeners.transitionend,'function');
});

test('b429: ô nhập mới — mô hình hiện đủ tên, Suy luận sâu là nút tròn chỉ icon, còn nhãn cho trình đọc màn hình',()=>{
  const i=html.indexOf('/* b429:');assert.ok(i>0,'có khối kiểu b429');
  const blk=html.slice(i,html.indexOf('\n\n',i)>0?html.indexOf('#askSection .ak-send:disabled{box-shadow:none}',i):i);
  assert.ok(i>html.indexOf('#askSection .ak-tool.is-deep.is-set{background:var(--app-navy)'),'đặt sau quy tắc cũ để thắng');
  assert.match(blk,/#askSection \.ak-tool\.is-deep span\{display:none\}/);
  assert.match(blk,/#askSection \.ak-tool\.is-deep,#askSection \.ak-tool\.is-deep\.is-set\{width:34px;padding:0\}/);
  assert.match(blk,/html\.dark #askSection \.ak-tool\.is-deep\.is-set\{background:var\(--app-teal\)/,'nền tối bật bằng teal, không chìm vào nền navy');
  assert.doesNotMatch(blk,/is-model\{[^}]*max-width/,'không giới hạn chiều rộng tên mô hình');
  assert.match(html,/class="ak-tool is-deep'[^\n]*aria-label="Suy luận sâu"/,'nút chỉ icon vẫn có nhãn');
});
