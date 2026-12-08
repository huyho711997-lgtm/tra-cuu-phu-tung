'use strict';

const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getDatabase}=require('firebase-admin/database');
const {getFirestore,Timestamp}=require('firebase-admin/firestore');
const {onRequest}=require('firebase-functions/v2/https');
const {onValueUpdated}=require('firebase-functions/v2/database');
const {defineSecret}=require('firebase-functions/params');
const {logger}=require('firebase-functions');
const push=require('web-push');
const c=require('./core');
const REGION='asia-southeast1',INSTANCE='doi-chieu-gara-default-rtdb';
const ORIGIN='https://huyho711997-lgtm.github.io';
const dbUrl='https://'+INSTANCE+'.'+REGION+'.firebasedatabase.app';
initializeApp({databaseURL:dbUrl});

// Deliberately separate from the shared Realtime Database. Create named Firestore
// in locked mode; never fall back to the default DB or client-visible case data.
const store=()=>getFirestore('tasco-push-private');
const v=defineSecret('TASCO_CASE_WEB_VAPID');
function config(){
  const j=JSON.parse(v.value());
  if(!c.point(j.publicKey)||!c.bytes(j.privateKey,32)||!/^mailto:[^\s@]+@[^\s@]+$/.test(j.subject)||
     !Array.isArray(j.pilotUids)||!j.pilotUids.length||j.pilotUids.length>10||
     !j.pilotUids.every(uid=>typeof uid==='string'&&uid.length>0&&uid.length<=128))throw Error('Invalid TASCO Web Push pilot config');
  return j;
}
exports.tascoCaseWebDevice=onRequest({region:REGION,cors:[ORIGIN],secrets:[v],maxInstances:2,timeoutSeconds:15},async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({ok:false});
  if(!req.is('application/json')||!req.rawBody||req.rawBody.length>3000)return res.status(415).json({ok:false});
  const input=c.parse(req.body);
  if(!input)return res.status(400).json({ok:false});
  let uid='';
  try{
    if(input.action==='register'){
      const m=/^Bearer (\S+)$/.exec(req.get('Authorization')||'');
      try{if(m)uid=(await getAuth().verifyIdToken(m[1],true)).uid;}catch(_){}
      if(!uid)return res.status(401).json({ok:false});
      if(!config().pilotUids.includes(uid))return res.status(403).json({ok:false});
    }
    const db=store(),ref=db.collection('devices').doc(input.id);
    const ok=await db.runTransaction(async tx=>{
      const old=(await tx.get(ref)).data();
      if(old&&!c.match(old.guard,input.guard))return false;
      if(input.action==='remove'){if(old)tx.delete(ref);}
      else if(old&&old.uid!==uid)return false;
      else tx.set(ref,{uid,guard:input.guard,sub:input.sub,updatedAt:Date.now(),expiresAt:Timestamp.fromMillis(Date.now()+90*86400000)});
      return true;
    });
    return res.status(ok||input.action==='remove'?200:409).json({ok:ok||input.action==='remove'});
  }catch(_){logger.warn('Web Push device action failed.');return res.status(503).json({ok:false});}
});
exports.tascoCaseWebStatus=onValueUpdated({ref:'/cases/{caseId}/trangThai',instance:INSTANCE,region:REGION,secrets:[v],maxInstances:2,timeoutSeconds:35},async event=>{
  const kind=c.kind(event.data.before.val(),event.data.after.val()),key=c.eventKey(event.id,event.time,Date.now());
  if(!kind||!key)return;
  const conf=config();
  const ref=getDatabase().ref('cases').child(event.params.caseId);
  const [o,s]=await Promise.all([ref.child('nguoiTao/uid').get(),ref.child('trangThai').get()]);
  const uid=o.val();
  if(!conf.pilotUids.includes(uid)||s.val()!==event.data.after.val())return;
  const now=Date.now(),db=store(),ds=await db.collection('devices').where('uid','==',uid).limit(20).get();
  const devices=[...new Map(ds.docs.filter(d=>c.fresh(d.data(),uid,now)).map(d=>[d.data().sub.endpoint,d])).values()];
  if(!devices.length)return;
  try{await db.collection('events').doc(key).create({expiresAt:Timestamp.fromMillis(now+7*86400000)});}
  catch(e){if(e.code===6||e.code==='already-exists')return;throw e;}
  const results=await Promise.allSettled(devices.map(async d=>{
    const fresh=(await d.ref.get()).data();
    if(!c.fresh(fresh,uid,Date.now())||fresh.sub.endpoint!==d.data().sub.endpoint)return;
    try{
      await push.sendNotification(fresh.sub,JSON.stringify({kind}),{
        vapidDetails:{subject:conf.subject,publicKey:conf.publicKey,privateKey:conf.privateKey},
        TTL:600,urgency:'normal',timeout:6000
      });
    }catch(e){
      if(e.statusCode!==404&&e.statusCode!==410)throw e;
      await db.runTransaction(async tx=>{
        const current=(await tx.get(d.ref)).data();
        if(current?.uid===uid&&current.updatedAt===fresh.updatedAt)tx.delete(d.ref);
      });
    }
  }));
  const failed=results.filter(x=>x.status==='rejected').length;
  if(failed)logger.warn('Some Web Push deliveries were not accepted.',{count:failed});
});
