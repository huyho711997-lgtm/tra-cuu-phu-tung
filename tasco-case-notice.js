/* Shared by the TASCO service worker and the Windows sender. */
(function(root){
  'use strict';
  const kinds=new Set(['received','returned','photos','ocr','demo','tpax_error','tpax_stale','tpax_ok','tpax_ai','tpax_push','tpax_pasc']);
  /* AI đọc xong hồ sơ TPAX (máy trung gian đọc nền): kèm biển số, mã lượt đọc (để app tìm lại hồ sơ) và số ảnh. Không gửi số hồ sơ. */
  const aiJob=v=>typeof v==='string'&&/^[0-9]{13}_[a-f0-9]{16}$/.test(v)?v:'';
  const count=v=>Number.isInteger(v)&&v>=0&&v<=99?v:0;
  function aiPayload(plate,job,n){
    const j=aiJob(job);if(!j)return null;
    const p=formatPlate(plate)||(typeof plate==='string'&&/^[0-9A-Z.\s-]{4,20}$/i.test(plate)?plate.trim().toUpperCase():'');
    return {kind:'tpax_ai',job:j,...(p?{plate:p}:{}),read:count(n?.read),total:count(n?.total),fail:count(n?.fail),...(n?.err?{err:true}:{})};
  }
  function aiText(p){
    const who=p.plate||'Hồ sơ TPAX';
    if(p.err&&!p.read)return {title:'AI chưa đọc được hồ sơ TPAX',body:who+' · AI chưa đọc được ảnh nào. Mở app để thử lại.'};
    if(!p.total)return {title:'AI đã kiểm tra hồ sơ TPAX',body:who+' · Không có ảnh mới cần đọc.'};
    return {title:p.fail?'AI đọc xong, còn '+p.fail+' ảnh lỗi':'AI đã đọc xong hồ sơ TPAX',body:who+' · Đọc được '+p.read+'/'+p.total+' ảnh'+(p.fail?', '+p.fail+' ảnh lỗi':'')+'. Mở app để duyệt kết quả.'};
  }
  /* b128: máy trung gian đẩy xong hồ sơ giám định từ xa lên TPAX (app giao lệnh rồi có thể thoát). Kèm biển số và số mục. */
  function pushPayload(plate,job,n){
    const j=aiJob(job);if(!j)return null;
    const p=formatPlate(plate)||(typeof plate==='string'&&/^[0-9A-Z.\s-]{4,20}$/i.test(plate)?plate.trim().toUpperCase():'');
    return {kind:'tpax_push',job:j,...(p?{plate:p}:{}),ok:count(n?.ok),total:count(n?.total),fail:count(n?.fail),...(n?.late?{late:true}:{})};
  }
  function pushText(p){
    const who=p.plate||'Hồ sơ giám định từ xa';
    if(p.late)return {title:'Máy trung gian chưa đẩy xong lên TPAX',body:who+' · Đã đẩy '+p.ok+'/'+p.total+' mục. Mở app xem tiến độ.'};
    if(!p.ok)return {title:'Chưa đẩy được lên TPAX',body:who+' · '+p.fail+'/'+p.total+' mục lỗi. Mở app để đẩy lại.'};
    return {title:p.fail?'Đã đẩy lên TPAX, còn '+p.fail+' mục lỗi':'Đã đẩy xong lên TPAX',body:who+' · Đã đẩy '+p.ok+'/'+p.total+' mục'+(p.fail?', '+p.fail+' mục lỗi. Mở app để đẩy tiếp.':'.')};
  }
  /* Đồng bộ hồ sơ TPAX (máy trung gian): không gắn hồ sơ nào, chỉ kèm giờ cập nhật được gần nhất. */
  const tpaxKinds=new Set(['tpax_error','tpax_stale','tpax_ok']);
  const isTpax=k=>tpaxKinds.has(k);
  const since=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d \d{2}\/\d{2}$/.test(v)?v:'';
  function formatPlate(input){
    if(typeof input!=='string'||input.length>30)return '';
    const source=input.normalize('NFKC').trim().toUpperCase();
    if(!/^[0-9A-Z.\s-]{6,18}$/.test(source))return '';
    const compact=source.replace(/[.\s-]/g,'');
    const explicit=source.match(/^(\d{2}[A-Z]{1,2}\d?)[\s-]+(\d{3}\.?\d{2}|\d{4})$/);
    const match=explicit||compact.match(/^(\d{2}[A-Z]{1,2}\d?)(\d{5})$/)||compact.match(/^(\d{2}[A-Z]{1,2}\d?)(\d{4})$/);
    if(!match)return '';
    const [,prefix,tail]=match;
    const sequence=tail.replace('.','');
    return prefix+'-'+(sequence.length===5?sequence.slice(0,3)+'.'+sequence.slice(3):sequence);
  }
  function garageName(input){
    if(typeof input!=='string'||input.length>256)return '';
    const cleaned=input.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu,' ')
      .replace(/(?:https?:\/\/|www\.)\S+/gi,' ')
      .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,' ')
      .replace(/(?:\+?\d[\s().-]*){8,}/g,' ')
      .replace(/\s+/g,' ').trim().replace(/[,:;•·|/\s-]+$/,'').trim();
    if(!/\p{L}/u.test(cleaned))return '';
    const name=/^(?:gara|garage)\b/i.test(cleaned)?cleaned:'Gara '+cleaned;
    const chars=Array.from(name);
    return chars.length<=52?name:chars.slice(0,51).join('').trimEnd()+'…';
  }
  /* b410: hồ sơ mới chờ duyệt LV2, máy trung gian đã soát giấy tờ. x={buoc:'Chờ duyệt HSBT',tien:41795532,soat:{hop_le,can_soat,xong}}.
     Bộ gửi cũ không có x thì vẫn như trước (chỉ biển số, gara). */
  const buocOf=v=>{const m=/^chờ duyệt (pasc|hsbt|bảo lãnh)$/i.exec(typeof v==='string'?v.normalize('NFC').trim().replace(/\s+/g,' '):'');return m?(m[1].length===4?m[1].toUpperCase():'bảo lãnh'):'';};
  const tienOf=v=>Number.isSafeInteger(v)&&v>0&&v<1e12?v:0;
  /* b412: người trình hồ sơ, chỉ nhận chữ cái, tối đa 40 ký tự */
  const nguoiOf=v=>{const s=typeof v==='string'?v.normalize('NFC').trim().replace(/\s+/g,' '):'';return /^\p{L}[\p{L}\p{M} .'’-]{1,39}$/u.test(s)?s:'';};
  const dong=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+' đ';
  function pascExtra(x){
    if(!x||typeof x!=='object')return {};
    const b=buocOf(x.buoc),t=tienOf(x.tien),a=nguoiOf(x.nguoi),s=x.soat&&typeof x.soat==='object'?x.soat:null,n=count(s?.can_soat),all=n+count(s?.hop_le);
    return {...(b?{buoc:b}:{}),...(t?{tien:t}:{}),...(a?{nguoi:a}:{}),...(s?{soat:{can:n,tong:all,xong:s.xong===true}}:{})};
  }
  const soatText=s=>!s?'':!s.tong?'Chưa soát được giấy tờ':(s.can?'Cần soát '+s.can+'/'+s.tong+' mục':s.xong?'Giấy tờ hợp lệ '+s.tong+'/'+s.tong+' mục':'')+(s.xong?'':(s.can?', ':'')+'chưa soát xong');
  /* b411: điện thoại còn service worker cũ chỉ hiện biển số và gara, nên tin đẩy kèm số tiền ở cuối ô gara (dấu phẩy, vì garageName
     bỏ dãy 8 số viết liền hoặc cách bằng dấu chấm). Bản mới cắt phần này rồi hiện dòng "Đang trình" riêng. */
  const pushTien=/ · [\d,]+ đ$/;
  function pascPush(data){
    /* b412: thêm người trình trước số tiền; ô gara nguyên vẹn gửi riêng ở gara cho bản mới */
    const t=tienOf(data?.tien),a=nguoiOf(data?.nguoi),short=Array.from(a).length>24?Array.from(a).slice(0,23).join('').trimEnd()+'…':a;if(!t&&!a)return data;
    const tail=(a?' · '+short:'')+(t?' · '+dong(t).replace(/\./g,','):''),max=52-Array.from(tail).length,g=Array.from(data.garage||'Gara chưa rõ');
    return {...data,gara:data.garage||'',garage:(g.length<=max?g.join(''):g.slice(0,max-1).join('').trimEnd()+'…')+tail};
  }
  const pascTitle=b=>'Hồ sơ mới chờ duyệt '+(b||'PASC');
  /* Chuông: Firebase chỉ cho một ô chữ (garage, tối đa 110 ký tự) nên ghép "HSBT · 41.795.532 đ · Cần soát 5/18 mục · Gara …" và tách lại khi hiện */
  const pascPack=p=>[p.buoc||'',p.tien?dong(p.tien):'',soatText(p.soat),p.nguoi?'Trình: '+p.nguoi:'',p.garage||''].filter(Boolean).join(' · ').slice(0,110);
  function pascUnpack(text){
    const out={buoc:'',tien:'',soat:'',nguoi:'',garage:''},left=[];
    for(const t of String(text||'').split(' · ')){
      if(!left.length&&!out.buoc&&/^(PASC|HSBT|bảo lãnh)$/.test(t))out.buoc=t;
      else if(!left.length&&!out.tien&&/^\d{1,3}(\.\d{3})* đ$/.test(t))out.tien=t;
      else if(!left.length&&!out.soat&&/^(Cần soát \d|Giấy tờ hợp lệ \d|[Cc]hưa soát)/.test(t))out.soat=t;
      else if(!left.length&&!out.nguoi&&t.startsWith('Trình: ')&&nguoiOf(t.slice(7)))out.nguoi=nguoiOf(t.slice(7));
      else left.push(t);
    }
    out.garage=left.join(' · ');return out;
  }
  function payload(kind,plate,garage,group,at){
    if(!kinds.has(kind))return null;
    if(kind==='tpax_ai')return aiPayload(plate,garage,group&&typeof group==='object'?group:{});
    if(kind==='tpax_push')return pushPayload(plate,garage,group&&typeof group==='object'?group:{});
    if(isTpax(kind)){const s=since(at);return {kind,...(s?{since:s}:{})};}
    const p=formatPlate(plate),g=garageName(garage);
    return {kind,...(p?{plate:p}:{}),...(g?{garage:g}:{}),...(/^[a-f0-9]{24}$/.test(group||'')?{group}:{}),...(kind==='tpax_pasc'?pascExtra(at):{})};
  }
  // iOS controls layout: the event is the bold title; the plate leads the detail line.
  const labels={received:'Hoàn thành giám định từ xa',returned:'Hồ sơ đã trả lại',photos:'Đã đủ ảnh giám định',ocr:'AI đã đọc giấy tờ'};
  const descriptions={received:'Hồ sơ đã sẵn sàng để kiểm tra.',returned:'Hồ sơ cần được bổ sung.',photos:'Ảnh đã đủ để xem và đối chiếu.',ocr:'Đã có kết quả để đối chiếu.'};
  const tpaxTitles={tpax_error:'Đồng bộ TPAX bị lỗi',tpax_stale:'Đồng bộ TPAX đã dừng',tpax_ok:'Đồng bộ TPAX đã chạy lại'};
  function tpaxBody(kind,s){
    if(kind==='tpax_ok')return 'Hồ sơ TPAX đã cập nhật bình thường'+(s?' lúc '+s:'')+'.';
    const last=s?'Cập nhật được gần nhất lúc '+s+'. ':'';
    return kind==='tpax_error'?last+'Extension trên máy trung gian báo lỗi khi lấy hồ sơ.':last+'Máy trung gian không gửi dữ liệu mới quá 30 phút.';
  }
  function render(raw){
    if(raw?.kind==='tpax_pasc'){
      const own=typeof raw.gara==='string'?raw.gara:tienOf(raw.tien)&&typeof raw.garage==='string'?raw.garage.replace(pushTien,'').replace(/^Gara chưa rõ$/,''):raw.garage,p=payload('tpax_pasc',raw.plate,own,raw.group);
      if(!p||!p.group||!/^[a-f0-9]{32}$/.test(raw.noticeRef||''))return null;
      const b=/^(PASC|HSBT|bảo lãnh)$/.test(raw.buoc)?raw.buoc:'',t=tienOf(raw.tien),s=raw.soat&&typeof raw.soat==='object'?{can:count(raw.soat.can),tong:count(raw.soat.tong),xong:raw.soat.xong===true}:null;
      const who=[p.plate,p.garage].filter(Boolean).join(' · ');
      return {title:pascTitle(b),body:[t?'Đang trình '+dong(t):'',nguoiOf(raw.nguoi)?'Người trình: '+nguoiOf(raw.nguoi):'',who,soatText(s)].filter(Boolean).join('\n')||'Có hồ sơ mới cần duyệt.',tag:'tasco-pasc-'+p.group,pasc:raw.noticeRef};
    }
    if(raw?.kind==='tpax_push'){
      const a=pushPayload(raw.plate,raw.job,raw);if(!a)return null;
      return {...pushText(a),tag:'tasco-tpax-push-'+a.job,push:a.job};
    }
    if(raw?.kind==='tpax_ai'){
      const a=aiPayload(raw.plate,raw.job,raw);if(!a)return null;
      return {...aiText(a),tag:'tasco-tpax-ai-'+a.job,ai:a.job};
    }
    const p=payload(raw?.kind,raw?.plate,raw?.garage,raw?.group,raw?.since);
    if(!p)return null;
    // Một thẻ chung: báo "đã chạy lại" thay thế báo lỗi trên màn hình khoá.
    if(isTpax(p.kind))return {title:tpaxTitles[p.kind],body:tpaxBody(p.kind,p.since),tag:'tasco-tpax-sync',tpax:true};
    const tag='tasco-case-'+(p.kind==='demo'?'demo':p.group||p.kind);
    const detail=[p.plate,p.garage].filter(Boolean).join(' · ');
    if(p.kind==='demo')return {
      title:'Thông báo thử',
      body:detail?detail+' · Dữ liệu mẫu':'Dữ liệu mẫu, không phải hồ sơ thật.',
      tag
    };
    const body=p.kind==='received'?(p.plate?'Biển số: '+p.plate:descriptions.received):(detail||descriptions[p.kind]);
    return {title:labels[p.kind],body,tag};
  }
  const api={pascPush,pascTitle,pascPack,pascUnpack,formatPlate,garageName,payload,render,isTpax,tpaxTitles,tpaxBody,since,aiPayload,aiText,aiJob,pushPayload,pushText};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TascoCaseNotice=api;
})(typeof self==='object'?self:globalThis);
