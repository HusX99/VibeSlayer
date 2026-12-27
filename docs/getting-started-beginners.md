# Beginner's Guide

[Back to README](../README.md) | [CLI & Configuration](./cli-and-configuration.md) | [Websites & Web Components](./web-and-web-components.md) | [3D Streaming](./3d-shield-and-stream.md) | [Vision & Benchmarks](./vision-and-benchmarks.md)

You do not need a cryptography background to protect a website, AI model, 3D scene, or repository with VibeSlayer.

First install `vibe-slayer` from the [README Quickstart](../README.md#quickstart) or [Packaging Guide](./PACKAGING.md). The CLI includes an offline plain-English helper (`explain` and `ask`) so you never have to memorize flags.

## 1. Preview commands safely with `explain`

Use `vibe-slayer explain "..."` anytime you want to see the exact command without modifying any files:

```bash
vibe-slayer explain "protect website ./dist"
```

Example output:

```text
Intent : website (preview only)
Goal   : Bundle web directory ./dist into authenticated .vsweb v2 archive -> ./dist.vsweb
Command: vibe-slayer website ./dist --out ./dist.vsweb --key-out ./dist.key
  - Per-asset HKDF AES-256-GCM sealing + HMAC-SHA256 manifest authenticator + 0600 key file
Next   : vibe-slayer serve ./dist.vsweb --bind 127.0.0.1:8080 --key-file ./dist.key --auth-key-file ./auth.key
```

To run the translated command directly, replace `explain` with `ask` (or add `--dry-run` to preview first). Add `--json` to any command if a script or coding agent is reading the output.

## 2. Common recipes

### Run the built-in self-test

```bash
vibe-slayer demo
```

This seals a sample payload, checks tamper rejection, embeds and extracts a 3D watermark, and verifies the result in a few milliseconds without leaving files behind.

### Seal and serve a website or SPA

```bash
# 1. Check for blocking verify-human popups, broken URLs, and low contrast
vibe-slayer audit-ux ./dist --strict

# 2. Bundle your static site or SPA into an encrypted .vsweb archive
vibe-slayer website ./dist --out ./site.vsweb --key-out ./site.key --site-id my-app

# 3. Serve locally (public site)
vibe-slayer serve ./site.vsweb \
  --bind 127.0.0.1:8080 \
  --key-file ./site.key \
  --allow-anonymous-public-site
```

For private apps where only signed-in users should unlock the bundle, generate a separate key with `vibe-slayer keygen -o ./auth.key`, pass `--auth-key-file ./auth.key`, and follow the token flow in [Websites & Web Components](./web-and-web-components.md#private-app-with-per-user-session-tokens).

### Stream a 3D `.glb` model without sending the mesh

```bash
# 1. Start the server-rendered 3D pixel streamer (creates an owner-only 0600 watermark key)
#    Pass --allow-origin if embedding on another origin, and --auth-key-file + --audit-log for verified buyer attribution
vibe-slayer serve-3d ./hero.glb \
  --bind 127.0.0.1:8090 \
  --key-out ./watermark.key \
  --allow-origin "https://your-site.example"

# 2. If a screenshot leaks later, extract the 64-bit watermark ID from the image
vibe-slayer trace-3d --image ./leaked.png --key-file ./watermark.key
```

Open `http://127.0.0.1:8090/v1/models` to verify the loaded model, or embed `/v1/embed/vs-3d-viewer.js` on your page (matching `--allow-origin` when hosted on another origin). For authenticated per-buyer tokens and verified `--audit-log` attribution (`--auth-key-file`), see [3D Streaming & Leak Tracing](./3d-shield-and-stream.md). Pass a folder instead of a single `.glb` file to serve multiple 3D models at once.

### Encrypt a large AI model, binary, or archive

```bash
# Generate a 32-byte key with owner-only (0600) permissions (refuses to overwrite an existing key)
vibe-slayer keygen -o ./vault.key

# Encrypt multi-GB files in constant memory (~134 KiB streaming buffer)
vibe-slayer vault seal ./weights.safetensors \
  -o ./weights.vsp3 \
  --key-file ./vault.key \
  --asset-id model-v1

# Quick check of header and final chunk (does not write plaintext)
vibe-slayer vault inspect ./weights.vsp3 \
  --key-file ./vault.key \
  --asset-id model-v1

# Decrypt and verify every chunk of the file
vibe-slayer vault unseal ./weights.vsp3 \
  -o ./weights.restored.safetensors \
  --key-file ./vault.key \
  --asset-id model-v1
```

To verify whole-file integrity without keeping an extra plaintext copy on disk, unseal to a temporary path and remove it after verification.

### Scan a repository for leaked secrets

```bash
vibe-slayer scan ./my-repo
```

This scan is read-only. It flags hardcoded API keys, private keys, and credentials before you commit or publish (pass `--format sarif` for GitHub Code Scanning).

## 3. Which command should I pick?

| What you want to protect | Start with | Guide |
| :--- | :--- | :--- |
| Static site or SPA (`dist/`) | `audit-ux`, then `website` + `serve` | [Websites & Web Components](./web-and-web-components.md) |
| 3D `.glb` product models | `serve-3d` + `trace-3d` | [3D Streaming](./3d-shield-and-stream.md) |
| AI model weights, binaries, large files | `keygen` + `vault seal` / `inspect` / `unseal` | [Vaults & Multi-Language SDKs](./native-binaries-and-sdks.md) |
| Secret pricing rules or backend logic | Move logic to a server API (separate Node.js `vibeslayer-policy-kit` package) | [Policy Kit README](../vibeslayer-policy-kit/README.md) |
| Repo secret scan, container health check, or AI IDE server | `scan --format sarif`, `doctor --probe` (checks `/healthz`), `mcp` (stdio server) | [CLI & Configuration](./cli-and-configuration.md) |
| Blocking scrapers, replay tools, or headless bots | Pair with [VeilBreak](https://github.com/HusX99/veilbreak) and [ProxySnare](https://github.com/HusX99/proxysnare) | [Deployment & Proxies](./deployment-and-security-proxies.md) |

## 4. Safety checklist

1. **Keep `.key` files private and out of Git:** Always generate keys with `vibe-slayer keygen -o <path>` outside your served web folder, and add `*.key` to `.gitignore`.
2. **Pass keys safely:** Prefer `--key-file`, `--key-stdin`, or `VIBESLAYER_KEY` over `--key` so secrets do not show up in shell history or process lists.
3. **Keep backups of originals:** VibeSlayer writes outputs to a new path (`--out`) and does not delete your input files.
4. **Point your coding agent at the bundled skill:** Use [`skills/vibe-slayer/SKILL.md`](../skills/vibe-slayer/SKILL.md) for guided setup and verification.
