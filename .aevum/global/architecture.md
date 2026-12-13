# Architecture Overview

## High Level Design
Aevum OS là hệ điều hành Agentic đa tầng theo kiến trúc **Organismic Domain-Driven Design (O-DDD)** với 7 Cơ quan Sống (Living Organs), quản trị ngữ cảnh, bộ nhớ vĩnh cửu và điều phối đa tác tử chuẩn xác.

### 1. Hermes Engine v2 (Runtime & Agent Orchestration)
Lớp động cơ thực thi & điều phối luồng chạy Agent nằm tại `src/core/hermes/`:
- **HermesEngineRegistry**: Đăng ký plug-and-play đa engine (`antigravity`, `claude`, `codex`, `cursor`, `direct`, `ollama`), hỗ trợ Direct AI Core live model discovery và tái sử dụng cấu hình `LLMProviderRegistry` theo từng Persona.
- **HermesKernelOrchestrator**: Quản lý vòng đời mỗi lượt chạy như tiến trình OS (APCB, hàng đợi ưu tiên MLFQ `Q0 | Q1 | Q2`, phân trang ngữ cảnh ảo, nhịp sinh học và IPC mailbox).
- **HermesContextSynthesizer & STEB Budget**: Tổng hợp Persona, ký ức (Hybrid RRF + Hopfield + WASM AdLIF), kỹ năng, ngân sách token thích ứng 5 vùng và tự động kích hoạt chỉ thị Super-Harness v2 khi được bật.
- **HermesBroker**: Quản lý session, task, lịch sử hội thoại và luồng SSE streaming bền vững (`.aevum/hermes/`).

### 2. Aevum Super-Harness v2 (`aevum_fs_manage`)
Bộ công cụ thao tác mã nguồn chuẩn AST & Sandbox RAM bảo vệ bởi công tắc an toàn `SuperHarnessToggle` (`~/.aevum/super_harness_state.json`, mặc định OFF trên bản cài mới):
- **AST & RepoMap**: Lập bản đồ ngữ nghĩa bằng Rust-WASM (`aevum_ast_indexer`) + Personalized PageRank (`RepoMapService`), `outline`, `find_references`, nén entropy và phát hiện clone cấu trúc.
- **Branchable CoW-MCTS Sandbox**: Sửa thử đa nhánh trên RAM (`cow_branch`, `cow_stage`, `cow_diff`, `cow_commit`, `cow_discard`) và kiểm định trước khi ghi xuống đĩa qua `VirtualLspOracle` (`verify_cow`).

### 3. Chronos MLFQ Scheduler & Windows Host Worker
- **ChronosSchedulerService**: Hợp nhất tác vụ hẹn giờ với `HermesKernelOrchestrator` và `PreemptiveSchedulerService` (nhường quyền Q0 tức thì, auto-resume khi xong).
- **SilentProcessRunner & Win Host**: Thực thi tiến trình ẩn (`aevum_win_host.exe` / ConPTY) tập trung tại SSoT, không bật cửa sổ console nền.

### 4. Handshake Hub & Shared Context Store (SCS)
Hệ thống sử dụng cơ chế Handshake Hub để điều phối tương tác giữa Agent bên ngoài và MCP Servers (`aevum_bridge_lifecycle`). Mọi tương tác và bối cảnh dùng chung được đồng bộ qua `Handshake Registry` và Blackboard/Memory Vault.
