'use strict';
const {safeKey}=require('./core.cjs');
const asList=v=>Array.isArray(v)?v.filter(Boolean):v&&typeof v==='object'?Object.values(v).filter(Boolean):[];
function hasImage(it){
  const p=it?.hinhAnhGarage??it?.linkAnhGarage;
  return typeof p==='string'?!!p.trim():asList(p).some(x=>typeof x==='string'?!!x.trim():!!x);
}
function allPhotos(items){const a=asList(items);return a.length>0&&a.every(hasImage);}
const ocrStamp=(at,sig)=>Number.isFinite(at)&&at>0&&typeof sig==='string'&&sig.trim()?at:0;
const knownFields={hangMucYeuCauAnh:'photos',thongTinGiayTo:'ocr'};
function extraEvents(uid){
  const states=new Map();
  function remember(id,row){
    if(row?.nguoiTao?.uid!==uid){states.delete(id);return;}
    states.set(id,{photos:allPhotos(row.hangMucYeuCauAnh),ocr:ocrStamp(row.thongTinGiayTo?.at,row.thongTinGiayTo?.sig)});
    if(states.size>256)states.delete(states.keys().next().value);
  }
  const key=(id,field)=>states.has(id)&&Object.hasOwn(knownFields,field)?[{id,notice:knownFields[field]}]:[];
  function hints(event,data){
    if(!['put','patch'].includes(event)||typeof data?.path!=='string')return [];
    const bits=data.path.split('/').filter(Boolean);
    if(!bits.length&&event==='put'){
      states.clear();
      for(const [id,row] of Object.entries(data.data||{}))if(safeKey(id))remember(id,row);
      return [];
    }
    if(!bits.length&&event==='patch')return Object.entries(data.data||{}).flatMap(([p,v])=>hints('put',{path:'/'+p,data:v}));
    const [id,field]=bits;
    if(!safeKey(id))return [];
    if(field==='nguoiTao'){states.delete(id);return [];}
    if(field){
      if(field==='hangMucYeuCauAnh'&&bits.length>3&&!['hinhAnhGarage','linkAnhGarage'].includes(bits[3]))return [];
      if(field==='thongTinGiayTo'&&bits.length>2&&!['at','sig'].includes(bits[2]))return [];
      return key(id,field);
    }
    if(event==='put'){
      if(!states.has(id)||data.data?.nguoiTao?.uid!==uid){remember(id,data.data);return [];}
      return [{id,notice:'photos'},{id,notice:'ocr'}];
    }
    if(!data.data||Object.keys(data.data).some(k=>k==='nguoiTao'||k.startsWith('nguoiTao/'))){states.delete(id);return [];}
    return [...new Set(Object.keys(data.data).map(x=>x.split('/')[0]))].flatMap(k=>key(id,k));
  }
  function observe(id,notice,next,now=Date.now()){
    const v=states.get(id);if(!v)return false;
    if(notice==='photos'){const previous=v.photos;v.photos=next===true;return !previous&&v.photos;}
    if(notice==='ocr'){
      const old=v.ocr;v.ocr=Math.max(old,Number(next)||0);
      return next>old&&next>=now-5*60000&&next<=now+60000;
    }
    return false;
  }
  return {hints,observe};
}
module.exports={allPhotos,ocrStamp,extraEvents};
