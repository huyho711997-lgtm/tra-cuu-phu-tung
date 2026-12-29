/* Shared routing contract. A reference identifies a result in the signed-in user's
 * own case list, never grants access, and contains no raw ID, plate, or link. */
(function(root){
  'use strict';
  const BASE='vn.tascodlk.notice://';
  /* b422: thêm đường "pasc" (hồ sơ chờ duyệt LV2). App iOS đăng ký cả scheme, nên thêm đường không cần cài lại IPA. */
  const ROUTES=['remote','pasc'];
  const ref=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value)?value:'';
  const key=(uid,id)=>JSON.stringify(['tasco-notice-v1',uid,id]);
  const url=(value,route)=>BASE+(ROUTES.includes(route)?route:'remote')+(ref(value)?'?ref='+value:'');
  function parse(value){
    if(typeof value!=='string'||!value.startsWith(BASE))return null;
    for(const route of ROUTES){
      const scheme=BASE+route,prefix=scheme+'?ref=';
      // "remote" trần mở danh sách; "pasc" luôn phải có mã hồ sơ.
      if(value===scheme)return route==='remote'?{ref:''}:null;
      if(!value.startsWith(prefix))continue;
      const reference=ref(value.slice(prefix.length));
      if(!reference)return null;
      return route==='remote'?{ref:reference}:{ref:reference,route};
    }
    return null;
  }
  async function reference(uid,id,crypto=root.crypto){
    if(typeof uid!=='string'||!uid||typeof id!=='string'||!id)return '';
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key(uid,id)));
    return Array.from(new Uint8Array(digest).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function find(rows,uid,value){
    if(!ref(value)||!uid)return null;
    const own=rows.filter(row=>row?.nguoiTao?.uid===uid&&typeof row.idCa==='string');
    const hashes=await Promise.all(own.map(row=>reference(uid,row.idCa)));
    return own[hashes.indexOf(value)]||null;
  }
  const api={key,ref,url,parse,reference,find};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TascoNoticeHandoff=api;
})(typeof self==='object'?self:globalThis);
