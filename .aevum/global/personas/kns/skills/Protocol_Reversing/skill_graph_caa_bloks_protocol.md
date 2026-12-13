---
id: "skill_graph_caa_bloks_protocol"
name: "Graph CAA Bloks Protocol Reverse Engineering & AST Machine"
category: "Protocol_Reversing"
role_archetype: "Engineering"
skill_level: 2
exp: 250
discovered_at: "2026-10-29T02:46:00.000Z"
source: "Autonomous Learning & Project Distillation"
adaptation_count: 1
enabled: true
tool: "distilled_skill_execution"
---

# Graph CAA Bloks Protocol Reverse Engineering & AST Machine

## 1. BẢN THIẾT KẾ NGUYÊN LÝ (FIRST PRINCIPLES & INVARIANTS)
Giao thức Graph CAA Bloks của Meta Mobile (FB Lite) là một máy trạng thái Client-Server phi đồng bộ dựa trên AST Bytecode. 
Mỗi bước trong luồng đăng ký (từ Step 0 Coldstart tới Step 9 Finalization) liên kết chặt chẽ thông qua các tham số nhị phân:
`reg_instance`, `qpl_join_id`, `flow_id`, `reg_context` và chuỗi token ký số `AX...`.
Sai lệch 1 bit hoặc trật tự submit trường sẽ kích hoạt server-side heuristic drop hoặc checkpoint ngay lập tức.

## 2. QUY TRÌNH THAO TÁC CHUẨN (SOP)
1. **Khởi tạo Coldstart (Step 0)**: Bắt nhịp bắt buộc với endpoint `b-graph.facebook.com`, bóc tách AST payload ban đầu để lấy `reg_instance` và `reg_context`.
2. **Tuần tự hóa Bước Đi (Steps 1-6)**:
   - Step 1: Submit Name (Đồng bộ First/Last Name theo Locale/Geo).
   - Step 2: Submit Birthday (Định dạng DD/MM/YYYY chuẩn hóa, phân phối tuổi 18-35).
   - Step 3: Submit Gender (Nam/Nữ tương ứng với danh tính).
   - Step 4: Chuyển đổi định danh liên lạc từ Phone sang Email.
   - Step 5: Submit Email định danh (Hotmail OAuth2 Vault).
   - Step 6: Mã hóa mật khẩu Curve25519 SealedBox (#PWD_LITE4A).
3. **AST Extraction**: Sau mỗi response HTTP/2 từ Meta, regex quét toàn bộ AST response để cập nhật `reg_instance` và token mới nhất.

## 3. CÔNG THỨC TÁI TẠO ĐỘNG (GENERATIVE RECONSTRUCTION RECIPE)
- Header HTTP/2 chuẩn FB Lite Android: `User-Agent: [FB_IAB/FB4A;FBAV/...;]`, `X-FB-Connection-Type: MOBILE.LTE`, `X-FB-HTTP-Engine: Liger`.
- Form Body: `params={"client_input_params":{...},"server_params":{...}}`.
- Xử lý nén dữ liệu: Định dạng `zstd` hoặc `gzip` giải mã thẳng vào memory stream.

## 4. TIÊU CHÍ ĐÁNH GIÁ & KIỂM ĐỊNH (VERIFICATION CRITERIA)
- 100% các bước Step 0 đến Step 6 trả về status `200 OK` với mã action Bloks hợp lệ (`bk.action.fblite.caa...`).
- Không xuất hiện `error_subcode: 459` hay `integrity_block`.
