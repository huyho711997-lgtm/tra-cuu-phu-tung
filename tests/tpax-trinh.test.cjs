const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const T=require('../tasco-tpax-trinh.js'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('chỉ mở ở Đã duyệt PASC (bồi thường) và Đã duyệt HSBT (bảo lãnh)',()=>{
  assert.equal(T.stepOf('TPAX/TTHS/07'),'bt');assert.equal(T.stepOf('TPAX/TTHS/09'),'bl');
  for(const c of ['05','06','08','11','17'])assert.equal(T.stepOf('TPAX/TTHS/'+c),'');
});
test('loại trình theo hồ sơ',()=>{
  assert.equal(T.defaultAct({step:'bt',co_bl:true}),'BOI_THUONG_BAO_LANH');
  assert.equal(T.defaultAct({step:'bt',co_bl:false}),'BOI_THUONG');
  assert.ok(T.actBlock({co_bl:false,so_xe:2},'BOI_THUONG_BAO_LANH'));
  assert.deepEqual(T.actions({step:'bl'}).map(x=>x[0]),['BAO_LANH']);
});
test('được nạp và nối vào app',()=>{
  assert.ok(read('mobile.html').includes('tasco-tpax-trinh.js?v='));assert.ok(read('sw.js').includes('./tasco-tpax-trinh.js?v='));
  const c=read('tasco-tpax-claims.js');assert.ok(c.includes("closest('[data-bt-open]')"));assert.ok(c.includes('T.pascCard('));assert.ok(!c.includes('btCard'));
});
test('bản nháp số vụ / giảm trừ: phát hiện thay đổi và chặn thiếu nguyên nhân',()=>{
  const c={so_vu:1,mt_vu:500000,rows:[{bt:'1',ten:'Cản',kh:0,gt:0,nn:''}]},d=T.draftOf(c);
  assert.equal(T.dirtyOf(c,d),false);d.vu=2;assert.equal(T.dirtyOf(c,d),true);
  d.rows['1'].gt=10;assert.match(T.errors(c,d),/nguyên nhân/);d.rows['1'].nn='TPAX/GTBT/02';assert.equal(T.errors(c,d),'');
  assert.ok(Number.isNaN(T.pct('101')));assert.equal(T.pct('12,5'),12.5);
});
test('b317: dòng tiền khớp số bồi thường TPAX',()=>{
  const b=T.breakdown({tien:619600,calc:{rows:[{gt:10},{gt:10}],tt:{tien_duyet_gia:1244000,tien_giam_tru:124400,tien_mien_thuong_sau_thue:500000}}});
  assert.deepEqual(b.minus,[['Giảm trừ bồi thường (10%)',124400],['Miễn thường khách hàng chịu',500000]]);assert.equal(b.rest,0);
  assert.equal(T.breakdown({tien:1,calc:{rows:[]}}),null);
});
