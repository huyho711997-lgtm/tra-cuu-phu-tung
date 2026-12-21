/* Shared by the TASCO service worker and the Windows sender. */
(function(root){
  'use strict';
  const kinds=new Set(['received','returned','photos','ocr','demo','tpax_error','tpax_stale','tpax_ok']);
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
  function payload(kind,plate,garage,group,at){
    if(!kinds.has(kind))return null;
    if(isTpax(kind)){const s=since(at);return {kind,...(s?{since:s}:{})};}
    const p=formatPlate(plate),g=garageName(garage);
    return {kind,...(p?{plate:p}:{}),...(g?{garage:g}:{}),...(/^[a-f0-9]{24}$/.test(group||'')?{group}:{})};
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
  const api={formatPlate,garageName,payload,render,isTpax,tpaxTitles,tpaxBody,since};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TascoCaseNotice=api;
})(typeof self==='object'?self:globalThis);
