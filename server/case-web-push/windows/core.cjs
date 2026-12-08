'use strict';
const {kind,subscription}=require('../core');

const statuses=new Set(['Chờ điền','Đã điền']);
const safeKey=s=>typeof s==='string'&&s.length>0&&s.length<=128&&!/[.#$\[\]/\x00-\x1f\x7f]/.test(s);
function changeTracker(uid){
  const seen=new Map();
  return function process(event,data){
    if(!['put','patch'].includes(event)||typeof data?.path!=='string')return [];
    const p=data.path.split('/').filter(Boolean);
    if(!p.length&&event==='put'){
      seen.clear();
      for(const [id,row] of Object.entries(data.data||{})){
        if(safeKey(id)&&row?.nguoiTao?.uid===uid&&statuses.has(row.trangThai))seen.set(id,row.trangThai);
      }
      return []; // Initial/reconnected snapshot is a baseline, not a burst of old notifications.
    }
    if(!p.length&&event==='patch')return Object.entries(data.data||{}).flatMap(([path,value])=>
      process('put',{path:'/'+path,data:value}));
    const [id,...tail]=p;if(!safeKey(id))return [];
    const previous=seen.get(id);let next=previous;
    if(!tail.length&&event==='put'){
      next=data.data?.nguoiTao?.uid===uid?data.data?.trangThai:undefined;
    }else if(!tail.length&&event==='patch'){
      const x=data.data;
      if(!x||Object.hasOwn(x,'nguoiTao')||Object.keys(x).some(f=>f.startsWith('nguoiTao/')))next=undefined;
      else if(previous&&Object.hasOwn(x,'trangThai'))next=x.trangThai;
    }else if(tail[0]==='nguoiTao'){
      next=undefined; // Fail closed if the creator changes.
    }else if(previous&&tail.length===1&&tail[0]==='trangThai'&&event==='put'){
      next=data.data;
    }
    if(statuses.has(next))seen.set(id,next);else seen.delete(id);
    if(seen.size>256)seen.delete(seen.keys().next().value);
    const notice=previous&&next?kind(previous,next):'';
    return notice?[{id,notice,next}]:[];
  };
}
function parseFrame(frame){
 const type=frame.match(/^event:\s*(.+)$/m)?.[1];
 const raw=frame.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
 try{return type&&raw?{type,data:JSON.parse(raw)}:null;}catch(_){return null;}
}
const deviceId=id=>typeof id==='string'&&/^[0-9a-f]{32}$/.test(id);
function eligible(rows,now=Date.now()){
 const selected=new Map();
 for(const [id,d] of Object.entries(rows||{})){
   if(selected.size>=10)break;
   if(!deviceId(id)||!Number.isFinite(d?.at)||d.at>now+300000||d.at<now-90*86400000)continue;
   const sub=subscription(d);
   if(sub)selected.set(sub.endpoint,{id,at:d.at,sub});
 }
 return [...selected.values()];
}
module.exports={safeKey,changeTracker,parseFrame,eligible};
