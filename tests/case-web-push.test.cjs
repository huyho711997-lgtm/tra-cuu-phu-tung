'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const {createECDH,randomBytes,webcrypto}=require('node:crypto');
const c=require('../server/case-web-push/core');
const ui=readFileSync(require.resolve('../tasco-case-web-push.js'),'utf8');
const worker=readFileSync(require.resolve('../sw.js'),'utf8');

function page({native=false,standalone=true,live=false,perm='default',delayToken=false}={}){
 const calls=[],store=new Map(), permission={permission:perm,requestPermission(){calls.push('permission');return Promise.resolve('granted');}};
 let release;
 const sub={toJSON:()=>({endpoint:'test'}),unsubscribe:async()=>{calls.push('unsubscribe');}};
 const reg={active:{postMessage:m=>calls.push(m.type)},pushManager:{subscribe(){calls.push('subscribe');return Promise.resolve(sub);},getSubscription:async()=>sub}};
 const loc={href:'https://example.test/tasco/mobile'};
 const browser={navigator:{userAgent:'iPhone',standalone,serviceWorker:{ready:Promise.resolve(reg),addEventListener(){}}},
  matchMedia:()=>({matches:false}),location:loc,isSecureContext:true, PushManager:{}, Notification:permission,
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},crypto:webcrypto,URL,Uint8Array,atob,
  setTimeout,clearTimeout,addEventListener(){},dispatchEvent(){},Event:class{},document:{addEventListener(){},documentElement:{matches:()=>false}},MutationObserver:class{observe(){}},
  TASCO_NATIVE:native,TASCO_CASE_WEB_PUSH_PUBLIC_KEY:live?'B'+'a'.repeat(86):'',
  AbortSignal,fetch:async(_,r)=>{const body=JSON.parse(r.body);calls.push(body.action);return {ok:true};}};
 browser.window=browser;
 vm.runInNewContext(ui,browser);
 return {calls,browser,api:browser.TascoCaseWebPush,flush:()=>release?.('token'),bridge:{me:()=>({uid:'a'}),token:()=>{calls.push('token');return delayToken?new Promise(r=>release=r):Promise.resolve('token');}}};
}
test('trial requests permission in click and schedules only a synthetic notification',async()=>{
 const h=page();const pending=h.api.toggle('a');assert.deepEqual(h.calls,['permission']);
 assert.match(await pending,/5 giây/);assert.deepEqual(h.calls,['permission','TASCO_CASE_PUSH_DEMO']);
});
test('Safari tab explains install; native IPA does not request permissions',async()=>{
 const tab=page({standalone:false}),native=page({native:true});
 await assert.rejects(tab.api.toggle('a'),/Thêm vào MH chính/);assert.equal(native.api.available(),false);
 await assert.rejects(native.api.toggle('a'));assert.deepEqual([...tab.calls,...native.calls],[]);
});
test('live subscription begins in click; signs up with session then unsubscribes on account change',async()=>{
 const h=page({live:true,perm:'granted'});await Promise.resolve();
 const pending=h.api.toggle('a',h.bridge);assert.deepEqual(h.calls,['subscribe']);
 await pending;assert.equal(h.api.enabled('a'),true);h.api.checkOwner('b');
 await new Promise(r=>setImmediate(r));assert.equal(h.api.enabled('a'),false);
 assert.deepEqual(h.calls,['subscribe','token','register','unsubscribe','remove']);
});
test('logout while token is pending never registers the old account',async()=>{
 const h=page({live:true,perm:'granted',delayToken:true});await Promise.resolve();
 const pending=h.api.toggle('a',h.bridge);await new Promise(r=>setImmediate(r));await h.api.disconnect();h.flush();
 await assert.rejects(pending,/đăng nhập/);assert(!h.calls.includes('register'));assert(h.calls.includes('unsubscribe'));
});
test('only canonical Apple destinations and real P-256 keys are accepted',()=>{
 const k=createECDH('prime256v1');k.generateKeys();
 const keys={p256dh:k.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')};
 const s={endpoint:'https://web.push.apple.com/QWERTY',keys};
 assert(c.subscription(s));assert(c.parse({action:'register',id:'a'.repeat(32),revokeKey:'b'.repeat(64),subscription:s}));
 for(const endpoint of ['https://web.push.apple.com.test/Q','https://account@web.push.apple.com/Q','http://web.push.apple.com/Q','https://web.push.apple.com:8443/Q','https://web.push.apple.com/Q?id=1'])
   assert.equal(c.subscription({endpoint,keys}),null);
 assert(!c.subscription({...s,keys:{...keys,p256dh:'B'+'a'.repeat(86)}}));
});
test('event filtering and ownership gate',()=>{
 assert.equal(c.kind('Chờ điền','Đã điền'),'received');assert.equal(c.kind('Đã điền','Chờ điền'),'returned');
 assert.equal(c.kind(null,'Đã điền'),'');assert.equal(c.kind('Đã điền','Đã điền'),'');
 assert.equal(c.fresh({uid:'other'},'owner',Date.now()),false);
 assert.equal(c.eventKey('x','2001-01-01',Date.now()),'');
});
test('worker routes to TASCO with a fixed URL and ignores injected PII and destination',async()=>{
 const handlers={}, calls=[];
 const self={registration:{scope:'https://example.test/tasco/',showNotification:(title,options)=>calls.push([title,options])},
   addEventListener:(name,fn)=>handlers[name]=fn, clients:{matchAll:async()=>[],openWindow:async url=>calls.push(url)}};
 vm.runInNewContext(worker,{self,URL,setTimeout:fn=>fn(),importScripts:()=>{self.TascoCaseNotice=require('../tasco-case-notice');}});
 let p;
 handlers.message({data:{type:'TASCO_CASE_PUSH_DEMO'},source:{url:'https://example.test/tasco/mobile'},waitUntil:x=>p=x});
 await p;assert.match(calls[0][1].body,/không phải hồ sơ thật/);
 handlers.push({data:{json:()=>({kind:'received',plate:'51K12345',garage:'Gara An Phú',group:'a'.repeat(24),name:'PRIVATE',url:'https://example.invalid/'})},waitUntil:x=>p=x});
 await p;assert(!JSON.stringify(calls[1]).includes('PRIVATE'));
 handlers.notificationclick({notification:{data:calls[1][1].data,close(){}},waitUntil:x=>p=x});
 await p;assert.equal(calls[2],'https://example.test/tasco/mobile?case-notice=1');
});

test('Spark pilot discover and register directly in the owner-scoped Firebase node',async()=>{
 const h=page({perm:'granted'});
 h.browser.TascoWeekly={askBridge:async()=>h.bridge};
 const requests=[];
 h.browser.fetch=async(url,options)=>{
   const u=new URL(url);
   requests.push({path:u.pathname,method:options.method||'GET',body:options.body&&JSON.parse(options.body)});
   return {ok:true,json:async()=>({publicKey:'B'+'a'.repeat(86),heartbeat:Date.now()})};
 };
 assert.equal(h.api.label('a'),'Thử thông báo');
 await new Promise(r=>setImmediate(r));
 assert.equal(h.api.label('a'),'Bật thông báo hồ sơ');
 const job=h.api.toggle('a',h.bridge);
 assert.equal(h.calls.at(-1),'subscribe');
 await job;
 assert.equal(h.api.enabled('a'),true);
 await h.api.disconnect();
 assert.deepEqual(requests.map(r=>r.method),['GET','PUT','DELETE']);
 assert.equal(requests[0].path,'/caseWebPushWindows/a/config.json');
 assert.match(requests[1].path,/^\/caseWebPushWindows\/a\/devices\/[a-f0-9]{32}\.json$/);
 assert.equal(requests[1].body.at['.sv'],'timestamp');
 assert.equal(h.api.enabled('a'),false);
});
test('stale Windows heartbeat does not request a subscription or a cloud fallback',async()=>{
 const h=page({perm:'granted'});
 h.browser.TascoWeekly={askBridge:async()=>h.bridge};
 h.browser.fetch=async()=>({ok:true,json:async()=>({publicKey:'B'+'a'.repeat(86),heartbeat:Date.now()-240000})});
 h.api.label('a');await new Promise(r=>setImmediate(r));
 await assert.rejects(h.api.toggle('a',h.bridge),/chưa online/);
 assert(!h.calls.includes('subscribe'));
});

test('Giám định từ xa can register with its real adapter shape (url and me, no token)',async()=>{
 const h=page({perm:'granted'});
 const remote={me:()=>({uid:'a'}),url:async()=>{throw Error('Do not extract a token from a URL');}};
 h.browser.TascoWeekly={askBridge:async()=>h.bridge};
 const methods=[];
 h.browser.fetch=async(_,o)=>{methods.push(o.method||'GET');return {ok:true,json:async()=>({publicKey:'B'+'a'.repeat(86),heartbeat:Date.now()})};};
 h.api.label('a');await new Promise(r=>setImmediate(r));
 const pending=h.api.toggle('a',remote);
 assert.equal(h.calls.at(-1),'subscribe','subscribe remains in the original tap');
 assert.match(await pending,/Đã bật thông báo/);assert.equal(h.api.enabled('a'),true);
 assert.deepEqual(methods,['GET','PUT']);
});

test('does not use a separate auth bridge if it signed in as a different account',async()=>{
 const h=page({live:true,perm:'granted'});
 await Promise.resolve();
 h.browser.TascoWeekly={askBridge:async()=>({me:()=>({uid:'b'}),token:()=>{throw Error('Must not be called');}})};
 await assert.rejects(h.api.toggle('a',{me:()=>({uid:'a'})}),/đăng nhập/i);
 assert(!h.calls.includes('register'));
});
