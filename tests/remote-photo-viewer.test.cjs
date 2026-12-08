const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const page = fs.readFileSync('mobile.html', 'utf8');
const script = page.split('<script id="tascoRemote">')[1].split('</script>')[0];
const env = vm.createContext({window:{},document:{addEventListener(){}}});
vm.runInContext(script.replace('return {paint,reset};','return {photoGeometry};'),env);
const fit = (...args) => Object.fromEntries(Object.entries(env.window.TascoRemote.photoGeometry(...args)).map(([key,value]) => [key, Math.round(value)]));

test('ảnh giấy tờ xoay 90 độ vừa khung dọc hoặc ngang, không cắt góc',()=>{
    assert.deepEqual(fit(600,1200,320,600,0,false),{w:300,h:600,canvasWidth:320,canvasHeight:600});
    assert.deepEqual(fit(600,1200,320,600,1,false),{w:160,h:320,canvasWidth:320,canvasHeight:600});
    assert.deepEqual(fit(1200,600,700,230,1,false),{w:230,h:115,canvasWidth:700,canvasHeight:230});
    assert.deepEqual(fit(1200,600,700,230,3,false),fit(1200,600,700,230,1,false));
    assert.deepEqual(fit(1200,600,700,230,2,false),fit(1200,600,700,230,0,false));
});
test('phóng ảnh sau khi xoay vẫn cuộn được tới toàn bộ mép ảnh',()=>{
    assert.deepEqual(fit(600,1200,320,600,1,true),{w:320,h:640,canvasWidth:640,canvasHeight:600});
    assert.deepEqual(fit(1200,600,320,620,1,true),{w:1240,h:620,canvasWidth:620,canvasHeight:1240});
    assert.deepEqual(fit(600,1200,320,600,0,true),{w:600,h:1200,canvasWidth:600,canvasHeight:1200});
});
