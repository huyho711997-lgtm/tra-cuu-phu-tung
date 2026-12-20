const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('mobile.html','utf8');

test('photo grids load Cloudinary thumbnails and keep the original for the viewer (b111)',()=>{
  const src=html.match(/const gThumb=(url=>[^;]+;)/);assert.ok(src,'gThumb');
  const gThumb=eval(src[1].slice(0,-1));
  assert.equal(gThumb('https://res.cloudinary.com/d/image/upload/v1/a.jpg'),'https://res.cloudinary.com/d/image/upload/c_limit,w_400,h_400,q_auto,f_auto/v1/a.jpg');
  assert.equal(gThumb('https://res.cloudinary.com/d/image/upload/s--x--/v1/a.jpg'),'https://res.cloudinary.com/d/image/upload/s--x--/v1/a.jpg','ảnh có chữ ký giữ nguyên');
  assert.equal(gThumb('https://example.com/image/upload/a.jpg'),'https://example.com/image/upload/a.jpg','không phải Cloudinary giữ nguyên');
  assert.ok(html.includes(`'<img src="'+esc(gThumb(url))+'" data-original="'+esc(url)+'" onerror="this.onerror=null;this.src=this.dataset.original"`),'lưới Giám định từ xa');
  assert.ok(html.includes("function cardImage(row,url){return !url?'':!window.tascoIsVideo(row)?gridURL(url):"),'thẻ ảnh Cloud');
  assert.ok(html.includes('small=window.tascoIsVideo(row)?url:gridURL(url,240)'),'ảnh chờ đồng bộ');
  /* trình xem vẫn dùng ảnh gốc */
  assert.ok(html.includes('const url=thumbnail(item);return [item.id,{...item,url,preview:previewURL(url,144)}]'));
});
