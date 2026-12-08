'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {formatPlate,garageName,payload,render}=require('../tasco-case-notice');
test('plate and garage are legible on iPhone lock screen',()=>{
 assert.equal(formatPlate('48C11829'),'48C-118.29');
 assert.equal(formatPlate('51k-123.45'),'51K-123.45');
 assert.equal(formatPlate('59A1-123.45'),'59A1-123.45');
 assert.equal(formatPlate('59A1-1234'),'59A1-1234');
 assert.deepEqual(render(payload('received','51K12345','An Phú','f'.repeat(24))),{
  title:'Hoàn thành giám định từ xa',body:'Biển số: 51K-123.45',tag:'tasco-case-'+'f'.repeat(24)
 });
 assert.equal(render(payload('returned','51K12345','Garage An Phú')).title,'Hồ sơ đã trả lại');
});
test('irrelevant fields, arbitrary text and invalid tags cannot make it into a notification',()=>{
 assert.equal(formatPlate('Jane telephone 0987654321'),'');
 assert.equal(garageName('Gara An Phú • 0987 654 321 https://example.invalid x@y.com\u202e'),'Gara An Phú');
 const exported=render({kind:'received',plate:'51K12345',garage:'An Phú',name:'PRIVATE',caseId:'PRIVATE',group:'PRIVATE'});
 assert(!JSON.stringify(exported).includes('PRIVATE'));
 assert.equal(exported.tag,'tasco-case-received');
 const u=render({kind:'received',group:'b'.repeat(24)}),v=render({kind:'received',group:'d'.repeat(24)});
 assert.notEqual(u.tag,v.tag);
});
test('legacy payloads and test message do not invent case details',()=>{
 assert.equal(render({kind:'received'}).title,'Hoàn thành giám định từ xa');
 assert.equal(render({kind:'demo'}).body,'Dữ liệu mẫu, không phải hồ sơ thật.');
 const demo=render(payload('demo','51K12345','Gara An Phú'));assert.match(demo.title,/^Thông báo thử/);assert.match(demo.body,/An Phú/);
});

test('completion only shows the plate when known; other notices retain the garage',()=>{
 assert.equal(render(payload('received',null,'An Phú')).body,'Hồ sơ đã sẵn sàng để kiểm tra.');
 assert.equal(render(payload('returned','51K12345','An Phú')).body,'51K-123.45 · Gara An Phú');
});
