# Smart Hornet Monitoring (`HornetAI` v2.5)

Hệ thống Giám sát Côn trùng, Nhận diện Ong Bắp Cày Xâm Lấn & Bảo vệ Đàn Ong Mật bằng Thị giác Máy tính **Dual-Expert YOLOv8** và IoT (**Raspberry Pi 4**).

---

## 1. Kiến trúc Dự án

```text
smart-hornet-monitoring/
├── train_hornet/                 # Pipeline thu thập dữ liệu đa nguồn & huấn luyện YOLOv8 7 loài
│   ├── hornet_train.ipynb        # Notebook Google Colab v2.5 (GPU T4/L4, 100 epochs)
│   ├── harvest_diverse_data.py   # Thu thập ảnh thực địa Research-Grade từ iNaturalist + Hard Negatives
│   ├── dataset_pipeline.py       # Chuẩn hóa nhãn 7 loài & Teacher-guided tight bounding boxes
│   ├── train_backend_master.py   # Huấn luyện Transfer Learning 2 giai đoạn & kiểm định độc lập
│   ├── species_catalog.json      # Danh mục sinh học & mức độ nguy hiểm của 7 loài ong
│   └── runs_v2/                  # Đồ thị PR/F1, Confusion Matrix & kết quả kiểm định
├── codeRaspberryPi4/             # Phần mềm biên trên Raspberry Pi 4 (CSI rpicam/libcamera + USB)
│   ├── detectAllConf.py          # Nhận diện tại biên, phân biệt ong mật có lợi & đẩy IoT Ingest
│   ├── best.pt                   # Trọng số YOLOv8 7 loài triển khai tại trạm biên
│   └── requirements.txt
└── wasps/
    ├── backend/                  # Máy chủ Flask + SQLAlchemy (MySQL / SQLite fallback) + SSE
    │   ├── app.py                # Dual-Expert YOLOv8 Consensus, H.264 Byte-Range Stream, REST API
    │   ├── models.py             # Schema CSDL: Users, Cameras, Detections, Rules
    │   ├── best.pt               # Trọng số YOLOv8 7 loài
    │   ├── best_3class_legacy.pt # Trọng số chuyên biệt 100-epoch
    │   ├── uploads/              # 7 luồng video thực địa H.264 30FPS quanh trại ong
    │   └── .env.example          # Mẫu cấu hình biến môi trường
    └── frontend/                 # Giao diện Nature-Tech Next.js + TypeScript + TailwindCSS
        ├── app/page.tsx          # HOME (Sensibee-inspired)
        ├── app/live-detection/   # LIVE DETECTION (MajeteWatch-inspired: Camera trung tâm + YOLOv8 bên phải)
        ├── app/map/              # MAP (Wildlife Insights-inspired: Bản đồ GPS & Heatmap phân bố loài)
        ├── app/alerts/           # ALERTS (WildSentinel-inspired: Cảnh báo SSE & Nhật ký khoanh vùng)
        ├── app/analytics/        # ANALYTICS (FaunaVision + BeeKeep: Biểu đồ quần thể & Vi khí hậu tổ ong)
        ├── app/about/            # ABOUT (AMI-inspired: Kiến trúc phần cứng & Bách khoa 7 loài)
        └── app/dashboard/        # Bảng điều khiển Quản trị viên (Quản lý trạm, nạp nóng best.pt, luật bảo vệ)
```

---

## 2. Danh mục 7 Loài Nhận diện

| Class ID | Tên khoa học | Phân nhóm | Mức cảnh báo | Phản ứng của hệ thống |
| :---: | :--- | :--- | :---: | :--- |
| `0` | *Vespa velutina* | Ong bắp cày chân vàng châu Á | `CRITICAL` | Kích hoạt sóng âm xua đuổi 18 kHz & cảnh báo khẩn |
| `1` | *Vespa crabro* | Ong bắp cày châu Âu | `WARNING` | Ghi nhận cảnh báo trung bình & theo dõi mật độ |
| `2` | *Vespa mandarinia* | Ong bắp cày khổng lồ châu Á | `CRITICAL` | Báo động đỏ tức thì từ giai đoạn ong trinh sát |
| `3` | *Vespa tropica* | Ong vò vẽ lớn dải vàng | `CRITICAL` | Kích hoạt chế độ xua đuổi & cảnh báo nhiệt đới |
| `4` | *Vespula sp.* | Ong vàng / Ong đất | `WARNING` | Theo dõi nguy cơ cướp mật ở đàn ong yếu |
| `5` | *Apis mellifera* | Ong mật (đối tượng bảo vệ) | `SAFE` | **Không kích hoạt xua đuổi** — đếm lưu lượng ra vào |
| `6` | *Bombus sp.* | Ong nghệ thụ phấn tự nhiên | `SAFE` | **Bảo vệ tự nhiên** — ghi nhận đa dạng sinh học |

---

## 3. Hướng dẫn Khởi chạy Nhanh

### Bước 1: Khởi chạy Backend (Cổng `5000`)
```bash
cd wasps/backend
cp .env.example .env
pip install -r requirements.txt
python app.py
```
*(Nếu chưa bật MySQL cục bộ, hệ thống tự động chuyển sang SQLite để chạy ngay mà không bị gián đoạn).*

### Bước 2: Khởi chạy Frontend (Cổng `3000`)
```bash
cd wasps/frontend
npm install
npm run dev
```
Truy cập `http://localhost:3000` để trải nghiệm 6 chuyên trang giám sát sinh thái và bảng quản trị.

### Bước 3: Chạy Trạm Biên Raspberry Pi 4 (Tùy chọn)
```bash
cd codeRaspberryPi4
pip install -r requirements.txt
python detectAllConf.py --self-test
```
