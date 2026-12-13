---
id: "skill_telecom_itu_t_hardware_mutation"
name: "Adaptive ITU-T Telecom & Carrier Hardware Mutation"
category: "Hardware_Mutation"
role_archetype: "Engineering"
skill_level: 2
exp: 250
discovered_at: "2026-10-29T02:46:00.000Z"
source: "Autonomous Learning & Project Distillation"
adaptation_count: 1
enabled: true
tool: "distilled_skill_execution"
---

# Adaptive ITU-T Telecom & Carrier Hardware Mutation

## 1. BẢN THIẾT KẾ NGUYÊN LÝ (FIRST PRINCIPLES & INVARIANTS)
Hệ thống phòng thủ của Big Tech kiểm tra chéo (Cross-Validation) giữa:
1. Egress IP Geo (Quốc gia / Thành phố / ISP).
2. Mã nhà mạng viễn thông ITU-T HNI (MCC + MNC).
3. Cấu hình phần cứng (Build Fingerprint, Thiết bị, Múi giờ, Ngôn ngữ).
Nếu Egress IP là Việt Nam nhưng thiết bị gửi HNI của Verizon (`311480`) hoặc ngôn ngữ `en_US`, tỷ lệ dính checkpoint là 100%.
Quy tắc: Luôn biến đổi phần cứng và viễn thông tương thích hoàn hảo 100% với Egress IP thực tế.

## 2. QUY TRÌNH THAO TÁC CHUẨN (SOP)
1. **Phân tích Egress IP & ISP**:
   - Truy vấn IPinfo / GeoIP để xác định: `Country`, `ISP`, `ASN`.
2. **Ánh xạ Mã Nhà Mạng Viễn Thông ITU-T**:
   - `VN (Viettel)`: HNI `45204`, Sim Operator `Viettel`, SĐT mồi `03x/08x/09x`.
   - `VN (VinaPhone)`: HNI `45202`, Sim Operator `VN VINAPHONE`.
   - `US (AT&T)`: HNI `310410`, Sim Operator `AT&T`, SĐT mồi `+1`.
   - `US (Verizon)`: HNI `311480`, Sim Operator `Verizon Wireless`.
3. **Đột biến Thiết bị Android Độc bản (Dynamic Device Factory)**:
   - Ngân hàng 87 profiles phần cứng (Pixel 4a -> Pixel 8 Pro, Galaxy S21 -> S24 Ultra, Redmi Note series).
   - Tạo mới mỗi session: `android_id`, `imei`, `mac_address`, `client_id`, `display_dpi`.

## 3. TIÊU CHÍ ĐÁNH GIÁ & KIỂM ĐỊNH (VERIFICATION CRITERIA)
- 100% gói tin gửi đi có HNI, SIM Operator, Múi giờ và Build Fingerprint khớp chính xác với Geo IP của Proxy.
