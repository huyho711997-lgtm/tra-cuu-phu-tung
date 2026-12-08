'use strict';

const http2=require('node:http2');
const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getDatabase}=require('firebase-admin/database');
const {onRequest}=require('firebase-functions/v2/https');
const {onValueUpdated}=require('firebase-functions/v2/database');
const {defineSecret}=require('firebase-functions/params');
const {logger}=require('firebase-functions');
const core=require('./core');

const PROJECT='doi-chieu-gara', REGION='asia-southeast1', INSTANCE=PROJECT+'-default-rtdb';
const dbUrl='https://'+INSTANCE+'.'+REGION+'.firebasedatabase.app';
initializeApp({databaseURL:dbUrl});
const apns=defineSecret('TASCO_CASE_APNS');
const DEVICE_ROOT='privateCasePushDevices',EVENT_ROOT='privateCasePushEvents';
const USERS='https://huyho711997-lgtm.github.io';
const keyPattern=/^[A-Z0-9]{10}$/;
let cachedJwt=null;

exports.tascoCaseDevice=onRequest({region:REGION,cors:[USERS],maxInstances:3,timeoutSeconds:15},async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(req.method!=='POST'){res.status(405).json({ok:false});return;}
  if(!req.is('application/json')){res.status(415).json({ok:false});return;}
  const input=core.parseDevice(req.body);
  if(!input){res.status(400).json({ok:false});return;}
  let uid='';
  if(input.action==='register'){
    const m=/^Bearer (\S+)$/.exec(req.get('Authorization')||'');
    try{if(m)uid=(await getAuth().verifyIdToken(m[1],true)).uid;}catch(_){}
    if(!uid){res.status(401).json({ok:false});return;}
  }
  try{
    const ref=getDatabase().ref(DEVICE_ROOT).child(input.id);
    const result=await ref.transaction(old=>core.deviceUpdate(old,input,uid,Date.now()),undefined,false);
    // Đăng xuất/tắt trên chính máy vẫn thu hồi được ngay cả khi phiên Firebase đã mất.
    if(!result.committed && input.action==='register'){res.status(409).json({ok:false});return;}
    res.status(200).json({ok:true});
  }catch(_){logger.warn('Case push device operation failed.');res.status(503).json({ok:false});}
});

function config(){
  const value=JSON.parse(apns.value());
  if(!keyPattern.test(value.keyId)||!keyPattern.test(value.teamId)||!/^[A-Za-z0-9.-]+$/.test(value.bundleId)||typeof value.privateKey!=='string')
    throw new Error('Invalid APNs configuration.');
  if(value.environment!==undefined&&!['sandbox','production'].includes(value.environment))throw new Error('Invalid APNs environment.');
  return value;
}
function authorization(c) {
  const now=Date.now(),key=c.teamId+':'+c.keyId;
  if(!cachedJwt||cachedJwt.key!==key||now-cachedJwt.at>40*60000)cachedJwt={key,at:now,token:core.providerJwt(c,now)};
  return 'bearer '+cachedJwt.token;
}
function notifyDevice(client,c,token,message,collapse){
  return new Promise((resolve,reject)=>{
    const stream=client.request({
      ':method':'POST',':path':'/3/device/'+token,'authorization':authorization(c),
      'apns-topic':c.bundleId,'apns-push-type':'alert','apns-priority':'10',
      'apns-expiration':String(Math.floor(Date.now()/1000)+900),'apns-collapse-id':collapse,
      'content-type':'application/json'
    });
    let status=0;
    stream.on('response',headers=>{status=Number(headers[':status']);});
    stream.on('data',()=>{});
    stream.on('end',()=>resolve(status));
    stream.on('error',reject);
    stream.setTimeout(7000,()=>{stream.close(http2.constants.NGHTTP2_CANCEL);reject(new Error('APNs timed out.'));});
    stream.end(JSON.stringify(core.payload(message)));
  });
}
exports.tascoCaseStatusPush=onValueUpdated({
  ref:'/cases/{caseId}/trangThai',instance:INSTANCE,region:REGION,secrets:[apns],maxInstances:3,timeoutSeconds:45
},async event=>{
  const message=core.statusNotice(event.data.before.val(),event.data.after.val());
  const now=Date.now(),slot=core.eventSlot(event.id,event.time,now);
  if(!message||!slot)return;
  const db=getDatabase(),caseRef=event.data.after.ref.parent;
  const [owner,status]=await Promise.all([caseRef.child('nguoiTao/uid').get(),caseRef.child('trangThai').get()]);
  const uid=owner.val();
  if(typeof uid!=='string'||!uid||status.val()!==event.data.after.val())return;
  const devices=await db.ref(DEVICE_ROOT).orderByChild('uid').equalTo(uid).limitToFirst(25).get();
  let eligible=[];
  devices.forEach(s=>{const d=s.val();if(core.canDeliver(d,uid,now))eligible.push({ref:s.ref,...d});});
  if(!eligible.length)return;
  // Nếu nhiều máy cùng dùng một token, chỉ gửi một lần trong sự kiện.
  eligible=[...new Map(eligible.map(d=>[d.token,d])).values()];
  const c=config();
  const claim=await db.ref(EVENT_ROOT).child(slot).transaction(old=>old?undefined:now,undefined,false);
  if(!claim.committed)return;
  // Dọn mỗi lượt một nhóm ngày cũ; giữ dấu chống gửi trùng trong ít nhất 7 ngày.
  const cutoff=new Date(now-7*86400000).toISOString().slice(0,10);
  const cleanup=db.ref(EVENT_ROOT).orderByKey().endBefore(cutoff).limitToFirst(3).get()
    .then(old=>Promise.all(Object.keys(old.val()||{}).map(key=>db.ref(EVENT_ROOT).child(key).remove())))
    .catch(()=>logger.warn('Case push event cleanup skipped.'));
  const client=http2.connect(c.environment==='sandbox'?'https://api.sandbox.push.apple.com':'https://api.push.apple.com');
  client.on('error',()=>{});
  try{
    const results=await Promise.allSettled(eligible.map(async d=>{
      // Kiểm tra lại thiết bị chưa chuyển tài khoản hoặc tắt trước lúc gửi.
      const fresh=(await d.ref.get()).val();
      if(!core.canDeliver(fresh,uid,Date.now())||fresh.token!==d.token)return 0;
      const code=await notifyDevice(client,c,d.token,message,slot.split('/')[1]);
      if(code===410)await d.ref.transaction(old=>old?.uid===uid&&old.token===d.token&&old.updatedAt===fresh.updatedAt?null:undefined,undefined,false);
      return code;
    }));
    const unsuccessful=results.filter(r=>r.status==='rejected'||r.value!==0&&r.value!==200).length;
    if(unsuccessful)logger.warn('Some case push deliveries were not accepted.',{count:unsuccessful});
  }finally{client.close();await cleanup;}
});
