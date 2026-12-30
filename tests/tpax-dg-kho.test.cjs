const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const D=require('../tasco-tpax-dg.js');

const NOW='2026-12-22T00:00:00Z';
const r=(gia,nam,ch,ngay)=>({gia_duyet:gia,nam_sx:nam,chinh_hang:ch,ngay_bao_gia:ngay||'2026-11-01T00:00:00Z'});
const CH='Chính hãng',KCH='Không chính hãng';

test('b160 whPick ưu tiên đúng năm, đúng loại hàng của hạng mục', ()=>{
  const rows=[r(1300000,2020,KCH),r(1500000,2020,KCH),r(2500000,2020,CH),r(1100000,2019,KCH)];
  const s=D.whPick(rows,{nam:2020,ch:'K',now:NOW});
  assert.equal(s.kind,'K');assert.equal(s.span,0);assert.equal(s.n,2);assert.equal(s.median,1400000);
  assert.equal(D.whYears(s),'năm 2020');
});

test('b160 whPick nới năm ±1 rồi ±2 khi đúng năm không có mẫu', ()=>{
  const rows=[r(1800000,2018,KCH),r(2000000,2022,KCH),r(1600000,2017,KCH)];
  const s=D.whPick(rows,{nam:2020,ch:'K',now:NOW});
  assert.equal(s.span,2);assert.equal(s.n,2);assert.equal(D.whYears(s),'năm 2018–2022');
  assert.equal(D.whPick([r(1000000,2015,KCH)],{nam:2020,now:NOW}),null);
});

test('b160 whPick: loại hàng của hạng mục không có mẫu thì dùng mọi nguồn; bộ lọc người dùng chọn thì giữ chặt', ()=>{
  const rows=[r(2500000,2020,CH),r(2600000,2020,CH)];
  const loose=D.whPick(rows,{nam:2020,ch:'K',now:NOW});
  assert.equal(loose.kind,'');assert.equal(loose.n,2);
  assert.equal(D.whPick(rows,{nam:2020,ch:'K',strict:true,now:NOW}),null);
  assert.equal(D.whKind('Không ch��nh hãng'),'K');
});

test('b160 whPick lấy 50 báo giá mới nhất', ()=>{
  const rows=[];for(let i=0;i<60;i++)rows.push(r(i<10?9000000:1000000,2020,KCH,new Date(Date.UTC(2026,0,1+i)).toISOString()));
  const s=D.whPick(rows,{nam:2020,now:NOW});
  assert.equal(s.n,50);assert.equal(s.median,1000000);
});

test('b160 toRows giữ loại hàng và số lượng của hạng mục; whCompare nhân số lượng', ()=>{
  const v={so_hs:'X',hang_muc:[{stt:1,hang_muc:'H1',ten_hang_muc:'Cản trước',lh_nv:'VCX_MAIN',so_id_doi_tuong:'1',thay_the_sc:'T',chinh_hang:'K',so_luong:'2',
    tien_vtu_dx:3000000,tien_nhan_cong_dx:0,tien_khac_dx:0,tien_vtu_duyet:3000000,tien_nhan_cong_duyet:0,tien_khac_duyet:0,tien_giam_gia:0,tien_gd:3000000}],bang_gia:{vcx:{}}};
  const l=D.toRows(v)[0];
  assert.equal(l.ch,'K');assert.equal(l.sl,2);
  const c=D.whCompare(l,{median:1200000});
  assert.deepEqual(c,{ref:2400000,vt:3000000,over:600000,high:true});
  assert.equal(D.whCompare(l,{median:1480000}).high,false);
  const hi=D.whHigh([l],()=>({median:1200000}));
  assert.equal(hi.list.length,1);assert.equal(hi.over,600000);
  l.ok=true;assert.equal(D.whHigh([l],()=>({median:1200000})).list.length,0);
  D.applyWarehouse(l,2400000);assert.equal(l.a.vt,2400000);
});

test('b160 tab Duyệt giá tự tra kho khi mở, theo khoá hãng/dòng xe, năm ±2, có nút áp giá kho', ()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  assert.match(src,/if\(rec&&st\.loaded&&st\.v&&dvTab==='duyet'&&!st\.stale&&dgStage\(openSo\)\.k!=='early'\)dgWarehouse\(openSo\);/);
  assert.match(src,/eq\('_kgpt_ai_brand_key',v\.hang\);/);
  assert.match(src,/v\.hieus\.length>1\?q\.in\('_kgpt_ai_model_key',v\.hieus\):q\.eq\('_kgpt_ai_model_key',v\.hieu\)\)\.ilike\('ten_phu_tung'/);
  assert.match(src,/gte\('nam_sx',v\.nam-2\)\.lte\('nam_sx',v\.nam\+2\)/);
  assert.match(src,/data-dg-whall/);
  assert.match(src,/dgWhApplyAll\(\)/);
});

test('b160 tra kho nền: mỗi hạng mục có V.tư tra một lần theo khoá hãng, dòng xe, năm ±2; áp giá kho hỏi trước', async ()=>{
  const vm=require('node:vm');
  const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);const j=src.indexOf(b,i);assert.ok(j>i,b);return src.slice(i,j);};
  const v={so_hs:'S1',hang_muc:[
    {stt:1,hang_muc:'H1',ten_hang_muc:'Cản trước',lh_nv:'VCX_MAIN',so_id_doi_tuong:'1',thay_the_sc:'T',chinh_hang:'K',so_luong:'1',tien_vtu_dx:2000000,tien_vtu_duyet:2000000,tien_nhan_cong_dx:0,tien_nhan_cong_duyet:0,tien_khac_dx:0,tien_khac_duyet:0},
    {stt:2,hang_muc:'H2',ten_hang_muc:'Sơn cản',lh_nv:'VCX_MAIN',so_id_doi_tuong:'1',thay_the_sc:'S',tien_vtu_dx:0,tien_vtu_duyet:0,tien_nhan_cong_dx:0,tien_nhan_cong_duyet:0,tien_khac_dx:500000,tien_khac_duyet:500000}],bang_gia:{vcx:{}}};
  const st={v,c:{...D.caseOf(v),approved:false},lines:D.toRows(v),kho:'',wh:new Map()};
  const calls=[];
  const q={filters:[],select(){return this;},eq(k,x){this.filters.push(['eq',k,x]);return this;},ilike(k,x){this.filters.push(['ilike',k,x]);return this;},gte(k,x){this.filters.push(['gte',k,x]);return this;},lte(k,x){this.filters.push(['lte',k,x]);return this;},order(){return this;},
    async limit(){calls.push(this.filters);return {data:[r(1500000,2020,KCH),r(1500000,2020,KCH),r(1600000,2021,KCH)]};}};
  let painted=0,asked=0,dirty=0;
  const ctx={openSo:'S1',dvTab:'duyet',DG:()=>D,dgGet:()=>st,recBySo:{S1:{}},root:{TascoTpaxReview:{info:()=>({hang:'Hyundai',hieu:'Grand  i10',nam:2020})}},
    client:{from:t=>{assert.equal(t,'lich_su_bao_gia');return Object.create(q,{filters:{value:[],writable:true}});}},
    setTimeout:(f)=>{f();return 1;},clearTimeout(){},document:{querySelector:()=>null},dgPaint(){painted++},dgDirty(){dirty++},
    askDel:async()=>{asked++;return true;}};
  ctx.dgRo=()=>false;ctx.dgPriceRo=()=>false;
  vm.createContext(ctx);
  vm.runInContext(take('  /* b160: tra kho tự động (như','  /* b160: dòng tóm tắt')+take('  /* Giá kho cho dòng có V.tư (b160)','  /* Màn chi tiết một hạng mục:')+';this.api={dgWarehouse,dgWh,dgWhApplyAll};',ctx);
  ctx.api.dgWarehouse('S1');ctx.api.dgWarehouse('S1');
  await new Promise(res=>setImmediate(res));
  assert.equal(calls.length,1,'chỉ hạng mục có V.tư, không tra trùng');
  assert.deepEqual(calls[0].slice(0,2),[['eq','_kgpt_ai_brand_key','HYUNDAI'],['eq','_kgpt_ai_model_key','GRAND I10']]);
  assert.deepEqual(calls[0].slice(3),[['gte','nam_sx',2018],['lte','nam_sx',2022]]);
  const s=ctx.api.dgWh('S1',st.lines[0]);
  assert.equal(s.median,1500000);assert.equal(s.kind,'K');assert.ok(painted>=1);
  await ctx.api.dgWhApplyAll();
  assert.equal(asked,1);assert.equal(dirty,1);assert.equal(st.lines[0].a.vt,1500000);
});

test('chi tiết giá kho giữ toàn bộ kết quả dương, đánh dấu đúng mẫu và giá lệch khỏi trung vị',()=>{
  const rows=[
    {...r(9000000,2020,CH,'2026-12-20'),ten_garage:'CÔNG TY A',ten_gara_viet_tat:'Gara A',ten_phu_tung:'Đèn hậu phải'},
    r(1000000,2020,CH,'2026-12-19'),r(1100000,2020,CH,'2026-12-18'),
    r(700000,2020,KCH,'2026-12-21'),r(1200000,2019,CH,'2026-12-22'),r(0,2020,CH)
  ];
  const s=D.whPick(rows,{nam:2020,ch:'C',now:NOW});
  assert.equal(s.n,3);assert.equal(s.usedCount,2);assert.equal(s.latest,9000000);assert.equal(s.median,1050000);
  assert.equal(s.matches.length,5);assert.equal(s.matches.filter(x=>x.selected).length,3);
  assert.deepEqual(s.matches.filter(x=>x.used).map(x=>x.price),[1000000,1100000]);
  const out=s.matches.find(x=>x.price===9000000);
  assert.equal(out.selected,true);assert.equal(out.used,false);assert.equal(out.garage,'Gara A');assert.equal(out.name,'Đèn hậu phải');
  assert.equal(s.matches[0].selected,false);
  const k=D.whPick(rows,{nam:2020,ch:'K',strict:true,now:NOW});assert.deepEqual(k.matches.filter(x=>x.used).map(x=>x.price),[700000]);
});

test('chi tiết giá kho phân biệt 50 mẫu mới nhất và các kết quả còn lại',()=>{
  const rows=Array.from({length:60},(_,i)=>r(i+1,2020,CH,new Date(Date.UTC(2026,0,1+i)).toISOString()));
  const s=D.whPick(rows,{nam:2020,ch:'C',now:NOW});
  assert.equal(s.matches.length,60);assert.equal(s.matches.filter(x=>x.selected).length,50);
  assert.equal(s.matches[0].price,60);assert.equal(s.matches[49].selected,true);assert.equal(s.matches[50].selected,false);
});

const doc=(index,year,plate='48C-000.01',vin='ABCDEFGHIJKLM1234',confidence=.98)=>({index,type:'inspection',year,plate,vin,confidence});
const ref={plate:'48C00001',vin:'ABCDEFGHIJKLM1234'};
const parse=(docs,ident=ref)=>D.whInspectionYear(JSON.stringify({documents:docs}),ident,docs.length,NOW);
test('năm SX lấy đúng ô trên đăng kiểm, phải khớp xe, không nhận ngày cấp hoặc năm tương lai',()=>{
  assert.equal(parse([doc(1,'2024')]).year,2024);
  assert.equal(parse([doc(1,2020,'48C00001','')]).year,2020);
  assert.equal(parse([doc(1,2020,'',ref.vin)]).year,2020);
  assert.equal(parse([doc(1,'12/11/2025')]).year,0);
  assert.equal(parse([doc(1,'2027')]).year,0);
  assert.equal(parse([doc(1,'2024','48C99999')]).reason,'mismatch');
  assert.equal(parse([doc(1,'2024',ref.plate,'OTHERCHASSIS12345')]).reason,'mismatch');
  assert.equal(parse([doc(1,'2024','','')]).year,0);
  assert.equal(parse([doc(1,'2024',ref.plate,ref.vin,.55)]).reason,'uncertain');
  assert.equal(parse([{...doc(1,'2024'),type:'other'}]).year,0);
  assert.equal(parse([doc(1,'2024'),doc(2,'2025')]).reason,'conflict');
  assert.equal(parse([doc(1,'2024'),doc(1,'2024')]).reason,'invalid');
  assert.equal(parse([doc(1,'2024'),doc(2,'2019','48C99999','NOIDENTITY')]).year,2024);
});
test('không có năm TPAX: chỉ đọc đúng ảnh đăng kiểm và tra kho theo năm đã đối chiếu',async()=>{
  const vm=require('node:vm');
  const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
  const v={so_hs:'SYNTHETIC',hang_muc:[{stt:1,hang_muc:'H1',ten_hang_muc:'Đèn hậu phải',lh_nv:'VCX_MAIN',so_id_doi_tuong:'1',thay_the_sc:'T',tien_vtu_dx:2000000,tien_vtu_duyet:2000000}],bang_gia:{vcx:{}}};
  const st={v,c:{...D.caseOf(v)},lines:D.toRows(v),kho:'',wh:new Map(),view:'gia'},calls=[],imgs=[];
  const q={filters:[],select(){return this},eq(k,x){this.filters.push(['eq',k,x]);return this},ilike(){return this},gte(k,x){this.filters.push(['gte',k,x]);return this},lte(k,x){this.filters.push(['lte',k,x]);return this},order(){return this},async limit(){calls.push(this.filters);return {data:[r(1000000,2024,CH),r(2000000,2023,CH)]}}};
  let response=JSON.stringify({documents:[doc(1,'2024')]});
  const ctx={openSo:'SYNTHETIC',DG:()=>D,dgGet:()=>st,recBySo:{SYNTHETIC:{bien_xe:ref.plate,detail:{ho_so:{so_khung:ref.vin}}}},
    root:{TascoTpaxReview:{info:()=>({hang:'MITSUBISHI',hieu:'TRITON',nam:0})},tascoAiAllowed:()=>true,TascoAsk:{readVision:async opt=>{imgs.push(...opt.images);return {text:response}}}},
    ph:{so:'SYNTHETIC',listAt:Date.now(),list:[{bt:1,loai:'TL',nhom_anh:'Đăng kiểm xe'},{bt:2,loai:'TL',nhom_anh:'Tem đăng kiểm'},{bt:3,loai:'TT',nhom_anh:'Đăng kiểm xe'},{bt:4,loai:'TL',nhom_anh:'Đăng ký xe'}]},
    AN_DOC_AGE:1200000,reqOf:x=>({k:x.nhom_anh==='Đăng kiểm xe'?'dk':x.nhom_anh==='Tem đăng kiểm'?'tem':'dkx'}),
    cloudOf:x=>({view:'synthetic-'+x.bt}),rvDataUrl:async s=>s,AbortController,Date,client:{from:()=>Object.create(q,{filters:{value:[],writable:true}})},
    dgPaint(){},dgWhRepaint(){},dgDirty(){throw Error('Không được ghi đánh giá')},setTimeout,clearTimeout};
  vm.createContext(ctx);
  vm.runInContext(take('  /* b160: tra kho tự động (như','  /* b160: dòng tóm tắt')+take('  /* Giá kho cho dòng có V.tư (b160)','  let dgWhT=0')+';this.api={dgWarehouse,dgWh,dgYearRead,dgYearApply};',ctx);
  ctx.api.dgWarehouse('SYNTHETIC');ctx.api.dgWarehouse('SYNTHETIC');
  assert.equal(calls.length,0,'không tra mọi năm khi chưa đọc');
  await new Promise(res=>setImmediate(res));await new Promise(res=>setImmediate(res));
  assert.deepEqual(imgs,['synthetic-1']);assert.equal(st.whYear.year,2024);assert.equal(st.whYear.source,'inspection');
  assert.equal(calls.length,1);assert.deepEqual(calls[0].slice(-2),[['gte','nam_sx',2022],['lte','nam_sx',2026]]);
  assert.equal(ctx.api.dgWh('SYNTHETIC',st.lines[0]).median,1000000);
  // Đọc lại không khớp: giữ năm đã đối chiếu trước, không thay dữ liệu TPAX.
  response=JSON.stringify({documents:[doc(1,'2021','48C99999')]});
  await ctx.api.dgYearRead('SYNTHETIC',true);assert.equal(st.whYear.year,2024);assert.match(st.whYear.note,/không khớp/);
});

test('nhận diện hãng, số loại và năm trên giấy cùng xe; không dùng loại phương tiện chung chung',()=>{
  const cat={brands:[{name:'MITSUBISHI',models:['TRITON','XPANDER']},{name:'HONDA',models:['CR-V','CITY']}]};
  for(const v of ['Chưa có','Chưa xác định','KHÁC','Ô tô con','xe bán tải','',0,{},'undefined'])assert.equal(D.whVehicleName(v),'');
  assert.equal(D.whVehicleMatch('MITSUBISHI','MITSUBISHI TRITON',cat).model,'TRITON');
  assert.equal(D.whVehicleMatch('HONDA','CRV',cat).model,'CR-V');
  assert.equal(D.whVehicleMatch('MITSUBISHI','KJ3T',cat).model,'');
  assert.equal(D.whVehicleMatch('HONDA','TRITON',cat).model,'');
  const a={...doc(1,'2024'),brand:'MITSUBISHI',brandConfidence:.99,model:'TRITON',modelConfidence:.98};
  assert.deepEqual(parse([a]),{year:2024,brand:'MITSUBISHI',model:'TRITON',reason:'verified'});
  assert.equal(parse([{...a,model:'Ô tô con'}]).model,'');
  assert.equal(parse([{...a,plate:'48C99999'}]).brand,'');
  assert.equal(parse([{...a,modelConfidence:.4}]).model,'');
  assert.equal(parse([a,{...a,index:2,model:'XPANDER'}]).reason,'conflict');
});

test('TPAX có năm nhưng hiệu xe là Chưa có: đọc đăng kiểm, tra đúng hãng/dòng; mã lạ chờ người dùng xác nhận',async()=>{
  const vm=require('node:vm'),src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
  const v={so_hs:'S',hang_muc:[{stt:1,hang_muc:'H1',ten_hang_muc:'Đèn hậu phải',lh_nv:'VCX_MAIN',so_id_doi_tuong:'1',thay_the_sc:'T',tien_vtu_dx:2000000,tien_vtu_duyet:2000000}],bang_gia:{vcx:{}}};
  const st={v,c:D.caseOf(v),lines:D.toRows(v),kho:'',wh:new Map(),view:'gia'},priceQueries=[],seen=[];
  const cat={brands:[{name:'MITSUBISHI',models:['TRITON','XPANDER']}]};
  let name='TRITON';
  const q={filters:[],select(){return this},eq(k,x){this.filters.push([k,x]);return this},ilike(){return this},gte(k,x){this.filters.push(['min',x]);return this},lte(k,x){this.filters.push(['max',x]);return this},order(){return this},async limit(){priceQueries.push(this.filters);return {data:[r(1000000,2024,CH)]}}};
  const ctx={openSo:'S',DG:()=>D,dgGet:()=>st,recBySo:{S:{bien_xe:ref.plate,detail:{ho_so:{so_khung:ref.vin}}}},
    root:{TascoTpaxReview:{info:()=>({hang:'MITSUBISHI',hieu:'Chưa có',nam:2024})},TascoSmartSearch:{vehicleCatalog:()=>cat},tascoAiAllowed:()=>true,TascoAsk:{readVision:async()=>{seen.push(name);return {text:JSON.stringify({documents:[{...doc(1,'2024'),brand:'MITSUBISHI',brandConfidence:.99,model:name,modelConfidence:.99}]})}}}},
    ph:{so:'S',listAt:Date.now(),list:[{bt:1,loai:'TL',nhom_anh:'Đăng kiểm xe'}]},AN_DOC_AGE:1200000,reqOf:()=>({k:'dk'}),cloudOf:()=>({view:'fake'}),rvDataUrl:async()=> 'image',AbortController,Date,
    client:{from:()=>Object.create(q,{filters:{value:[],writable:true}})},dgPaint(){},dgWhRepaint(){},dgDirty(){throw Error('Không ghi hồ sơ')},setTimeout,clearTimeout};
  vm.createContext(ctx);vm.runInContext(take('  /* b160: tra kho tự động (như','  /* b160: dòng tóm tắt')+take('  /* Giá kho cho dòng có V.tư (b160)','  let dgWhT=0')+';this.api={dgWarehouse,dgWh,dgYearRead,dgYearApply,dgVeh};',ctx);
  ctx.api.dgWarehouse('S');assert.equal(priceQueries.length,0);
  await new Promise(res=>setImmediate(res));await new Promise(res=>setImmediate(res));
  assert.equal(st.whYear.model,'TRITON');assert.equal(priceQueries.length,1);assert.equal(seen.length,1);
  assert.deepEqual(priceQueries[0].slice(0,2),[['_kgpt_ai_brand_key','MITSUBISHI'],['_kgpt_ai_model_key','TRITON']]);
  // mã không có trong kho: không tự dùng TRITON cũ hoặc tra theo chữ Chưa có.
  name='MÃ KJ3T';await ctx.api.dgYearRead('S',true);assert.equal(st.whYear.unresolved,true);assert.equal(st.whYear.rawModel,'MÃ KJ3T');
  assert.equal(ctx.api.dgWh('S',st.lines[0]),undefined);ctx.api.dgWarehouse('S');await new Promise(res=>setImmediate(res));assert.equal(priceQueries.length,1);assert.equal(seen.length,2);
  ctx.api.dgYearApply('S',2024,'manual','',{brand:'MITSUBISHI',model:'TRITON'});await new Promise(res=>setImmediate(res));assert.equal(priceQueries.length,2);
});

test('kết quả kho chỉ hiện tên gara viết tắt, không dùng tên pháp nhân kể cả khi thiếu tên gara',()=>{
  const rows=[
    {...r(1750000,2024,CH,'2026-03-30'),ten_garage:'CÔNG TY CỔ PHẦN Ô TÔ THANH XUÂN',ten_gara_viet_tat:' MG HÀ ĐÔNG '},
    {...r(1600000,2024,CH,'2025-03-29'),ten_garage:'CTCP HOÀNG HIỀN GROUP',ten_gara_viet_tat:'HYUNDAI HƯNG YÊN (Không Hoạt Động)'},
    {...r(1500000,2024,CH,'2025-01-01'),ten_garage:'CÔNG TY B',ten_gara_viet_tat:' '},
    {...r(1400000,2024,CH,'2024-12-01'),ten_garage:'CÔNG TY C'}
  ];
  const s=D.whPick(rows,{nam:2024,ch:'C',now:NOW});
  assert.deepEqual(s.matches.map(x=>x.garage),['MG HÀ ĐÔNG','HYUNDAI HƯNG YÊN (Không Hoạt Động)','','']);
  assert.equal(s.n,4);
  assert.equal(s.median,1550000);
  const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  assert.match(src,/x.garage\|\|'Chưa có tên gara'/);
  assert.match(src,/select\('gia_duyet,ngay_bao_gia,nam_sx,chinh_hang,ten_phu_tung,ten_gara_viet_tat'\)/);
});

test('b432 chọn nhiều dòng xe: tra kho lọc theo tất cả dòng đã chọn, một dòng vẫn eq như cũ, không ghi TPAX',async()=>{
  const vm=require('node:vm'),src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
  const v={so_hs:'M',hang_muc:[{stt:1,hang_muc:'H1',ten_hang_muc:'Cản trước',lh_nv:'VCX_MAIN',so_id_doi_tuong:'1',thay_the_sc:'T',tien_vtu_dx:3000000,tien_vtu_duyet:3000000}],bang_gia:{vcx:{}}};
  const st={v,c:D.caseOf(v),lines:D.toRows(v),kho:'',wh:new Map(),view:'gia'},calls=[];
  const cat={brands:[{name:'FORD',models:['RANGER','RANGER WILDTRAK','RANGER XLS','EVEREST']}]};
  const q={filters:[],select(){return this},eq(k,x){this.filters.push(['eq',k,x]);return this},in(k,x){this.filters.push(['in',k,x]);return this},ilike(){return this},gte(){return this},lte(){return this},order(){return this},async limit(){calls.push(this.filters);return {data:[r(2000000,2021,CH),r(2200000,2021,CH)]}}};
  const ctx={openSo:'M',DG:()=>D,dgGet:()=>st,recBySo:{M:{}},root:{TascoTpaxReview:{info:()=>({hang:'Ford',hieu:'Ranger',nam:2021})},TascoSmartSearch:{vehicleCatalog:()=>cat}},
    client:{from:()=>Object.create(q,{filters:{value:[],writable:true}})},dgPaint(){},dgWhRepaint(){},dgDirty(){throw Error('Không ghi hồ sơ')},setTimeout,clearTimeout,document:{querySelector:()=>null}};
  vm.createContext(ctx);vm.runInContext(take('  /* b160: tra kho tự động (như','  /* b160: dòng tóm tắt')+take('  /* Giá kho cho dòng có V.tư (b160)','  let dgWhT=0')+';this.api={dgWarehouse,dgWh,dgYearApply,dgVeh};',ctx);
  // Mặc định (TPAX): một dòng, giữ eq.
  assert.deepEqual([...ctx.api.dgVeh({},st).hieus],['RANGER']);
  ctx.api.dgWarehouse('M');await new Promise(res=>setImmediate(res));
  assert.deepEqual(calls[0].slice(0,2),[['eq','_kgpt_ai_brand_key','FORD'],['eq','_kgpt_ai_model_key','RANGER']]);
  // Anh chọn 2 dòng: tra lại một lần, lọc in theo cả hai khoá; khoá bộ nhớ đổi nên không dùng kết quả cũ.
  ctx.api.dgYearApply('M',2021,'manual','',{brand:'FORD',model:'RANGER',models:['RANGER','Ranger  Wildtrak']});
  const veh=ctx.api.dgVeh({},st);
  assert.deepEqual([...veh.hieus],['RANGER','RANGER WILDTRAK']);assert.equal(veh.hieu,'RANGER + RANGER WILDTRAK');
  await new Promise(res=>setImmediate(res));
  assert.equal(calls.length,2);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1].slice(0,2))),[['eq','_kgpt_ai_brand_key','FORD'],['in','_kgpt_ai_model_key',['RANGER','RANGER WILDTRAK']]]);
  assert.equal(ctx.api.dgWh('M',st.lines[0]).median,2100000);
  // Trùng dòng thì gộp; bản lưu cũ chỉ có model (chưa có models) vẫn đọc được.
  st.whYear={year:2021,source:'manual',brand:'FORD',model:'EVEREST'};
  assert.deepEqual([...ctx.api.dgVeh({},st).hieus],['EVEREST']);
  st.whYear={year:2021,source:'manual',brand:'FORD',models:['RANGER','ranger']};
  assert.deepEqual([...ctx.api.dgVeh({},st).hieus],['RANGER']);
});

test('b432 bảng Xe tra giá kho: danh sách dòng xe nổi có ô tìm, chọn nhiều, kèm số phụ tùng, chỉ đổi bộ lọc',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  const a=src.indexOf('  function dgYearManual(so){'),fn=src.slice(a,src.indexOf('  const dgWhOk=l=>',a));
  assert.match(fn,/aria-multiselectable="true"/);
  assert.match(fn,/data-wh-mdq/);
  assert.match(fn,/TascoFilterCounts/);
  assert.match(fn,/hieuCounts/);
  assert.match(fn,/Math\.abs\(Number\(yr\)-n\)<=2/,'đếm phụ tùng quanh năm SX ±2 như khoảng tra kho');
  assert.match(fn,/dgYearApply\(so,n,'manual','',\{brand:b,model:models\[0\],models\}\)/);
  assert.match(fn,/Chỉ thay đổi bộ lọc giá kho, không ghi lên TPAX\./);
  assert.doesNotMatch(fn,/tpaxCall|sendTpax|data-dg-done/,'không gọi ghi TPAX');
  const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
  assert.match(css,/\.tp-wh-year-sheet \.tp-wh-md \.sc-dd-menu\{position:fixed/);
  assert.match(css,/html\.dark \.tp-wh-picked button/);
});
