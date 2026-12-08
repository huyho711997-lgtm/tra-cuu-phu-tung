const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { generateKeyPairSync, verify, webcrypto } = require('node:crypto');
const core = require('../server/case-push/core');

test('chỉ báo chuyển trạng thái thật từ chờ -> gửi hoặc trả lại, payload không có chi tiết hồ sơ', () => {
  assert.equal(core.statusNotice('Chờ điền','Đã điền'),'Garage vừa gửi hồ sơ.');
  assert.ok(core.statusNotice('Đã điền','Chờ điền'));
  for(const [a,b] of [['','Chờ điền'],['Đã điền','Đã điền'],['Đã điền','Đã duyệt'],['Đã điền',null]])assert.equal(core.statusNotice(a,b),'');
  assert.deepEqual(core.payload('Garage vừa gửi hồ sơ.'),{aps:{alert:{title:'TASCO DLK',body:'Garage vừa gửi hồ sơ.'},sound:'default'},route:'remote'});
});
test('thiết bị chỉ đổi chủ với khóa thu hồi đúng, không gửi sang chủ khác hoặc máy đã hết hạn', () => {
  const now=Date.now(),id='a'.repeat(32),key='b'.repeat(64),token='ff'.repeat(32);
  const req=core.parseDevice({action:'register',id,revokeKey:key,token});
  const remove=core.parseDevice({action:'remove',id,revokeKey:key});
  assert.equal(core.parseDevice({action:'register',id:'../another',revokeKey:key,token}),null);
  assert.equal(core.parseDevice({action:'register',id,revokeKey:key,token:'not-token'}),null);
  assert.equal(core.deviceUpdate(null,req,'',now),undefined);
  const record=core.deviceUpdate(null,req,'A',now);
  assert.equal(core.canDeliver(record,'A',now),true);
  assert.equal(core.canDeliver(record,'B',now),false);
  assert.equal(core.canDeliver(record,'A',now+31*86400000),false);
  assert.equal(core.deviceUpdate(record,{...remove,guard:'e'.repeat(64)},'',now),undefined);
  assert.equal(core.deviceUpdate(record,remove,'',now),null);
  assert.equal(core.deviceUpdate(record,req,'B',now).uid,'B');
});
test('sự kiện cũ bị bỏ qua; JWT gửi Apple đúng chữ ký ES256', () => {
  const now=Date.UTC(2026,11,8,12);
  assert.equal(core.eventSlot('event-id',new Date(now-16*60000).toISOString(),now),'');
  assert.equal(core.eventSlot('abc',new Date(now).toISOString(),now),core.eventSlot('abc',new Date(now).toISOString(),now));
  assert.notEqual(core.eventSlot('abc',new Date(now).toISOString(),now),core.eventSlot('ABC',new Date(now).toISOString(),now));
  const { privateKey, publicKey }=generateKeyPairSync('ec',{namedCurve:'P-256'});
  const c={keyId:'KEY1234567',teamId:'TEAM123456',privateKey:privateKey.export({type:'pkcs8',format:'pem'})};
  const [h,p,s]=core.providerJwt(c,now).split('.');
  assert.deepEqual(JSON.parse(Buffer.from(h,'base64url')),{alg:'ES256',kid:c.keyId});
  assert.deepEqual(JSON.parse(Buffer.from(p,'base64url')),{iss:c.teamId,iat:now/1000});
  assert.equal(verify('sha256',Buffer.from(h+'.'+p),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(s,'base64url')),true);
});

const src=readFileSync('tasco-case-push.js','utf8');
function phone({ua='TascoApp/3 TascoCasePush/1',permission='granted',failRemove=false}={}){
  const posts=[],saved=new Map(),listeners={},events={},changes=[];
  const plugin={perm:0,async checkPermissions(){return {receive:permission};},async requestPermissions(){this.perm++;return {receive:'granted'};},
    async register(){listeners.registration({value:'cc'.repeat(32)});},
    async addListener(type,fn){listeners[type]=fn;return {async remove(){delete listeners[type];}};},
    async unregister(){changes.push('unregister');}};
  const doc={readyState:'complete',hidden:false,locked:false,documentElement:{matches:()=>doc.locked},addEventListener:(name,fn)=>events[name]=fn};
  let unlock;
  const context=vm.createContext({navigator:{userAgent:ua},document:doc,crypto:webcrypto,AbortSignal,Event,Date,setTimeout,clearTimeout,
    MutationObserver:class{constructor(fn){unlock=fn;}observe(){}},
    localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
    fetch:async(url,req)=>{const body=JSON.parse(req.body);posts.push([body,req.headers]);return {ok:body.action!=='remove'||!failRemove,status:503};},
    window:{Capacitor:{getPlatform:()=> 'ios',Plugins:{PushNotifications:plugin}},TascoWeekly:{askBridge:async()=>({me:()=>({uid:'A'}),token:async()=> 'mock-firebase-id-token'})},
      TascoAppShell:{page:'home'},updateView:page=>changes.push(page),dispatchEvent(){},addEventListener:(name,fn)=>events[name]=fn}});
  vm.runInContext(src,context);
  return {push:context.window.TascoCasePush,posts,saved,plugin,events,listeners,doc,changes,unlocked:()=>unlock?.()};
}
test('app phải được ký với tính năng bật; chỉ đăng ký khi người dùng chọn và chỉ mở mục chung sau khi mở khóa',async()=>{
  const web=phone({ua:'TascoApp/3'});
  assert.equal(web.push.available(),false);
  await assert.rejects(web.push.toggle('A'),/bật hỗ trợ/);
  const f=phone({permission:'prompt'});
  assert.equal(f.push.available(),true);
  assert.equal(f.posts.length,0);
  await f.push.toggle('A');
  assert.equal(f.plugin.perm,1);
  assert.equal(f.push.enabled('A'),true);
  assert.equal(f.push.enabled('B'),false);
  assert.equal(f.posts[0][1].Authorization,'Bearer mock-firebase-id-token');
  assert.equal(f.posts[0][0].action,'register');
  f.doc.locked=true;
  f.listeners.pushNotificationActionPerformed({actionId:'dismiss',notification:{data:{route:'remote'}}});
  f.unlocked();assert.deepEqual(f.changes,[]);
  f.listeners.pushNotificationActionPerformed({actionId:'tap',notification:{data:{route:'remote'}}});
  assert.deepEqual(f.changes,[]);
  f.doc.locked=false;f.unlocked();
  assert.deepEqual(f.changes,['remote']);
  await f.push.disconnect();
  assert.equal(f.push.enabled('A'),false);
  assert.equal(f.posts.at(-1)[0].action,'remove');
  assert.equal(f.posts.at(-1)[1].Authorization,undefined);
  assert.equal(f.posts.at(-1)[0].revokeKey,f.posts[0][0].revokeKey);
});
test('từ chối quyền không tự đăng ký, và mạng lỗi sau khi đăng xuất vẫn giữ yêu cầu thu hồi',async()=>{
  const denied=phone({permission:'denied'});
  await assert.rejects(denied.push.toggle('A'),/chưa cho phép/);
  assert.equal(denied.posts.length,0);
  const f=phone({failRemove:true});
  await f.push.toggle('A');
  await f.push.disconnect();
  assert.equal(f.push.enabled('A'),false);
  const state=JSON.parse(f.saved.get('tasco_case_push_v1'));
  assert.equal(state.pending,true);assert.equal(state.uid,'');
});
