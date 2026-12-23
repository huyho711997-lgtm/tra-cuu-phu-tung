// Inject only into a signed-in TPAX tab by the existing catalog sync.
// Keep the same nine lists as the extension's Danh mục phụ tùng (hm-page.js).
function readItemCatalogInTab() {
  const lists=['hang_muc_chinh','hang_muc_phu','hang_muc_chinh_phu','hang_muc_xe',
    'hang_muc_chinh_xe_may','hang_muc_phu_xe_may','hang_muc_chinh_phu_xe_may','hang_muc_xe_may','hang_muc_tnds_ts'];
  if(typeof objDanhMuc==='undefined'||!objDanhMuc)return null;
  const items=[],seen=new Set(),counts={};
  for(const list of lists){
    const rows=objDanhMuc[list];if(!Array.isArray(rows))continue;
    counts[list]=0;
    for(const x of rows){
      if(!x||!x.ma||!x.ten||x.loai==='TOAN_CANH')continue;
      const ma=String(x.ma).trim(),ten=String(x.ten).trim(),loai=String(x.loai||'');
      if(!ma||!ten||ma.length>120||ten.length>200)continue;
      counts[list]++;
      // Same code may represent a separate vehicle category or alternate name.
      const scope=list.includes('xe_may')?'motorcycle':list==='hang_muc_tnds_ts'?'property':'car';
      const key=JSON.stringify([scope,ma,ten]);
      if(seen.has(key))continue;
      seen.add(key);
      items.push({ma,ten,loai,list,scope,group:String(x.ten_hang_muc_nhom||x.nhom_hang_muc||x.nhom||'').slice(0,160)});
    }
  }
  if(!counts.hang_muc_chinh&&!counts.hang_muc_xe)return null;
  if(items.filter(x=>x.scope==='car').length<100)return null;
  return {items,counts};
}
async function syncItemCatalog(tabs,auth,force=false) {
  const key='tpax_item_catalog_v1';
  const prev=(await chrome.storage.local.get(key))[key]||{};
  if(!force&&Date.now()-(prev.at||0)<12*3600000)return;
  let best=null;
  for(const tab of tabs.slice(0,3)){
    try{
      const o=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:readItemCatalogInTab});
      const cat=o?.[0]?.result;
      if(cat?.items?.length&&(!best||cat.items.length>best.items.length))best=cat;
    }catch(_){}
  }
  if(!best)return;
  // Never replace a previously successful full list with a partially loaded page.
  if(prev.count&&best.items.length<prev.count*.8)return;
  await request('/rest/v1/tpax_catalog?on_conflict=k',{method:'POST',headers:{...auth,Prefer:'resolution=merge-duplicates,return=minimal'},
    body:JSON.stringify([{k:'hang_muc_ton_that',v:best.items,updated_at:new Date().toISOString()}])});
  await chrome.storage.local.set({[key]:{at:Date.now(),count:best.items.length}});
  return best.items.length;
}
