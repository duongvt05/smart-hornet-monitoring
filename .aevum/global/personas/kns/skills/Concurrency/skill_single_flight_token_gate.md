---
id: "skill_single_flight_token_gate"
name: "Single-Flight Concurrency & Pipelined Token Gate"
category: "Concurrency"
role_archetype: "Engineering"
skill_level: 2
exp: 250
discovered_at: "2026-10-29T02:46:00.000Z"
source: "Autonomous Learning & Project Distillation"
adaptation_count: 1
enabled: true
tool: "distilled_skill_execution"
---

# Single-Flight Concurrency & Pipelined Token Gate

## 1. BẢN THIẾT KẾ NGUYÊN LÝ (FIRST PRINCIPLES & INVARIANTS)
Khi chạy tự động hóa đa luồng ($N$ workers), việc submit tạo tài khoản đồng thời lên Meta Graph sẽ kích hoạt WAF AI Rate-Limiter, dẫn đến:
- Mã lỗi `action_failure` hoặc `checkpoint` liên đới.
- Lỗi trùng lặp phiên trên cùng dải IP/AS number.
Quy tắc Token Gate:
Toàn bộ các bước chuẩn bị (Coldstart, Name, Birthday, Gender, Email, Password) được chạy đa luồng tối đa, nhưng riêng **Step 7 (Final Account Creation Handshake)** bắt buộc phải đi qua **Single-Flight Lock Gate** có hàng đợi FIFO và khoảng giãn cách (Cooldown $\ge 2.0\text{s}$).

## 2. QUY TRÌNH THAO TÁC CHUẨN (SOP)
1. **Khởi tạo Khóa Đồng bộ**:
   - Sử dụng `threading.Lock()` hoặc `threading.Semaphore(1)` làm Token Gate toàn cục.
2. **Chiếm Giữ Cổng**:
   ```python
   with meta_handshake_gate:
       time_since_last = time.time() - last_handshake_timestamp
       if time_since_last < 2.0:
           time.sleep(2.0 - time_since_last)
       # Thực thi Step 7 Submit Request
       result = execute_step_7()
       last_handshake_timestamp = time.time()
   ```
3. **Giải Phóng Phiên Cho Worker Kế Tiếp**: Luồng vừa hoàn tất nhường cổng ngay lập tức, chuyển sang Step 8 (Chờ OTP) mà không giữ khóa.

## 3. TIÊU CHÍ ĐÁNH GIÁ & KIỂM ĐỊNH (VERIFICATION CRITERIA)
- Tuyệt đối 0 trường hợp 2 worker gửi Step 7 trong vòng 2000ms.
- Tỷ lệ vượt qua Step 7 không bị rate limit đạt 100%.
