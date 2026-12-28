---
name: vibe-slayer-vault
description: >-
  Operator playbook for VibeSlayer VSPK3 v2 streaming AEAD vaults and language
  SDKs (Rust, Go, C99, Node.js, and standalone browser WASM). Use when sealing,
  inspecting, or streaming AI model weights (.onnx, .safetensors, .gguf),
  compiled binaries, or large sensitive payloads with ~134 KiB constant RAM and
  zero plaintext written to disk.
compatibility: Requires vibe-slayer CLI; pairs with Rust, Go, C99, Node.js 20+, or WASM SDKs depending on host runtime.
license: Apache-2.0
---

# VibeSlayer Encrypted Vaults & Language SDKs

Seal multi-GB AI model weights, native binaries, and proprietary artifacts into authenticated `VSPK3 v2` 64-bit STREAM AEAD vaults (`AES-256-GCM` or `ChaCha20-Poly1305`) and stream-unseal them in constant `~134 KiB` RAM without writing plaintext to disk.

## Verified Commands

Every command and flag below matches live `vibe-slayer --help` output:

```bash
# Generate a 32-byte CSPRNG key with 0600 permissions
vibe-slayer keygen -o "./vault.key"

# Seal a model or binary into a VSPK3 v2 STREAM AEAD vault (default cipher: aes-gcm)
vibe-slayer vault seal "./model.safetensors" \
  --out "./model.vsp3" \
  --key-file "./vault.key" \
  --asset-id "model-v1" \
  --domain "inference" \
  --context "prod"

# Optional ChaCha20-Poly1305 cipher (for C99/Rust streaming targets without AES-NI)
vibe-slayer vault seal "./model.safetensors" \
  --out "./model-chacha.vsp3" \
  --key-file "./vault.key" \
  --asset-id "model-v1" \
  --domain "inference" \
  --context "prod" \
  --cipher "chacha20"

# Inspect vault metadata and verify cryptographic authenticity without writing plaintext
vibe-slayer vault inspect "./model.vsp3" \
  --key-file "./vault.key" \
  --asset-id "model-v1" \
  --domain "inference" \
  --context "prod"

# Unseal back to disk only inside trusted offline build/recovery workflows
vibe-slayer vault unseal "./model.vsp3" \
  --out "./model.restored" \
  --key-file "./vault.key" \
  --asset-id "model-v1" \
  --domain "inference" \
  --context "prod"
```

## Non-Negotiable Key & Streaming Guardrails

- **No `--key-out` on `vault seal`**: Always mint keys first with `vibe-slayer keygen -o "./vault.key"`, then pass `--key-file`, `--key-stdin`, or `VIBESLAYER_KEY` env var — never `--key` on CLI argv.
- **Bind context metadata**: Always set explicit `--asset-id`, `--domain`, and `--context` (defaults: `--asset-id "asset"`, `--domain "default"`, `--context "prod"`) and pass matching values on `vault inspect`, `vault unseal`, and SDK calls so ciphertexts cannot be swapped across assets or environments.
- **Keep plaintext off disk in production**: Use the streaming Rust, Go, C99, or Node.js SDK callbacks to feed tensors/bytes directly into memory rather than shelling out to `vault unseal --out`.
- **Single crypto core**: All C99 and Go bindings call into `crates/vs-ffi` (`libvibeslayer`) backed by `#![forbid(unsafe_code)]` Rust/`ring` — never reimplement AEAD chunk framing manually.

## SDK & Binding Selection

See [references/sdk-integration.md](references/sdk-integration.md) for Rust crates, Go `sdk_go`, C99 `sdk_c`, Node.js `vibeslayer-suite`, and standalone browser `crates/vs-web-wasm` integration details.
