---
name: vibe-slayer-3d
description: >-
  Operator playbook for VibeSlayer server-rendered 3D pixel streaming and blind
  forensic leak tracing (serve-3d, trace-3d, token mint --scope stream:3d). Use
  when publishing interactive binary 3D .glb (glTF 2.0 binary) product models
  without shipping raw meshes to browsers, blocking 3D Gaussian Splatting (3DGS)
  camera sweeps, or tracing leaked screenshots back to a specific session.
compatibility: Requires vibe-slayer CLI; pairs with optional VeilBreak fronting for automated browser blocking.
license: Apache-2.0
---

# VibeSlayer 3D Pixel Streaming & Leak Tracing

Keep raw binary `.glb` (glTF 2.0 binary) geometry strictly on your server, stream rendered frames with invisible 64-bit DCT/FFT session watermarks, enforce camera-sphere coverage caps against 3DGS sweeps, and trace leaked screenshots back to the source session.

## Verified Commands

Every command and flag below matches live `vibe-slayer --help` output:

```bash
# Mint a 0600 signing key for scoped stream:3d bearer tokens
vibe-slayer keygen -o "./auth.key"

# Launch the server-side 3D pixel streamer (creates wm.key + JSONL audit log)
vibe-slayer serve-3d "./models" \
  --bind "127.0.0.1:8090" \
  --key-out "./wm.key" \
  --auth-key-file "./auth.key" \
  --allow-origin "https://app.example" \
  --max-sphere-coverage "0.35" \
  --audit-log "./3d-audit.jsonl"

# Mint a short-lived stream:3d token for an authorized viewer and asset
vibe-slayer token mint \
  --key-file "./auth.key" \
  --subject "buyer-42" \
  --origin "https://app.example" \
  --asset-id "hero" \
  --scope "stream:3d" \
  --ttl "300"

# Attribute a leaked screenshot back to the session recorded in 3d-audit.jsonl
vibe-slayer trace-3d \
  --image "./leaked.png" \
  --key-file "./wm.key" \
  --audit-log "./3d-audit.jsonl"
```

## Non-Negotiable 3D Security Guardrails

- **Never ship raw geometry**: Keep binary `.glb` files on server storage outside any public webroot so browsers receive rendered pixels only (JSON `.gltf` files with external URIs are rejected upfront; convert `.gltf` to self-contained `.glb` before serving).
- **Always pair auth, origin & sphere cap**: Require `--auth-key-file`, explicit `--allow-origin`, and `--max-sphere-coverage "0.35"` (or tighter) on public showrooms to block automated multi-angle 3DGS reconstruction sweeps.
- **Preserve watermark key & audit log**: Back up `wm.key` (`0600`) and `--audit-log` (`3d-audit.jsonl`) outside served webroots; `trace-3d` needs both to decode session IDs from screenshots.
- **Fronting with VeilBreak**: Export `VS_VEILBREAK_KEY` (`>= 32` UTF-8 bytes) in the environment of `serve-3d` (do **not** pass `--require-veilbreak-key <KEY>` on CLI argv; exporting `VS_VEILBREAK_KEY` enables enforcement automatically) alongside `--trust-proxy` CIDRs, and keep `GET /v1/models/{id}/poster` exempted from strict proxy gates if your page loads static preview posters before JS boot.

See [references/3d-operations.md](references/3d-operations.md) for poster route exemptions, VeilBreak pairing, and leak-tracing troubleshooting.
