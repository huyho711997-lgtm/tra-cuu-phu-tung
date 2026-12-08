'use strict';

const { createHash, createPrivateKey, sign, timingSafeEqual } = require('node:crypto');

const WAIT = 'Chờ điền';
const DONE = 'Đã điền';
const DEVICE_AGE = 30 * 86400000;
const EVENT_AGE = 15 * 60000;
const DEVICE = /^[0-9a-f]{32}$/;
const CAPABILITY = /^[0-9a-f]{64}$/;
const APNS_TOKEN = /^(?:[0-9a-f]{2}){16,128}$/;
const hash = value => createHash('sha256').update(value).digest('hex');

function statusNotice(previous, next) {
  if (previous === WAIT && next === DONE) return 'Garage vừa gửi hồ sơ.';
  if (previous === DONE && next === WAIT) return 'Một hồ sơ đã được trả lại.';
  return '';
}

function payload(message) {
  // Không đẩy biển số, mã hồ sơ, tên khách, ảnh hoặc đường dẫn có mã truy cập.
  return { aps: { alert: { title: 'TASCO DLK', body: message }, sound: 'default' }, route: 'remote' };
}

function parseDevice(body) {
  if (!body || typeof body !== 'object') return null;
  const { action, id, revokeKey, token } = body;
  if (!['register','remove'].includes(action) || typeof id !== 'string' || !DEVICE.test(id) ||
      typeof revokeKey !== 'string' || !CAPABILITY.test(revokeKey)) return null;
  if (action === 'register' && (typeof token !== 'string' || !APNS_TOKEN.test(token.toLowerCase()))) return null;
  return {action,id,guard:hash(revokeKey),...(action==='register'?{token:token.toLowerCase()}:{})};
}
function guardMatches(a,b) {
  return typeof a==='string' && typeof b==='string' && CAPABILITY.test(a) && CAPABILITY.test(b) &&
    timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
}
function deviceUpdate(previous,input,uid,now) {
  if (previous && !guardMatches(previous.guard,input.guard)) return undefined;
  if (input.action === 'remove') return null;
  if (!uid) return undefined;
  return {uid,token:input.token,guard:input.guard,updatedAt:now};
}
function canDeliver(device,uid,now) {
  return device?.uid===uid && typeof device.token==='string' && APNS_TOKEN.test(device.token) &&
    Number.isFinite(device.updatedAt) && device.updatedAt>=now-DEVICE_AGE && device.updatedAt<=now;
}
function eventSlot(id,time,now) {
  if (typeof id !== 'string' || !id) return '';
  const ts=Date.parse(time);
  if(!Number.isFinite(ts)||ts<now-EVENT_AGE||ts>now+60000)return '';
  return new Date(ts).toISOString().slice(0,10)+'/'+hash(id);
}

function providerJwt(config, now=Date.now()) {
  const privateKey=createPrivateKey(config.privateKey);
  if(privateKey.asymmetricKeyType!=='ec'||privateKey.asymmetricKeyDetails?.namedCurve!=='prime256v1')throw new Error('APNs key must be P-256.');
  const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const base=enc({alg:'ES256',kid:config.keyId})+'.'+enc({iss:config.teamId,iat:Math.floor(now/1000)});
  const signature=sign('sha256',Buffer.from(base),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
  return base+'.'+signature;
}

module.exports={statusNotice,payload,parseDevice,guardMatches,deviceUpdate,canDeliver,eventSlot,providerJwt};
