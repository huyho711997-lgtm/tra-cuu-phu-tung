'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const handoff=require('../tasco-notice-handoff');
const fmt=require('../tasco-case-notice');
const content=path=>fs.readFileSync(new URL('../'+path,'file://'+__filename),'utf8');
test('a notification can only pass a scoped opaque reference, not a URL, case ID or credential',async()=>{
 const ref=await handoff.reference('my-firebase-uid','CASE_567_REAL',webcrypto);
 assert.match(ref,/^[a-f0-9]{32}$/);
 assert.deepEqual(handoff.parse(handoff.url(ref)),{ref});
 assert.deepEqual(handoff.parse(handoff.url('CASE_567_REAL')), {ref:''});
 for(const value of ['http://example.invalid','vn.tascodlk.notice://remote/','vn.tascodlk.notice://remote?ref='+ref+'&secret=1', 'vn.tascodlk.notice://other?ref='+ref,'vn.tascodlk.notice://remote?ref=%61','vn.tascodlk.notice://remote#foo'])assert.equal(handoff.parse(value),null);
 assert(!fmt.render({...fmt.payload('received','51K12345','An Phú'),noticeRef:ref}).body.includes(ref));
});
test('only a case owned by the signed-in Firebase user is eligible',async()=>{
 const own={idCa:'CASE_same',nguoiTao:{uid:'owner-a'}},other={idCa:'CASE_same',nguoiTao:{uid:'owner-b'}};
 const ref=await handoff.reference('owner-a',own.idCa,webcrypto);
 assert.equal(await handoff.find([other,own],'owner-a',ref),own);
 assert.equal(await handoff.find([other,own],'owner-b',ref),null);
 assert.equal(await handoff.find([other],'owner-a',ref),null);
});
test('push click sends the validated ref to the open web app or a fixed same-origin entry point',async()=>{
 for(const hasWindow of [true,false]){
  const ev={},calls=[];
  const sw={TascoCaseNotice:fmt,TascoNoticeHandoff:handoff,registration:{scope:'https://example.test/tasco/',showNotification:(_title,opts)=>calls.push(opts.data)},
   clients:{matchAll:async()=>hasWindow?[{url:'https://example.test/tasco/mobile',focus:async()=>{},postMessage:m=>calls.push(m)}]:[],openWindow:async u=>calls.push(u)},
   addEventListener:(name,fn)=>ev[name]=fn};
  vm.runInNewContext(content('sw.js'),{self:sw,URL,importScripts(){}});
  const ref='a'.repeat(32);
  let p; ev.push({data:{json:()=>({kind:'received',noticeRef:ref,caseId:'PRIVATE'})},waitUntil:x=>p=x}); await p;
  assert.deepEqual({...calls[0]},{tascoCaseNotice:true,ref});
  ev.notificationclick({notification:{close(){},data:calls[0]},waitUntil:x=>p=x});await p;
  if(hasWindow)assert.deepEqual({...calls[1]},{type:'TASCO_OPEN_CASE_NOTICES',ref});
  else assert.equal(calls[1],'https://example.test/tasco/mobile?case-notice=1&notice-ref='+ref);
  ev.push({data:{json:()=>({kind:'demo',noticeRef:ref})},waitUntil:x=>p=x});await p;
  assert.deepEqual({...calls[2]},{tascoCaseNotice:true});
 }
});
function nativeWindow({locked=false,launch}){
 const events={},nav=[];
 const shell={page:locked?'login':'home'};
 const window={TASCO_NATIVE:true,TascoNoticeHandoff:handoff,TascoAppShell:shell,updateView:view=>{shell.page=view;nav.push(view)},addEventListener:(n,f)=>events[n]=f,dispatchEvent(){},Capacitor:{Plugins:{App:{
   addListener:(_n,f)=>{events.appLink=f;return Promise.resolve({});},getLaunchUrl:async()=>({url:launch})
 }}}};
 const document={hidden:false,documentElement:{matches:()=>locked},addEventListener(){}};
 vm.runInNewContext(content('tasco-notice-open.js'),{window,navigator:{userAgent:'iPhone'},document,MutationObserver:class {observe(){}},Event,queueMicrotask});
 return {window,nav,events,unlock(){locked=false;shell.page='home';events['tasco:notice-view']();}};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('native cold open waits for login and Face ID; warm opens use the same validated route',async()=>{
 const ref='a'.repeat(32),next='b'.repeat(32);
 const f=nativeWindow({locked:true,launch:handoff.url(ref)});
 await tick(); assert.deepEqual(f.nav,[]);
 f.unlock();await tick();
 assert.deepEqual(f.nav,['remote']); assert.equal(f.window.TascoNoticeOpen.peek().ref,ref);
 f.events.appLink({url:'https://example.test/forged'});assert.equal(f.nav.length,1);
 f.events.appLink({url:handoff.url(next)});assert.equal(f.nav.length,2);
 const request=f.window.TascoNoticeOpen.peek();assert.equal(request.ref,next);
 assert(f.window.TascoNoticeOpen.done(request));assert.equal(f.window.TascoNoticeOpen.peek(),null);
});
test('native plist and Capacitor package use the same scheme/bridge',()=>{
 assert.match(content('native/ios/App/App/Info.plist'),/<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>vn\.tascodlk\.notice<\/string>/);
 assert.match(JSON.parse(content('native/package.json')).dependencies['@capacitor/app'],/^8\./);
 assert.match(content('native/ios/App/App/SceneDelegate.swift'),/SceneDelegateProxy\.shared\.scene\(scene, openURLContexts:/);
});
test('the iPhone web app offers an explicit link and a working web fallback',()=>{
 const ref='e'.repeat(32);
 const nodes=Object.fromEntries(['[data-open]','[data-web]','[data-close]'].map(k=>[k,{addEventListener:(_n,fn)=>nodes[k].click=fn}]));
 const shell={page:'home'},events={},seen=[];
 const window={TascoNoticeHandoff:handoff,TascoAppShell:shell,updateView:p=>{shell.page=p;seen.push(p)},addEventListener(){}};
 const dialog={setAttribute(){},querySelector:k=>nodes[k],addEventListener:(n,fn)=>events[n]=fn,showModal(){this.open=true;},close(){this.open=false;events.close();},remove(){}};
 const document={hidden:false,documentElement:{matches:()=>false},addEventListener(){},createElement:()=>dialog,body:{appendChild(){}}};
 const original='https://example.test/tasco/mobile?case-notice=1&notice-ref='+ref+'#home';
 const replaced=[];
 vm.runInNewContext(content('tasco-notice-open.js'),{window,document,HTMLDialogElement:function(){},navigator:{userAgent:'iPhone'},
  MutationObserver:class {observe(){}},location:{href:original},URL,history:{replaceState:(_a,_b,u)=>replaced.push(String(u))},queueMicrotask});
 assert.equal(replaced[0],'https://example.test/tasco/mobile#home');
 assert.equal(dialog.open,true);
 assert.match(dialog.innerHTML,/icon-180\.png\?v=tasco-notice/);
 assert.match(dialog.innerHTML,/<strong>TASCO DLK<\/strong>/);
 assert.equal(nodes['[data-open]'].href,handoff.url(ref));
 assert.deepEqual(seen,[]);
 nodes['[data-web]'].click();
 assert.deepEqual(seen,['remote']);
 assert.equal(window.TascoNoticeOpen.peek().ref,ref);
});

test('iPhone discovery and notification both use the project logo without changing the installed app identity',()=>{
 const manifest=JSON.parse(content('manifest.webmanifest'));
 assert.equal(manifest.id,'./mobile');
 assert.equal(manifest.start_url,'./mobile');
 const html=content('mobile.html');
 const link=html.match(/rel="apple-touch-icon" sizes="180x180" href="([^"]+)"/);
 assert(link&&link.index<900);
 const logo=fs.readFileSync(new URL('../'+link[1],'file://'+__filename));
 assert.equal(logo.readUInt32BE(16),180);
 assert.equal(logo.readUInt32BE(20),180);
 assert.match(content('sw.js'),/icon-192\.png\?v=tasco-notice/);
 assert(manifest.icons.every(icon=>fs.existsSync(new URL('../'+icon.src,'file://'+__filename))));
});

test('b422: hồ sơ chờ duyệt có đường "pasc" riêng, chỉ nhận mã 32 ký tự và không đổi đường cũ',()=>{
 const ref='c'.repeat(32);
 assert.equal(handoff.url(ref,'pasc'),'vn.tascodlk.notice://pasc?ref='+ref);
 assert.deepEqual(handoff.parse(handoff.url(ref,'pasc')),{ref,route:'pasc'});
 assert.equal(handoff.url(ref,'khac'),handoff.url(ref));
 assert.deepEqual(handoff.parse(handoff.url(ref)),{ref});
 for(const value of ['vn.tascodlk.notice://pasc','vn.tascodlk.notice://pasc?ref=','vn.tascodlk.notice://pasc?ref='+ref+'&x=1','vn.tascodlk.notice://pasc/?ref='+ref,'vn.tascodlk.notice://pasc?ref=SO_HS_THAT'])assert.equal(handoff.parse(value),null);
});
function pascWeb({native=false,ua='iPhone',locked=false}={}){
 const nodes=Object.fromEntries(['[data-open]','[data-web]','[data-close]'].map(k=>[k,{addEventListener:(_n,fn)=>nodes[k].click=fn}]));
 const opened=[],events={},win={};
 const dialog={setAttribute(){},querySelector:k=>nodes[k],addEventListener:(n,fn)=>events[n]=fn,showModal(){this.open=true;},close(){this.open=false;events.close();},remove(){}};
 const document={hidden:false,documentElement:{matches:()=>locked},addEventListener(){},createElement:()=>dialog,body:{appendChild(){}}};
 const window={TascoNoticeHandoff:handoff,TascoAppShell:{page:'home'},updateView(){},addEventListener:(n,f)=>win[n]=f,
  TascoTpaxClaims:{openPasc:r=>opened.push(r)},...(native?{TASCO_NATIVE:true}:{})};
 vm.runInNewContext(content('tasco-notice-open.js'),{window,document,HTMLDialogElement:function(){},navigator:{userAgent:ua},
  MutationObserver:class {observe(){}},location:{href:'https://example.test/tasco/mobile'},URL,history:{replaceState(){}},queueMicrotask,setTimeout});
 return {window,dialog,nodes,opened,unlock(){locked=false;win['tasco:notice-view']();}};
}
test('b422: bấm thông báo chờ duyệt trên bản web iPhone hiện bảng mở app, "Tiếp tục trên web" mở đúng hồ sơ',async()=>{
 const ref='d'.repeat(32),f=pascWeb();
 assert.equal(f.window.TascoNoticeOpen.pasc(ref),true);
 assert.equal(f.dialog.open,true);
 assert.match(f.dialog.innerHTML,/Mở hồ sơ chờ duyệt/);
 assert.match(f.dialog.innerHTML,/Duyệt hồ sơ TPAX/);
 assert.equal(f.nodes['[data-open]'].href,'vn.tascodlk.notice://pasc?ref='+ref);
 assert.deepEqual(f.opened,[]);
 f.nodes['[data-web]'].click();
 assert.deepEqual(f.opened,[ref]);
 assert.equal(f.window.TascoNoticeOpen.pasc('khong-hop-le'),false);
});
test('b422: máy tính hoặc Android không hiện bảng (nơi gọi mở thẳng); màn khoá thì chờ mở khoá mới hiện',async()=>{
 assert.equal(pascWeb({ua:'Windows'}).window.TascoNoticeOpen.pasc('d'.repeat(32)),false);
 const f=pascWeb({locked:true});
 assert.equal(f.window.TascoNoticeOpen.pasc('d'.repeat(32)),true);
 assert.notEqual(f.dialog.open,true);
 f.unlock();await tick();
 assert.equal(f.dialog.open,true);
 assert.match(f.dialog.innerHTML,/Mở hồ sơ chờ duyệt/);
});
test('b422: app iOS nhận vn.tascodlk.notice://pasc mở đúng hồ sơ ở màn Hồ sơ TPAX, kể cả khi mở app từ đầu',async()=>{
 const ref='f'.repeat(32),opened=[];
 const events={};
 const window={TASCO_NATIVE:true,TascoNoticeHandoff:handoff,TascoAppShell:{page:'home'},updateView(){},addEventListener(){},dispatchEvent(){},
  Capacitor:{Plugins:{App:{addListener:(_n,f)=>{events.appLink=f;return Promise.resolve({});},getLaunchUrl:async()=>({url:handoff.url(ref,'pasc')})}}}};
 const document={hidden:false,documentElement:{matches:()=>false},addEventListener(){}};
 vm.runInNewContext(content('tasco-notice-open.js'),{window,navigator:{userAgent:'iPhone'},document,MutationObserver:class {observe(){}},Event,queueMicrotask,setTimeout});
 await tick();
 // tasco-tpax-claims.js nạp sau: lệnh mở chờ đến khi có.
 window.TascoTpaxClaims={openPasc:r=>opened.push(r)};
 await new Promise(r=>setTimeout(r,300));
 assert.deepEqual(opened,[ref]);
 events.appLink({url:handoff.url('a'.repeat(32),'pasc')});
 assert.deepEqual(opened,[ref,'a'.repeat(32)]);
});
test('b422: thông báo chờ duyệt đi qua bảng chọn trước khi mở trên web',()=>{
 const src=content('tasco-tpax-claims.js');
 assert.match(src,/function pascNotice\(ref\)\{if\(!root\.TascoNoticeOpen\?\.pasc\?\.\(ref\)\)openPasc\(ref\);\}/);
 assert.match(src,/history\.replaceState\(history\.state,'',u\);pascNotice\(ref\);/);
 assert.match(src,/TASCO_OPEN_TPAX_PASC'\)pascNotice\(e\.data\.ref\)/);
 const html=content('mobile.html');
 assert(html.indexOf('<script src="tasco-notice-open.js')>0&&html.indexOf('<script src="tasco-notice-open.js')<html.indexOf('<script src="tasco-tpax-claims.js'));
});
