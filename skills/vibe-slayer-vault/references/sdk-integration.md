# VibeSlayer Vault & Language SDK Integration

Choose the runtime binding that matches your application host. All native bindings delegate cryptography to the unified `#![forbid(unsafe_code)]` Rust core (`crates/vs-crypto`, `crates/vs-vault`, `crates/vs-ffi`).

## Runtime Matrix

| Runtime | Package / Path | Cipher Support (`VSPK3 v2`) | Best For |
| :--- | :--- | :--- | :--- |
| **Rust** | Workspace crates `vs-crypto`, `vs-vault`, `vibeslayer-core` | `aes-gcm`, `chacha20` | Native servers, inference runners, custom CLIs |
| **C99 / C++** | `vibeslayer-native-core/sdk_c/vibeslayer.h` + `libvibeslayer.{so,dylib,dll}` | `aes-gcm`, `chacha20` (file + streaming callback) | Embedded engines, C/C++ inference runtimes, FFI hosts |
| **Go** | `vibeslayer-native-core/sdk_go/vibeslayer.go` (cgo -> `libvibeslayer.a`) | `aes-gcm` + legacy `VSPK2`/`VSPK3 v1` interop | Go microservices and artifact loaders |
| **Node.js 20+** | `vibeslayer-suite` | Native CLI/binding wrapper + Web/WASM/3D/Native helpers | Node.js services, build pipelines, random-access AI weights |
| **Browser WASM** | Standalone `crates/vs-web-wasm` | `aes-gcm` (`zeroize` hardened) | Client-side WASM vault decryption (separate from `.vsweb v2` WebCrypto `SubtleCrypto`) |

## Operational Notes

- **Constant memory**: `VSPK3 v2` processes 64 KiB framed chunks with a `~134 KiB` working buffer, making multi-GB `.safetensors`, `.gguf`, and `.onnx` models safe in tight container RAM limits.
- **Key permissions**: Keep `--key-file` at `0600` on Unix; `vibe-slayer` rejects group/world-readable key files by default unless `--allow-insecure-key-file` is explicitly passed.
- **Legacy compatibility**: Pass `--v1` on `vault seal` only when targeting legacy `VSPK3 v1` consumers; prefer default `VSPK3 v2` STREAM AEAD for all new artifacts.
- **Native binary packaging**: On Linux/macOS/Windows native executables, seal binaries via `vibeslayer-suite` / `vibeslayer-native-core` with matching platform hardening rather than custom unpacker scripts.
- **Offline diagnostics**: Verify key file permissions (`0600`) and hex format anytime with `vibe-slayer doctor --key-file "./vault.key"`.
