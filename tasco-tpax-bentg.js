/* Bên tham gia giám định: TPAX không cho kết thúc giám định (BEN_TG_GD) khi còn lần giám định chưa có người đại diện.
   Chọn nhanh từ người đã có trong hồ sơ, sửa nếu cần, rồi lưu lên TPAX và kết thúc giám định. */
(function(root){
  'use strict';
  const str=v=>v==null?'':String(v).trim();
  const esc=v=>str(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arr=v=>Array.isArray(v)?v:[];
  const role=t=>/^chủ xe|^owner$/i.test(str(t))?'OWNER':/điều khiển|lái xe|^driver$/i.test(str(t))?'DRIVER':'OTHER';
  const ROLE={OWNER:'Chủ xe',DRIVER:'Lái xe',OTHER:'Khác'};
  const phoneOk=v=>/^\+?\d{8,14}$/.test(str(v).replace(/[ .-]/g,''));
  /* Lần giám định chưa có người tham gia */
  function missing(detail){
    const has=new Set(arr(detail?.ds_nguoi_tham_gia).map(p=>str(p.lan_gd)));
    return arr(detail?.ds_lan_gd).filter(l=>str(l.ma)&&!has.has(str(l.ma))).sort((a,b)=>Number(a.stt)-Number(b.stt));
  }
  /* Người chọn nhanh: đã khai ở lần khác, chủ xe, lái xe. Trùng tên và số thì gộp */
  function people(detail){
    const h=detail?.ho_so||{},out=[],seen=new Set();
    const add=(dai_dien,ten,dien_thoai)=>{ten=str(ten);if(!ten)return;const k=dai_dien+'|'+ten.toLocaleLowerCase('vi');if(seen.has(k))return;seen.add(k);out.push({dai_dien,ten,dien_thoai:str(dien_thoai)});};
    arr(detail?.ds_nguoi_tham_gia).forEach(p=>add(role(p.dai_dien),p.ten,p.dien_thoai));
    add('OWNER',h.chu_xe,h.dthoai_chu_xe);add('DRIVER',h.ten_lxe,h.dthoai_nsd);
    return out;
  }
  const titleName=v=>str(v).toLocaleLowerCase('vi').replace(/(^|\s)\S/g,c=>c.toLocaleUpperCase('vi'));
  const IC={x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',ok:'<svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>'};
  /* Cùng kiểu danh sách thả xuống .sc-dd của app */
  const CHEV='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const who=p=>titleName(p.ten)+' · '+ROLE[p.dai_dien];
  const TG={GDHT:'Giám định hiện trường',GDCT:'Giám định chi tiết'};
  function dd(f,key,cap,opts,cur,val){
    const open=f.mo===key;
    return '<div class="sc-dd"><span class="sc-dd-cap">'+cap+'</span><button type="button" class="sc-dd-btn'+(val?' has-v':'')+'" data-dd="'+key+'" aria-haspopup="listbox" aria-expanded="'+open+'"><b>'+esc(val||'Chọn…')+'</b>'+CHEV+'</button>'+
      (open?'<ul class="sc-dd-menu" role="listbox">'+opts.map(([v,l,sub])=>'<li><button type="button" role="option" class="sc-dd-opt'+(cur===v?' on':'')+'" data-k="'+key+'" data-v="'+v+'" aria-selected="'+(cur===v)+'"><span>'+esc(l)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+IC.ok+'</button></li>').join('')+'</ul>':'')+'</div>';
  }
  const field=(k,cap,v,extra)=>'<label class="sc-dd"><span class="sc-dd-cap">'+cap+'</span><input class="bt-inp" data-k="'+k+'" autocomplete="off" '+extra+' value="'+esc(v)+'"></label>';
  function cardHtml(l,f,list,i){
    const p=list[f.pick];
    return '<section class="bt-card" data-i="'+i+'"><header><i>'+esc(l.stt)+'</i><div><b>Lần giám định '+esc(l.ngay_gd)+'</b><small>'+esc(l.dia_diem)+'</small></div></header>'+
      dd(f,'pick','Chọn nhanh người đại diện',[...list.map((x,j)=>[String(j),who(x),x.dien_thoai||'Chưa có số']),['-1','Người khác','Nhập tay']],String(f.pick),p?who(p):'Người khác')+
      dd(f,'dai_dien','Người đại diện là',Object.entries(ROLE),f.dai_dien,ROLE[f.dai_dien])+
      field('ten','Họ tên người đại diện',f.ten,'maxlength="120"')+field('dien_thoai','Điện thoại',f.dien_thoai,'inputmode="tel" maxlength="16"')+
      dd(f,'tham_gia_gd','Tham gia',Object.entries(TG),f.tham_gia_gd,TG[f.tham_gia_gd])+'</section>';
  }
  const valid=f=>!!(f.dai_dien&&str(f.ten)&&phoneOk(f.dien_thoai));
  /* Mở bảng. Trả danh sách để lưu, hoặc null khi đóng */
  function open(detail,opt){
    const rounds=missing(detail),list=people(detail),doc=root.document;
    if(!rounds.length||!doc)return Promise.resolve(null);
    const form=rounds.map(l=>{const p=list[0];return {lan_gd:str(l.ma),pick:p?0:-1,dai_dien:p?.dai_dien||'',ten:p?titleName(p.ten):'',dien_thoai:p?.dien_thoai||'',tham_gia_gd:'GDCT'};});
    const bg=doc.createElement('div');bg.className='dr-sheet-bg tp-pick tp-bt';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Bên tham gia giám định"><div class="dr-sheet-h"><h4>Bên tham gia giám định<small>TPAX yêu cầu trước khi kết thúc giám định · còn thiếu '+rounds.length+' lần'+(opt?.note?'<br>'+esc(opt.note):'')+'</small></h4><button type="button" data-x aria-label="Đóng">'+IC.x+'</button></div><div class="bt-body">'+
      rounds.map((l,i)=>cardHtml(l,form[i],list,i)).join('')+'</div><div class="bt-foot"><button type="button" data-go>Lưu và kết thúc giám định</button></div></div>';
    doc.body.appendChild(bg);
    const go=bg.querySelector('[data-go]'),check=()=>{go.disabled=!form.every(valid);};check();
    return new Promise(done=>{
      const end=v=>{bg.remove();done(v);};
      const redraw=i=>{bg.querySelector('[data-i="'+i+'"]').outerHTML=cardHtml(rounds[i],form[i],list,i);check();float();};
      /* Danh sách nổi đè lên phần dưới; thiếu chỗ thì bật lên trên */
      const float=()=>{const m=bg.querySelector('.sc-dd-menu');if(!m)return;const box=bg.querySelector('.bt-body').getBoundingClientRect(),btn=m.previousElementSibling.getBoundingClientRect(),h=m.offsetHeight+5;if(btn.bottom+h>box.bottom&&btn.top-h>=box.top)m.classList.add('up');else m.scrollIntoView?.({block:'nearest'});};
      bg.addEventListener('input',e=>{const k=e.target.dataset.k,c=e.target.closest('[data-i]');if(k&&c){form[c.dataset.i][k]=e.target.value;check();}});
      bg.addEventListener('click',e=>{
        if(e.target===bg||e.target.closest('[data-x]'))return end(null);
        if(e.target.closest('[data-go]')){if(!go.disabled)end(form.map(({pick,mo,...f})=>({...f,ten:str(f.ten),dien_thoai:str(f.dien_thoai).replace(/[ .-]/g,'')})));return;}
        const c=e.target.closest('[data-i]');if(!c)return;const i=Number(c.dataset.i),f=form[i];
        const t=e.target.closest('[data-dd]');if(t){const k=t.dataset.dd;f.mo=f.mo===k?'':k;return redraw(i);}
        const o=e.target.closest('[data-v]');if(!o)return;const k=o.dataset.k,v=o.dataset.v;f.mo='';
        if(k==='pick'){f.pick=Number(v);const x=list[f.pick];Object.assign(f,x?{dai_dien:x.dai_dien,ten:titleName(x.ten),dien_thoai:x.dien_thoai}:{dai_dien:'',ten:'',dien_thoai:''});}else f[k]=v;
        redraw(i);
      });
    });
  }
  const api={missing,people,open,valid,role};
  root.TascoTpaxBenTg=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
