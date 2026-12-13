# Technology Stack: hornetAI

## Core Runtime & Backend
- **Language**: TypeScript (v5.x), Node.js (CommonJS/ESM bridge)
- **Desktop Shell**: Electron + `electron-updater`
- **API & Realtime Server**: Fastify v5 (`@fastify/websocket`, `@fastify/type-provider-typebox`, `@fastify/swagger`)
- **DI & Architecture**: Awilix IoC Container, Organismic Domain-Driven Design (7 Living Organs)
- **Agent Runtime**: Hermes Engine v2 (`Antigravity`, `Claude`, `Codex`, `Cursor`, `Direct`, `Ollama`), `node-pty`, Windows Host Worker (`aevum_win_host.exe`)

## Native & Neuromorphic Kernels (Rust / WASM)
- **AST Indexer**: Rust crate `crates/aevum_ast_indexer` biên dịch sang WebAssembly
- **Spiking Memory**: Rust crate `crates/spikewasm` (AdLIF / PageRank / Knapsack)

## Communication & Tooling Protocol
- **MCP SSoT**: `@modelcontextprotocol/sdk` với 40 Polymorphic Tools chuẩn Clean Cut & Twin Sync
- **Codebase Harness**: Aevum Super-Harness v2 (`aevum_fs_manage`: AST patch, CoW-MCTS Sandbox, Virtual TS LSP Oracle)

## Frontend & Persistence
- **UI Framework**: React + Vite (`src/renderer/`) với SCSS Theme-aware & Custom ScrollArea
- **State & Memory**: `.aevum/index.json` (Living Plans), Markdown Living Memory (`.md`), Hermes Broker JSON/JSONL, Msgpackr
