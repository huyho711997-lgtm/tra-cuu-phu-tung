'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createECDH,randomBytes}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {changeTracker,parseFrame,eligible}=require('../server/case-web-push/windows/core.cjs');
const rules=require('../server/case-web-push/windows/rules.fragment.json');
const WAIT='Chờ điền',DONE='Đã điền';
const row=(uid,trangThai)=>({nguoiTao:{uid},trangThai});
const put=(fn,path,data)=>fn('put',{path,data});
const patch=(fn,path,data)=>fn('patch',{path,data});

test('applies Firebase frames, only owner transitions and no event on first load, new case or edits',()=>{
 const f=changeTracker('pilot');
 assert.deepEqual(put(f,'/',{mine:row('pilot',WAIT),other:row('another',WAIT)}),[]);
 assert.deepEqual(put(f,'/other/trangThai',DONE),[]);
 assert.deepEqual(patch(f,'/mine',{thongTinTonThat:'fake'}),[]);
 assert.deepEqual(put(f,'/new',row('pilot',DONE)),[]);
 assert.deepEqual(patch(f,'/',{'mine/trangThai':DONE}),[{id:'mine',notice:'received',next:DONE}]);
 assert.deepEqual(put(f,'/mine/trangThai',DONE),[]);
 assert.deepEqual(patch(f,'/mine',{trangThai:WAIT}),[{id:'mine',notice:'returned',next:WAIT}]);
 assert.deepEqual(put(f,'/',{mine:row('pilot',DONE)}),[]);
});
test('changing creator, deletion or invalid statuses fail closed',()=>{
 const f=changeTracker('pilot');
 put(f,'/',{a:row('pilot',WAIT),b:row('pilot',WAIT),c:row('pilot',WAIT)});
 assert.deepEqual(patch(f,'/a',{'nguoiTao/uid':'other',trangThai:DONE}),[]);
 assert.deepEqual(put(f,'/a/trangThai',DONE),[]);
 assert.deepEqual(put(f,'/b',null),[]);
 assert.deepEqual(put(f,'/b/trangThai',DONE),[]);
 assert.deepEqual(put(f,'/c/trangThai','bad'),[]);
 assert.deepEqual(put(f,'/c/trangThai',DONE),[]);
});
test('device expiry and duplicate Apple endpoints; HTTP and foreign domains never leave process',()=>{
 const k=createECDH('prime256v1');k.generateKeys();const now=Date.now();
 const shared={keys:{p256dh:k.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')},at:now,endpoint:'https://web.push.apple.com/AB'};
 const r=eligible({['a'.repeat(32)]:shared,['b'.repeat(32)]:shared,
  ['c'.repeat(32)]:{...shared,endpoint:'https://web.push.apple.com/AC',at:now-91*86400000},
  ['d'.repeat(32)]:{...shared,endpoint:'https://example.test/AC'},
  ['e'.repeat(32)]:{...shared,endpoint:'http://web.push.apple.com/AD'}},now);
 assert.equal(r.length,1);
 assert.equal(r[0].sub.endpoint,'https://web.push.apple.com/AB');
});

test('parses Firebase events including CRLF, without treating comments as change',()=>{
 assert.deepEqual(parseFrame('event: put\r\ndata: {"path":"/","data":null}'),{type:'put',data:{path:'/',data:null}});
 assert.equal(parseFrame(': ping'),null);
 const owner=rules.caseWebPushWindows.$uid;
 assert.equal(owner['.read'],'auth != null && auth.uid === $uid');
 assert.equal(owner['.write'],owner['.read']);
 assert.equal(owner.devices.$id.$other['.validate'],false);
 assert.equal(Object.hasOwn(rules,'cases'),false);
});
test('Windows process does not expose inbound port or use Admin SDK',()=>{
 const src=readFileSync(require.resolve('../server/case-web-push/windows/run.cjs'),'utf8');
 assert.doesNotMatch(src,/createServer|\.listen\(|firebase-admin/);
 assert.match(src,/status!==change.next/);
 const setup=readFileSync(require.resolve('../server/case-web-push/windows/setup.ps1'),'utf8');
 assert.match(setup,/-AsSecureString/);assert.match(setup,/ConvertFrom-SecureString/);
});

test('delegated sender is bound to one recipient and can only read the device branch',()=>{
 const {withPilot}=require('../server/case-web-push/windows/build-rules.cjs');
 const cases={'.read':'auth != null','.indexOn':['ngay'], $caseId:{'.write':'auth != null','.validate':'data.exists()'}};
 const src={rules:{cases,untouched:{'.read':false}}};
 const out=withPilot(src,'sender','recipient');
 const scope="auth != null && auth.uid === 'sender' && $uid === 'recipient'";
 const p=out.rules.caseWebPushWindows.$uid;
 assert.equal(p.config['.write'],scope);
 assert.equal(p.config['.read'],scope);
 assert.equal(p.devices['.read'],scope);
 assert.equal(p.devices['.write'],undefined);
 assert.equal(p['.write'],'auth != null && auth.uid === $uid');
 assert.deepEqual(out.rules.cases['.indexOn'],['ngay','nguoiTao/uid']);
 assert.match(out.rules.cases.$caseId['.validate'],/^\(data.exists\(\)\) && /);
 assert.deepEqual(out.rules.untouched,src.rules.untouched);
 assert.deepEqual(src.rules.cases['.indexOn'],['ngay']);
 assert.throws(()=>withPilot(src,'recipient','recipient'));
 assert.throws(()=>withPilot({rules:{...src.rules,'.write':true}},'sender','recipient'));
});
