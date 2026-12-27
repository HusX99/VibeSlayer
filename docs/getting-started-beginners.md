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

## 2. Scan a repository for leaked secrets

Before sealing or publishing, run a read-only secret scan (pass `--format sarif` for GitHub Code Scanning):

```bash
vibe-slayer scan "./my-repo"
```

## 3. Pick your protection recipe

Each workflow has one canonical step-by-step guide:

| What you want to protect | Start with | Canonical guide |
| :--- | :--- | :--- |
| Static site or SPA (`dist/`) | `audit-ux`, then `website` + `serve` | [Websites & Web Components](./web-and-web-components.md) |
| 3D `.glb` product models | `serve-3d` + `trace-3d` | [3D Streaming & Leak Tracing](./3d-shield-and-stream.md) |
| AI model weights, binaries, large files | `keygen` + `vault seal` / `inspect` / `unseal` | [Vaults & Multi-Language SDKs](./native-binaries-and-sdks.md) |
| Secret pricing rules or backend logic | Move logic to a server API (`vibeslayer-policy-kit`) | [Policy Kit README](../vibeslayer-policy-kit/README.md) |
| Container health check or AI IDE server | `doctor --probe`, `mcp` (stdio server) | [CLI & Configuration](./cli-and-configuration.md) |
| Blocking scrapers, replay tools, or stealth bots | Pair with [VeilBreak](https://github.com/HusX99/veilbreak) and [ProxySnare](https://github.com/HusX99/proxysnare) | [Deployment & Proxies](./deployment-and-security-proxies.md) |

## 4. Safety checklist

1. **Keep `.key` files private and out of Git:** Always generate keys with `vibe-slayer keygen -o <path>` outside your served web folder, and add `*.key` to `.gitignore`.
2. **Pass keys safely:** Prefer `--key-file`, `--key-stdin`, or `VIBESLAYER_KEY` over `--key` so secrets do not show up in shell history or process lists.
3. **Keep backups of originals:** VibeSlayer writes outputs to a new path (`--out`) and does not delete your input files.
4. **Point your coding agent at the bundled skill:** Use [`skills/vibe-slayer/SKILL.md`](../skills/vibe-slayer/SKILL.md) for guided setup and verification.
