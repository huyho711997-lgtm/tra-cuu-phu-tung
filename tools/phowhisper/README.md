# Máy chép giọng nói tiếng Việt PhoWhisper (Windows, máy trung gian)

App bấm micro ở Trợ lý AI → gửi từng câu ghi âm sang máy tính này → PhoWhisper chép thành chữ → chữ hiện ngay trong ô chat.
Dùng chung máy Tailscale với Antigravity và máy chuyển biểu mẫu (cổng 8443); không cần mở cổng ra Internet.
Máy tắt, ngủ hoặc chưa cài thì app tự quay về cách cũ (gửi ghi âm cho Gemini).

## 1. Xem máy có gì (chỉ đọc)
```powershell
nvidia-smi                                   # có card NVIDIA không, bao nhiêu VRAM
Get-CimInstance Win32_Processor | Select Name,NumberOfCores,NumberOfLogicalProcessors
py -0p                                       # Python đã cài
tailscale serve status                       # cổng 8444 phải còn trống
```
Chọn mô hình: **có NVIDIA từ 4 GB VRAM → PhoWhisper-medium float16**; chỉ có CPU → **PhoWhisper-small int8**
(thử medium int8, chỉ giữ nếu một câu 5 giây chép dưới 1,5 giây).

## 2. Cài
```powershell
winget install Python.Python.3.11            # nếu chưa có Python 3.10–3.12
mkdir C:\tasco-phowhisper; cd C:\tasco-phowhisper
curl.exe -L -o server.py https://raw.githubusercontent.com/huyho711997-lgtm/tra-cuu-phu-tung/main/tools/phowhisper/server.py
py -3.11 -m venv .venv
.\.venv\Scripts\python -m pip install -U pip faster-whisper
# chỉ khi có NVIDIA:
.\.venv\Scripts\python -m pip install nvidia-cublas-cu12 nvidia-cudnn-cu12
```

## 3. Chuyển mô hình (một lần, từ kho chính thức vinai/PhoWhisper-*)
```powershell
py -3.11 -m venv .conv
.\.conv\Scripts\python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.\.conv\Scripts\python -m pip install transformers ctranslate2
# CPU:
.\.conv\Scripts\ct2-transformers-converter --model vinai/PhoWhisper-small --output_dir model --copy_files tokenizer.json preprocessor_config.json --quantization int8
# hoặc NVIDIA:  --model vinai/PhoWhisper-medium ... --quantization float16
Remove-Item -Recurse -Force .conv
```
Nếu kho không có `tokenizer.json`, bỏ tên đó khỏi `--copy_files` rồi chép `tokenizer.json` của openai/whisper cùng cỡ vào thư mục `model`.

## 4. Chạy thử và đo
```powershell
.\.venv\Scripts\python server.py             # thấy "PhoWhisper 1.0.0 nghe tai http://127.0.0.1:8790"
curl.exe http://127.0.0.1:8790/health        # {"ok": true, ...} (nạp mô hình mất vài giây)
curl.exe -X POST --data-binary "@thu.wav" -H "Content-Type: audio/wav" http://127.0.0.1:8790/stt   # {"text": "...", "ms": ...}
```

## 5. Mở cho điện thoại (Tailscale) và tự chạy khi mở máy
```powershell
tailscale serve --bg --https=8444 http://127.0.0.1:8790
schtasks /Create /TN "TascoPhoWhisper" /SC ONLOGON /RL LIMITED /F /TR "C:\tasco-phowhisper\.venv\Scripts\pythonw.exe C:\tasco-phowhisper\server.py"
```
Kiểm tra trên iPhone (bật Tailscale): `https://<tên-máy>.<tên-mạng>.ts.net:8444/health`.
App tự dùng cùng tên máy đã nhập ở nút mô hình Antigravity, cổng 8444. Muốn dùng địa chỉ khác: đặt `localStorage['tasco.phowhisper']`.

## Cách hoạt động và giới hạn
- Chỉ nghe `127.0.0.1:8790`; mạng Tailscale riêng của bạn là lớp bảo vệ (như máy chuyển biểu mẫu). Không dùng `tailscale funnel`.
- Chỉ nhận gọi từ `https://huyho711997-lgtm.github.io` và app Capacitor (`ALLOWED_ORIGINS` để thêm).
- Mỗi đoạn tối đa 4 MB / 45 giây; chép lần lượt từng đoạn; bỏ các câu "ma" quen thuộc của Whisper (đăng ký kênh, cảm ơn đã theo dõi…).
- Nhật ký: `%TEMP%\tasco-phowhisper.log`. Biến tuỳ chọn: `PORT`, `PHO_MODEL`, `PHO_DEVICE`, `PHO_COMPUTE`, `PHO_THREADS`, `PHO_BEAM`.
- Gỡ: `schtasks /Delete /TN "TascoPhoWhisper" /F`, `tailscale serve --https=8444 off`, xoá `C:\tasco-phowhisper`.
