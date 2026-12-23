'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('tasco-tpax-claims.js','utf8'),css=fs.readFileSync('tasco-tpax-claims.css','utf8');
function context(extra={}){const c={plain:t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase(),...extra};vm.runInNewContext(src.slice(src.indexOf('  let ttNameCatalog='),src.indexOf('  function ttEdit(ix)')),c);return c;}
test('picker filters to valid car catalog codes, rejects ambiguous code, supports accentless search',()=>{
 const c=context(),list=c.ttRenameOptions([{ma:'A',ten:'Ốp cản trước',scope:'car',loai:'PHU'},{ma:'B',ten:'Cửa sau',scope:'car',loai:'CHINH'},{ma:'C',ten:'Giấy tờ',scope:'car',loai:'TAI_LIEU'},{ma:'D',ten:'Xe máy',scope:'motorcycle',loai:'CHINH'},{ma:'X',ten:'Tên 1',scope:'car',loai:'CHINH'},{ma:'X',ten:'Tên 2',scope:'car',loai:'PHU'}]);
 assert.equal(list.length,2);assert.equal(c.ttRenameSearch(list,'op can')[0].ma,'A');assert.equal(c.ttRenameSearch(list,'cua sau')[0].ma,'B');
});
test('name edit limited to before PASC, exact identified vehicle item',()=>{
 const c=context(),rec={detail:{ho_so:{ma_trang_thai:'TPAX/TTHS/04',so_id:123}}},h={bt:1,hang_muc:'OLD',so_id_doi_tuong:'10',loai:'TT',lh_nv:'VCX_MAIN'};
 assert.ok(c.ttRenameEligible(rec,h));assert.ok(!c.ttRenameEligible(rec,{...h,lh_nv:'TNDS_BB_TS'}));
 assert.ok(!c.ttRenameEligible(rec,{...h,bt:undefined}));assert.ok(!c.ttRenameEligible({detail:{ho_so:{ma_trang_thai:'LOCK',so_id:123}}},h));
});
test('read-only dry job and real save use isolated rename payload, require relay v106',async()=>{
 const jobs=[],versions=[];const c=context({tpRefreshRelay:async n=>versions.push(n),client:{from:k=>({insert:v=>{jobs.push(v);return {select:()=>({single:async()=>({data:{id:'J'}})})};}})},phWait:async()=>({ok:true,msg:'OK'})});
 await c.ttRenameJob('CASE',{dry:true,from:'A',to:'B'});await c.ttRenameJob('CASE',{dry:false,from:'A',to:'B'});
 assert.equal(versions.join(','),'106,106');assert.equal(jobs[0].changes.rename.dry,true);assert.equal(jobs[1].changes.rename.dry,false);assert.equal(jobs[0].kind,'tt_edit');
 assert.match(src,/nameChecked=true/);assert.match(src,/\(!picked\|\|nameChecked\)/);assert.match(src,/renamePayload\(true,diff\(\)\)/);assert.match(src,/renamePayload\(false,patch\)/);
 assert.match(src,/x\.ma_file,x\.loai,x\.so_id_doi_tuong/);
 assert.match(css,/\.tp-rename-picker\.is-keyboard/);
});
