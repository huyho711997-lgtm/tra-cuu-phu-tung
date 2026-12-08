(function(root){
  'use strict';
  const defaults=Object.freeze({received:true,returned:true,photos:false,ocr:false});
  function normalize(value){
    const given=value&&typeof value==='object'?value:{};
    return Object.fromEntries(Object.entries(defaults).map(([k,d])=>[k,typeof given[k]==='boolean'?given[k]:d]));
  }
  const api={defaults,normalize};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TascoNoticePreferences=api;
})(typeof self==='object'?self:globalThis);
