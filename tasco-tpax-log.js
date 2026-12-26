/* Lịch sử & chat hồ sơ TPAX (b227): xử lý dữ liệu và dựng HTML. Gọi máy trung gian, mở bảng nằm ở tasco-tpax-claims.js */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxLog=api;})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
  const p2=n=>String(n).padStart(2,'0');
  /* TPAX trả "25/12/2026 00:15", "00:15 25/12/2026", ISO hoặc 20261225: đọc được thì có giờ/ngày riêng, không thì giữ nguyên chữ */
  function when(s){
    s=String(s??'').trim();const raw=s;let y,m,d,x;
    /* Tin chat TPAX ghi liền 14 số: 20261218140155 */
    s=s.replace(/^(20\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\d{0,3}$/,(_,Y,M,D,h,i,c)=>Y+'-'+M+'-'+D+' '+h+':'+i+':'+(c||'00'));
    if((x=/(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s)))[d,m,y]=[+x[1],+x[2],+x[3]];
    else if((x=/(\d{4})-(\d{2})-(\d{2})/.exec(s)))[y,m,d]=[+x[1],+x[2],+x[3]];
    else if((x=/^(20\d{2})(\d{2})(\d{2})(?!\d)/.exec(s)))[y,m,d]=[+x[1],+x[2],+x[3]];
    if(!y||m<1||m>12||d<1||d>31)return {raw,day:'',hm:'',ts:0};
    const rest=s.replace(x[0],' '),h=/(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(rest)||[];let hh=+(h[1]||0);
    if(/\bPM\b/i.test(rest)&&hh<12)hh+=12;if(/\bAM\b/i.test(rest)&&hh===12)hh=0;
    return {raw,day:y+'-'+p2(m)+'-'+p2(d),hm:h[1]?p2(hh)+':'+h[2]:'',ts:Date.UTC(y,m-1,d,hh,+(h[2]||0),+(h[3]||0))};
  }
  const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
  function dayLabel(day,now=new Date()){
    if(!day)return 'Không rõ ngày';const y=new Date(now);y.setDate(y.getDate()-1);const [a,b,c]=day.split('-');
    return (day===iso(now)?'Hôm nay · ':day===iso(y)?'Hôm qua · ':'')+c+'/'+b+'/'+a;
  }
  /* Xếp theo thời gian; cùng phút thì giữ thứ tự TPAX trả (tự nhận chiều của danh sách) */
  function order(list,newest){
    const a=(list||[]).map((o,i)=>({...o,w:when(o.t),i})),k=a.filter(o=>o.w.ts);
    const desc=k.length>1&&k[0].w.ts>k[k.length-1].w.ts,s=newest?-1:1;
    return a.sort((x,y)=>(x.w.ts-y.w.ts)*s||(desc?-1:1)*(x.i-y.i)*s);
  }
  /* TPAX để trống loại thao tác (hanh_dong) nên phân nhóm theo nội dung; nhóm đứng trước được xét trước */
  const KIND=[
    ['xoa','Xóa, hủy',/^\s*(đã\s+)?(xóa|xoá|hủy|huỷ)|gỡ bỏ/],
    ['duyet','Duyệt giá',/trình|duyệt|phương án|báo giá|tính toán|bảo lãnh|thanh toán/],
    ['giay','Giấy tờ',/chứng từ|giấy tờ|tài liệu|hình ảnh|tải ảnh|bổ sung/],
    ['nhan','Tiếp nhận',/tiếp nhận|phân công|chuyển|lấy số hồ sơ|mở hồ sơ|tin vụ tổn thất/],
    ['gd','Giám định',/giám định|hiện trường|tổn thất|hạng mục/],
    ['khac','Khác',/^/]];
  const kindOf=e=>{const t=String(e.x||'').normalize('NFC').toLowerCase();return String(e.a||'').toUpperCase()==='DELETE'?KIND[0]:KIND.find(k=>k[2].test(t));};
  function events(list,{kind='',q=''}={}){
    const f=fold(q.trim());
    return order(list,true).filter(e=>(!kind||kindOf(e)[0]===kind)&&(!f||fold(e.x+' '+e.n+' '+e.t).includes(f)));
  }
  const counts=list=>(list||[]).reduce((c,e)=>{const k=kindOf(e)[0];c[k]=(c[k]||0)+1;return c;},{});
  /* Cùng người, cùng phút, cùng nội dung liền nhau: gộp một dòng "× n" */
  function group(evs){
    const days=[];
    for(const e of evs){
      let d=days[days.length-1];if(!d||d.day!==e.w.day)days.push(d={day:e.w.day,items:[]});
      const l=d.items[d.items.length-1];
      if(l&&l.x===e.x&&l.n===e.n&&l.t===e.t&&l.a===e.a)l.c++;else d.items.push({...e,c:1});
    }
    return days;
  }
  const IC={xoa:'<path d="M6 7h12M9 7V5h6v2m-8 0 1 12h8l1-12"/>',duyet:'<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',giay:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',nhan:'<path d="M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5h-5l-1.5 2.500h-3L9 13z"/><path d="M12 3v7m-3-3 3 3 3-3"/>',gd:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/>',khac:'<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8.5"/>'};
  IC.no='<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>';IC.note='<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>';
  const ic=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  function eventsHtml(list,o={}){
    const g=group(events(list,o));
    if(!g.length)return '<div class="tp-lg-empty">'+ic(IC.khac)+'<b>'+((list||[]).length?'Không có thay đổi nào khớp':'Chưa có thay đổi nào')+'</b></div>';
    return g.map(d=>'<section class="tp-lg-day"><h5>'+esc(dayLabel(d.day,o.now))+'<small>'+d.items.reduce((n,x)=>n+x.c,0)+'</small></h5><ol>'+d.items.map(e=>{const [k,l]=kindOf(e);
      /* Dòng từ chối: tô đỏ, tách lý do thành ô riêng */
      const no=/từ chối/i.test(String(e.x||'').normalize('NFC')),cut=no?/^([^:]*từ chối[^:]*):\s*([\s\S]+)$/i.exec(String(e.x).normalize('NFC')):null,note=!no&&k==='khac'&&/^\s*lưu|đề xuất/i.test(String(e.x||'').normalize('NFC'));
      return '<li><i class="tp-lg-i is-'+(no?'tu-choi':k)+'" title="'+l+'">'+ic(no?IC.no:note?IC.note:IC[k])+'</i><div><p>'+esc(cut?cut[1]:e.x)+(e.c>1?' <em>× '+e.c+'</em>':'')+'</p>'+(cut?'<p class="tp-lg-why">'+esc(cut[2])+'</p>':'')+'<small><b>'+esc(e.n||'Hệ thống')+'</b><time>'+esc(e.w.hm||(e.w.day?'':e.w.raw))+'</time></small></div></li>';}).join('')+'</ol></section>').join('');
  }
  function chipsHtml(list,kind){
    const c=counts(list);return [['','Tất cả',(list||[]).length],...['nhan','gd','giay','duyet','xoa','khac'].map(k=>[k,KIND.find(x=>x[0]===k)[1],c[k]])].filter(x=>!x[0]||x[2]).map(([k,l,n])=>'<button type="button" data-lg-k="'+k+'" aria-pressed="'+(k===kind)+'">'+l+'<small>'+(n||0)+'</small></button>').join('');
  }
  const initials=n=>{const w=String(n||'').split(/[\s@._]+/).filter(Boolean);return ((w.length>1?w[w.length-2][0]:'')+(w[w.length-1]||'?')[0]).toUpperCase();};
  /* Tệp của tin: cùng cách đặt đường dẫn với extension (case-log-jobs.js, filePath) */
  const EXT=['jpg','jpeg','png','gif','webp','pdf','doc','docx','xls','xlsx'];
  const extOf=n=>(/\.([a-z0-9]{2,5})$/i.exec(String(n||''))?.[1]||'').toLowerCase(),isImg=n=>/^(jpe?g|png|gif|webp)$/.test(extOf(n));
  const slug=so=>String(so).replace(/[^A-Za-z0-9_-]/g,'_');
  const filePath=(so,id,f)=>'f/'+slug(so)+'/'+id+'_'+f.s+'.'+(EXT.includes(extOf(f.n))?extOf(f.n):'bin');
  const filesIn=(so,v)=>(v?.chat||[]).flatMap(m=>(m.f||[]).filter(f=>!f.m).map(f=>({m,f,p:filePath(so,m.id,f)})));
  const FIC='<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',WARN='<path d="M12 8v5m0 3v.1"/><path d="M12 3 2.5 20h19z"/>';
  function filesHtml(so,m,st){
    if(!m.f?.length)return '';
    const at=f=>st(filePath(so,m.id,f))||{},im=m.f.filter(f=>!f.m&&isImg(f.n)),rest=m.f.filter(f=>f.m||!isImg(f.n));
    const tile=f=>{const p=esc(filePath(so,m.id,f)),x=at(f);return x.url?'<button type="button" class="tp-lg-ph" data-lg-img="'+p+'" aria-label="Xem ảnh '+esc(f.n)+'"><img src="'+esc(x.url)+'" alt=""></button>'
      :'<button type="button" class="tp-lg-ph'+(x.busy?' is-wait':'')+'" data-lg-get="'+p+'"'+(x.busy?' disabled':'')+' aria-label="'+(x.busy?'Đang tải ảnh ':'Tải ảnh ')+esc(f.n)+'">'+(x.busy?'':ic(x.err?WARN:'<path d="M12 4v11m-4-4 4 4 4-4M5 19h14"/>')+'<span>'+(x.err?'Tải lại':'Tải ảnh')+'</span>')+'</button>';};
    const row=f=>{const x=at(f),p=esc(filePath(so,m.id,f)),t='<span><b>'+esc(f.m?'Tệp lỗi, cần gửi lại':f.n)+'</b><small>';
      if(f.m)return '<div class="tp-lg-fl is-bad">'+ic(WARN)+t+esc(f.n)+'</small></span></div>';
      return x.url?'<a class="tp-lg-fl" href="'+esc(x.url)+'" target="_blank" rel="noopener">'+ic(FIC)+t+'Bấm để mở</small></span></a>':'<button type="button" class="tp-lg-fl" data-lg-get="'+p+'"'+(x.busy?' disabled':'')+'>'+ic(FIC)+t+(x.busy?'Đang tải…':x.err?'Chưa tải được. Bấm để thử lại':'Bấm để tải')+'</small></span></button>';};
    return (im.length?'<div class="tp-lg-g" data-n="'+Math.min(im.length,3)+'">'+im.map(tile).join('')+'</div>':'')+rest.map(row).join('');
  }
  /* pend: tin đang gửi / chưa gửi được từ app, chưa có trong dữ liệu TPAX */
  function chatHtml(v,pend=[],now,so='',st=()=>null){
    const list=order(v?.chat,false),me=String(v?.me||'').toLowerCase();let day=null,last='';
    let h=v?.total>list.length&&list.length?'<p class="tp-lg-more">Đang hiện '+list.length+' tin mới nhất trong '+v.total+' tin.</p>':'';
    for(const m of list){
      const mine=!!me&&m.u===me,key=m.u||m.n;
      if(m.w.day!==day){day=m.w.day;last='';h+='<h5 class="tp-lg-d">'+esc(dayLabel(day,now))+'</h5>';}
      h+='<div class="tp-lg-m'+(mine?' is-me':'')+(last===key?' is-run':'')+'">'+(mine?'':'<i aria-hidden="true">'+esc(initials(m.n||m.u))+'</i>')+'<div>'+(mine||last===key?'':'<b>'+esc(m.n||m.u||'Không rõ người gửi')+'</b>')+(m.x?'<p>'+esc(m.x)+'</p>':'')+filesHtml(so,m,st)+'<time>'+esc(m.w.hm||(m.w.day?'':m.w.raw))+'</time></div></div>';last=key;
    }
    h+=pend.map(p=>'<div class="tp-lg-m is-me is-'+p.st+'"><div>'+(p.x?'<p>'+esc(p.x)+'</p>':'')+(p.f?.length?'<p class="tp-lg-pf">'+ic(FIC)+esc(p.f.length>1?p.f.length+' tệp: ':'')+esc(p.f.map(f=>f.n).join(', '))+'</p>':'')+'<time>'+(p.st==='send'?esc(p.msg||'Đang gửi…'):esc(p.msg))+'</time>'+(p.st==='err'?'<button type="button" data-lg-redo="'+p.id+'">Soạn lại</button>':'')+'</div></div>').join('');
    return h||'<div class="tp-lg-empty">'+ic('<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>')+'<b>Chưa có tin nhắn nào</b><span>Tin gửi ở đây sẽ hiện trong khung Trao đổi hồ sơ trên TPAX.</span></div>';
  }
  /* Số tin của người khác mới hơn lần xem cuối */
  const mark=v=>Number(v?.total)||(v?.chat||[]).length;
  function unread(v,seen){
    if(seen==null)return 0;const n=mark(v)-seen,me=String(v?.me||'').toLowerCase();if(n<=0)return 0;
    return order(v?.chat,false).slice(-n).filter(m=>!me||m.u!==me).length;
  }
  function ago(at,now=Date.now()){const m=Math.floor((now-Date.parse(at))/60000);return !(m>=0)?'':m<1?'vừa xong':m<60?m+' phút trước':m<1440?Math.floor(m/60)+' giờ trước':Math.floor(m/1440)+' ngày trước';}
  return {when,dayLabel,order,events,counts,group,eventsHtml,chipsHtml,chatHtml,unread,mark,ago,initials,filePath,filesIn,isImg,extOf,slug};
});
