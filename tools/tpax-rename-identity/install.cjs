const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const arg=process.argv[2];if(!arg)throw Error('Usage: node install.cjs <extension-directory>');const dir=path.resolve(arg),p=path.join(dir,'kho-gia-cloud.js'),mf=path.join(dir,'manifest.json');
const old=fs.readFileSync(p,'utf8'),manifest=fs.readFileSync(mf,'utf8');assert.equal(JSON.parse(manifest).version,'1.35.107');
let src=old;const replace=(a,b)=>{assert.equal(src.split(a).length,2,'Anchor: '+a.slice(0,120));src=src.replace(a,b);};
// Native investigation row identity is not the compensation table's sequential number.
replace("const rows=await getRows(),match=(a,k)=>a.filter(x=>x.loai==='TT'&&s(x.hang_muc)===k&&s(x.so_id_doi_tuong)===obj&&s(x.lh_nv)===lh);","const rows=await getRows(),isDamage=x=>x.loai==='TT'||(['CHINH','PHU'].includes(s(x.loai))&&s(x.doi_tuong).toUpperCase()==='XE'),match=(a,k)=>a.filter(x=>isDamage(x)&&s(x.hang_muc)===k&&s(x.so_id_doi_tuong)===obj&&s(x.lh_nv)===lh);");
replace("if(found.length!==1||s(found[0].bt)!==rowBt)return fail('Hạng mục cũ đã thay đổi hoặc không xác định duy nhất. Tải lại hồ sơ.','conflict');","if(found.length!==1||!s(found[0].bt)||(s(c.inspection_bt)&&s(found[0].bt)!==s(c.inspection_bt)))return fail('Hạng mục cũ đã thay đổi hoặc không xác định duy nhất. Tải lại hồ sơ.','conflict');");
replace("const st=found[0];","const st=found[0],nativeBt=s(found[0].bt);");
replace("same.length!==1||s(same[0].bt)!==rowBt||fields.some","same.length!==1||s(same[0].bt)!==nativeBt||fields.some");

// Always read the native inspection catalogue while a dossier is in early stages.
// Merge only exact unique code/object/business rows; preserve existing compensation prices.
replace("for (const lh of business) {","try { for (const lh of business) {");
replace("if(it.early&&!rowsTt.length){","}catch(e){if(!it.early)throw e;rowsTt.length=0;}\n          if(it.early){");
replace("if(arr.some(h=>(h.so_id!=null&&String(h.so_id)!==String(it.so_id))||(h.ma_doi_tac&&String(h.ma_doi_tac)!==String(it.ma_doi_tac))))throw Error('Hạng mục khác hồ sơ');","if(arr.some(h=>(h.so_id!=null&&String(h.so_id)!==String(it.so_id))||(h.ma_doi_tac&&String(h.ma_doi_tac)!==String(it.ma_doi_tac))))throw Error('Hạng mục khác hồ sơ');\n            const compensation=rowsTt.splice(0), native=arr.filter(h=>h&&h.hang_muc&&h.loai!=='TL'&&(['XE','TAI_SAN','HANG_HOA'].includes(String(h.doi_tuong||'').toUpperCase())||(!h.doi_tuong&&h.loai==='TT')));\n            if(!native.length&&compensation.length)throw Error('Chưa xác nhận danh sách giám định gốc, giữ dữ liệu cũ.');");
replace("for(const h of arr.filter(h=>h&&h.hang_muc&&h.loai!=='TL'&&(['XE','TAI_SAN','HANG_HOA'].includes(String(h.doi_tuong||'').toUpperCase())||(!h.doi_tuong&&h.loai==='TT'))).slice(0,200)){","for(const h of native.slice(0,200)){");
replace("rowsTt.push({lh_nv:h.lh_nv,nhom:h.nhom,loai:h.loai,so_id_doi_tuong:h.so_id_doi_tuong,ten_doi_tuong:h.ten_doi_tuong||dt?.ten_doi_tuong,bt:h.bt,hang_muc:h.hang_muc,ten:h.ten_hang_muc||h.ten,","const peer=compensation.filter(x=>String(x.hang_muc)===String(h.hang_muc)&&String(x.so_id_doi_tuong)===String(h.so_id_doi_tuong)&&String(x.lh_nv)===String(h.lh_nv));\n              const m=peer.length===1?peer[0]:{};\n              rowsTt.push({lh_nv:h.lh_nv,nhom:h.nhom||m.nhom,loai:h.loai,so_id_doi_tuong:h.so_id_doi_tuong,ten_doi_tuong:h.ten_doi_tuong||dt?.ten_doi_tuong||m.ten_doi_tuong,bt:m.bt??h.bt,inspection_bt:h.bt,hang_muc:h.hang_muc,ten:h.ten_hang_muc||h.ten||m.ten,");
replace("gia_giam_dinh:h.gia_giam_dinh,gia_duyet_dx:h.gia_duyet_dx,gia_duyet:h.gia_duyet,tien_giam_gia:h.tien_giam_gia,ghi_chu:h.ghi_chu,nguyen_nhan:h.nguyen_nhan});","gia_giam_dinh:m.gia_giam_dinh??h.gia_giam_dinh,gia_duyet_dx:m.gia_duyet_dx??h.gia_duyet_dx,gia_duyet:m.gia_duyet??h.gia_duyet,tien_giam_gia:m.tien_giam_gia??h.tien_giam_gia,ghi_chu:h.ghi_chu??m.ghi_chu,nguyen_nhan:h.nguyen_nhan??m.nguyen_nhan});");
const a=src.indexOf('async function hosoDetailInTab(items)'),b=src.indexOf('  // Chạy TRONG tab TPAX (thế giới MAIN): CHỈ ĐỌC danh mục',a),c=src.indexOf('async function jobRenameInTab(item,changes)'),d=src.indexOf('  async function jobDamageInTab',c);
assert(a>=0&&b>a&&c>=0&&d>c);
async function tests(){
 const so='TEST',row={so_id:123,ma_doi_tac:'TASCO',loai:'TT',doi_tuong:'XE',hang_muc:'NEW',ten_hang_muc:'Tên gốc',bt:99,so_id_doi_tuong:24,lh_nv:'VCX_MAIN',muc_do:'TPAX/MĐTT/04',thay_the_sc:'S',chinh_hang:'C',thu_hoi:'K',so_luong:1};
 const cases={ho_so:{so_hs:so,so_id:123,ma_doi_tac:'TASCO',ma_chi_nhanh:'HO',ma_trang_thai:'TPAX/TTHS/04'},ds_doi_tuong:[{so_id_doi_tuong:24,nhom:'XE'}],lh_nv:[{ma:'VCX_MAIN'}]};
 let calls=[],ctx={fetch:async u=>{calls.push(u);const v=u.includes('xemToanBo')?cases:u.includes('layChiTiet')?[{...row,loai:'CHINH',ten:'Tên bồi thường',bt:10,gia_duyet:500}]:[row];return{ok:true,text:async()=>JSON.stringify({state_info:{status:'OK'},data_info:v})}}};
 vm.runInNewContext(src.slice(a,b),ctx);
 let x=await ctx.hosoDetailInTab([{so_hs:so,so_id:123,ma_doi_tac:'TASCO',early:true}]);assert.equal(x.tt[so][0].bt,10);assert.equal(x.tt[so][0].inspection_bt,99);assert.equal(x.tt[so][0].ten,'Tên gốc');assert.equal(x.tt[so][0].gia_duyet,500);assert.equal(calls.length,3);
 x=await ctx.hosoDetailInTab([{so_hs:so,so_id:123,ma_doi_tac:'TASCO',early:false}]);assert.equal(x.tt[so][0].bt,10);assert.equal(x.tt[so][0].inspection_bt,undefined);
 const ok=(data_info,out_value)=>({state_info:{status:'OK'},data_info,out_value}), before={muc_do:row.muc_do,thay_the_sc:'S',chinh_hang:'C',thu_hoi:'K'};let saves=0,rows=[row];
 const y={CONSTANT_PM:'APP',objDanhMuc:{hang_muc_xe:[{ma:'NEXT',ten:'Tên thử',loai:'CHINH'}]},_service:{getDetail:async()=>ok(cases),getCategories:async()=>ok(rows),classifyCategoriesDamage:async()=>{saves++;throw Error('Dry must not save');}},_commonService:{layDanhSachFilePaging:async p=>{const a=p.ma_file==='NEW'?[{bt:8,ma_file:'NEW',so_id_doi_tuong:24}]:[];return ok({data:a},{tong_so_dong:a.length});}}};
 vm.runInNewContext(src.slice(c,d),y);
 const item={so_hs:so,so_id:123,ma_doi_tac:'TASCO',ma_chi_nhanh:'HO'},payload={from:'NEW',to:'NEXT',name:'Tên thử',bt:10,object_id:'24',lh_nv:'VCX_MAIN',so_id:123,before,patch:{},dry:true};
 assert.equal((await y.jobRenameInTab(item,{rename:payload})).status,'done');
 assert.equal((await y.jobRenameInTab(item,{rename:{...payload,inspection_bt:99}})).status,'done');
 assert.equal((await y.jobRenameInTab(item,{rename:{...payload,inspection_bt:98}})).status,'conflict');
 rows=[row,{...row,bt:100}];assert.equal((await y.jobRenameInTab(item,{rename:payload})).status,'conflict');assert.equal(saves,0);
 console.log('6 mock scenarios passed: native ID different, exact merge, legacy unique identity, stale/duplicate blocked.');
 new vm.Script(src);
 const backup=path.join(dir,'backup-rename-identity-'+new Date().toISOString().replace(/[:.]/g,'-'));fs.mkdirSync(backup);fs.copyFileSync(p,path.join(backup,'kho-gia-cloud.js'));fs.copyFileSync(mf,path.join(backup,'manifest.json'));
 try{fs.writeFileSync(p,src,'utf8');fs.writeFileSync(mf,manifest.replace(/"version"\s*:\s*"1\.35\.107"/,'"version": "1.35.108"'),'utf8');assert.equal(JSON.parse(fs.readFileSync(mf,'utf8')).version,'1.35.108');console.log('Installed 1.35.108; no actual TPAX changes.');}catch(e){fs.copyFileSync(path.join(backup,'kho-gia-cloud.js'),p);fs.copyFileSync(path.join(backup,'manifest.json'),mf);throw e;}
}
tests().catch(e=>{console.error(e.message);process.exitCode=1});
