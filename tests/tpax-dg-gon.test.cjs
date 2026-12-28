/* b406: người dùng bỏ khối "Bổ sung sau khi sửa xe xong" và dòng "Đánh giá lưu trên app, không ghi lên TPAX" ở cuối danh sách giấy tờ tab Duyệt giá */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
test('tab Duyệt giá không còn khối bổ sung sau sửa xe và dòng chú thích cuối danh sách giấy tờ',()=>{
  assert.doesNotMatch(src,/<b>Bổ sung sau khi sửa xe xong<\/b>/);assert.doesNotMatch(src,/tp-dgd-footnote/);assert.doesNotMatch(src,/Đánh giá lưu trên app, không ghi lên TPAX/);
  assert.match(src,/'<\/div>'\+\(shown\.length\?'':'<p class="tp-hint">Đã soát hết chứng từ\.<\/p>'\)\+'<\/section>'/);
});
