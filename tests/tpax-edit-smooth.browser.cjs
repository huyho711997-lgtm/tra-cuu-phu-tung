/* Local browser regression. Run with Playwright installed:
 * CHROMIUM_PATH=/usr/bin/chromium node tests/tpax-edit-smooth.browser.cjs
 * Synthetic data only; never contacts TPAX/Supabase. */
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.route('**/*',r=>r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const mobile=fs.readFileSync('mobile.html','utf8'),modalCSS=mobile.slice(mobile.indexOf('.dr-sheet-bg{'),mobile.indexOf('@media(prefers-reduced-motion:reduce){.dr-sheet,.dr-sheet-bg')+90);
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:system-ui}'+modalCSS+'</style><main class="tp-detail"><div class="rb-body"><div data-tt></div></div></main>');
  await page.addStyleTag({content:fs.readFileSync('tasco-tpax-claims.css','utf8')});
  const src=fs.readFileSync('tasco-tpax-claims.js','utf8').replace('})(window);',`
    root.__smoothTest={
      init(){
        openSo='SYNTHETIC';lastRec={detail:{ho_so:{so_id:1,ma_trang_thai:'TPAX/TTHS/04'}},ton_that:Array.from({length:10},(_,i)=>({bt:i+1,inspection_bt:i+100,hang_muc:'T'+i,ten:'Hạng mục '+i,loai:'TT',ten_doi_tuong:'Xe ô tô: TEST',so_id_doi_tuong:'1',lh_nv:'VCX_MAIN',muc_do:'TPAX/MĐTT/04',muc_do_ten:'Xước',thay_the_sc:'S',thay_the_sc_ten:'Sửa chữa',chinh_hang:'C',chinh_hang_ten:'Chính hãng',thu_hoi:'K',thu_hoi_ten:'Không thu hồi'}))};
        recBySo[openSo]=lastRec;ttCat.list=TT_MD;ttCat.at=Date.now();
        ttNameCatalog=[{ma:'NEW',ten:'Ốp cản sau trái'},...Array.from({length:10000},(_,i)=>({ma:'CAT'+i,ten:'Chi tiết phụ tùng '+i}))];ttNameAt=Date.now();
        ph={so:openSo,list:Array.from({length:54},(_,i)=>({bt:i+1,loai:'TT',ma_file:'T'+(i%10),nhom_anh:'Hạng mục '+(i%10),so_id_dt:'1',thumb:'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'})),busy:'',msg:'',seq:0};
        tpRefreshRelay=()=>new Promise(()=>{}); // no job is submitted
        ttRender(dEl().querySelector('[data-tt]'),lastRec);phAttach(true);
        window.__photoNodes=[...document.querySelectorAll('[data-hmph] img')];window.__rows=[...document.querySelectorAll('.tp-tt-r')];
      },edit:ttEdit,paintPhotos:phPaint,photoDeferred:()=>ttDeferredPhoto,search:ttRenameSearch,catalog:()=>ttNameCatalog
    };
  })(window);`);
  await page.addScriptTag({content:src});
  await page.evaluate(()=>__smoothTest.init());
  await page.evaluate(()=>__smoothTest.edit(0));
  const initial=await page.evaluate(()=>{window.__form=document.querySelector('.tp-tte-sheet>.dr-sheet');window.__input=document.querySelector('[data-tq]');return !!__form;});assert(initial);
  for(let k=0;k<10;k++){
    await page.locator('[data-tk="thay_the_sc"][data-tv="T"]').click();
    await page.locator('[data-tk="thay_the_sc"][data-tv="S"]').click();
  }
  assert(await page.evaluate(()=>__form===document.querySelector('.tp-tte-sheet>.dr-sheet')&&__input===document.querySelector('[data-tq]')));
  await page.locator('[data-tq]').click();await page.locator('[data-tq]').fill('mop');
  assert(await page.evaluate(()=>document.activeElement===__input));
  await page.locator('[data-tmd]').filter({hasText:'Móp'}).click();
  assert.equal(await page.locator('[data-tq]').inputValue(),'Móp');
  await page.evaluate(()=>__smoothTest.paintPhotos());assert(await page.evaluate(()=>__smoothTest.photoDeferred()));
  // Clear deferred flag by closing and reopening; check all thumbnails survive refresh.
  await page.locator('.tp-tte-sheet [data-x]').click();await page.waitForTimeout(50);
  await page.evaluate(()=>__smoothTest.edit(0));
  await page.locator('[data-tname]').click();await page.locator('[data-rn-q]').fill('op can sau trai');
  await page.locator('[data-rn-pick]').filter({hasText:'Ốp cản sau trái'}).click();
  assert.equal(await page.locator('[data-tname] b').textContent(),'Ốp cản sau trái');
  await page.locator('[data-tsave]').click();
  assert.equal(await page.locator('.tp-tt-r').first().locator('.tp-tt-m>b').textContent(),'Ốp cản sau trái');
  assert.equal(await page.locator('[data-hmph] img').count(),54);
  assert(await page.evaluate(()=>__photoNodes.every((x,i)=>x===document.querySelectorAll('[data-hmph] img')[i])&&__rows.every((x,i)=>x===document.querySelectorAll('.tp-tt-r')[i])));
  assert.equal(errors.length,0,errors.join('\n'));
  const perf=await page.evaluate(()=>{const c=__smoothTest.catalog(),t=performance.now();for(let k=0;k<30;k++)__smoothTest.search(c,'chi tiet '+k);return Math.round(performance.now()-t);});
  console.log('PASS: 20 option taps retain sheet/input, search/selection, background photo deferral, optimistic rename retains 54 original photo nodes; 30 catalog queries: '+perf+'ms.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
