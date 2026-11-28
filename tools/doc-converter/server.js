#!/usr/bin/env node
/*
 * Máy chuyển biểu mẫu Office → PDF cho app Tasco (chạy trên máy tính Windows/Mac/Linux của bạn).
 * Nhận file .doc/.xls/.ppt/... từ app, dùng LibreOffice chuyển thành PDF rồi trả lại để app xem bằng PDF.js.
 * Không cần thư viện ngoài: chỉ cần Node.js 18+ và LibreOffice.
 *
 *   node server.js              (cổng 8788, chỉ nghe ở 127.0.0.1)
 *   rồi:  tailscale serve --bg --https=8443 http://127.0.0.1:8788
 */
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const PORT = Number(process.env.PORT) || 8788;
const MAX_BYTES = (Number(process.env.MAX_MB) || 40) * 1024 * 1024;
const TIMEOUT_MS = (Number(process.env.TIMEOUT_SEC) || 120) * 1000;
const CACHE_KEEP = Number(process.env.CACHE_KEEP) || 40;
const EXTS = new Set(['doc', 'docx', 'dot', 'rtf', 'odt', 'xls', 'xlsx', 'ods', 'ppt', 'pptx', 'odp']);
const ORIGINS = new Set((process.env.ALLOWED_ORIGINS ||
  'capacitor://localhost,ionic://localhost,http://localhost,https://huyho711997-lgtm.github.io').split(',').map(s => s.trim()).filter(Boolean));
const WORK = path.join(os.tmpdir(), 'tasco-doc-converter');
const CACHE = path.join(WORK, 'cache');
const PROFILE = path.join(WORK, 'lo-profile');   // dùng chung một hồ sơ LibreOffice → lần chuyển sau nhanh hơn

function findSoffice() {
  const cands = [];
  if (process.env.SOFFICE) cands.push(process.env.SOFFICE);
  if (process.platform === 'win32') {
    for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], 'C:\\Program Files', 'C:\\Program Files (x86)'])
      if (base) cands.push(path.join(base, 'LibreOffice', 'program', 'soffice.exe'));
  } else if (process.platform === 'darwin') {
    cands.push('/Applications/LibreOffice.app/Contents/MacOS/soffice');
  }
  for (const c of cands) { try { if (fs.existsSync(c)) return c; } catch (_) {} }
  const probe = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['soffice'], { encoding: 'utf8' });
  if (probe.status === 0) return String(probe.stdout).split(/\r?\n/)[0].trim();
  return '';
}
const SOFFICE = findSoffice();

fs.mkdirSync(CACHE, { recursive: true });

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Max-Age', '600');
}
function send(req, res, code, body, type) {
  cors(req, res);
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
const json = (req, res, code, obj) => send(req, res, code, JSON.stringify(obj));

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0, dead = false;
    req.on('data', c => {
      if (dead) return;
      size += c.length;
      if (size > MAX_BYTES) { dead = true; reject(Object.assign(new Error('Tệp quá lớn'), { status: 413 })); req.resume(); return; }
      chunks.push(c);
    });
    req.on('end', () => { if (!dead) resolve(Buffer.concat(chunks)); });
    req.on('error', reject);
  });
}

// Chỉ nhận tệp có "chữ ký" đầu tệp của Office (OLE .doc/.xls/.ppt, ZIP .docx/.xlsx/.pptx/.odt, RTF, XML/HTML lưu thành .doc);
// tệp rác không bị LibreOffice mở như văn bản thường rồi trả về PDF vô nghĩa.
function looksLikeOffice(b) {
  if (b.length >= 4 && b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) return true;   // OLE2
  if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4B) return true;                                      // ZIP (OOXML/ODF)
  const head = b.slice(0, 64).toString('latin1').replace(/^\s+/, '').toLowerCase();
  return head.startsWith('{\\rtf') || head.startsWith('<?xml') || head.startsWith('<html') || head.startsWith('<!doctype html');
}

function killTree(child) {
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
    else child.kill('SIGKILL');
  } catch (_) {}
}

function runSoffice(input, outDir) {
  return new Promise((resolve, reject) => {
    const args = [
      '--headless', '--norestore', '--nologo', '--nolockcheck', '--nodefault', '--nofirststartwizard',
      '-env:UserInstallation=' + pathToFileURL(PROFILE).href,
      '--convert-to', 'pdf:writer_pdf_Export', '--outdir', outDir, input,
    ];
    const child = spawn(SOFFICE, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let err = '';
    child.stderr.on('data', d => { err += d; if (err.length > 4000) err = err.slice(-4000); });
    const timer = setTimeout(() => { killTree(child); reject(Object.assign(new Error('LibreOffice chuyển quá lâu'), { status: 504 })); }, TIMEOUT_MS);
    child.on('error', e => { clearTimeout(timer); reject(Object.assign(e, { status: 500 })); });
    child.on('close', () => { clearTimeout(timer); resolve(err); });
  });
}

// Chuyển lần lượt từng file (LibreOffice không chạy song song tốt trên cùng một hồ sơ).
let chain = Promise.resolve();
const enqueue = fn => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };

function pruneCache() {
  try {
    const files = fs.readdirSync(CACHE).map(n => ({ n, t: fs.statSync(path.join(CACHE, n)).mtimeMs })).sort((a, b) => b.t - a.t);
    files.slice(CACHE_KEEP).forEach(f => { try { fs.unlinkSync(path.join(CACHE, f.n)); } catch (_) {} });
  } catch (_) {}
}

async function convert(buffer, ext) {
  const key = crypto.createHash('sha256').update(buffer).update(ext).digest('hex');
  const cached = path.join(CACHE, key + '.pdf');
  if (fs.existsSync(cached)) { const now = new Date(); try { fs.utimesSync(cached, now, now); } catch (_) {} return { pdf: fs.readFileSync(cached), hit: true }; }
  return enqueue(async () => {
    if (fs.existsSync(cached)) return { pdf: fs.readFileSync(cached), hit: true };
    const dir = fs.mkdtempSync(path.join(WORK, 'job-'));
    try {
      const input = path.join(dir, 'input.' + ext);
      fs.writeFileSync(input, buffer);
      const err = await runSoffice(input, dir);
      const out = path.join(dir, 'input.pdf');
      if (!fs.existsSync(out)) throw Object.assign(new Error('LibreOffice không tạo được PDF' + (err ? ': ' + err.trim().split('\n').pop() : '')), { status: 422 });
      const pdf = fs.readFileSync(out);
      if (pdf.length < 100 || pdf.slice(0, 4).toString() !== '%PDF') throw Object.assign(new Error('PDF tạo ra không hợp lệ'), { status: 422 });
      fs.writeFileSync(cached, pdf); pruneCache();
      return { pdf, hit: false };
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'OPTIONS') { cors(req, res); res.writeHead(204); return res.end(); }
    if (req.method === 'GET' && url.pathname === '/health') return json(req, res, 200, { ok: !!SOFFICE, soffice: !!SOFFICE, service: 'tasco-doc-converter' });
    if (req.method === 'POST' && url.pathname === '/convert') {
      if (!SOFFICE) return json(req, res, 503, { error: 'Máy chưa cài LibreOffice' });
      const ext = String(url.searchParams.get('ext') || '').toLowerCase().replace(/[^a-z]/g, '');
      if (!EXTS.has(ext)) return json(req, res, 415, { error: 'Định dạng không được hỗ trợ' });
      const buffer = await readBody(req);
      if (!buffer.length) return json(req, res, 400, { error: 'Tệp rỗng' });
      if (!looksLikeOffice(buffer)) return json(req, res, 415, { error: 'Không phải tệp Office hợp lệ' });
      const t0 = Date.now();
      const { pdf, hit } = await convert(buffer, ext);
      console.log(new Date().toISOString(), 'chuyển', ext, (buffer.length / 1024).toFixed(0) + 'KB →', (pdf.length / 1024).toFixed(0) + 'KB', hit ? '(bộ nhớ đệm)' : (Date.now() - t0) + 'ms');
      return send(req, res, 200, pdf, 'application/pdf');
    }
    json(req, res, 404, { error: 'Không có đường dẫn này' });
  } catch (e) {
    console.error(new Date().toISOString(), 'LỖI', e && e.message);
    if (!res.headersSent) json(req, res, (e && e.status) || 500, { error: (e && e.message) || 'Lỗi không xác định' });
  }
});
server.requestTimeout = 0;
server.listen(PORT, '127.0.0.1', () => {
  console.log('Máy chuyển biểu mẫu đang chạy: http://127.0.0.1:' + PORT);
  console.log(SOFFICE ? 'LibreOffice: ' + SOFFICE : 'CHƯA TÌM THẤY LibreOffice — hãy cài rồi chạy lại.');
  console.log('Bước tiếp theo (một lần): tailscale serve --bg --https=8443 http://127.0.0.1:' + PORT);
});
