'use strict';
// b435: bảng Thông báo gọn: tông màu theo loại, nhóm theo ngày, giờ tương đối, chiều cao cố định khi xoá.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {tone,dayLabel,ago,groups}=require('../tasco-case-inbox.js');
const at=(y,m,d,h=9,mi=0)=>new Date(y,m-1,d,h,mi).getTime();
test('ô biểu tượng theo kiểu trang chủ: chờ duyệt navy, lỗi đỏ, còn lại băng nhạt',()=>{
  assert.equal(tone('tpax_pasc'),'pasc');assert.equal(tone('tpax_error'),'bad');
  for(const k of ['received','returned','photos','ocr','tpax_ai','tpax_ok','tpax_stale'])assert.equal(tone(k),'ice',k);
});
test('nhãn ngày: Hôm nay, Hôm qua, thứ + ngày, thêm năm khi khác năm',()=>{
  const now=at(2026,12,30,13);
  assert.equal(dayLabel(at(2026,12,30,1),now),'Hôm nay');
  assert.equal(dayLabel(at(2026,12,29,23,59),now),'Hôm qua');
  assert.equal(dayLabel(at(2026,12,28),now),'Thứ Hai, 28/12');
  assert.equal(dayLabel(at(2025,12,31),now),'Thứ Tư, 31/12/2025');
});
test('giờ: Vừa xong, N phút trong 1 giờ, sau đó HH:MM',()=>{
  const now=at(2026,12,30,13,0);
  assert.equal(ago(now-20000,now),'Vừa xong');
  assert.equal(ago(now-4*60000,now),'4 phút');
  assert.equal(ago(now-59*60000,now),'59 phút');
  assert.equal(ago(at(2026,12,30,7,5),now),'07:05');
});
test('nhóm theo ngày giữ thứ tự mới nhất trước',()=>{
  const now=at(2026,12,30,13),rows=[{id:'a',at:at(2026,12,30,12)},{id:'b',at:at(2026,12,30,8)},{id:'c',at:at(2026,12,29,17)},{id:'d',at:at(2026,12,27,9)}];
  const g=groups(rows,now);
  assert.deepEqual(g.map(x=>[x.label,x.items.map(i=>i.id).join('')]),[['Hôm nay','ab'],['Hôm qua','c'],['Chủ nhật, 27/12','d']]);
  assert.deepEqual(groups([],now),[]);
});
test('giao diện: bảng cao cố định, có nhóm ngày, không còn blur khi khép dòng, giữ data-* cho Cài đặt',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../tasco-case-inbox.css'),'utf8'),js=fs.readFileSync(path.join(__dirname,'../tasco-case-inbox.js'),'utf8');
  assert.match(css,/\.ci-sheet\{[^}]*height:min\(86dvh,700px\)/);
  assert.match(css,/\.ci-pane\{[^}]*overflow:auto/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.doesNotMatch(js,/filter:'blur/);
  assert.match(css,/var\(--home-line/);assert.match(css,/\.ci-ico\.is-pasc\{[^}]*linear-gradient\(155deg,#213a61,#152743\)/);assert.doesNotMatch(js,/data-inbox-over/);
  for(const k of ['data-inbox-tools','data-inbox-history-tab','data-inbox-gear','data-inbox-summary','data-inbox-all','data-inbox-clear','data-toast-undo','data-inbox-confirm'])assert.ok(js.includes(k),k);
  assert.match(js,/const reduced=calm\(\)/);
  // Công tắc thắng kiểu ô tích chung của chế độ tối
  assert.match(css,/\.ci-sheet \.ci-pref-row input\[type=checkbox\]\{[^}]*background-color:var\(--ws-line\)!important/);
});
test('b437: cỡ chữ bảng Thông báo nhỏ lại theo trang chủ',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../tasco-case-inbox.css'),'utf8'),tail=css.slice(css.indexOf('/* b437'));
  assert.ok(tail.length>100);
  assert.match(tail,/\.ci-head strong\{font-size:12\.5px/);assert.match(tail,/\.ci-copy small\{[^}]*font-size:10\.5px/);assert.match(tail,/\.ci-header h2\{font-size:18px/);
});
