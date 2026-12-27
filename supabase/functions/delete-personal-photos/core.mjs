// Xoá hẳn ảnh trong thư viện cá nhân: xoá file trên Cloudinary trước, chỉ xoá dòng dữ liệu của những ảnh đã xoá file xong.
// Gọi lại nhiều lần không sao: file đã mất ("not_found") tính là đã xoá.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kindOf = (url) => /\/video\/upload\//.test(String(url)) ? "video" : /\/raw\/upload\//.test(String(url)) ? "raw" : "image";

// deps: rows(ids) ảnh CỦA người gọi; shared(publicIds, ids) public_id còn dòng khác dùng;
//       destroy(kind, publicIds) -> {public_id: "deleted"|"not_found"|...}; remove(ids) -> {deleted, denied}
export async function deletePhotos(ids, cloud, deps) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every((x) => typeof x === "string" && UUID.test(x))) {
    throw Object.assign(new Error("ids"), { status: 400 });
  }
  const want = [...new Set(ids)];
  const rows = await deps.rows(want);
  const found = new Set(rows.map((r) => r.id));
  const failed = [];
  const fail = (id, message) => failed.push({ id, message });
  // không còn dòng dữ liệu (đã xoá trước đó, hoặc của người khác): để RPC phân biệt
  const ready = want.filter((id) => !found.has(id));
  const mine = [];
  for (const r of rows) {
    if (!r.public_id) ready.push(r.id);
    else if (String(r.cloud_name || "").toLowerCase() !== cloud.toLowerCase()) {
      fail(r.id, "Ảnh nằm ở tài khoản Cloudinary khác (" + r.cloud_name + "), máy chủ không có quyền xoá.");
    } else mine.push(r);
  }
  const shared = new Set(mine.length ? await deps.shared(mine.map((r) => r.public_id), want) : []);
  for (const kind of ["image", "video", "raw"]) {
    const group = mine.filter((r) => kindOf(r.secure_url) === kind);
    ready.push(...group.filter((r) => shared.has(r.public_id)).map((r) => r.id));
    const own = group.filter((r) => !shared.has(r.public_id));
    if (!own.length) continue;
    let result;
    try { result = await deps.destroy(kind, [...new Set(own.map((r) => r.public_id))]); }
    catch (e) { own.forEach((r) => fail(r.id, e.message || "Cloudinary chưa xoá được ảnh.")); continue; }
    for (const r of own) {
      const state = result[r.public_id];
      if (state === "deleted" || state === "not_found") ready.push(r.id);
      else fail(r.id, "Cloudinary chưa xoá được ảnh.");
    }
  }
  let deleted = [];
  if (ready.length) {
    const out = await deps.remove(ready);
    deleted = out.deleted;
    out.denied.forEach((id) => fail(id, "Bạn không có quyền xoá ảnh này."));
  }
  return { deleted, failed };
}
