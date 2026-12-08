'use strict';
const {createHash,timingSafeEqual,ECDH}=require('node:crypto');
const sha=s=>createHash('sha256').update(s).digest('hex');
const ID=/^[a-f0-9]{32}$/, GUARD=/^[a-f0-9]{64}$/;
const bytes=(value,n)=> typeof value==='string' && /^[A-Za-z0-9_-]+$/.test(value) &&
  Buffer.from(value,'base64url').length===n && Buffer.from(value,'base64url').toString('base64url')===value;
const point=s=>{
  if(!bytes(s,65))return false;
  const b=Buffer.from(s,'base64url');
  if(b[0]!==4)return false;
  try{ECDH.convertKey(b,'prime256v1');return true;}catch(_){return false;}
};
function subscription(value){
  const {endpoint,keys}=value||{};
  if(typeof endpoint!=='string'||endpoint.length>1024||!point(keys?.p256dh)||!bytes(keys?.auth,16))return null;
  let u;
  try{u=new URL(endpoint);}catch(_){return null;}
  // Only known Apple Push Service HTTPS endpoints; no user-controlled redirects or custom endpoints.
  if(u.href!==endpoint||u.protocol!=='https:'||u.port||u.username||u.password||u.hash||u.search||
     !/^(?:[a-z0-9-]+\.)+push\.apple\.com$/.test(u.hostname)||!/^\/[A-Za-z0-9_./%=-]+$/.test(u.pathname))return null;
  return {endpoint:u.href,keys:{p256dh:keys.p256dh,auth:keys.auth}};
}
function parse(value){
  const {action,id,revokeKey}=value||{};
  if(!['register','remove'].includes(action)||typeof id!=='string'||!ID.test(id)||typeof revokeKey!=='string'||!GUARD.test(revokeKey))return null;
  const guard=sha(revokeKey);
  if(action==='remove')return {action,id,guard};
  const sub=subscription(value.subscription);
  return sub?{action,id,guard,sub}:null;
}
const match=(a,b)=>typeof a==='string'&&typeof b==='string'&&GUARD.test(a)&&GUARD.test(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
function kind(before,after){
  if(before==='Chờ điền'&&after==='Đã điền')return 'received';
  if(before==='Đã điền'&&after==='Chờ điền')return 'returned';
  return '';
}
const fresh=(d,uid,now)=> d?.uid===uid && Number.isFinite(d.updatedAt)&&d.updatedAt<=now&&d.updatedAt>=now-90*86400000&&!!subscription(d.sub);
function eventKey(id,time,now){
  const at=Date.parse(time);
  return typeof id==='string'&&id.length>0&&at>=now-900000&&at<=now+60000?sha(id):'';
}
module.exports={subscription,point,bytes,parse,match,kind,fresh,eventKey};
