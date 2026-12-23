const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),cp=require('child_process');
const arg=process.argv[2];if(!arg)throw Error('Usage: node install.cjs <extension-directory>');
const dir=path.resolve(arg), p=path.join(dir,'kho-gia-cloud.js'), mf=path.join(dir,'manifest.json');
const original=fs.readFileSync(p,'utf8'), manifest=fs.readFileSync(mf,'utf8');assert.equal(JSON.parse(manifest).version,'1.35.104');
let s=original;const replace=(a,b)=>{assert.equal(s.split(a).length,2,'anchor: '+a.slice(0,100));s=s.replace(a,b);};
const stage="['TPAX/TTHS/04','TPAX/TTHS/05'].includes(String(";
replace("const item={so_hs:so,so_id:row.so_id,ma_doi_tac:row.ma_doi_tac,ma_chi_nhanh:row.ma_chi_nhanh};","const item={so_hs:so,so_id:row.so_id,ma_doi_tac:row.ma_doi_tac,ma_chi_nhanh:row.ma_chi_nhanh,early:"+stage+"row.ma_trang_thai||''))};");
replace("const tRows=result.out[so].lh_nv;\n    const tt=Array.isArray(tRows)&&tRows.some(x=>x?.ma)&&Object.prototype.hasOwnProperty.call(result.tt||{},so)&&Array.isArray(result.tt[so]);".replace(/\n/g,original.includes("\r\n    const tt=Array.isArray(tRows)")?"\r\n":"\n"),"const tt=Object.prototype.hasOwnProperty.call(result.tt||{},so)&&Array.isArray(result.tt[so]);");
const line="for (const lh of (Array.isArray(di.lh_nv) ? di.lh_nv : []).filter((x) => x && x.ma).slice(0, 6)) {";
replace(line,"const business=(Array.isArray(di.lh_nv)?di.lh_nv:[]).filter(x=>x&&x.ma).slice(0,6);\n          if(!business.length&&!it.early)throw Error('TPAX chưa trả loại hình nghiệp vụ');\n          for (const lh of business) {");
replace("const arr = Array.isArray(jj.data_info) ? jj.data_info : (jj.data_info && Array.isArray(jj.data_info.data) ? jj.data_info.data : []);","const arr = Array.isArray(jj.data_info) ? jj.data_info : (jj.data_info && Array.isArray(jj.data_info.data) ? jj.data_info.data : null);\n            if(!arr)throw Error('TPAX chưa trả bảng hạng mục đúng cấu trúc');");
const fallback=String.raw`if(it.early&&!rowsTt.length){
            // Native inspection-stage table; compensation can have no business list yet.
            const jj=await post('/CarClaim/CarInvestigation/getcategories',{ma_doi_tac:it.ma_doi_tac,so_id:it.so_id});
            const arr=Array.isArray(jj.data_info)?jj.data_info:Array.isArray(jj.data_info?.data)?jj.data_info.data:null;
            if(!arr)throw Error('TPAX chưa trả danh mục tổn thất đúng cấu trúc');
            if(arr.some(h=>(h.so_id!=null&&String(h.so_id)!==String(it.so_id))||(h.ma_doi_tac&&String(h.ma_doi_tac)!==String(it.ma_doi_tac))))throw Error('Hạng mục khác hồ sơ');
            for(const h of arr.filter(h=>h&&h.hang_muc&&h.loai!=='TL'&&(['XE','TAI_SAN','HANG_HOA'].includes(String(h.doi_tuong||'').toUpperCase())||(!h.doi_tuong&&h.loai==='TT'))).slice(0,200)){
              const dt=(Array.isArray(di.ds_doi_tuong)?di.ds_doi_tuong:[]).find(x=>String(x.so_id_doi_tuong)===String(h.so_id_doi_tuong));
              rowsTt.push({lh_nv:h.lh_nv,nhom:h.nhom,loai:h.loai,so_id_doi_tuong:h.so_id_doi_tuong,ten_doi_tuong:h.ten_doi_tuong||dt?.ten_doi_tuong,bt:h.bt,hang_muc:h.hang_muc,ten:h.ten_hang_muc||h.ten,muc_do:h.muc_do,muc_do_ten:h.muc_do_ten,so_luong:h.so_luong,thay_the_sc:h.thay_the_sc,thay_the_sc_ten:h.thay_the_sc_ten||(h.thay_the_sc==='T'?'Thay thế':h.thay_the_sc==='S'?'Sửa chữa':''),chinh_hang:h.chinh_hang,chinh_hang_ten:h.chinh_hang_ten,thu_hoi:h.thu_hoi,thu_hoi_ten:h.thu_hoi_ten,gia_giam_dinh:h.gia_giam_dinh,gia_duyet_dx:h.gia_duyet_dx,gia_duyet:h.gia_duyet,tien_giam_gia:h.tien_giam_gia,ghi_chu:h.ghi_chu,nguyen_nhan:h.nguyen_nhan});
            }
          }
          tt[it.so_hs] = rowsTt;`;
replace("tt[it.so_hs] = rowsTt;",fallback);
replace("const items = todo.map((r) => ({ so_hs: String(r.so_hs).trim(), so_id: r.so_id, ma_doi_tac: r.ma_doi_tac || 'TASCO', ma_chi_nhanh: r.ma_chi_nhanh || 'HO' }));","const items = todo.map((r) => ({ so_hs: String(r.so_hs).trim(), so_id: r.so_id, ma_doi_tac: r.ma_doi_tac || 'TASCO', ma_chi_nhanh: r.ma_chi_nhanh || 'HO', early:"+stage+"r.ma_trang_thai||'')) }));");
replace("const HOSO_TT_VER = ':tt1';","const HOSO_TT_VER = ':tt1';\n  const HOSO_ACTIVE_READ='tpaxHosoActiveReadV2';");
replace("const todo = rows.filter((r) => done[String(r.so_hs).trim()] !== next[String(r.so_hs).trim()] + HOSO_TT_VER).slice(0, HOSO_DETAIL_BATCH);","const activeRead=(await chrome.storage.local.get(HOSO_ACTIVE_READ))[HOSO_ACTIVE_READ]||{};\n        const active=r=>"+stage+"r.ma_trang_thai||''));\n        const due=r=>active(r)&&Date.now()-(Number(activeRead[String(r.so_hs).trim()])||0)>=15*60000;\n        const changedTodo=rows.filter(r=>done[String(r.so_hs).trim()]!==next[String(r.so_hs).trim()]+HOSO_TT_VER);\n        const activeTodo=rows.filter(r=>due(r)&&!changedTodo.includes(r)).sort((a,b)=>(Number(activeRead[String(a.so_hs).trim()])||0)-(Number(activeRead[String(b.so_hs).trim()])||0));\n        const todo=changedTodo.concat(activeTodo).slice(0,HOSO_DETAIL_BATCH);");
replace("if (hasTt) done[so] = next[so] + HOSO_TT_VER; else done[so] = next[so];","if (hasTt) {done[so] = next[so] + HOSO_TT_VER; activeRead[so]=Date.now();} else done[so] = next[so];");
replace("await chrome.storage.local.set({ [HOSO_DETAIL]: done });","await chrome.storage.local.set({ [HOSO_DETAIL]: done, [HOSO_ACTIVE_READ]:Object.fromEntries(Object.entries(activeRead).filter(([so])=>Object.prototype.hasOwnProperty.call(next,so))) });");
// Test native detail read in isolation, no live source writes.
const a=s.indexOf('async function hosoDetailInTab(items)'),b=s.indexOf('  // Chạy TRONG tab TPAX (thế giới MAIN): CHỈ ĐỌC danh mục',a);
assert(a>=0&&b>a);
async function verify(){
 const rows=[{so_id:123,ma_doi_tac:'TASCO',doi_tuong:'XE',loai:'TT',hang_muc:'TEST',ten_hang_muc:'Hạng mục thử',muc_do_ten:'Móp',thay_the_sc:'S',bt:1},{so_id:123,doi_tuong:'XE',loai:'TL',hang_muc:'DOC'}];
 const run=async({early=true,lh=[],raw=rows,price=[],wrong=false}={})=>{let calls=[];const ctx={fetch:async (u,o)=>{calls.push(u);let data=u.includes('xemToanBo')?{ho_so:{so_hs:'TEST',so_id:123},lh_nv:lh}:u.includes('getcategories')?(wrong?[{...rows[0],so_id:999}]:raw):price;return{ok:true,text:async()=>JSON.stringify({state_info:{status:'OK'},data_info:data})}}};vm.runInNewContext(s.slice(a,b),ctx);const result=await ctx.hosoDetailInTab([{so_hs:'TEST',so_id:123,ma_doi_tac:'TASCO',early}]);return{result,calls}};
 let x=await run();assert.equal(x.result.tt.TEST.length,1);assert.equal(x.result.tt.TEST[0].ten,'Hạng mục thử');assert.equal(x.result.tt.TEST[0].thay_the_sc_ten,'Sửa chữa');
 x=await run({early:false});assert.equal(x.result.tt.TEST,undefined);assert.equal(x.calls.length,1);
 x=await run({wrong:true});assert.equal(x.result.tt.TEST,undefined);
 x=await run({lh:[{ma:'VCX_MAIN'}],price:[{hang_muc:'P',ten:'Giá duyệt',gia_duyet:123}]});assert.equal(x.calls.length,2);assert.equal(x.result.tt.TEST[0].gia_duyet,123);
 x=await run({raw:{unknown:true}});assert.equal(x.result.tt.TEST,undefined);
 x=await run({raw:[]});assert.equal(x.result.tt.TEST.length,0);
 console.log('6 mock scenarios passed; verified early-loss fallback, exact ID, no document rows, no overwriting on invalid result, compensation unchanged.');
 const backup=path.join(dir,'backup-loss-sync-'+new Date().toISOString().replace(/[:.]/g,'-'));fs.mkdirSync(backup);fs.copyFileSync(p,path.join(backup,'kho-gia-cloud.js'));fs.copyFileSync(mf,path.join(backup,'manifest.json'));
 try{new vm.Script(s);fs.writeFileSync(p,s,'utf8');fs.writeFileSync(mf,manifest.replace(/"version"\s*:\s*"1\.35\.104"/,'"version": "1.35.105"'),'utf8');assert.equal(JSON.parse(fs.readFileSync(mf,'utf8')).version,'1.35.105');console.log('Installed 1.35.105; no TPAX writes.');}catch(e){fs.copyFileSync(path.join(backup,'kho-gia-cloud.js'),p);fs.copyFileSync(path.join(backup,'manifest.json'),mf);throw e;}
}verify().catch(e=>{console.error(e.message);process.exitCode=1});
