---
id: "skill_crash_barrier_zero_lost_uid"
name: "Fault-Tolerant Crash Barrier & Zero-Lost-UID Engine"
category: "Fault_Tolerance"
role_archetype: "Engineering"
skill_level: 2
exp: 250
discovered_at: "2026-10-29T02:46:00.000Z"
source: "Autonomous Learning & Project Distillation"
adaptation_count: 1
enabled: true
tool: "distilled_skill_execution"
---

# Fault-Tolerant Crash Barrier & Zero-Lost-UID Engine

## 1. BẢN THIẾT KẾ NGUYÊN LÝ (FIRST PRINCIPLES & INVARIANTS)
Hệ thống tự động hóa thực chiến không được phép:
1. Chết luồng trong im lặng (Silent Worker Death).
2. Làm mất UID hoặc phiên đăng ký khi giao diện Web/App chuyển đổi trạng thái bất ngờ (confirmemail.php hung).
3. Đưa Proxy dính checkpoint quay lại vòng lặp gây nhiễm bẩn hàng loạt tài khoản sau đó.

## 2. QUY TRÌNH THAO TÁC CHUẨN (SOP)
1. **Rào chắn Ngoại lệ Tuyệt đối (Crash Barrier)**:
   ```python
   try:
       # Toàn trình Worker logic
       pass
   except Exception as ex:
       trace_str = traceback.format_exc()
       logger.error(f"[FATAL CRASH] {ex}")
       with open("crash_dump.log", "a", encoding="utf-8") as f:
           f.write(f"[{datetime.now()}] [Worker-{worker_id}] EXCEPTION: {ex}\n{trace_str}\n")
   finally:
       # Luôn dọn dẹp tài nguyên và giải phóng slot proxy
       release_resources()
   ```
2. **Web Relay Mutation Fallback (Zero-Lost-UID)**:
   - Khi luồng bị treo ở màn hình xác thực Web `confirmemail.php`, engine kích hoạt GraphQL mutation `useCAAFBConfirmationFormSubmitMutation` để đẩy OTP trực tiếp vào phiên Web mà không phụ thuộc vào Bloks parser.
3. **Quarantine Proxy Slot**:
   - Khi phát hiện mã checkpoint, tự động cách ly proxy slot tối thiểu 60s trước khi cho phép luồng khác sử dụng.

## 3. TIÊU CHÍ ĐÁNH GIÁ & KIỂM ĐỊNH (VERIFICATION CRITERIA)
- 100% các ngoại lệ runtime đều được ghi nhận vào `crash_dump.log`.
- Không một UID nào bị mất sau khi đã được server Meta khởi tạo thành công.
