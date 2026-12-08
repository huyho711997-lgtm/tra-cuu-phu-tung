/* Shared by the TASCO service worker and the Windows sender. */
(function(root){
  'use strict';
  const kinds=new Set(['received','returned','photos','ocr','demo']);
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
  function payload(kind,plate,garage,group){
    if(!kinds.has(kind))return null;
    const p=formatPlate(plate),g=garageName(garage);
    return {kind,...(p?{plate:p}:{}),...(g?{garage:g}:{}),...(/^[a-f0-9]{24}$/.test(group||'')?{group}:{})};
  }
  function render(raw){
    const p=payload(raw?.kind,raw?.plate,raw?.garage,raw?.group);
    if(!p)return null;
    const tag='tasco-case-'+(p.kind==='demo'?'demo':p.group||p.kind);
    if(p.kind==='demo'){
      return p.plate&&p.garage
        ?{title:'Bản thử · '+p.plate,body:p.garage+' · Đã gửi hồ sơ',tag}
        :{title:'TASCO DLK · Thông báo thử',body:'Đây là thông báo thử, không phải hồ sơ thật.',tag};
    }
    const status={received:'Đã gửi hồ sơ',returned:'Hồ sơ đã trả lại',photos:'Đã đủ ảnh yêu cầu',ocr:'AI đã đọc giấy tờ'}[p.kind];
    return {
      title:p.plate?p.plate+' · '+status:status,
      body:p.garage||{received:'Gara vừa gửi hồ sơ.',returned:'Hồ sơ đã được trả lại cho gara.',photos:'Tất cả hạng mục yêu cầu đã có ảnh.',ocr:'Đã có kết quả để đối chiếu.'}[p.kind],
      tag
    };
  }
  const api={formatPlate,garageName,payload,render};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TascoCaseNotice=api;
})(typeof self==='object'?self:globalThis);
