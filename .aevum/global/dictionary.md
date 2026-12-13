# Dictionary: Aevum Ubiquitous Language

| Term | Definition |
| :--- | :--- |
| **Domain** | Một mảng nghiệp vụ lớn trong dự án (ví dụ: Core, UI Views, Security). |
| **Feature** | Một tính năng cụ thể thuộc Domain (sub-domain). |
| **Plan** | Kế hoạch thực thi chi tiết dưới dạng Markdown theo chuẩn O-DDD. |
| **Living Organs (O-DDD)** | 7 cơ quan sống ánh xạ toàn bộ các Domain vật lý (`circulatory_kernel`, `cognitive_reflex`, `agent_swarm_mesh`, `metabolic_cloud`, `presentation_sensory`, `immune_security`, `neuro_quality_lab`). |
| **Hermes Engine v2** | Lớp Runtime & điều phối thực thi Agent đa engine (`HermesEngineRegistry`, `HermesKernelOrchestrator`, `HermesContextSynthesizer`, `HermesBroker`). |
| **Super-Harness v2** | Bộ công cụ thao tác mã nguồn chuẩn AST & Sandbox (`aevum_fs_manage`) kèm công tắc an toàn `SuperHarnessToggle`. |
| **CoW-MCTS Sandbox** | Hộp cát Copy-on-Write phân nhánh trên RAM cho phép sửa thử mã nguồn, xem diff và kiểm định qua Virtual TS LSP (`verify_cow`) trước khi commit ra đĩa. |
| **Chronos MLFQ Scheduler** | Bộ lập lịch tác vụ nền đa hàng đợi ưu tiên (`Q0 | Q1 | Q2`) hỗ trợ nhường quyền tức thì cho phiên Master và tự động nối lại. |
| **Twin Synchronization** | Quy tắc đồng bộ kép bắt buộc giữa workspace `.aevum/` và khuôn mẫu `.aevum-archetype/`. |
| **Research Domain (Sphere)** | Không gian nghiên cứu khoa học cấp cao trong kiến trúc RDD. |
| **Research Topic (DAG Node)** | Một đề tài / giả thuyết nghiên cứu được phân nhánh trên đồ thị DAG. |
| **Universal Concept Engine** | Hạt nhân nhận dạng ý niệm ngữ nghĩa đa ngữ độc lập ngôn ngữ. |
| **STEB Engine** | Session-Adaptive Telemetry Budgeting điều phối 5 vùng ngân sách theo EMA. |
| **Zone E (Elastic Float)** | Quỹ dự phòng token 20% co giãn theo nhu cầu và hoàn trả thặng dư (Surplus Yield). |
| **Tree Knapsack Optimizer** | Thuật toán giải bài toán balo trên cây DAG có ràng buộc phụ thuộc cha-con. |
