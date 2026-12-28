# 3D Streaming Operations & Leak Tracing Reference

## Production Hardening Checklist

- **Origin & token scoping**: Match `--allow-origin` on `serve-3d` with `--origin` on `vibe-slayer token mint`, bind `--asset-id` per model when issuing per-product grants, and keep `--ttl` short (for example `300` seconds).
- **Anti-3DGS camera cap**: `--max-sphere-coverage "0.35"` caps cumulative unique viewing angles per session so automated orbital sweeps cannot collect enough multi-view coverage for photogrammetry or 3D Gaussian Splatting reconstruction while still letting human buyers inspect a product cleanly.
- **Optional VeilBreak handoff**: Export `VS_VEILBREAK_KEY` (`>= 32` UTF-8 bytes, matching `VEILBREAK_UPSTREAM_SIGN_KEY` on `veilbreak protect`) in the `serve-3d` environment — exporting `VS_VEILBREAK_KEY` enables `X-VeilBreak-Verified` enforcement automatically without putting `--require-veilbreak-key <KEY>` on CLI argv — and pass explicit `--trust-proxy` CIDRs (for example `--trust-proxy "127.0.0.1/32"`). Exempt `GET /v1/models/{id}/poster` from interactive gate paths when rendering initial `<img>` preview thumbnails before client scripts execute.
- **Key reuse across restarts**: On first launch use `--key-out "./wm.key"`; on subsequent restarts switch to `--key-file "./wm.key"` so existing watermarked frames remain traceable with the same key.

## Forensic Watermark Attribution (`trace-3d`)

1. Collect the suspected leaked frame (PNG/JPEG screenshot or cropped social upload).
2. Run `vibe-slayer trace-3d --image "./leaked.png" --key-file "./wm.key" --audit-log "./3d-audit.jsonl"` (or invoke the read-only `vs_trace_3d` MCP tool via `vibe-slayer-audit-mcp`).
3. Verify the returned session ID and confidence score against the timestamped viewer record in `3d-audit.jsonl`.

## Honest Security Boundary

Server-rendered streaming prevents direct `.glb` mesh theft (self-contained binary glTF 2.0 only; external-URI `.gltf` is rejected upfront) and throttles automated multi-angle 3DGS sweeps. Anyone with legitimate viewing access can still screenshot visible pixels; blind 64-bit watermarking provides post-leak attribution rather than DRM against physical cameras.
