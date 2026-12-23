'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const code=fs.readFileSync('tools/tpax-remote-preflight/guard.js','utf8');
const so='TPAX/XCG-01/2026/0099999',item={so_hs:so,so_id:123,ma_doi_tac_ql:'TASCO'};
const round=(lan_gd,hinh_thuc,gara='')=>({lan_gd,hinh_thuc,gara,so_id:123});
const person=(lan_gd,tham_gia_gd='GDCT')=>({lan_gd,tham_gia_gd,dai_dien:'DRIVER',ten:'Mẫu kiểm thử'});
const make=()=>({ho_so:{so_hs:so,so_id:123,ma_doi_tac:'TASCO',ma_trang_thai:'TPAX/TTHS/04'},lan_gd:[round(10,'GDHT'),round(20,'GDCT','G-1')],nguoi_dd:[person(10,'GDHT')]});
const roles=[{ma_doi_tac:'TASCO',nv:'XE',nhom:'MOI_QUAN_HE',ma:'DRIVER',ten:'Lái xe'},{ma_doi_tac:'TASCO',nv:'XE',nhom:'MOI_QUAN_HE',ma:'OWNER',ten:'Chủ xe'}];
function fixture(d){
 const calls=[];const ctx={fetch:async(path,o)=>{const b=JSON.parse(o.body);calls.push({path,b});let data;if(path.endsWith('/getdetail'))data=d;else if(path.endsWith('/GetAll'))data=roles;else if(path.endsWith('/savepersoninvolve')){d.nguoi_dd.push(person(Number(b.lan_gd)));data={};}else throw Error('Unexpected path '+path);return {ok:true,json:async()=>({state_info:{status:'OK'},data_info:data})}},console};
 vm.runInNewContext(code,ctx);return {ctx,calls};
}
test('old on-site participant cannot satisfy detailed-round requirement',async()=>{
 const d=make(),{ctx}=fixture(d);let x=await ctx.remotePrereqInTab(item,'check');
 assert.equal(x.status,true);assert.equal(x.person,false);assert.equal(x.garage,true);assert.equal(x.round,'20');assert.equal(ctx.remotePrereqOK(x),false);
 d.nguoi_dd.push(person(20));x=await ctx.remotePrereqInTab(item,'guard');assert.equal(ctx.remotePrereqOK(x),true);
});
test('wrong status, no detailed round, no garage each block',async()=>{
 for(const change of [d=>d.ho_so.ma_trang_thai='TPAX/TTHS/05',d=>d.lan_gd.push(round(30,'GDHT')),d=>d.lan_gd[1].gara='']){
   const d=make();d.nguoi_dd.push(person(20));change(d);const {ctx}=fixture(d);assert.equal(ctx.remotePrereqOK(await ctx.remotePrereqInTab(item,'guard')),false);
 }
});
test('native fallback for selected garage; mismatched round or incomplete participant blocked',async()=>{
 const d=make();d.lan_gd[1].gara='';d.ho_so.gara='G-2';d.nguoi_dd.push(person(20,'GDHT'));const{ctx}=fixture(d);
 const x=await ctx.remotePrereqInTab(item,'check');assert.equal(x.garage,true);assert.equal(x.person,false);
});
test('explicit save adds only to current detailed round and verifies; no repeat',async()=>{
 const d=make(),{ctx,calls}=fixture(d);const input={round:'20',role:'DRIVER',name:'Mẫu kiểm thử'};
 const x=await ctx.remotePrereqInTab(item,'savePerson',input);assert.equal(x.person,true);const writes=calls.filter(x=>x.path.endsWith('/savepersoninvolve'));assert.equal(writes.length,1);assert.equal(writes[0].b.lan_gd,'20');assert.equal(writes[0].b.bt,'');assert.equal(writes[0].b.tham_gia_gd,'GDCT');
 await assert.rejects(ctx.remotePrereqInTab(item,'savePerson',input));assert.equal(calls.filter(x=>x.path.endsWith('/savepersoninvolve')).length,1);
});
test('wrong identity/current round or unknown role never writes',async()=>{
 for(const [d,input] of [[make(),{round:'10',role:'DRIVER',name:'Mẫu'}],[make(),{round:'20',role:'FAKE',name:'Mẫu'}],[{...make(),ho_so:{...make().ho_so,so_id:999}},{round:'20',role:'DRIVER',name:'Mẫu'}]]){
  const {ctx,calls}=fixture(d);await assert.rejects(ctx.remotePrereqInTab(item,'savePerson',input));assert.equal(calls.filter(x=>x.path.endsWith('/savepersoninvolve')).length,0);
 }
});
test('worker guard checks real remote writes, does not affect the usual nonremote operations',async()=>{
 const d=make(),{ctx}=fixture(d);ctx.runRemotePrereq=async()=>ctx.remotePrereqInTab(item,'guard');
 const job={kind:'tt_photo',changes:{src:'remote:r'}};
 await assert.rejects(ctx.enforceRemotePrereq(job,[],null,null));
 await ctx.enforceRemotePrereq({kind:'tt_photo',changes:{}},[],null,null);
 d.nguoi_dd.push(person(20));await ctx.enforceRemotePrereq(job,[],null,null);
});
test('app preflight is required before prepare and again before queue, and uses dedicated missing-data form',()=>{
 const s=fs.readFileSync('tasco-tpax-claims.js','utf8'),a=s.indexOf("m.msg='Đang kiểm tra điều kiện phân công"),b=s.indexOf("m.msg='Đang kiểm tra giấy tờ đã có",a);assert.ok(a>0&&b>a);
 assert.match(s,/!rpPrereqOK\(m\.prereq\)/);assert.match(s,/if\(!await rpCheckPrereq\(m\)\)\{rpRun.delete/);
 assert.match(s,/data-rp-pr-save/);assert.match(s,/data-rp-pr-check/);assert.match(s,/Lưu đại diện trên TPAX/);
});
