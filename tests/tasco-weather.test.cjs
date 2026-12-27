const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const W=require('../tasco-weather.js');
const H=3600000,now=new Date(2026,11,27,20,30).getTime();
const at=(k,mm=0,temp=20)=>({t:new Date(2026,11,27,20+k).getTime(),temp,symbol:'cloudy',mm});
test('b369: rút gọn dữ liệu MET, bỏ mốc thiếu dự báo theo giờ',()=>{
  const out=W.slim({properties:{timeseries:[
    {time:'2026-12-27T13:00:00Z',data:{instant:{details:{air_temperature:17}},next_1_hours:{summary:{symbol_code:'partlycloudy_night'},details:{precipitation_amount:0.4}}}},
    {time:'2026-12-30T12:00:00Z',data:{instant:{details:{air_temperature:25}}}}]}});
  assert.equal(out.length,1);assert.equal(out[0].mm,0.4);assert.deepEqual(W.slim(null),[]);
});
test('b369: chữ về mưa theo lượng mưa dự báo trong 6 giờ',()=>{
  assert.equal(W.rainText([at(0),at(1)],now),'Không mưa');
  assert.equal(W.rainText([at(0,0.5),at(1)],now),'Có mưa');
  assert.equal(W.rainText([at(0),at(1),at(2,1.2)],now),'Mưa lúc 22h');
  assert.equal(W.rainText([0,1,2,3,4,5,6].map(k=>at(k,k===6?3:0)),now),'Không mưa');
});
test('b369: dữ liệu quá cũ thì không hiện; lưu đệm ít nhất 3 giờ',()=>{
  assert.deepEqual(W.upcoming([at(-5)],now),[]);
  assert.equal(W.upcoming([at(-1),at(0),at(1)],now).length,2);
  assert.equal(W.keepUntil(null,now),now+3*H);
  assert.equal(W.keepUntil(new Date(now+5*H).toUTCString(),now),Math.floor((now+5*H)/1000)*1000);
});
test('b369: biểu tượng trời theo mã MET',()=>{
  assert.equal(W.iconName('partlycloudy_night'),'cloud-moon');
  assert.equal(W.iconName('clearsky_day'),'sun');
  assert.equal(W.iconName('lightrainshowers_day'),'drizzle');
  assert.equal(W.iconName('heavyrainandthunder'),'storm');
});
test('b369: trang chủ nạp đủ tệp và có nút thời tiết',()=>{
  const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),m=read('mobile.html'),sw=read('sw.js');
  for(const f of ['tasco-weather.js?v=369','tasco-weather.css?v=369']){assert.ok(m.includes(f),f);assert.ok(sw.includes('./'+f),f);}
  assert.match(m,/<span data-home-greeting>[^<]*<\/span><button type="button" class="wx" data-weather hidden>/);
});
