/* Shared routing contract. A reference identifies a result in the signed-in user's
 * own case list, never grants access, and contains no raw ID, plate, or link. */
(function(root){
  'use strict';
  const SCHEME='vn.tascodlk.notice://remote';
  const ref=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value)?value:'';
  const key=(uid,id)=>JSON.stringify(['tasco-notice-v1',uid,id]);
  const url=value=>SCHEME+(ref(value)?'?ref='+value:'');
  function parse(value){
    if(typeof value!=='string')return null;
    if(value===SCHEME)return {ref:''};
    const prefix=SCHEME+'?ref=';
    if(!value.startsWith(prefix))return null;
    const reference=ref(value.slice(prefix.length));
    return reference?{ref:reference}:null;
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
