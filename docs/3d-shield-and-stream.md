# 3D Streaming & Leak Tracing

[Back to README](../README.md) | [Beginner's Guide](./getting-started-beginners.md) | [CLI & Configuration](./cli-and-configuration.md) | [Websites & Web Components](./web-and-web-components.md) | [Deployment & Proxies](./deployment-and-security-proxies.md) | [Threat Model](./threat-model-and-benchmarks.md)

Normal 3D web viewers send raw `.glb` or `.gltf` files straight to the browser. Anyone with DevTools or a short script can pull the mesh, UVs, and textures out of WebGL memory in seconds.

VibeSlayer takes a simpler, stronger approach: **`serve-3d` renders the 3D model on your server and streams only rendered frames to the browser.** Your `.glb` mesh, textures, and shaders never leave your server.

## 1. How server-side 3D streaming works

```mermaid
sequenceDiagram
    participant B as Browser Viewer (Canvas2D)
    participant S as vibe-slayer serve-3d
    B->>S: GET /v1/models (list model IDs)
    B->>S: POST /v1/models/{id}/session (P-256 ECDH key exchange + optional bearer token)
    S-->>B: Session ID + server ECDH key
    B->>S: POST /v1/models/{id}/frame (camera yaw, pitch, zoom)
    Note over S: Render PBR frame on server + add subtle camera jitter<br/>+ embed invisible 64-bit forensic buyer watermark
    S-->>B: AES-256-GCM encrypted JPEG frame (no mesh or WebGL data)
```

How `serve-3d` protects your models:

- **Zero geometry on the client:** The embedded viewer (`/v1/embed/vs-3d-viewer.js`) displays frames on a standard `<canvas>` without creating a WebGL context or downloading vertices, UVs, or textures.
- **Anti-reconstruction defenses (3DGS / photogrammetry):** Each session limits how much of the 192-bin viewing sphere can be captured (`--max-sphere-coverage`, default `0.35`) and applies subtle camera jitter (disable with `--disable-perturbation` if needed) to disrupt automated 3D reconstruction tools.
- **Invisible crop- and JPEG-resilient watermark:** Every frame carries an invisible 64-bit forensic buyer ID protected by a 32-bit integrity tag (MAC), so leaked screenshots can still be traced after moderate cropping, scaling, or JPEG recompression.

## 2. Step-by-step workflow

### Step 1: Serve one model or a folder of models

```bash
# Serve a single .glb file (or pass a directory of .glb files for multi-SKU catalogs)
vibe-slayer serve-3d "./models/" \
  --bind "127.0.0.1:8090" \
  --key-out "./watermark.key" \
  --allow-origin "https://shop.example.com" \
  --frame-ancestors "'self' https://shop.example.com" \
  --jpeg-quality "84"
```

Keep `./watermark.key` (`0600`) private on your server. You will use the same key later with `trace-3d` if a screenshot leaks.

### Step 2: Require per-buyer tokens and enable the forensic audit log

Pass a separate `--auth-key-file` so every viewing session is tied to an authenticated buyer ID, and pass `--audit-log` to record an append-only `0600` JSONL mapping between `buyer_id_hex` and each token subject:

```bash
# Create an auth signing key once (0600, fails if it already exists)
vibe-slayer keygen -o "./auth.key"

# Start serve-3d with token enforcement and forensic attribution log
vibe-slayer serve-3d "./models/" \
  --bind "127.0.0.1:8090" \
  --key-file "./watermark.key" \
  --auth-key-file "./auth.key" \
  --audit-log "./3d-audit.jsonl" \
  --allow-origin "https://shop.example.com" \
  --trust-proxy "127.0.0.1/32"

# Mint a buyer-scoped viewing token from your backend
vibe-slayer token mint \
  --key-file "./auth.key" \
  --subject "studio-client-42" \
  --origin "https://shop.example.com" \
  --asset-id "hero" \
  --scope "stream:3d" \
  --ttl "1800"
```

For Nginx/Caddy TLS proxying and VeilBreak `VS_VEILBREAK_KEY` routing (including exempting `GET /v1/models/{id}/poster`), see [Deployment & Proxies](./deployment-and-security-proxies.md#1-recommended-production-stack).

### Step 3: Trace a leaked screenshot back to the buyer

If a frame leaks online (PNG, JPEG, or WebP), run `trace-3d` with your watermark key and `--audit-log` to extract the verified 64-bit `buyer_id_hex` and resolve the matching authenticated subject automatically:

```bash
vibe-slayer trace-3d \
  --image "./leaked-screenshot.png" \
  --key-file "./watermark.key" \
  --audit-log "./3d-audit.jsonl"
```

You can also trace remotely over HTTP via `POST /v1/forensics/trace` using a token minted with `--scope forensics:trace` (pass `--allow-unauthenticated-trace` only for local testing).

## 3. HTTP routes exposed by `serve-3d`

| Method & Route | Purpose |
| :--- | :--- |
| `GET /healthz` | Health check (`200 OK`) |
| `GET /v1/models` | List loaded `.glb` model IDs (`{"models": [...]}`) |
| `GET /v1/models/{asset_id}/poster` | Static preview poster image |
| `GET /v1/models/{asset_id}/turntable/{angle_idx}` | Turntable preview angle (rendered on demand; cached when unauthenticated) |
| `POST /v1/models/{asset_id}/session` | Start an ECDH-encrypted viewer session (checks `stream:3d` token if `--auth-key-file` is set) |
| `POST /v1/models/{asset_id}/frame` | Render and return one AES-256-GCM encrypted frame for the requested camera orbit |
| `POST /v1/forensics/trace` | Extract the 64-bit forensic buyer ID from an uploaded image (requires `forensics:trace` scope) |
| `GET /v1/embed/vs-3d-viewer.js` | Drop-in browser viewer script |

## 4. Need local GPU rendering instead?

Server-side streaming (`serve-3d`) is the only mode that keeps 3D geometry completely off the client device.

If you need local WebGL rendering with encrypted static files and vertex watermarks, use `spatial3dProduct` in [`vibeslayer-suite`](../vibeslayer-suite/README.md). Any geometry rendered on a client GPU can still be dumped by someone who controls that machine, so use `serve-3d` whenever mesh secrecy matters most.
