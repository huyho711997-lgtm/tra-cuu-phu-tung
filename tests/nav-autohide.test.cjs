const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
globalThis.__tascoNavAutohideNoStart=true;
require(path.join(root,'tasco-nav-autohide.js'));
const {create}=globalThis.TascoNavAutohide;

function rig({height=3000,view=800}={}){
  const attrs={};
  const html={a:{},toggleAttribute(k,v){if(v)this.a[k]='';else delete this.a[k]}};
  const nav={setAttribute:(k,v)=>{attrs[k]=v},getAttribute:k=>attrs[k]??null,hasAttribute:k=>k in attrs,contains:()=>false};
  const page={scrollTop:0,scrollHeight:height,clientHeight:view};
  page.toggleAttribute=html.toggleAttribute.bind(html);
  const doc={scrollingElement:page,documentElement:page,body:{},addEventListener(){},getElementById:()=>null};
  const win={document:doc,innerHeight:view,scrollY:0,addEventListener(){}};
  const inst=create({window:win,document:doc,getNav:()=>nav,raf:f=>f(),enabled:()=>true});
  const to=y=>{win.scrollY=y;page.scrollTop=y;inst.step(doc);};
  inst.start=undefined;
  return {inst,attrs,to,page,win,doc,html};
}

test('cuộn xuống quá ngưỡng thì ẩn, kéo lên thì hiện lại',()=>{
  const r=rig();
  r.to(200);r.to(210);r.to(225);
  assert.notEqual(r.attrs['data-autohide'],'hidden','chưa đủ quãng cuộn thì chưa ẩn');
  r.to(260);
  assert.equal(r.attrs['data-autohide'],'hidden');
  r.to(255);
  assert.equal(r.attrs['data-autohide'],'hidden','kéo lên vài px không làm thanh nháy');
  r.to(238);
  assert.equal(r.attrs['data-autohide'],'shown');
});

test('cuộn tới cuối trang vẫn ẩn, phần nảy iOS ở đáy không bật thanh lên; kéo quá đỉnh thì hiện',()=>{
  const r=rig();
  r.to(400);r.to(420);r.to(500);
  assert.equal(r.attrs['data-autohide'],'hidden');
  r.to(2200);
  assert.equal(r.attrs['data-autohide'],'hidden','chạm đáy vẫn ẩn');
  r.to(2260);r.to(2230);r.to(2200);r.to(2185);
  assert.equal(r.attrs['data-autohide'],'hidden','nảy ở đáy không bật thanh');
  r.to(2150);r.to(2120);
  assert.equal(r.attrs['data-autohide'],'shown','kéo lên rõ ràng từ đáy thì hiện');
  r.to(2160);r.to(2200);
  assert.equal(r.attrs['data-autohide'],'hidden','cuộn xuống chạm đáy thì ẩn ngay');
  r.to(900);r.to(1000);r.to(1100);
  r.to(-40);
  assert.equal(r.attrs['data-autohide'],'shown','kéo quá đỉnh thì hiện');
});

test('thanh cuộn của trang được ẩn trên điện thoại (CSS + WKWebView)',()=>{
  const css=fs.readFileSync(path.join(root,'tasco-nav-autohide.css'),'utf8');
  assert.match(css,/scrollbar-width:none/);assert.match(css,/::-webkit-scrollbar\{display:none!important/);
  const sw=fs.readFileSync(path.join(root,'native/ios/App/App/TascoBgUploadPlugin.swift'),'utf8');
  assert.match(sw,/showsVerticalScrollIndicator = false/);
});

test('trang ngắn hoặc khung cuộn nhỏ không làm ẩn thanh',()=>{
  const r=rig({height:850});
  r.to(10);r.to(40);r.to(60);
  assert.notEqual(r.attrs['data-autohide'],'hidden');
  const r2=rig();
  const small={scrollTop:0,scrollHeight:2000,clientHeight:200};
  for(const y of [0,100,300,600]){small.scrollTop=y;r2.inst.step(small);}
  assert.notEqual(r2.attrs['data-autohide'],'hidden');
});

test('lớp phủ tự cuộn (Hồ sơ TPAX) cũng ẩn/hiện, đổi trang thì hiện lại',()=>{
  const r=rig();
  const ov={scrollTop:0,scrollHeight:4000,clientHeight:800};
  for(const y of [100,150,200]){ov.scrollTop=y;r.inst.step(ov);}
  assert.equal(r.attrs['data-autohide'],'hidden');
  r.inst.reset();
  assert.equal(r.attrs['data-autohide'],'shown');
});

test('được nạp trong mobile.html và cache trong sw.js, có hiệu ứng premium + giảm chuyển động',()=>{
  const html=fs.readFileSync(path.join(root,'mobile.html'),'utf8');
  assert.match(html,/<link rel="stylesheet" href="tasco-nav-autohide\.css\?v=399">/);
  assert.match(html,/<script src="tasco-nav-autohide\.js\?v=399"><\/script>/);
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  assert.match(sw,/tasco-nav-autohide\.js\?v=399/);assert.match(sw,/tasco-nav-autohide\.css\?v=399/);
  const css=fs.readFileSync(path.join(root,'tasco-nav-autohide.css'),'utf8');
  assert.match(css,/\[data-autohide=hidden\]\{[^}]*env\(safe-area-inset-bottom/);
  assert.match(css,/pointer-events:none/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});

test('lề trang chủ khớp màn Hồ sơ TPAX (thẻ 12px, chữ đầu trang 20px)',()=>{
  const html=fs.readFileSync(path.join(root,'mobile.html'),'utf8');
  assert.match(html,/--ws-home-edge:12px;--ws-home-text:8px/);
  assert.match(html,/#mainApp\[data-shell\]\[data-page="home"\]\{padding-left:var\(--ws-home-edge\)!important/);
  const tp=fs.readFileSync(path.join(root,'tasco-tpax-claims.css'),'utf8');
  assert.match(tp,/#tpaxPage \.rc-panel\{margin:-24px 12px 0/);
});

test('khung chat AI nghiệp vụ hạ xuống khi thanh ẩn, đẩy lên khi thanh hiện',()=>{
  const r=rig();
  r.to(200);r.to(260);
  assert.ok('data-nav-hidden' in r.html.a);
  r.to(230);
  assert.ok(!('data-nav-hidden' in r.html.a));
  const css=fs.readFileSync(path.join(root,'tasco-nav-autohide.css'),'utf8');
  assert.match(css,/html\[data-nav-hidden\] \.ak-comp-wrap\{transform:translateY\(76px\)/);
  assert.match(css,/html\.kb-open \.ak-comp-wrap[^{]*\{transform:none\}/);
});
