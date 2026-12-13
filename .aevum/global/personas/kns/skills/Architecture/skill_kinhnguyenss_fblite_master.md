---
id: "skill_kinhnguyenss_fblite_master"
name: "KinhNguyenss FB Lite Graph CAA Bloks & Hotmail OAuth2 Master Engine"
category: "Architecture"
role_archetype: "Engineering"
skill_level: 1
exp: 100
discovered_at: "2026-10-28T19:46:10.012Z"
source: "Autonomous Learning & Project Distillation"
adaptation_count: 1
enabled: true
tool: "distilled_skill_execution"
---

# KinhNguyenss FB Lite Graph CAA Bloks & Hotmail OAuth2 Master Engine

## 1. BẢN THIẾT KẾ NGUYÊN LÝ (FIRST PRINCIPLES & INVARIANTS)
1 Worker = 1 Proxy = 1 Clean IP = 1 Hotmail. Step 7 Single-Flight Gate bất biến. Không bao giờ để luồng chết im lặng mà không có crash dump. Zero-Lost-UID.

## 2. QUY TRÌNH THAO TÁC CHUẨN (SOP)
1. Chuẩn bị Proxy dân cư xoay và Hotmail Vault OAuth2. 2. Nhận diện Geo/HNI tự động và đột biến 87 cấu hình phần cứng Android độc bản. 3. Vận hành Steps 0-6 mã hóa mật khẩu Curve25519 SealedBox (#PWD_LITE4A). 4. Chiếm Single-Flight Token Gate tại Step 7 với Cooldown >= 2.0s. 5. Bắt OTP qua Microsoft Graph API REST trong 1-4s. 6. Giải phóng UID tại Step 8 và kích hoạt 2FA TOTP RFC 6238. 7. Hậu kiểm trực tiếp 4 tầng và lưu định dạng 6 trường.

## 3. CÔNG THỨC TÁI TẠO ĐỘNG (GENERATIVE RECONSTRUCTION RECIPE)
Tái cấu trúc luồng đăng ký CAA Bloks trên bất kỳ nền tảng nào: Khởi động Coldstart -> Submit danh tính đồng bộ -> Mã hóa Curve25519 SealedBox -> Khóa đơn luồng Step 7 -> Bắt OTP siêu tốc qua REST API -> Fallback giải phóng phiên -> 2FA TOTP.

## 4. TIÊU CHÍ ĐÁNH GIÁ & KIỂM ĐỊNH (VERIFICATION CRITERIA)
100% pass Step 7 không bị rate limit, thời gian lấy OTP dưới 5s, UID sống 100% qua hậu kiểm 4 tầng, mọi ngoại lệ đều ghi crash_dump.log.

## 5. MA TRẬN TIẾN HÓA (EVOLUTION MATRIX)
- *2026-10-28*: Tác tử KinhNguyenss (REV-KNS-7F9A1B) tự động đúc kết kỹ năng từ bối cảnh dự án thực tế.

- Bằng chứng thực nghiệm: [Evidence](d:\Workspace\Freelance\fblite\by-pass-fb-lite\fb-lite-reg-auto-tmp\fb-lite-reg-auto-hotmail)
