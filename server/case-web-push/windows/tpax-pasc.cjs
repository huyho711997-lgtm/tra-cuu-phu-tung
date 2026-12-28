'use strict';
// Nhận danh sách tối thiểu sau lần đồng bộ TPAX hoàn tất, chỉ trên máy trung gian.
// Không lấy phiên đăng nhập TPAX/Supabase, không mở quyền đọc hồ sơ từ Internet.
const {createServer}=require('node:http');
const {createHash,timingSafeEqual}=require('node:crypto');
const {readFileSync,writeFileSync,renameSync,mkdirSync}=require('node:fs');
const {join,dirname}=require('node:path');
const notice=require('../../../tasco-case-notice.js');
const PORT=48766, PATH='/tpax-pasc/v1', MAX=1024*1024, TTL=30*60000;
const SO=/^[A-Za-z0-9][A-Za-z0-9/_.-]{2,59}$/;
const keyOk=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k);
const hash=s=>createHash('sha256').update(s).digest('hex');
// b410: bước duyệt, số tiền đang trình và kết quả soát giấy tờ của extension. Sai kiểu thì bỏ, không từ chối cả danh sách.
function extra(row){
  const x={},s=row.soat;
  if(typeof row.buoc==='string'&&row.buoc.length<=40)x.buoc=row.buoc;
  if(Number.isSafeInteger(row.tien)&&row.tien>0)x.tien=row.tien;
  if(typeof row.nguoi==='string'&&row.nguoi.length<=60)x.nguoi=row.nguoi;
  if(s&&typeof s==='object')x.soat={hop_le:Number(s.hop_le)||0,can_soat:Number(s.can_soat)||0,xong:s.xong===true};
  return Object.keys(x).length?{x}:{};
}
const isPasc=s=>String(s??'').normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase()==='chờ duyệt pasc';
function snapshot(raw,now=Date.now()){
  if(!raw||typeof raw.scope!=='string'||raw.scope.length>100||!Array.isArray(raw.rows)||raw.rows.length>10000||
    !Number.isSafeInteger(raw.at)||Math.abs(now-raw.at)>5*60000||raw.total!==raw.rows.length)return null;
  const rows=new Map();
  for(const row of raw.rows){
    if(!row||!SO.test(row.so)||typeof row.pending!=='boolean'||rows.has(row.so))return null;
    rows.set(row.so,{so:row.so,pending:row.pending,plate:notice.formatPlate(row.plate),garage:notice.garageName(row.garage),...extra(row)});
  }
  return {scope:raw.scope,at:raw.at,rows};
}
// Lần đầu hoặc đổi phạm vi: lấy mốc im lặng. Hồ sơ mất khỏi danh sách không coi là đã rời PASC.
function advance(prev,snap,now=Date.now()){
  if(prev?.scope===snap.scope&&snap.at<=prev.at)return prev;
  const baseline=!prev||prev.scope!==snap.scope;
  const seen=Object.assign(Object.create(null),baseline?{}:prev.seen);
  const pending=Object.assign(Object.create(null),baseline?{}:prev.pending);
  for(const row of snap.rows.values()){
    const id=hash(row.so),old=seen[id];
    if(!baseline&&row.pending&&(!old||!old.pending)){
      pending[id]={so:row.so,plate:row.plate,garage:row.garage,...(row.x?{x:row.x}:{}),at:snap.at};
    }
    if(!row.pending)delete pending[id];
    seen[id]={pending:row.pending,at:snap.at};
  }
  // Không gửi hồ sơ đã biến mất khỏi danh sách hoặc quá cũ; chỉ giữ mã băm lịch sử 90 ngày.
  for(const [id,p] of Object.entries(pending))if(now-p.at>TTL||!snap.rows.get(p.so)?.pending)delete pending[id];
  for(const [id,v] of Object.entries(seen))if(now-v.at>90*86400000)delete seen[id];
  return {scope:snap.scope,at:snap.at,seen,pending};
}
function stateStore(file){
  return {read(){try{const x=JSON.parse(readFileSync(file,'utf8'));if(x&&typeof x.scope==='string'&&Number.isSafeInteger(x.at)&&x.seen&&x.pending)return x;}catch(_){}return null;},
    write(s){mkdirSync(dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(s),{mode:0o600});renameSync(file+'.tmp',file);}};
}
function receiver({secret,notify,log=()=>{},store,clock=Date.now}){
  if(!keyOk(secret))throw Error('Thiếu khóa nhận TPAX PASC.');
  let queue=Promise.resolve();
  const check=raw=>{
    const work=queue.then(async()=>{
      const snap=snapshot(raw,clock());if(!snap)throw Error('Danh sách TPAX không hợp lệ.');
      const next=advance(store.read(),snap,clock());
      store.write(next);
      for(const [id,p] of Object.entries(next.pending)){
        if(clock()-p.at>TTL){delete next.pending[id];continue;}
        try{await notify(p);delete next.pending[id];store.write(next);}
        catch(_){log('Chưa gửi được thông báo PASC; thử lại khi đồng bộ tiếp.');}
      }
      store.write(next);
    });
    queue=work.catch(()=>{});return work;
  };
  const server=createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if(req.method!=='POST'||req.url!==PATH){res.writeHead(404).end();return;}
    const auth=req.headers.authorization;
    if(typeof auth!=='string'||!keyOk(auth.slice(7))||!auth.startsWith('Bearer ')||!timingSafeEqual(Buffer.from(auth.slice(7)),Buffer.from(secret))){res.writeHead(401).end();return;}
    if(req.headers['content-type']!=='application/json'){res.writeHead(415).end();return;}
    let size=0,chunks=[];
    req.on('data',c=>{size+=c.length;if(size>MAX){res.writeHead(413).end();req.destroy();}else chunks.push(c);});
    req.on('end',()=>{if(size>MAX)return;let raw;try{raw=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch(_){res.writeHead(400).end();return;}
      check(raw).then(()=>res.writeHead(204).end(),()=>res.writeHead(400).end());});
  });
  server.requestTimeout=15000;
  return {server,check};
}
function start({notify,log}){
  const local=join(process.env.LOCALAPPDATA||__dirname,'TASCO-WebPush');
  let secret;try{secret=readFileSync(join(local,'tpax-pasc-key.txt'),'utf8').trim();}catch(_){log('Chưa ghép nối extension cho thông báo PASC.');return;}
  if(!keyOk(secret)){log('Khóa ghép nối PASC không hợp lệ.');return;}
  const r=receiver({secret,notify,log,store:stateStore(join(local,'tpax-pasc-state.json'))});
  r.server.on('error',()=>log('Cổng nhận PASC không sẵn sàng.'));
  r.server.listen(PORT,'127.0.0.1',()=>log('Đang chờ trạng thái PASC từ extension.'));
  return r;
}
module.exports={PORT,PATH,isPasc,snapshot,advance,stateStore,receiver,start};
