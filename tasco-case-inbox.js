(function(){
  'use strict';
  const REF=/^[a-f0-9]{32}$/, UID=/^[A-Za-z0-9_-]{1,128}$/, ID=/^[0-9]{13}_[a-f0-9]{16}$/;
  const titles={received:'Hoàn thành giám định từ xa',returned:'Hồ sơ đã trả lại',photos:'Đã đủ ảnh giám định',ocr:'AI đã đọc giấy tờ',
    tpax_error:'Đồng bộ TPAX bị lỗi',tpax_stale:'Đồng bộ TPAX đã dừng',tpax_ok:'Đồng bộ TPAX đã chạy lại',tpax_ai:'AI đã đọc xong hồ sơ TPAX',tpax_pasc:'Hồ sơ mới chờ duyệt PASC'};
  const isTpax=k=>/^tpax_/.test(k);
  /* Công tắc trong Cài đặt chỉ gồm các loại có trong Firebase Rules (caseWebPushWindows/$uid/preferences).
   * Loại đồng bộ TPAX không có công tắc: luôn bật, nếu gửi thêm khoá lạ Rules sẽ từ chối cả lần lưu. */
  const PREF_KEYS=['received','returned','photos','ocr'];
  function parse(raw){
    return Object.entries(raw&&typeof raw==='object'?raw:{}).filter(([id,x])=>ID.test(id)&&x&&Object.hasOwn(titles,x.kind)&&
      typeof x.ref==='string'&&REF.test(x.ref)&&Number.isSafeInteger(x.at)&&x.at>0&&x.at<=Date.now()+60000)
      .map(([id,x])=>({id,kind:x.kind,ref:x.ref,at:x.at,read:x.read===true,
        plate:typeof x.plate==='string'?x.plate.slice(0,20):'',garage:typeof x.garage==='string'?x.garage.slice(0,110):''}))
      .sort((a,b)=>b.id.localeCompare(a.id)).slice(0,60);
  }
  const changes=rows=>Object.fromEntries(rows.filter(x=>ID.test(x.id)&&!x.read).map(x=>[x.id+'/read',true]));
  // Xoá tất cả: chỉ xoá các mục có mã <= mục mới nhất người dùng đã thấy lúc bấm, để thông báo vừa tới trong lúc chờ hoàn tác không bị xoá oan.
  // Mã mục bắt đầu bằng 13 chữ số mili-giây nên so sánh chuỗi = so sánh thời gian.
  const sweep=(keys,cutoff)=>(Array.isArray(keys)?keys:[]).filter(k=>ID.test(k)&&typeof cutoff==='string'&&ID.test(cutoff)&&k<=cutoff);
  // PATCH nhiều đường dẫn với giá trị null: Firebase xét quyền từng mục (items/$id), không cần quyền ghi cả nhánh items.
  const removal=keys=>Object.fromEntries(keys.filter(k=>ID.test(k)).map(k=>[k,null]));
  /* b436: ô biểu tượng theo kiểu ô lối tắt trang chủ (băng nhạt, nét xanh đậm); hồ sơ chờ duyệt dùng ô navy như khối "Hồ sơ chờ bạn duyệt",
     lỗi đồng bộ dùng ô đỏ nhạt. */
  const tone=k=>k==='tpax_pasc'?'pasc':k==='tpax_error'?'bad':'ice';
  const dayStart=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime();};
  const pad=n=>String(n).padStart(2,'0');
  function dayLabel(at,now=Date.now()){
    const diff=Math.round((dayStart(now)-dayStart(at))/864e5);
    if(diff<=0)return 'Hôm nay';if(diff===1)return 'Hôm qua';
    const d=new Date(at),w=['Chủ nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'][d.getDay()];
    return w+', '+pad(d.getDate())+'/'+pad(d.getMonth()+1)+(d.getFullYear()!==new Date(now).getFullYear()?'/'+d.getFullYear():'');
  }
  function ago(at,now=Date.now()){
    const m=Math.floor((now-at)/60000);
    if(m<1)return 'Vừa xong';if(m<60)return m+' phút';
    const d=new Date(at);return pad(d.getHours())+':'+pad(d.getMinutes());
  }
  // Gom các mục (đã sắp mới nhất trước) thành nhóm theo ngày, giữ nguyên thứ tự.
  function groups(rows,now=Date.now()){
    const out=[];for(const x of rows){const k=dayStart(x.at),last=out[out.length-1];if(last&&last.key===k)last.items.push(x);else out.push({key:k,label:dayLabel(x.at,now),items:[x]});}
    return out;
  }
  if(typeof module==='object'&&module.exports){module.exports={parse,changes,sweep,removal,tone,dayLabel,ago,groups};return;}
  let list=[],session=null,epoch=0,mutation=0,userId='',sheet=null,busy=false,reading=false,mode='loading',cachedAt=0;
  // hidden: đang chờ hoàn tác (ẩn khỏi giao diện, chưa xoá trên Firebase); gone: đã xoá xong, lọc khỏi mọi lần tải sau.
  let hidden=new Set(),gone=new Set(),undo=null,animating=0,openRow=null,failNote='';
  const UNDO_MS=5000,ACT=88;
  const $=s=>document.querySelector(s);
  const home=()=>window.TascoAppShell?.page==='home'&&!document.hidden&&!document.documentElement.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending');
  const calm=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const visible=()=>list.filter(x=>!hidden.has(x.id)&&!gone.has(x.id));
  const stamp=new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
  function reset(){
    flushUndo();
    epoch++;session=null;list=[];mode='loading';cachedAt=0;busy=false;reading=false;
    hidden=new Set();gone=new Set();openRow=null;animating=0;
    if(sheet?.open)sheet.close();paintBadge();
  }
  function setUser(user){
    const id=user?.id||user?.email||'';
    if(id!==userId){userId=id;reset();if(id)queueMicrotask(()=>void load(true));}
  }
  function paintBadge(){
    const badge=$('[data-inbox-badge]'),btn=$('[data-case-inbox]');
    const count=visible().filter(x=>!x.read).length;
    if(badge){badge.hidden=!count;badge.textContent=count?String(count):'';}
    if(btn)btn.setAttribute('aria-label',count?'Thông báo, '+count+' chưa đọc':'Thông báo');
  }
  const icons={bell:'M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8m-8 11a2 2 0 0 0 4 0',settings:'M4 7h16M4 17h16M8 4v6m8 4v6',close:'m6 6 12 12M18 6 6 18',check:'m5 12 4 4L19 6',
    trash:'M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2',back:'m15 18-6-6 6-6',
    gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'};
  // Biểu tượng theo loại thông báo (nét 24px, cùng bộ với chuông ở đầu trang).
  const kindIcon={tpax_pasc:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 14.5l2 2 4-4',received:'M20 6 9 17l-5-5',
    returned:'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',photos:'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
    ocr:'M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7zM18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z',tpax_error:'M12 4 2.8 19.5h18.4zM12 10v4M12 17h.01',
    tpax_stale:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 9v6M14 9v6',tpax_ok:'M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4'};
  kindIcon.tpax_ai=kindIcon.ocr;
  const symbol=(path,cls='')=>'<svg class="ws-icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  const el=(tag,cls,label)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(label)x.textContent=label;return x;};
  /* Rung nhẹ: Capacitor Haptics (app iOS) -> navigator.vibrate (Android) -> <input switch> (Safari iOS 17.4+).
     Ô switch nằm TRONG bảng vì bảng là dialog modal, phần còn lại của trang bị inert. Lỗi thì bỏ qua. */
  function haptic(strong){
    try{
      const H=window.Capacitor?.Plugins?.Haptics;
      if(typeof H?.impact==='function'){H.impact({style:strong?'MEDIUM':'LIGHT'})?.catch?.(()=>{});return;}
      if(navigator.vibrate?.(strong?14:8))return;
      sheet?.querySelector('[data-inbox-haptic]')?.click();
    }catch(_){}
  }
  const setStatus=(t,error=false)=>{const s=sheet?.querySelector('[data-inbox-status]');if(!s)return;s.textContent=t;s.classList.toggle('is-error',!!t&&error);};
  // Báo lỗi khi bảng đã đóng (lệnh xoá chạy lúc đóng bảng): hiện thông báo nổi + giữ lại để hiện trong bảng ở lần mở sau.
  function floatNote(text){try{const e=document.createElement('div');e.className='al-toast';e.setAttribute('role','alert');e.textContent=text;document.body.appendChild(e);setTimeout(()=>e.remove(),6500);}catch(_){}}
  function paintBar(){
    if(!sheet)return;
    const rows=visible(),unread=rows.filter(x=>!x.read).length;
    const mark=sheet.querySelector('[data-inbox-all]'),wipe=sheet.querySelector('[data-inbox-clear]');
    mark.hidden=!unread;mark.disabled=busy||!unread;
    wipe.hidden=mode!=='ready'||!rows.length;wipe.disabled=busy||!rows.length;
    const sum=sheet.querySelector('[data-inbox-summary]');sum.textContent=unread?unread+' chưa đọc':rows.length+' thông báo';sum.classList.toggle('is-clear',!unread);
    sheet.querySelector('[data-inbox-tools]').hidden=mode!=='ready'||!rows.length;
  }
  function paint(){
    paintBadge();if(!sheet?.open||!home())return;
    paintBar();
    // Đang chạy hiệu ứng xoá/hoàn tác: không dựng lại danh sách giữa chừng (lần tải nền 25 giây có thể gọi paint()).
    if(animating)return;
    const box=sheet.querySelector('[data-inbox-list]'),rows=visible();
    const sign=mode+':'+rows.map(x=>x.id+'/'+x.read).join(',');
    if(box.dataset.sign===sign)return;
    box.dataset.sign=sign;box.replaceChildren();openRow=null;
    if(!rows.length){
      const text={loading:'Đang tải thông báo…',login:'Đăng nhập Giám định từ xa để xem thông báo của bạn.',error:'Chưa tải được thông báo. Hãy thử lại.',ready:'Chưa có thông báo'}[mode];
      const empty=el('div','ci-empty-box');
      if(mode==='ready'){
        const graphic=el('span','ci-empty-icon');graphic.innerHTML=symbol(icons.bell);
        empty.append(graphic,el('strong','ci-empty-title',text),el('p','ci-empty','Thông báo hồ sơ mới sẽ xuất hiện tại đây.'));
      }else empty.append(el('p','ci-empty',text));
      box.append(empty);
      if(mode==='login'||mode==='error'){
        const b=el('button','ci-retry',mode==='login'?'Mở Giám định từ xa':'Thử lại');b.type='button';
        b.addEventListener('click',()=>{if(mode==='login'){sheet?.close();window.updateView?.('remote');}else void load(true);});empty.append(b);
      }
      return;
    }
    for(const g of groups(rows)){
      const sec=el('section','ci-group'),h=el('h3','ci-day'),ul=el('ul','ci-rows');
      const lab=el('span','ci-day-t');lab.innerHTML='<i aria-hidden="true"></i>';lab.append(g.label);h.append(lab,el('span','ci-day-n',g.items.length+' mục'));
      if(g.items.some(x=>!x.read))sec.classList.add('has-unread');
      sec.dataset.day=String(g.key);
      for(const item of g.items)ul.append(row(item));
      sec.append(h,ul);box.append(sec);
    }
  }
  function row(item){
    const li=el('li','ci-row'),btn=el('button',item.read?'ci-item':'ci-item ci-unread');btn.type='button';li.dataset.id=item.id;
    // Ô biểu tượng theo loại; chấm chưa đọc gắn ở góc ô.
    const visual=el('span','ci-ico is-'+tone(item.kind));visual.setAttribute('aria-hidden','true');visual.innerHTML=symbol(kindIcon[item.kind]||icons.bell)+'<i class="ci-dot"></i>';
    /* b410: hồ sơ mới chờ duyệt: số tiền đang trình và kết quả soát tách riêng (tasco-case-notice.js pascPack) */
    const N=window.TascoCaseNotice,pasc=item.kind==='tpax_pasc'&&N?.pascUnpack?N.pascUnpack(item.garage):null,title=pasc?N.pascTitle(pasc.buoc):titles[item.kind];
    const copy=el('span','ci-copy'),head=el('span','ci-head');head.append(el('strong','',title));copy.append(head);
    if(pasc?.tien)copy.append(el('b','ci-money',pasc.tien));
    // Đồng bộ TPAX: ô garage chứa giờ cập nhật được gần nhất (HH:MM dd/mm), không có biển số.
    // AI đọc xong (máy trung gian): ô garage chứa số hồ sơ TPAX, chỉ dùng để mở đúng hồ sơ, không hiện ra.
    const detail=item.kind==='tpax_pasc'?[item.plate,pasc?pasc.garage:item.garage].filter(Boolean).join(' · '):item.kind==='tpax_ai'?[item.plate,'Mở để duyệt kết quả'].filter(Boolean).join(' · '):isTpax(item.kind)?(item.garage?(item.kind==='tpax_ok'?'Cập nhật lại lúc ':'Cập nhật được gần nhất lúc ')+item.garage:''):[item.plate,item.kind==='received'?'':item.garage].filter(Boolean).join(' · ');
    if(pasc?.nguoi)copy.append(el('small','ci-by','Người trình: '+pasc.nguoi));
    if(detail)copy.append(el('small','',detail));
    if(pasc?.soat)copy.append(el('span','ci-tag '+(/^Giấy tờ hợp lệ/.test(pasc.soat)?'is-ok':'is-warn'),pasc.soat));
    const time=el('time','ci-time',ago(item.at));time.dateTime=new Date(item.at).toISOString();time.title=stamp.format(item.at);
    btn.setAttribute('aria-label',[title,pasc?.tien,pasc?.nguoi?'Người trình: '+pasc.nguoi:'',detail,pasc?.soat,item.read?'Đã đọc':'Chưa đọc',stamp.format(item.at)].filter(Boolean).join(', '));
    btn.setAttribute('aria-description','Vuốt sang trái hoặc nhấn Delete để xoá');btn.setAttribute('aria-keyshortcuts','Delete');
    head.append(time);btn.append(visual,copy);
    // Lớp đỏ nằm dưới thẻ, lộ ra khi vuốt; nút chỉ nhận Tab khi dòng đang mở.
    const act=el('div','ci-act');act.setAttribute('aria-hidden','true');
    const kill=el('button','ci-act-btn');kill.type='button';kill.tabIndex=-1;kill.setAttribute('aria-label','Xoá thông báo này');
    kill.innerHTML=symbol(icons.trash)+'<span>Xoá</span>';act.append(kill);
    // Chuột/bàn di: nút thùng rác nhỏ khi rê chuột (CSS chỉ hiện trên thiết bị có hover).
    const quick=el('button','ci-quick');quick.type='button';quick.tabIndex=-1;quick.title='Xoá thông báo';quick.setAttribute('aria-hidden','true');quick.innerHTML=symbol(icons.trash);
    kill.addEventListener('click',e=>{e.stopPropagation();void removeOne(item.id,li);});
    quick.addEventListener('click',e=>{e.stopPropagation();void removeOne(item.id,li);});
    btn.addEventListener('keydown',e=>{if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();void removeOne(item.id,li,{focusNext:true});}});
    btn.addEventListener('click',()=>{
      if(li.dataset.swiped)return;                        // vừa vuốt xong, không tính là chạm mở hồ sơ
      if(openRow){const was=openRow===li;closeRow();if(was)return;}
      if(item.kind==='tpax_pasc'){void markRead([item]);sheet?.close();window.TascoTpaxClaims?.openPasc?.(item.ref);return;}
      if(item.kind==='tpax_ai'){void markRead([item]);sheet?.close();window.TascoTpaxClaims?.openCase?.(String(item.garage||''));return;}
      if(isTpax(item.kind)){void markRead([item]);sheet?.close();window.TascoTpaxClaims?.openFromNotice?.();return;}
      const route=window.TascoNoticeOpen;
      if(!route?.openHistory)return;
      void markRead([item]);sheet?.close();route.openHistory(item.ref);
    });
    li.append(act,btn,quick);swipe(li,btn,item);
    return li;
  }
  /* ---------- Vuốt để xoá (kiểu iOS) ---------- */
  function setX(li,x,animate){
    const card=li.querySelector('.ci-item');if(!card)return;
    card.style.transition=animate&&!calm()?'transform .42s cubic-bezier(.22,1,.36,1)':'none';
    card.style.transform=x?'translate3d('+x+'px,0,0)':'';
    li.style.setProperty('--reveal',String(Math.min(1,Math.max(0,-x/ACT))));
  }
  function closeRow(li=openRow){
    if(!li)return;setX(li,0,true);li.classList.remove('is-open','is-armed');
    const act=li.querySelector('.ci-act');act?.setAttribute('aria-hidden','true');const b=act?.querySelector('button');if(b)b.tabIndex=-1;
    if(openRow===li)openRow=null;
  }
  function openAt(li){
    if(openRow&&openRow!==li)closeRow(openRow);
    setX(li,-ACT,true);li.classList.add('is-open');li.classList.remove('is-armed');
    const act=li.querySelector('.ci-act');act.setAttribute('aria-hidden','false');act.querySelector('button').tabIndex=0;openRow=li;
  }
  function swipe(li,card,item){
    let id=null,x0=0,y0=0,base=0,x=0,lock='',armed=false,lastX=0,lastT=0,v=0;
    card.addEventListener('pointerdown',e=>{
      if(id!==null||(e.pointerType==='mouse'&&e.button!==0))return;
      id=e.pointerId;x0=lastX=e.clientX;y0=e.clientY;lastT=e.timeStamp;v=0;base=li.classList.contains('is-open')?-ACT:0;x=base;lock='';armed=false;
    });
    card.addEventListener('pointermove',e=>{
      if(e.pointerId!==id)return;
      const dx=e.clientX-x0,dy=e.clientY-y0;
      if(!lock){
        if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
        if(Math.abs(dx)>Math.abs(dy)*1.15){lock='x';try{card.setPointerCapture(id);}catch(_){}if(openRow&&openRow!==li)closeRow(openRow);li.classList.add('is-dragging');}
        else{lock='y';id=null;return;}                    // cuộn dọc: trả lại cho trình duyệt
      }
      e.preventDefault();
      const w=li.clientWidth||320;let nx=base+dx;
      if(nx>0)nx=Math.min(28,nx*.2);                      // kéo sang phải: co giãn nhẹ, không có thao tác
      else if(nx<-w)nx=-w+(nx+w)*.25;
      const dt=Math.max(1,e.timeStamp-lastT);v=v*.4+((e.clientX-lastX)/dt)*.6;lastX=e.clientX;lastT=e.timeStamp;x=nx;
      setX(li,nx,false);
      const arm=nx<-Math.max(ACT*1.6,w*.55);              // vuốt quá nửa dòng = xoá luôn khi thả tay
      if(arm!==armed){armed=arm;li.classList.toggle('is-armed',arm);if(arm)haptic(true);}
    });
    const end=e=>{
      if(e.pointerId!==id)return;id=null;li.classList.remove('is-dragging');
      if(lock!=='x')return;
      li.dataset.swiped='1';setTimeout(()=>{delete li.dataset.swiped;},380);
      if(e.type==='pointercancel'){if(base)openAt(li);else closeRow(li);return;}
      if(armed||(v<-1.4&&x<-ACT)){void removeOne(item.id,li);return;}
      if(x<-ACT*.45||(v<-.35&&x<-24))openAt(li);else closeRow(li);
    };
    card.addEventListener('pointerup',end);card.addEventListener('pointercancel',end);
  }
  /* ---------- Hiệu ứng (b435) ----------
     Chỉ dùng transform/opacity cho thẻ (không blur, không làm mờ thẻ phủ lên lớp đỏ) để mượt trên iPhone.
     - Đã vuốt (thẻ đang lệch/đang mở): thẻ trượt nốt ra khỏi mép trái, lớp đỏ đặc phía sau với thùng rác nảy nhẹ,
       rồi dòng khép lại; lớp đỏ mờ nhanh khi khép nên không còn "vạch đỏ co lại".
     - Không vuốt (nút rê chuột, phím Delete, Xoá tất cả): thẻ thu nhỏ nhẹ, lùi trái và tan đi, rồi dòng khép lại.
     - Dòng cuối của một ngày bị xoá: tiêu đề ngày khép cùng lúc.
     Bảng có chiều cao cố định nên khi dòng khép, mép trên bảng đứng yên (trước đây cả bảng tụt xuống). */
  const done=a=>a?.finished?.catch(()=>{})||Promise.resolve();
  const EASE_OUT='cubic-bezier(.32,.72,0,1)',EASE_GAP='cubic-bezier(.4,0,.2,1)';
  function collapse(node,{delay=0,duration=300,gap}={}){
    const h=node.getBoundingClientRect().height;gap=gap||getComputedStyle(node).marginBottom||'0px';
    return done(node.animate([{height:h+'px',marginBottom:gap},{height:'0px',marginBottom:'0px'}],{duration,delay,easing:EASE_GAP,fill:'forwards'}));
  }
  function animateOut(lis,{stagger=0}={}){
    animating++;
    const reduced=calm(),set=new Set(lis);
    // Ngày nào sẽ hết dòng sau lần xoá này: khép luôn thẻ ngày.
    const days=[...new Set(lis.map(li=>li.closest('.ci-group')).filter(Boolean))].filter(g=>[...g.querySelectorAll('.ci-row')].every(r=>set.has(r)));
    const jobs=lis.map((li,i)=>{
      const card=li.querySelector('.ci-item'),act=li.querySelector('.ci-act');
      const from=card?getComputedStyle(card).transform:'none',swiped=from!=='none'&&from!=='matrix(1, 0, 0, 1, 0, 0)';
      li.classList.add('is-leaving');li.style.pointerEvents='none';
      if(reduced){
        return done(li.animate([{opacity:1},{opacity:0}],{duration:160,fill:'forwards'})).then(()=>collapse(li,{duration:1}));
      }
      const delay=Math.min(i,8)*stagger;
      if(swiped){
        li.classList.add('is-armed');li.style.setProperty('--reveal','1');
        const w=li.clientWidth||360;
        const slide=card.animate([{transform:from},{transform:'translate3d('+(-w-24)+'px,0,0)'}],{duration:260,delay,easing:EASE_OUT,fill:'forwards'});
        const glyph=act?.querySelector('.ws-icon')?.animate([{transform:'scale(1)'},{transform:'scale(1.22) rotate(-8deg)',offset:.45},{transform:'scale(.9)'}],{duration:300,delay,easing:'ease-out',fill:'forwards'});
        const fade=act?.animate([{opacity:1},{opacity:0}],{duration:200,delay:delay+150,easing:'ease-in',fill:'forwards'});
        return Promise.all([done(slide),done(glyph),done(fade),collapse(li,{delay:delay+200,duration:320})]);
      }
      act?.style.setProperty('visibility','hidden');
      const out=card.animate([{transform:'none',opacity:1},{transform:'translate3d(-18px,0,0) scale(.96)',opacity:0}],{duration:220,delay,easing:EASE_GAP,fill:'forwards'});
      return Promise.all([done(out),collapse(li,{delay:delay+150,duration:300})]);
    });
    // Ngày hết dòng: cả thẻ ngày mờ đi rồi khép lại.
    days.forEach(g=>{
      const last=Math.min(lis.length-1,8)*stagger;
      if(reduced){jobs.push(done(g.animate([{opacity:1},{opacity:0}],{duration:160,fill:'forwards'})).then(()=>collapse(g,{duration:1})));return;}
      jobs.push(done(g.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.98)'}],{duration:240,delay:last+160,easing:EASE_GAP,fill:'forwards'})),collapse(g,{delay:last+300,duration:320}));
    });
    return Promise.all(jobs).finally(()=>{animating=Math.max(0,animating-1);});
  }
  // Hoàn tác: dòng mở ra từ chiều cao 0, thẻ hiện lại từ trái (thu nhỏ nhẹ -> đúng cỡ), không nảy.
  function animateIn(ids){
    if(!sheet||calm())return;
    const lis=ids.map(id=>sheet.querySelector('.ci-row[data-id="'+id+'"]')).filter(Boolean);
    lis.forEach((li,i)=>{
      const h=li.getBoundingClientRect().height,delay=Math.min(i,8)*36;
      li.animate([{height:'0px',marginBottom:'0px'},{height:h+'px',marginBottom:'6px'}],{duration:320,delay,easing:EASE_GAP,fill:'backwards'});
      li.querySelector('.ci-item')?.animate([{transform:'translate3d(-18px,0,0) scale(.96)',opacity:0},{transform:'none',opacity:1}],{duration:360,delay:delay+60,easing:EASE_OUT,fill:'backwards'});
    });
  }
  function emptyIn(){
    const box=sheet?.querySelector('.ci-empty-box');if(!box||calm())return;
    box.animate([{opacity:0,transform:'translateY(10px) scale(.96)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
    box.querySelector('.ci-empty-icon')?.animate([{transform:'rotate(0)'},{transform:'rotate(14deg)'},{transform:'rotate(-10deg)'},{transform:'rotate(6deg)'},{transform:'rotate(0)'}],{duration:700,delay:160,easing:'ease-out'});
  }
  /* ---------- Xoá + hoàn tác ---------- */
  async function removeOne(id,li,{focusNext=false}={}){
    const item=list.find(x=>x.id===id);
    if(!item||hidden.has(id)||!session||busy)return;
    const all=[...(sheet?.querySelectorAll('.ci-row')||[])],at=all.indexOf(li);
    const next=focusNext&&at>=0?(all[at+1]||all[at-1])?.dataset.id:'';
    flushUndo();haptic(true);setStatus('');
    if(openRow===li)openRow=null;
    hidden.add(id);paintBadge();paintBar();
    stage([item],{all:false});
    if(li&&li.isConnected)await animateOut([li]);
    paint();
    if(!visible().length)emptyIn();
    if(next)sheet?.querySelector('.ci-row[data-id="'+next+'"] .ci-item')?.focus({preventScroll:false});
    else if(focusNext)sheet?.querySelector('[data-inbox-history-tab]')?.focus();
  }
  async function removeAll(){
    const rows=visible();if(!rows.length||!session||busy)return;
    flushUndo();haptic(true);setStatus('');closeRow();
    const cutoff=rows.reduce((m,x)=>x.id>m?x.id:m,'');
    rows.forEach(x=>hidden.add(x.id));paintBadge();paintBar();
    stage(rows,{all:true,cutoff});
    const lis=[...(sheet?.querySelectorAll('.ci-row')||[])];
    if(lis.length)await animateOut(lis,{stagger:42});
    paint();emptyIn();
  }
  function stage(items,{all,cutoff=''}){
    const batch={items,ids:items.map(x=>x.id),all,cutoff,seq:epoch,ctx:session,timer:0};
    batch.timer=setTimeout(()=>{if(undo===batch)flushUndo();},UNDO_MS);
    undo=batch;showToast(all?'Đã xoá '+items.length+' thông báo':'Đã xoá thông báo');
  }
  function flushUndo(){
    if(!undo)return;const b=undo;undo=null;clearTimeout(b.timer);hideToast();void commit(b);
  }
  function undoLast(){
    if(!undo)return;const b=undo;undo=null;clearTimeout(b.timer);hideToast();haptic(false);
    if(b.seq!==epoch)return;
    b.ids.forEach(id=>hidden.delete(id));
    const box=sheet?.querySelector('[data-inbox-list]');if(box)delete box.dataset.sign;
    paint();animateIn(b.ids);
  }
  async function commit(b){
    const ok=new Set();
    try{
      const {api,uid}=b.ctx||{};
      if(!api||!UID.test(uid||''))throw Error('context');
      const url=await api.url('/caseNoticeInbox/'+encodeURIComponent(uid)+'/items');
      if(api.me()?.uid!==uid)throw Error('context');
      let keys=b.ids.slice();
      if(b.all){
        // Gồm cả các mục cũ hơn 60 mục đang hiện (chỉ đọc khoá, không tải nội dung).
        const r=await fetch(url+'&shallow=true',{cache:'no-store',signal:AbortSignal.timeout(12000)});
        if(!r.ok)throw Object.assign(Error('read'),{status:r.status});
        keys=[...new Set([...keys,...sweep(Object.keys((await r.json())||{}),b.cutoff)])];
      }
      for(let i=0;i<keys.length;i+=200){
        const part=keys.slice(i,i+200);
        const r=await fetch(url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(removal(part)),signal:AbortSignal.timeout(12000)});
        if(!r.ok)throw Object.assign(Error('delete'),{status:r.status});
        part.forEach(k=>ok.add(k));
      }
    }catch(err){
      if(b.seq!==epoch)return;
      ok.forEach(k=>gone.add(k));
      const back=b.ids.filter(id=>!ok.has(id));
      back.forEach(id=>hidden.delete(id));list=list.filter(x=>!gone.has(x.id));
      const box=sheet?.querySelector('[data-inbox-list]');if(box)delete box.dataset.sign;
      paint();animateIn(back);
      const denied=err?.status===401||err?.status===403;
      const msg=denied?'Chưa xoá được: Firebase Rules chưa cho phép xoá thông báo (mã '+err.status+'). Thông báo đã được giữ lại.':'Chưa xoá được thông báo'+(err?.status?' (mã '+err.status+')':'')+'. Bạn thử lại nhé.';
      if(sheet?.open)setStatus(msg,true);else{failNote=msg;floatNote(msg);}
      return;
    }
    if(b.seq!==epoch)return;
    ok.forEach(k=>{gone.add(k);hidden.delete(k);});
    list=list.filter(x=>!gone.has(x.id));paint();
  }
  /* ---------- Thanh hoàn tác + xác nhận xoá tất cả ---------- */
  let toastTimer=0;
  function showToast(text){
    const t=sheet?.querySelector('[data-inbox-toast]');if(!t)return;
    clearTimeout(toastTimer);
    t.querySelector('[data-toast-text]').textContent=text;
    const bar=t.querySelector('.ci-toast-bar');
    t.hidden=false;t.classList.remove('is-out');
    bar.style.animation='none';void bar.offsetWidth;bar.style.animation='';
    if(!calm())t.animate([{opacity:0,transform:'translateY(18px) scale(.94)'},{opacity:1,transform:'translateY(-2px) scale(1.01)',offset:.7},{opacity:1,transform:'none'}],{duration:440,easing:'cubic-bezier(.22,1,.36,1)'});
  }
  function hideToast(){
    const t=sheet?.querySelector('[data-inbox-toast]');if(!t||t.hidden)return;
    if(calm()){t.hidden=true;return;}
    t.classList.add('is-out');clearTimeout(toastTimer);toastTimer=setTimeout(()=>{if(t.classList.contains('is-out'))t.hidden=true;},220);
  }
  function askClearAll(){
    const c=sheet?.querySelector('[data-inbox-confirm]'),n=visible().length;if(!c||!n||busy)return;
    closeRow();
    c.querySelector('[data-confirm-text]').textContent=n+' thông báo sẽ bị xoá khỏi chuông trên mọi thiết bị của bạn. Bạn vẫn hoàn tác được trong 5 giây.';
    c.hidden=false;
    if(!calm()){
      c.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'});
      c.querySelector('.ci-confirm-card').animate([{transform:'translateY(100%)'},{transform:'none'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    c.querySelector('[data-confirm-no]').focus();
  }
  function closeConfirm(then){
    const c=sheet?.querySelector('[data-inbox-confirm]');if(!c||c.hidden){then?.();return;}
    const finish=()=>{c.hidden=true;then?.();};
    if(calm()){finish();return;}
    c.animate([{opacity:1},{opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'});
    done(c.querySelector('.ci-confirm-card').animate([{transform:'none'},{transform:'translateY(100%)'}],{duration:220,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'}))
      .then(()=>{c.getAnimations({subtree:true}).forEach(a=>a.cancel());finish();});
  }
  async function load(force=false){
    if(!home()||reading||busy||(!force&&Date.now()-cachedAt<20000))return;
    const seq=epoch,revision=mutation;reading=true;
    try{
      const api=await window.TascoWeekly?.askBridge?.();
      if(seq!==epoch)return;
      const uid=api?.me?.()?.uid;
      if(!UID.test(uid||'')){
        session=null;list=[];mode='login';return;
      }
      if(session?.uid!==uid){list=[];paint();}
      session={api,uid};const current=session;
      const url=await api.url('/caseNoticeInbox/'+encodeURIComponent(uid)+'/items');
      if(seq!==epoch||api.me()?.uid!==uid)return;
      const response=await fetch(url+'&orderBy=%22%24key%22&limitToLast=60',{cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error('read');
      const rows=parse(await response.json());
      if(seq!==epoch||revision!==mutation||session!==current||api.me()?.uid!==uid)return;
      list=rows.filter(x=>!gone.has(x.id));mode='ready';cachedAt=Date.now();
    }catch(_){if(seq===epoch)mode='error';}
    finally{if(seq===epoch){reading=false;paint();}}
  }
  async function markRead(items){
    const patch=changes(items.filter(x=>!hidden.has(x.id)&&!gone.has(x.id))),active=session,seq=epoch;
    if(!active||busy||!Object.keys(patch).length)return;
    busy=true;mutation++;paint();
    try{
      const {api,uid}=active,url=await api.url('/caseNoticeInbox/'+encodeURIComponent(uid)+'/items');
      if(seq!==epoch||active!==session||api.me()?.uid!==uid)return;
      const result=await fetch(url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch),signal:AbortSignal.timeout(12000)});
      if(!result.ok)throw Error('write');
      if(seq===epoch&&active===session&&api.me()?.uid===uid)for(const item of list)if(Object.hasOwn(patch,item.id+'/read'))item.read=true;
    }catch(_){if(seq===epoch&&sheet?.open)setStatus('Chưa đánh dấu được. Bạn thử lại nhé.');}
    finally{if(seq===epoch){busy=false;paint();}}
  }
  function setupPreferences(d){
    const find=sel=>d.querySelector(sel);
    const panel=find('[data-inbox-settings]'),history=find('[data-inbox-history]');
    const toggle=find('[data-inbox-gear]'),inboxTab=find('[data-inbox-history-tab]');
    const status=find('[data-inbox-pref-status]'),fields=find('[data-inbox-pref-fields]');
    const master=find('[data-inbox-pref-master]'),save=find('[data-inbox-pref-save]'),retry=find('[data-inbox-pref-retry]');
    const inputs=Array.from(fields.querySelectorAll('[data-inbox-pref-key]'));
    let auth=null, preferences=null, pending=false, serial=0, previous=null;
    const raw=()=>Object.fromEntries(inputs.map(input=>[input.dataset.inboxPrefKey,input.checked]));
    const equal=(a,b)=>a&&b&&PREF_KEYS.every(key=>a[key]===b[key]);
    const alive=()=>sheet===d&&d.open&&!panel.hidden&&home();
    const same=(context,request)=>alive()&&serial===request&&context.seq===epoch&&context.api.me()?.uid===context.uid;
    function paintPrefs(){
      const val=raw();
      master.checked=Object.values(val).some(Boolean);
      fields.disabled=pending||!preferences;
      save.disabled=pending||!preferences||!!equal(preferences,val);
      toggle.disabled=inboxTab.disabled=pending&&!!auth;
    }
    function values(settings){for(const input of inputs)input.checked=settings[input.dataset.inboxPrefKey];paintPrefs();}
    async function ask(context,path,request,init={}){
      const url=await context.api.url('/caseWebPushWindows/'+encodeURIComponent(context.uid)+path);
      if(!same(context,request))throw Error('context');
      const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000),...init});
      if(!response.ok){await response.body?.cancel?.().catch(()=>{});const e=Error('request');e.status=response.status;throw e;}
      const result=await response.json();
      if(!same(context,request))throw Error('context');
      return result;
    }
    async function refresh(){
      const request=++serial,seq=epoch;
      pending=true;preferences=null;previous=null;auth=null;fields.hidden=true;retry.hidden=true;
      status.textContent='Đang tải cài đặt…';paintPrefs();
      try{
        const prefs=window.TascoNoticePreferences;
        const api=await window.TascoWeekly?.askBridge?.(),uid=api?.me?.()?.uid;
        if(!alive()||request!==serial||seq!==epoch)return;
        if(!UID.test(uid||'')){status.textContent='Đăng nhập Giám định từ xa trước khi chỉnh thông báo.';retry.hidden=false;return;}
        const context={api,uid,seq};
        const [config,saved]=await Promise.all([ask(context,'/config',request),ask(context,'/preferences',request)]);
        if(typeof config?.publicKey!=='string'||!config.publicKey){status.textContent='Tài khoản này chưa được thiết lập nhận thông báo.';return;}
        auth=context;preferences=prefs.normalize(saved);fields.hidden=false;values(preferences);
        status.textContent='';
      }catch(_){if(alive()&&request===serial){status.textContent='Không tải được cài đặt. Bạn thử lại nhé.';retry.hidden=false;}}
      finally{if(alive()&&request===serial){pending=false;paintPrefs();}}
    }
    function select(settings){
      if((pending&&auth)||settings===!panel.hidden)return;
      panel.hidden=!settings;history.hidden=settings;d.dataset.view=settings?'settings':'history';
      toggle.setAttribute('aria-pressed',String(settings));
      inboxTab.setAttribute('aria-pressed',String(!settings));
      if(settings){
        const hasDraft=preferences&&auth?.seq===epoch&&auth.api.me()?.uid===auth.uid&&!equal(preferences,raw());
        if(!hasDraft)void refresh();
      }else ++serial;
    }
    toggle.addEventListener('click',()=>select(true));
    inboxTab.addEventListener('click',()=>select(false));
    retry.addEventListener('click',()=>void refresh());
    master.addEventListener('change',()=>{
      const selected=raw();
      if(master.checked)values(previous||window.TascoNoticePreferences.defaults);
      else {previous=selected;values(Object.fromEntries(PREF_KEYS.map(key=>[key,false])));}
    });
    for(const input of inputs)input.addEventListener('change',paintPrefs);
    save.addEventListener('click',async()=>{
      if(save.disabled||!auth)return;
      const context=auth,request=++serial,next=raw();
      if(!same(context,request)){void refresh();return;}
      pending=true;status.textContent='Đang lưu…';status.classList.remove('is-error');paintPrefs();
      try{
        const stored=await ask(context,'/preferences',request,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)});
        if(!equal(next,stored))throw Error('not confirmed');
        preferences=next;
        status.textContent=Object.values(next).some(Boolean)?'Đã lưu cài đặt.':'Đã tắt thông báo mới. Lịch sử vẫn giữ nguyên.';
      }catch(e){
        // Báo rõ Firebase từ chối hay chỉ mất mạng, không im lặng.
        const why=[400,401,403].includes(e?.status)?'Firebase từ chối lưu cài đặt này (mã '+e.status+'). Cài đặt cũ vẫn giữ nguyên.'
          :e?.name==='TimeoutError'||e instanceof TypeError?'Mất kết nối nên chưa lưu được. Bạn thử lưu lại.'
          :e?.message==='not confirmed'?'Firebase chưa xác nhận đúng cài đặt vừa lưu. Bạn thử lưu lại.'
          :'Chưa lưu được cài đặt. Bạn thử lưu lại.';
        if(alive()&&request===serial){status.textContent=why;status.classList.add('is-error');}
      }finally{if(alive()&&request===serial){pending=false;paintPrefs();}}
    });
  }
  const prefsPanel='<section id="ciSettings" class="ci-settings ci-pane" data-inbox-settings aria-label="Cài đặt thông báo" hidden>'+
    '<header class="ci-settings-intro"><h3>Nhận thông báo</h3><p>Áp dụng cho tài khoản này trên mọi thiết bị. Lịch sử cũ vẫn được giữ.</p></header>'+
    '<fieldset data-inbox-pref-fields hidden disabled><label class="ci-pref-row ci-pref-main"><span>Nhận thông báo hồ sơ<small>Khi bật lại, mặc định nhận hoàn thành và trả hồ sơ.</small></span><input type="checkbox" role="switch" aria-label="Nhận thông báo hồ sơ" data-inbox-pref-master></label><div class="ci-pref-categories" role="group" aria-label="Loại thông báo">'+
    PREF_KEYS.map(key=>'<label class="ci-pref-row"><span>'+titles[key]+'</span><input type="checkbox" role="switch" data-inbox-pref-key="'+key+'"></label>').join('')+
    '</div><p class="ci-pref-note">Thông báo đồng bộ TPAX (lỗi, dừng, chạy lại) luôn bật, không cần chỉnh ở đây.</p><button type="button" class="ci-pref-save" data-inbox-pref-save disabled>Lưu cài đặt</button></fieldset>'+
    '<p class="ci-pref-status" data-inbox-pref-status role="status"></p><button type="button" class="ci-retry" data-inbox-pref-retry hidden>Thử tải lại</button></section>';
  function open(){
    if(!home()||sheet?.open)return;
    const d=el('dialog','ci-sheet'),trigger=$('[data-case-inbox]');
    d.setAttribute('aria-labelledby','ciTitle');
    /* b435: đầu bảng gọn: [Quay lại] Tiêu đề + dòng phụ [Cài đặt] [Đóng]. Hai nút Lịch sử/Cài đặt giữ nguyên data-* để setupPreferences dùng như cũ. */
    d.innerHTML='<header class="ci-header"><div class="ci-grab" aria-hidden="true"></div><div class="ci-heading">'+
      '<button type="button" class="ci-icon-btn ci-back" data-inbox-history-tab aria-pressed="true" aria-controls="ciHistory" aria-label="Quay lại thông báo">'+symbol(icons.back)+'</button>'+
      '<div class="ci-heading-label"><span class="ci-eyebrow">TRUNG TÂM THÔNG BÁO</span><h2 id="ciTitle" tabindex="-1"><span class="ci-t-main">Thông báo</span><span class="ci-t-set">Cài đặt thông báo</span></h2></div>'+
      '<button type="button" class="ci-icon-btn ci-gear" data-inbox-gear aria-pressed="false" aria-controls="ciSettings" aria-label="Cài đặt thông báo">'+symbol(icons.gear)+'</button>'+
      '<button type="button" class="ci-icon-btn ci-close" data-inbox-close aria-label="Đóng">'+symbol(icons.close)+'</button></div></header>'+
      '<section id="ciHistory" class="ci-pane" data-inbox-history aria-label="Lịch sử thông báo">'+
      // Hàng thao tác gọn ngay dưới đầu bảng: số chưa đọc bên trái, Đọc tất cả · Xoá tất cả bên phải (kiểu chữ "Tất cả ›" ở trang chủ).
      '<div class="ci-tools" data-inbox-tools hidden><span class="ci-sub" data-inbox-summary></span><span class="ci-tools-act"><button type="button" class="ci-link ci-read" data-inbox-all hidden disabled>'+symbol(icons.check)+'Đọc tất cả</button><button type="button" class="ci-link ci-clear" data-inbox-clear hidden disabled>'+symbol(icons.trash)+'Xoá tất cả</button></span></div>'+
      '<div data-inbox-status class="ci-status" role="status"></div><div data-inbox-list class="ci-list"></div>'+
      '<div class="ci-toast" data-inbox-toast role="status" hidden><span data-toast-text></span><button type="button" data-toast-undo>Hoàn tác</button><i class="ci-toast-bar" aria-hidden="true"></i></div></section>'+prefsPanel+
      '<div class="ci-confirm" data-inbox-confirm hidden><div class="ci-confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="ciCfT" aria-describedby="ciCfD"><span class="ci-confirm-icon" aria-hidden="true">'+symbol(icons.trash)+'</span><h4 id="ciCfT">Xoá tất cả thông báo?</h4><p id="ciCfD" data-confirm-text></p><div class="ci-confirm-actions"><button type="button" data-confirm-no>Huỷ</button><button type="button" class="is-danger" data-confirm-yes>Xoá tất cả</button></div></div></div>'+
      '<label class="ci-haptic" data-inbox-haptic aria-hidden="true"><input type="checkbox" switch tabindex="-1"></label>';
    d.querySelector('[data-inbox-close]').addEventListener('click',()=>d.close());
    d.querySelector('[data-inbox-all]').addEventListener('click',()=>{setStatus('');void markRead(visible());});
    d.querySelector('[data-inbox-clear]').addEventListener('click',askClearAll);
    d.querySelector('[data-confirm-no]').addEventListener('click',()=>closeConfirm(()=>d.querySelector('[data-inbox-clear]')?.focus()));
    d.querySelector('[data-confirm-yes]').addEventListener('click',()=>closeConfirm(()=>{void removeAll();}));
    d.querySelector('[data-inbox-confirm]').addEventListener('click',e=>{if(e.target===e.currentTarget)closeConfirm();});
    d.querySelector('[data-toast-undo]').addEventListener('click',undoLast);
    // Chạm ra ngoài dòng đang mở thì đóng dòng đó (giống iOS).
    d.addEventListener('pointerdown',e=>{if(openRow&&!openRow.contains(e.target))closeRow();},true);
    // Esc: đang hỏi xác nhận thì chỉ đóng hộp xác nhận, không đóng cả bảng.
    d.addEventListener('cancel',e=>{const c=d.querySelector('[data-inbox-confirm]');if(c&&!c.hidden){e.preventDefault();closeConfirm();}});
    d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
    // Đóng bảng khi còn thời gian hoàn tác: xoá luôn trên Firebase.
    d.addEventListener('close',()=>{flushUndo();openRow=null;animating=0;d.remove();if(sheet===d)sheet=null;if(home())trigger?.focus({preventScroll:true});});
    setupPreferences(d);sheet=d;document.body.append(d);d.showModal();d.querySelector('#ciTitle').focus({preventScroll:true});paint();
    if(failNote){setStatus(failNote,true);failNote='';}
    void load(true);
  }
  window.TascoCaseInbox={open,setUser,reset};
  const onContext=()=>{if(document.hidden)flushUndo();if(!home()&&sheet?.open)sheet.close();void load();};
  window.addEventListener('tasco:notice-view',onContext);
  window.addEventListener('pagehide',flushUndo);
  new MutationObserver(()=>{if(!home()&&sheet?.open)sheet.close();}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  window.addEventListener('tasco:case-web-push-session',()=>{if(!reading)void load(true);});
  document.addEventListener('visibilitychange',onContext);
  setInterval(()=>{void load();},25000);
  void load();
})();
