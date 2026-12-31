const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const P=require('../tasco-tpax-plan.js'),G=require('../tasco-tpax-gcn.js'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
/* Số thật của phương án 48A30764; kết quả đối chiếu với tinhPABoiThuongPA trên TPAX ngày 24/12/2026 */
const M=[['0497',900000,0,90000],['0011',2000000,0,200000],['1042',1540713,1540713,0],['0959',761445,761445,0],['1595',0,0,0],['0472',100000,0,10000],['0502',500000,0,50000],['0563',600000,0,60000],['1371',50000,0,5000]];
const pa=(vt=0)=>({so_id_pa:'7',so_vu:1,mt_vu:500000,tong:5537158,chon:'D',xe_xong:'C',khoa:'K',vuot_tran:'',da_duyet:'K',rows:M.map(m=>({hang_muc:'TPAX/HMTT/XCG/'+m[0],ten:m[0],dx:m[1],vt:m[2],gg_vt:Math.round(m[2]*vt/100),gg:m[3]+Math.round(m[2]*vt/100),khac:0,kh:0,gt:0,nn:''}))});
const all=(p,o)=>{const d=P.draftPlan(p);for(const r of Object.values(d.rows))Object.assign(r,o);return d;};
test('công thức khớp TPAX từng đồng',()=>{
  let p=pa();assert.equal(P.calc(p,P.draftPlan(p)).bt,5537158);assert.equal(P.calc(p,{...P.draftPlan(p),vu:2}).bt,5037158);
  let c=P.calc(p,all(p,{kh:10}));assert.deepEqual([c.kh,c.bt],[230216,5306942]);
  c=P.calc(p,all(p,{kh:10,gt:20}));assert.deepEqual([c.gt,c.bt],[1161388,4145554]);
  c=P.calc(p,all(p,{kh:7.5,gt:12.5}));assert.deepEqual([c.kh,c.gt,c.bt],[172661,733062,4631435]);
  p=pa(10);c=P.calc(p,all(p,{kh:10}));assert.deepEqual([c.kh,c.gg,c.bt],[207194,645216,5099748]);
  assert.equal(P.calc(pa(),all(pa(),{gt:100})).bt,0);
});
const crit=[['HO_SO','Tình trạng hồ sơ',[['HS1','a'],['HS2','b']]]];
const snap=(o={})=>({pa:pa(),ma_trang_thai:'TPAX/TTHS/05',trang_thai:'X',so_nv:1,nv_dt:'XE',so_xe:1,so_cho:1,crit,cho:null,duyet:[{nsd:'a'}],btv:{xong:true,danh_gia:'1 vụ',v:{HO_SO:'HS1'}},...o});
const draft=s=>({plan:P.draftPlan(s.pa),btv:P.draftBtv(s),hd:P.defaultAct(s),nd:'Kính trình'});
const bad=(s,d)=>P.gates(s,d||draft(s)).filter(x=>!x.ok).map(x=>x.t).join('|');
test('điều kiện trình và loại trình mặc định',()=>{
  let s=snap();assert.equal(bad(s),'');assert.equal(P.defaultAct(s),'PHUONG_AN_BOI_THUONG');
  s=snap({pa:{...pa(),tong:10000000}});assert.equal(P.defaultAct(s),'PHUONG_AN');assert.equal(bad(s),'');assert.match(bad(s,{...draft(s),hd:'PHUONG_AN_BOI_THUONG'}),/dưới 10 triệu/);
  s=snap({btv:{xong:false,danh_gia:'',v:{}}});assert.match(bad(s),/Chưa có đánh giá/);
  s=snap();let d=draft(s);d.plan.vu=2;assert.match(bad(s,d),/chưa lưu/);
  assert.match(bad(snap({so_cho:2})),/2 phương án/);assert.match(P.actBlock(snap({so_xe:2}),'PHUONG_AN_BOI_THUONG_BAO_LANH'),/2 xe/);
});
test('chỉ xem khi đã trình, sai bước, chưa có phương án',()=>{
  assert.equal(P.locked(snap()),'');assert.match(P.locked(snap({cho:{nguoi:'A',ngay:'x'}})),/chờ duyệt/);assert.match(P.locked(snap({pa:null})),/chưa có phương án/);
  assert.match(P.locked(snap({ma_trang_thai:'TPAX/TTHS/07'})),/không sửa/);assert.match(P.locked(snap({so_nv:2})),/nhiều nghiệp vụ/);
});
test('ô phần trăm và tiêu chí bắt buộc, không tự tích sẵn',()=>{
  assert.deepEqual(['','7,5','100','101','a','1.234'].map(P.pct),[0,7.5,100,NaN,NaN,NaN]);
  const s=snap({btv:{xong:false,danh_gia:'',v:{}}});assert.deepEqual(P.draftBtv(s),{v:{},danh_gia:''});assert.deepEqual(P.btvMissing(s,P.draftBtv(s)),['Tình trạng hồ sơ','Nhận xét']);
});
test('b290: chỉ ra hạng mục trên app khác phương án TPAX (ca 48A30764)',()=>{
  const p=pa(),rows=p.rows.map(r=>({hang_muc:r.hang_muc,ten:r.ten,dx:r.dx}));
  assert.deepEqual(P.drift(p,{rows,complete:true}),[]);
  const app={1595:761445,1371:500000,'0502':550000};for(const r of rows){const v=app[r.ten];if(v)r.dx=v;}
  assert.deepEqual(P.drift(p,{rows,complete:true}),[{ten:'1595',app:761445,tpax:0},{ten:'0502',app:550000,tpax:500000},{ten:'1371',app:500000,tpax:50000}]);
  assert.deepEqual(P.drift(p,null),[]);assert.deepEqual(P.drift(p,{rows:[],complete:true}),[]);   // không làm nháp trên app thì không báo
  const one=[{hang_muc:'TPAX/HMTT/XCG/0497',ten:'0497',dx:900000}];
  assert.deepEqual(P.drift(p,{rows:one,complete:false}),[]);                                     // nháp còn dòng chưa ghép
  assert.equal(P.drift(p,{rows:one,complete:true}).length,7);                                     // hạng mục 0 đ cả hai bên không tính
  assert.deepEqual(P.drift({rows:[]},{rows:one,complete:true}),[{ten:'0497',app:900000,tpax:0}]);
});
test('được nạp trong app, offline và PDF tờ trình đúng loại',()=>{
  assert.ok(read('mobile.html').includes('tasco-tpax-plan.js?v='));assert.ok(read('sw.js').includes('./tasco-tpax-plan.js?v='));
  assert.ok(G.matches('pasc','Tờ trình phương án'));assert.ok(G.matches('pascbt','Tờ trình bồi thường'));assert.ok(!G.matches('pasc','Tờ trình bồi thường'));
});

test('b454 làm tròn một lần như TPAX, không lệch 1 đ',()=>{
  const P=require('../tasco-tpax-plan.js');
  const rows=[[907224,657224],[55625,55625],[679079,679079],[8314383,7614383],[503675,303675],[1003776,1003776]].map(([dx,vt],i)=>({hang_muc:'H'+i,dx,vt,gg:0,gg_vt:0,kh:i===5?50:0,gt:10}));
  const at=gt=>P.calc({rows},{vu:1,mt:500000,rows:Object.fromEntries(rows.map(r=>[r.hang_muc,{kh:r.kh,gt}]))});
  assert.deepEqual([at(10).gt,at(10).bt],[1096187,9365687]);
  assert.deepEqual([at(20).gt,at(20).bt],[2192375,8269499]);
});
