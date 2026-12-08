'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {extraEvents,allPhotos,ocrStamp}=require('../server/case-web-push/windows/extra-events.cjs');
const {normalize}=require('../tasco-notice-preferences');
const {render}=require('../tasco-case-notice');
test('new categories are off until user turns them on',()=>{
 assert.deepEqual(normalize(null),{received:true,returned:true,photos:false,ocr:false});
 assert.deepEqual(normalize({received:false,ocr:true,photos:'true',injected:true}),{received:false,returned:true,photos:false,ocr:true});
});
test('extra events ignore initial and reconnected snapshots, unrelated notes and other owners',()=>{
 const e=extraEvents('pilot'),photo={hinhAnhGarage:['a']};
 assert.equal(allPhotos([]),false);
 assert.equal(allPhotos([photo,{}]),false);
 assert.equal(allPhotos([photo,{linkAnhGarage:'b'}]),true);
 assert.deepEqual(e.hints('put',{path:'/',data:{a:{nguoiTao:{uid:'pilot'},hangMucYeuCauAnh:[photo,{}]},b:{nguoiTao:{uid:'other'}}}}),[]);
 assert.deepEqual(e.hints('put',{path:'/b/thongTinGiayTo',data:{at:1}}),[]);
 assert.deepEqual(e.hints('put',{path:'/a/hangMucYeuCauAnh/0/ghiChuGarage',data:'abc'}),[]);
 assert.deepEqual(e.hints('put',{path:'/a/hangMucYeuCauAnh/1/hinhAnhGarage',data:['b']}),[{id:'a',notice:'photos'}]);
 assert.equal(e.observe('a','photos',true),true);
 assert.equal(e.observe('a','photos',true),false);
 assert.deepEqual(e.hints('put',{path:'/',data:{a:{nguoiTao:{uid:'pilot'},hangMucYeuCauAnh:[photo]}}}),[]);
 assert.equal(e.observe('a','photos',true),false);
});
test('OCR only alerts for complete fresh results once, and presents a clear category',()=>{
 const e=extraEvents('pilot'), now=Date.now();
 e.hints('put',{path:'/',data:{a:{nguoiTao:{uid:'pilot'},thongTinGiayTo:{at:now-2000,sig:'seen'}}}});
 assert.deepEqual(e.hints('patch',{path:'/a',data:{'thongTinGiayTo/sig':'next','thongTinGiayTo/at':now}}),[{id:'a',notice:'ocr'}]);
 assert.equal(e.observe('a','ocr',ocrStamp(now,''),now),false);
 assert.equal(e.observe('a','ocr',ocrStamp(now,'valid'),now),true);
 assert.equal(e.observe('a','ocr',ocrStamp(now,'valid'),now),false);
 assert.match(render({kind:'ocr',plate:'51K12345'}).title,/AI đã đọc giấy tờ/);
 assert.match(render({kind:'photos'}).title,/Đã đủ ảnh/);
});
test('admin entry is wired with role restriction, and installation name is consistent',()=>{
 const html=readFileSync(require.resolve('../mobile.html'),'utf8');
 const manifest=JSON.parse(readFileSync(require.resolve('../manifest.webmanifest'),'utf8'));
 const admin=readFileSync(require.resolve('../tasco-notice-admin.js'),'utf8');
 assert.match(html,/np-entry" data-admin-only hidden onclick="TascoNoticeAdmin.open\(\)"/);
 assert.match(html,/isAdmin:\(\)=>user\?\.role==='admin'/);
 assert.match(admin,/if\(!isAdmin\(\)\|\|modal\)return/);
 assert.match(html,/apple-mobile-web-app-title" content="Giám định từ xa"/);
 assert.deepEqual([manifest.id,manifest.start_url,manifest.name],['./mobile','./mobile','Giám định từ xa']);
});

test('boot bar uses splash color, but skips quick and Face ID boot',()=>{
 const vm=require('node:vm');
 const html=readFileSync(require.resolve('../mobile.html'),'utf8');
 const script=html.match(/<script id="tascoBootTheme">([\s\S]*?)<\/script>/)[1];
 const colors=[];
 let active=true;
 const w={document:{documentElement:{matches:selector=>active&&selector.includes(':not(.tasco-lock-boot)')&&selector.includes(':not(.tasco-quick-boot)')},
 getElementById:()=>({setAttribute:(_,v)=>colors.push(v)})}};
 w.window=w;
 vm.runInNewContext(script,w);
 assert.deepEqual(colors,['#1b4366']);
 active=false;
 assert.equal(w.tascoSetBootTheme(),false);
 assert.match(html,/if \(window\.tascoSetBootTheme\?\.\(\)\) return;/);
 assert.match(html,/window\.TascoLookupFlow\.afterNavigate\(window\.TascoAppShell\?\.page\)/);
});
