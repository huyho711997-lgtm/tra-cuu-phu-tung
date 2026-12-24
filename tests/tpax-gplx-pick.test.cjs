// b213: hạng GPLX chọn theo danh mục TPAX, không gõ tay
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const a=src.indexOf('  const GPLX=['),code=src.slice(a,src.indexOf('  function edPick(b){',a));
function open(cur){
  let out=null,click,removed=0;const node=()=>({attrs:{},textContent:'',disabled:false,setAttribute(k,v){this.attrs[k]=v;}});const sum=node(),clr=node(),chips={};
  const bg={set innerHTML(v){this.html=v;for(const m of v.matchAll(/data-g="(\w+)" aria-pressed="(\w+)"/g)){chips[m[1]]=node();chips[m[1]].dataset={g:m[1]};chips[m[1]].attrs['aria-pressed']=m[2];}},get innerHTML(){return this.html;},addEventListener:(_,f)=>click=f,querySelector:s=>s==='[data-gsum]'?sum:clr,querySelectorAll:()=>Object.values(chips),remove(){removed++;}};
  const ctx={document:{querySelector:()=>null,activeElement:{blur(){}},createElement:()=>bg,body:{appendChild(){}}},esc:String,I:{x:''},swipeClose(){}};
  vm.createContext(ctx);vm.runInContext(code+';this.pick=gplxPick;this.text=gplxText;this.G=GPLX;this.V=GPLX_VIEW;',ctx);ctx.pick('Hạng',cur,v=>out=v);
  const tap=sel=>click({target:{closest:s=>s===sel?true:(s==='[data-g]'&&chips[sel])||null}});
  return {ctx,bg,sum,chips,tap,out:()=>out,removed:()=>removed};
}
test('đủ 28 hạng của TPAX, lưới hiển thị đủ và kín 5 cột; ô nhập không còn gõ tay',()=>{
  const f=open('');assert.equal(f.ctx.G.length,28);assert.equal(Object.keys(f.chips).length,28);
  assert.deepEqual([...f.ctx.V].sort(),[...f.ctx.G].sort());assert.equal(f.ctx.V.at(-1),'HOC_VIEN');assert.equal((f.ctx.V.length+2)%5,0);
  assert.match(src,/'Hạng GPLX':\['gplx_hang','gplx',0\]/);assert.equal(f.ctx.text('HOC_VIEN,B2'),'Học viên, B2');
});
test('chọn nhiều hạng: lưu theo thứ tự danh mục; đóng không lưu',()=>{
  const f=open('E');assert.equal(f.chips.E.attrs['aria-pressed'],'true');f.tap('C');f.tap('B2');f.tap('E');assert.equal(f.sum.textContent,'Đã chọn: B2, C');f.tap('[data-gok]');assert.equal(f.out(),'B2,C');assert.equal(f.removed(),1);
  const g=open('E');g.tap('C');g.tap('[data-x]');assert.equal(g.out(),null);
});
test('hạng cũ không có trong danh mục: báo rõ và bỏ khi lưu; bỏ chọn hết trả rỗng',()=>{
  const f=open('B2, XYZ');assert.match(f.bg.html,/"XYZ" không có trong danh mục/);f.tap('[data-gok]');assert.equal(f.out(),'B2');
  const g=open('C');g.tap('[data-gclear]');g.tap('[data-gok]');assert.equal(g.out(),'');
});
