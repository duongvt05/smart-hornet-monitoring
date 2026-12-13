---
id: "skill_microsoft_graph_oauth2_engine"
name: "Microsoft Graph API OAuth2 Dual-Engine Automation"
category: "OAuth2_Automation"
role_archetype: "Engineering"
skill_level: 2
exp: 250
discovered_at: "2026-10-29T02:46:00.000Z"
source: "Autonomous Learning & Project Distillation"
adaptation_count: 1
enabled: true
tool: "distilled_skill_execution"
---

# Microsoft Graph API OAuth2 Dual-Engine Automation

## 1. BẢN THIẾT KẾ NGUYÊN LÝ (FIRST PRINCIPLES & INVARIANTS)
Việc lấy OTP qua giao thức IMAP truyền thống thường gặp vấn đề: Rate Limit, SSL Handshake trễ (3-7s), và tài khoản bị phong tỏa bảo mật IMAP.
Microsoft Graph API OAuth2 REST Engine giải quyết triệt để:
Đổi trực tiếp OAuth2 `refresh_token` lấy `access_token` qua endpoint `https://login.microsoftonline.com/consumers/oauth2/v2.0/token`
và query danh sách thư đến `/v1.0/me/messages` với độ trễ phản hồi chỉ dưới 1.2s.

## 2. QUY TRÌNH THAO TÁC CHUẨN (SOP)
1. **Token Refresh Exchange**:
   - Gửi POST request `grant_type=refresh_token&client_id=...&refresh_token=...`.
   - Lưu trữ `access_token` có hiệu lực 3600s.
2. **REST Polling Loop**:
   - GET `https://graph.microsoft.com/v1.0/me/messages?$top=5&$select=subject,bodyPreview,body,receivedDateTime`.
   - Lọc thư có `subject` hoặc `bodyPreview` chứa từ khóa: `Facebook`, `mã xác nhận`, `confirmation code`.
3. **Sub-second OTP Extraction**:
   - Sử dụng regex phân giải nhanh: `(?:FB-)?(\d{5})` hoặc `\b(\d{5})\b`.
   - Bắt trọn mã 5 chữ số ngay khi nhận được payload.
4. **IMAP SASL XOAUTH2 Fallback**:
   - Nếu Graph API gặp mã lỗi REST 401/403, lập tức kích hoạt fallback sang IMAP port 993 sử dụng xác thực SASL XOAUTH2 dạng base64.

## 3. TIÊU CHÍ ĐÁNH GIÁ & KIỂM ĐỊNH (VERIFICATION CRITERIA)
- Tỷ lệ bắt OTP thành công: $\ge 99.5\%$.
- Thời gian từ khi Meta phát mã OTP đến khi Worker nhận mã: $\le 2.5\text{s}$.
- Không rò rỉ session hoặc token exchange failure.
