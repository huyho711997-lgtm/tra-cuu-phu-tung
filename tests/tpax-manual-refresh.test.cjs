'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const worker=fs.readFileSync('tools/tpax-manual-refresh/relay.js','utf8');
const app=fs.readFileSync('tasco-tpax-claims.js','utf8');
const so='TPAX/XCG-01/2026/9999999',marker='TPAX/SYNC/ZONE';
function fixture({bad=false,missing=false,partial=false,wrongDetail=false,prior=null}={}){
 const calls=[],patches=[],row={so_hs:so,so_id:123,doi_tuong:'TEST123',ma_doi_tac:'TASCO',ma_chi_nhanh:'HO'};
 const ctx={Date,Math,Number,Promise,setTimeout,hosoRunning:false,HOSO_STATE:'state',hosoYmd:()=>20261223,hosoConfig:async()=>({scope:'ZONE',days:365}),hosoFetchInTab(){},hosoDetailInTab(){},hosoRow:r=>({so_hs:r.so_hs,so_id:r.so_id,bien_xe:r.doi_tuong}),hosoHash:()=> 'hash',freshAuth:async a=>a,
 chrome:{storage:{local:{get:async()=>({state:prior||{}})}},scripting:{executeScript:async o=>{
  calls.push({read:o.func.name,args:o.args});
  if(o.func===ctx.hosoFetchInTab)return [{result:{rows:bad?[{...row,so_id:999}]:missing?[]:[row],total:missing?0:1}}];
  return [{result:{out:{[so]:{ho_so:{so_hs:wrongDetail?'WRONG':so,so_id:123},lh_nv:[{ma:'VCX'}]}},tt:partial?{}:{[so]:[]}}}];
 }}},
 request:async(url,o)=>{if(o.method==='PATCH'){patches.push(JSON.parse(o.body));return [{so_hs:so,so_id:123}];}return [{so_hs:so,so_id:123,bien_xe:'TEST123'}]},
 hosoSync:async reason=>{calls.push({sync:reason});return{ok:true,total:167}}};
 vm.runInNewContext(worker,ctx);return{ctx,calls,patches};
}
test('zone manual refresh reuses configured full list sync (not all detail force)',async()=>{
 const {ctx,calls}=fixture();
 const r=await ctx.runManualTpaxSync({so_hs:marker,changes:{tpax_sync_now:'zone'},created_at:'2026-12-23T03:00:00Z'},[{id:1}],{});
 assert.equal(r.total,167);assert.deepEqual(calls,[{sync:'manual'}]);await assert.rejects(ctx.runManualTpaxSync({so_hs:so,changes:{tpax_sync_now:'zone'}},[],{}));
});
test('case sync refreshes exact row and full detail, no whole-zone cleanup',async()=>{
 const {ctx,calls,patches}=fixture();
 const r=await ctx.runManualTpaxSync({so_hs:so,changes:{tpax_sync_now:'case'}},[{id:1}],{});
 assert.equal(r.scope,'case');assert.equal(r.partial,false);assert.equal(calls[0].args[3],so);assert.equal(patches.length,1);
 assert.equal(patches[0].so_id,123);assert.ok(patches[0].detail_at);assert.equal(patches[0].ton_that.length,0);assert.equal(ctx.hosoRunning,false);
});
test('case with changed ID, missing row, or different detail does not patch',async()=>{
 for(const arg of [{bad:true},{missing:true},{wrongDetail:true}]){
  const {ctx,patches}=fixture(arg);await assert.rejects(ctx.runManualTpaxSync({so_hs:so,changes:{tpax_sync_now:'case'}},[{id:1}],{}));assert.equal(patches.length,0);assert.equal(ctx.hosoRunning,false);
 }
});
test('partial copy updates verified details but preserves previous loss table',async()=>{
 const {ctx,patches}=fixture({partial:true});
 const r=await ctx.runManualTpaxSync({so_hs:so,changes:{tpax_sync_now:'case'}},[{id:1}],{});
 assert.equal(r.partial,true);assert.equal('ton_that' in patches[0],false);
});
test('already completed scheduled list synchronization is accepted only after request timestamp',async()=>{
 const {ctx,calls}=fixture({prior:{lastOk:'2026-12-23T04:00:00Z',total:170,error:''}});
 const x=await ctx.runManualTpaxSync({so_hs:marker,changes:{tpax_sync_now:'zone'},created_at:'2026-12-23T03:59:00Z'},[],{});
 assert.equal(x.total,170);assert.equal(calls.length,0);
});
test('two separate controls in both list and detail and app reload never enqueues sync',async()=>{
 const block=app.slice(app.indexOf('  const REFRESH_ZONE='),app.indexOf('  /* Menu công cụ thu gọn'));
 const calls=[],ctx={svg:x=>'<svg/>',ov:{hidden:false,querySelectorAll:()=>[]},dEl:()=>null,openSo:'',load:async()=>{calls.push('load');return true},tpToast:m=>calls.push(m),anMsg:e=>e.message,edBusy:false,edSec:-1,err:''};
 vm.runInNewContext(block,ctx);
 ctx.tpRequestSourceSync=async(scope)=>{calls.push('source:'+scope);return {total:167}};
 await ctx.tpRefreshAction('reload','zone');assert.equal(calls[0],'load');assert.equal(calls.some(x=>String(x).startsWith('source:')),false);
 await ctx.tpRefreshAction('sync','zone');assert.ok(calls.includes('source:zone'));assert.match(ctx.tpRefreshListHtml(),/data-tp-refresh="reload"[\s\S]*data-tp-refresh="sync"/);
 assert.match(app,/data-tp-refresh="reload" data-tp-refresh-scope="case"/);
 assert.match(app,/data-tp-refresh="sync" data-tp-refresh-scope="case"/);
 assert.match(app,/loadExtra\(so,true\)/);assert.match(app,/scope==='case'\?openSo/);
 assert.match(app,/out\.v!==1\|\|out\.scope!==scope/);
});
test('compact toolbar keeps timestamp and two labeled actions in one row, with live progress',()=>{
 const block=app.slice(app.indexOf('  const REFRESH_ZONE='),app.indexOf('  /* Menu công cụ thu gọn'));
 const progress={textContent:''},classes=new Set(),live={classList:{toggle:(x,on)=>on?classes.add(x):classes.delete(x)},querySelector:()=>progress};
 const attrs={},buttons=['reload','sync'].map(mode=>({dataset:{tpRefresh:mode},classList:{toggle(){}},setAttribute:(k,v)=>attrs[mode+'-'+k]=v,querySelector:()=>({})}));
 const ctx={ov:{querySelector:()=>live,querySelectorAll:()=>buttons},dEl:()=>null};vm.runInNewContext(block,ctx);
 const html=ctx.tpRefreshListHtml();
 assert.match(html,/class="tp-refresh-bar"[\s\S]*data-tp-live role="status"[\s\S]*class="tp-refresh-actions"/);
 assert.match(html,/aria-label="Tải lại dữ liệu"[\s\S]*>Tải lại<\/span>/);
 assert.match(html,/aria-label="Đồng bộ ngay"[\s\S]*>Đồng bộ<\/span>/);
 vm.runInNewContext("refreshOps.set(REFRESH_ZONE,'sync');tpRefreshControls()",ctx);
 assert.equal(progress.textContent,'Đang đồng bộ…');assert.ok(classes.has('is-refreshing'));
 assert.ok(buttons.every(b=>b.disabled));assert.equal(attrs['sync-aria-label'],'Đang đồng bộ…');
 vm.runInNewContext("refreshOps.clear();tpRefreshControls()",ctx);
 assert.equal(progress.textContent,'');assert.ok(!classes.has('is-refreshing'));assert.ok(buttons.every(b=>!b.disabled));
 const css=fs.readFileSync('tasco-tpax-claims.css','utf8');
 assert.match(css,/\.tp-refresh-bar\{display:flex;align-items:center/);
 assert.match(css,/\.tp-refresh-actions\{display:flex;align-items:center/);
 assert.match(css,/max-width:360px/);
});
test('sync shows shared navy loader, locks the list and restores scroll on success or failure',async()=>{
 const block=app.slice(app.indexOf('  const REFRESH_ZONE='),app.indexOf('  /* Menu công cụ thu gọn'));
 for(const fail of [false,true]){
  const classes=new Set(),listeners={},msgs=[];let shown=false,released=0,focus=0,finish;
  const mask={setAttribute(){},addEventListener(k,f,o){listeners[k]={f,o}},focus(){},remove(){shown=false}};
  const host={inert:false,scrollTop:284,hidden:false,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},querySelectorAll:()=>[]};
  const ctx={ov:host,dEl:()=>null,openSo:'',TI:{ho_so:'<svg/>'},document:{activeElement:{isConnected:true,focus(){focus++}},createElement:()=>mask,body:{appendChild(){shown=true}}},tpScrollLock:()=>()=>released++,load:async()=>true,tpToast:x=>msgs.push(x),anMsg:e=>e.message};
  vm.runInNewContext(block,ctx);
  ctx.tpRequestSourceSync=()=>new Promise((res,rej)=>{finish=()=>fail?rej(Error('Không đồng bộ được')):res({total:15})});
  const pending=ctx.tpRefreshAction('sync','zone');assert.ok(shown&&host.inert&&classes.has('tp-refresh-locked'));
  assert.match(mask.innerHTML,/class="tp-load-card"[\s\S]*class="tp-load-orbit"[\s\S]*Đang đồng bộ hồ sơ/);
  let blocked=0;for(const key of ['wheel','touchmove']){assert.equal(listeners[key].o.passive,false);listeners[key].f({preventDefault:()=>blocked++});}assert.equal(blocked,2);
  host.scrollTop=0;await ctx.tpRefreshAction('sync','zone');finish();await pending;
  assert.equal(shown,false);assert.equal(host.inert,false);assert.equal(host.scrollTop,284);assert.equal(released,1);assert.equal(focus,1);assert.equal(classes.has('tp-refresh-locked'),false);
  assert.match(msgs[0],fail?/Không đồng bộ được/:/Đã đồng bộ 15/);
 }
});
test('case sync shares the existing detail loader and list overlay covers full viewport',()=>{
 const block=app.slice(app.indexOf('  const REFRESH_ZONE='),app.indexOf('  /* Menu công cụ thu gọn'));
 let args,stopped=false;const ctx={tpLoadBegin:(...a)=>{args=a;return()=>stopped=true}};
 vm.runInNewContext(block,ctx);ctx.tpRefreshOverlayBegin('case','CASE')();assert.deepEqual(args,['CASE','Đang đồng bộ hồ sơ']);assert.ok(stopped);
 const css=fs.readFileSync('tasco-tpax-claims.css','utf8');
 assert.match(css,/\.tp-refresh-mask\{position:fixed;inset:0;[^}]*backdrop-filter:blur\(7px\)/);
 assert.match(css,/\.tp-ov\.tp-refresh-locked\{overflow:hidden;touch-action:none/);
});
