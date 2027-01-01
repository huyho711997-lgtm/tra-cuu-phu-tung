#!/usr/bin/env python3
"""Dịch vụ chép giọng nói tiếng Việt PhoWhisper cho app Tasco DLK (chạy trên máy trung gian).

App gửi từng câu ghi âm (m4a/webm/wav) → trả chữ tiếng Việt. Mô hình nạp sẵn trong bộ nhớ nên mỗi câu chỉ tốn thời gian chép.
Chỉ nghe 127.0.0.1; đưa ra mạng Tailscale riêng bằng:
    tailscale serve --bg --https=8444 http://127.0.0.1:8790

Biến môi trường (tuỳ chọn): PORT, PHO_MODEL (thư mục mô hình CTranslate2), PHO_DEVICE (auto|cpu|cuda),
PHO_COMPUTE (auto|int8|float16|int8_float16), PHO_THREADS, PHO_BEAM, MAX_MB, MAX_SEC, ALLOWED_ORIGINS.
"""
import io
import json
import logging
import os
import re
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

VERSION = '1.0.0'
HERE = os.path.dirname(os.path.abspath(__file__))
HOST = '127.0.0.1'
PORT = int(os.environ.get('PORT', '8790'))
MODEL_DIR = os.environ.get('PHO_MODEL', os.path.join(HERE, 'model'))
DEVICE = os.environ.get('PHO_DEVICE', 'auto')
COMPUTE = os.environ.get('PHO_COMPUTE', 'auto')
BEAM = max(1, int(os.environ.get('PHO_BEAM', '3')))
MAX_BYTES = int(float(os.environ.get('MAX_MB', '4')) * 1024 * 1024)
MAX_SEC = float(os.environ.get('MAX_SEC', '45'))
ORIGINS = {o.strip() for o in os.environ.get(
    'ALLOWED_ORIGINS',
    'capacitor://localhost,ionic://localhost,http://localhost,https://huyho711997-lgtm.github.io').split(',') if o.strip()}
# Câu "ma" quen thuộc của Whisper khi gặp tiếng ồn/im lặng (học từ phụ đề video) → bỏ hẳn.
HALLU = re.compile(r'(subscribe|đăng\s*ký\s*(kênh|cho\s*kênh)|cảm\s*ơn\s*các\s*bạn\s*đã\s*(theo\s*dõi|xem|lắng\s*nghe)|hãy\s*like|ghiền\s*mì\s*gõ|vietsub|phụ\s*đề\s*(bởi|được))', re.I)

LOG_PATH = os.path.join(tempfile.gettempdir(), 'tasco-phowhisper.log')
logging.basicConfig(filename=LOG_PATH, level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
log = logging.getLogger('pho')

STATE = {'model': None, 'device': '', 'compute': '', 'error': '', 'loaded_at': 0.0}
LOCK = threading.Lock()   # chép lần lượt từng câu: CPU/GPU không bị chia nhỏ, câu sau chờ câu trước (mỗi câu ~1 giây)


def pick_device():
    if DEVICE != 'auto':
        return DEVICE
    try:
        import ctranslate2
        return 'cuda' if ctranslate2.get_cuda_device_count() > 0 else 'cpu'
    except Exception:  # noqa: BLE001
        return 'cpu'


def load_model():
    from faster_whisper import WhisperModel
    device = pick_device()
    compute = COMPUTE if COMPUTE != 'auto' else ('float16' if device == 'cuda' else 'int8')
    cpu = os.cpu_count() or 4
    threads = int(os.environ.get('PHO_THREADS', str(min(8, max(2, cpu - 2)))))   # chừa nhân cho extension TPAX và bridge
    t0 = time.time()
    model = WhisperModel(MODEL_DIR, device=device, compute_type=compute, cpu_threads=threads)
    # Chạy nháp 1 giây im lặng để lần chép đầu tiên của người dùng không bị chậm.
    try:
        import numpy as np
        list(model.transcribe(np.zeros(16000, dtype='float32'), language='vi', beam_size=1)[0])
    except Exception as e:  # noqa: BLE001
        log.warning('warmup: %s', e)
    STATE.update(model=model, device=device, compute=compute, loaded_at=time.time(), error='')
    log.info('loaded %s on %s/%s threads=%s in %.1fs', MODEL_DIR, device, compute, threads, time.time() - t0)


def clean_text(text):
    text = re.sub(r'\s+', ' ', str(text or '')).strip()
    if not text or HALLU.search(text):
        return ''
    return text


def transcribe(data, prompt=''):
    from faster_whisper.audio import decode_audio
    audio = decode_audio(io.BytesIO(data), sampling_rate=16000)
    dur = len(audio) / 16000.0
    if dur < 0.25:
        return '', dur
    if dur > MAX_SEC:
        raise ValueError('Đoạn ghi âm dài quá %d giây.' % MAX_SEC)
    model = STATE['model']
    segments, _info = model.transcribe(
        audio, language='vi', task='transcribe', beam_size=BEAM,
        vad_filter=True, vad_parameters={'min_silence_duration_ms': 400},
        condition_on_previous_text=False, without_timestamps=True,
        initial_prompt=(prompt[:300] or None))
    text = ' '.join(s.text.strip() for s in segments if s.text and s.text.strip())
    return clean_text(text), dur


class Handler(BaseHTTPRequestHandler):
    server_version = 'TascoPhoWhisper/' + VERSION

    def log_message(self, fmt, *args):  # pythonw không có stderr
        log.info('%s %s', self.address_string(), fmt % args)

    def origin_ok(self):
        origin = self.headers.get('Origin')
        return not origin or origin in ORIGINS

    def cors(self):
        origin = self.headers.get('Origin')
        if origin and origin in ORIGINS:
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Access-Control-Max-Age', '600')

    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.cors()
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204 if self.origin_ok() else 403)
        self.cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        if urlparse(self.path).path != '/health':
            return self.reply(404, {'error': 'Không có trang này.'})
        self.reply(200, {'ok': STATE['model'] is not None, 'service': 'phowhisper', 'version': VERSION,
                         'model': os.path.basename(os.path.normpath(MODEL_DIR)), 'device': STATE['device'],
                         'compute': STATE['compute'], 'error': STATE['error']})

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != '/stt':
            return self.reply(404, {'error': 'Không có trang này.'})
        if not self.origin_ok():
            return self.reply(403, {'error': 'Nguồn gọi không được phép.'})
        if STATE['model'] is None:
            return self.reply(503, {'error': 'Mô hình đang nạp, thử lại sau ít giây.' if not STATE['error'] else STATE['error']})
        try:
            size = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            size = 0
        if size <= 0:
            return self.reply(400, {'error': 'Không có dữ liệu ghi âm.'})
        if size > MAX_BYTES:
            return self.reply(413, {'error': 'Đoạn ghi âm quá lớn.'})
        data = self.rfile.read(size)
        prompt = (parse_qs(url.query).get('prompt') or [''])[0]
        t0 = time.time()
        try:
            with LOCK:
                text, dur = transcribe(data, prompt)
        except ValueError as e:
            return self.reply(413, {'error': str(e)})
        except Exception as e:  # noqa: BLE001
            log.exception('stt')
            return self.reply(415, {'error': 'Không đọc được đoạn ghi âm (%s).' % type(e).__name__})
        ms = int((time.time() - t0) * 1000)
        log.info('stt %.1fs audio -> %d ms, %d chars', dur, ms, len(text))
        self.reply(200, {'text': text, 'ms': ms, 'dur': round(dur, 2)})


def main():
    if not os.path.isdir(MODEL_DIR):
        STATE['error'] = 'Chưa có thư mục mô hình: ' + MODEL_DIR
        log.error(STATE['error'])
    else:
        def bg():
            try:
                load_model()
            except Exception as e:  # noqa: BLE001
                STATE['error'] = 'Không nạp được mô hình: %s' % e
                log.exception('load')
        threading.Thread(target=bg, daemon=True).start()
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    msg = 'PhoWhisper %s nghe tai http://%s:%d (mo hinh: %s, log: %s)' % (VERSION, HOST, PORT, MODEL_DIR, LOG_PATH)
    log.info(msg)
    if sys.stdout:
        print(msg, flush=True)
    srv.serve_forever()


if __name__ == '__main__':
    main()
