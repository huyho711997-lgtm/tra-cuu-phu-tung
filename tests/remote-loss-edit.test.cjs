const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('mobile.html', 'utf8');
const script = html.split('<script id="tascoRemote">')[1].split('</script>')[0];
const serial = value => JSON.parse(JSON.stringify(value));
function fixture({owner='creator', viewer='creator', permissions, role, status=200}={}){
    const requests=[],toasts=[];
    const doc={addEventListener(){},createElement(){return {setAttribute(){},remove(){}};},body:{appendChild(node){toasts.push(node.textContent);}}};
    const c=vm.createContext({window:{},document:doc,setTimeout(){},fetch:async(url,req)=>{
        requests.push([url,req.method,JSON.parse(req.body)]);return {ok:status===200,status};
    }});
    vm.runInContext(script.replace('return {paint,reset,create};','return {lossHtml,lossPatch,lossSave,lossDefaults,parseIntake,bind(state){({uid,prof,rows,detEl,api}=state);}};'),c);
    const m=c.window.TascoRemote,overlay={querySelector(){return null;},dataset:{id:'CASE_SAMPLE'}};
    const r={idCa:'CASE_SAMPLE',bienSo:'XX0000',nguoiTao:{uid:owner,tenHienThi:'Người tạo mẫu'},thongTinVuTonThat:{bienSo:'XX0000',moTaTonThat:'Vỡ kính',nguyenNhan:'Đang đỗ',rawText:'Tin nhắn mẫu',maVuTonThat:'HS mẫu',diaDiemVTT:'Vị trí mẫu',ngayVTT:'08/12/2026 13:00'}};
    m.bind({uid:viewer,prof:{role,permissions},rows:[r],detEl:overlay,api:{url:async path=>path}});
    const fields=[],button={disabled:false};
    const sec={dataset:{lossExpanded:'true'},closest:()=>overlay,querySelectorAll:sel=>sel==='[data-loss-field]'?fields:[...fields,button]};
    return {m,r,sec,fields,button,requests,toasts};
}
const field = (key, defaultValue, value=defaultValue) => ({dataset:{lossField:key}, defaultValue, value, disabled:false});

test('nút Sửa dành cho người có quyền sửa; luôn mở đủ, không có nút thu gọn và không cho sửa biển số trong mục này',()=>{
    const f=fixture();
    assert.match(f.m.lossHtml(f.r,false,true),/data-rm="loss-edit"[^>]*>.*<span>Sửa<\/span>/);
    const view=f.m.lossHtml(f.r);
    assert.doesNotMatch(view,/data-rm="dmore"|Thu gọn|Xem tất cả|\shidden/);
    const edit=f.m.lossHtml(f.r,true,true);
    assert.match(edit,/<textarea[^>]+data-loss-field="moTaTonThat"[^>]*>Vỡ kính/);
    assert.doesNotMatch(edit,/data-loss-field="(?:bienSo|rawText)"/);
    assert.match(edit,/data-loss-field="canBoXuLy"[^>]*value="Người tạo mẫu"/);
    assert.match(f.m.lossHtml({...f.r,thongTinVuTonThat:null,nguoiTao:{uid:'creator'}}),/Chưa có thông tin/);
    for(const opts of [{viewer:'other'},{permissions:{list:{edit:false}}}]){
        const denied=fixture(opts);
        assert.doesNotMatch(denied.m.lossHtml(denied.r,true),/data-rm="loss-edit"|data-loss-field/);
    }
    const admin=fixture({viewer:'other',role:'admin'});
    assert.match(admin.m.lossHtml(admin.r),/data-rm="loss-edit"/);
});
test('cán bộ xử lý mặc định là tên người tạo, không ghi đè tên đã nhập hoặc dùng email thay tên',()=>{
    const {m,r}=fixture();
    assert.deepEqual(serial(m.lossDefaults(null,r.nguoiTao)),{canBoXuLy:'Người tạo mẫu'});
    assert.equal(m.lossDefaults({canBoXuLy:'Người khác'},r.nguoiTao).canBoXuLy,'Người khác');
    assert.equal(m.lossDefaults({canBoXuLy:'  '},r.nguoiTao).canBoXuLy,'Người tạo mẫu');
    assert.deepEqual(serial(m.lossDefaults(null,{tenHienThi:'mail@example.invalid',email:'mail@example.invalid'})),{});
});
test('lưu PATCH đúng các trường người dùng đổi và giữ nguyên thông báo gốc',async()=>{
    const f=fixture();
    f.fields.push(field('moTaTonThat','Vỡ kính','  Nứt kính\nCần kiểm tra  '),field('nguyenNhan','Đang đỗ',''),field('bienSo','XX0000','ZZ0000'),field('canBoXuLy','Người tạo mẫu'));
    await f.m.lossSave(f.sec,f.r);
    assert.deepEqual(f.requests,[['/cases/CASE_SAMPLE/thongTinVuTonThat','PATCH',{moTaTonThat:'Nứt kính\nCần kiểm tra',nguyenNhan:null}]]);
    assert.equal(f.r.thongTinVuTonThat.rawText,'Tin nhắn mẫu');
    assert.equal(f.r.thongTinVuTonThat.bienSo,'XX0000');
    assert.equal(f.r.thongTinVuTonThat.nguyenNhan,undefined);
    assert.match(f.sec.outerHTML,/Nứt kính/);
    assert.match(f.toasts.at(-1),/Đã lưu/);
});
test('không lưu khi không thay đổi hoặc thiếu quyền; lỗi máy chủ giữ nội dung đang nhập',async()=>{
    for(const opts of [{},{permissions:{list:{edit:false}}}]){
        const f=fixture(opts);
        f.fields.push(field('moTaTonThat','Vỡ kính',opts.permissions?'Nứt kính':'Vỡ kính'));
        await f.m.lossSave(f.sec,f.r);
        assert.equal(f.requests.length,0);
    }
    const f=fixture({status:403});
    f.fields.push(field('moTaTonThat','Vỡ kính','Nứt kính'));
    await f.m.lossSave(f.sec,f.r);
    assert.equal(f.r.thongTinVuTonThat.moTaTonThat,'Vỡ kính');
    assert.equal(f.fields[0].value,'Nứt kính');
    assert.equal(f.button.disabled,false);
    assert.equal(f.fields[0].disabled,false);
    assert.match(f.toasts.at(-1),/HTTP 403/);
});

test('bỏ qua cán bộ xử lý trong văn bản dán và tôn trọng giá trị đã chỉnh tay',async()=>{
    const f=fixture();
    const rawText='Mã VTT: HS mẫu\nCBXL: Tên trong tin nhắn\nMô tả tổn thất: Vỡ kính';
    const parsed=f.m.parseIntake(rawText);
    assert.equal(parsed.moTaTonThat,'Vỡ kính');
    assert.equal(parsed.canBoXuLy,undefined);
    assert.equal(f.m.parseIntake('Cán bộ xử lý: Tên trong tin nhắn').canBoXuLy,undefined);
    const old={...f.r.thongTinVuTonThat,rawText,canBoXuLy:'Tên trong tin nhắn'};
    assert.equal(f.m.lossDefaults(old,f.r.nguoiTao).canBoXuLy,'Người tạo mẫu');
    assert.equal(old.canBoXuLy,'Tên trong tin nhắn');
    assert.equal(f.m.lossDefaults({...old,_canBoXuLySuaTay:true},f.r.nguoiTao).canBoXuLy,'Tên trong tin nhắn');
    f.r.thongTinVuTonThat=old;
    f.fields.push(field('canBoXuLy','Người tạo mẫu','Tên trong tin nhắn'));
    await f.m.lossSave(f.sec,f.r);
    assert.deepEqual(f.requests[0][2],{canBoXuLy:'Tên trong tin nhắn',_canBoXuLySuaTay:true});
    assert.match(f.sec.outerHTML,/Tên trong tin nhắn/);
});
