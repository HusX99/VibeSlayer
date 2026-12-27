<div id="top" align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/vibeslayer-hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="assets/vibeslayer-hero-light.svg" />
  <img src="assets/vibeslayer-hero-light.svg" alt="VibeSlayer" width="280" />
</picture>

<h1>VibeSlayer</h1>

<p><strong>Stop vibe reverse engineering: keep your shipped apps, models, and files encrypted until authorized use—and trace leaks back to the source.</strong></p>

<p>
  <a href="https://github.com/HusX99/vibe-slayer/releases"><img src="assets/badges/version.svg" alt="Release" /></a>
  <a href="https://github.com/HusX99/vibe-slayer/actions/workflows/ci.yml"><img src="https://github.com/HusX99/vibe-slayer/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="SECURITY.md#how-cryptography-is-built"><img src="assets/badges/rust-safe.svg" alt="Core Crates Forbid Unsafe Rust" /></a>
  <a href="LICENSE"><img src="assets/badges/license.svg" alt="Apache-2.0 License" /></a>
</p>

<p>
  <a href="https://vibeslayer.temperature0.org">Website</a> &nbsp;&bull;&nbsp;
  <a href="#why-vibeslayer">Why VibeSlayer</a> &nbsp;&bull;&nbsp;
  <a href="#quickstart">Quickstart</a> &nbsp;&bull;&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;&bull;&nbsp;
  <a href="#benchmarks">Benchmarks</a> &nbsp;&bull;&nbsp;
  <a href="#documentation">Docs</a>
</p>

<hr />

</div>

<details id="why-vibeslayer" open>
<summary>

## Why VibeSlayer

</summary>

Shipping a standard web app, AI model, or compiled binary hands every user—and every **vibe reverse engineering** agent running [`reverse-engineer-anything`](https://github.com/morluto/rea)—readable files that take minutes to unpack, inspect, and clone. Heavy obfuscation slows down real users and still collapses under automated tools.

**Think of VibeSlayer as a locked glass display case instead of handing visitors your blueprints.** VibeSlayer seals shipped web bundles and large files with authenticated encryption, keeps sensitive business logic and raw 3D models on your server instead of sending them to the browser, and embeds invisible forensic watermarks into streamed views so authorized leaks still trace back to their source.

</details>

<details id="quickstart" open>
<summary>

## Quickstart

</summary>

Install the prebuilt CLI:

```bash
# Linux (x86_64 / arm64) & macOS (Apple Silicon)
curl -fsSL "https://vibeslayer.temperature0.org/install" | sh
```

```powershell
# Windows (PowerShell)
irm "https://vibeslayer.temperature0.org/install.ps1" | iex
```

Run the built-in self-test (changes no files):

```bash
vibe-slayer demo
```

Seal and serve a static site or SPA:

```bash
vibe-slayer website "./dist" --out "./site.vsweb" --key-out "./site.key" --site-id "my-app"
vibe-slayer serve "./site.vsweb" --bind "127.0.0.1:8080" --key-file "./site.key" --allow-anonymous-public-site
```

Or encrypt any large model, binary, or archive:

```bash
vibe-slayer keygen -o "./vault.key"
vibe-slayer vault seal "./my-asset.bin" -o "./my-asset.vsp3" --key-file "./vault.key" --asset-id "asset-v1"
```

> [!TIP]
> Prefer plain English? Run `vibe-slayer explain "protect website ./dist"` to preview exact commands without touching files. Need Docker, Homebrew, Scoop, WinGet, AUR, `.deb`/`.rpm`/`.apk`, or source builds? See [Packaging Guide](docs/PACKAGING.md).

</details>

<details id="how-it-works">
<summary>

## How it works

</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/vibeslayer-flow-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/vibeslayer-flow-light.svg" />
    <img src="assets/vibeslayer-flow-light.svg" alt="How VibeSlayer works: assets flow through VibeSlayer into encrypted vaults, server-side shielding, and leak watermarks for safe delivery and leak tracing" width="100%" />
  </picture>
</p>

- **Encrypted web bundles:** Pack front-end builds into a sealed archive unlocked per session, with built-in UX auditing (`audit-ux`) to catch blocking popups, broken routes, and low contrast before deploy.
- **Constant-memory streaming vaults:** Encrypt multi-GB models, binaries, and archives at `> 1 GiB/s` with no plaintext headers, backed by Rust, Go, C99, and Node.js SDKs.
- **Server-side logic & 3D streaming:** Keep private business formulas and raw 3D models on your server, streaming only rendered frames stamped with invisible forensic leak watermarks.
- **Repo secret scanning & health checks:** Catch hardcoded credentials before you push (`scan`, with GitHub Code Scanning / SARIF output) and run built-in container health checks (`doctor --probe`) from the same single binary.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/vibeslayer-arch-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/vibeslayer-arch-light.svg" />
    <img src="assets/vibeslayer-arch-light.svg" alt="VibeSlayer Architecture: Build and Seal, Trusted Server, Trust Boundary, and Client execution" width="100%" />
  </picture>
</p>

</details>

<details id="benchmarks">
<summary>

## Benchmarks

</summary>

### Live `reverse-engineer-anything` (REA) test (`v2.9.2`, `rea-agents` v6.9.0, 2026-12-27)

| Target | Unprotected Baseline | Protected with VibeSlayer |
| :--- | :--- | :--- |
| **Static web bundle** (`website`) | Full JS parsed, code flows & API calls extracted | **`0` files parsed, `0` code flows, `0` findings** |
| **Static AI model file** (`vault seal`) | `100%` model metadata & all tensor shapes recovered | **Format rejected — `0` metadata or tensors readable** |
| **Static native binary** (`vibeslayer-suite` native Reference Kit) | Function unwind table, symbol names & plaintext strings visible | **`0` unwind ranges, `0` symbols, `0` plaintext app strings** |
| **Live browser capture** (`serve` + [VeilBreak](https://github.com/HusX99/veilbreak) `strict`) | `200 OK` — full page, JS & API payload captured | **`403` on headless, remote-debugger & direct bypass — `0` secrets leaked** |

*Honest boundary: VibeSlayer standalone blocks **at-rest / static** extraction (`0` parsed artifacts). Blocking **live automated & stealth-debugger browser capture** on a web app requires pairing `serve` with [VeilBreak](https://github.com/HusX99/veilbreak) in `strict` mode (since `balanced` allows open DevTools on its own) or gating sessions with signed tokens.*

### Streaming file vault throughput ([`benchmarks/results.json`](benchmarks/results.json), `2026-12-20` baseline, Linux `x64`, `256 MiB`)

- **`AES-256-GCM` (default):** **`1,458.1 MiB/s`** seal / **`1,560.3 MiB/s`** unseal (`0.074%` size overhead, constant `~134 KiB` streaming buffer)
- **`ChaCha20-Poly1305`:** **`1,104.3 MiB/s`** seal / **`1,137.7 MiB/s`** unseal (`0.074%` size overhead, constant `~134 KiB` streaming buffer)
- **Built-in vault + watermark self-test (`vibe-slayer demo`):** **`7.56 ms`** median

Full REA signal details, archived tool comparisons, and local reproduction commands (`node benchmarks/run-vault-bench.js --size-mb 256`) live in [`docs/vision-and-benchmarks.md`](docs/vision-and-benchmarks.md).

> [!NOTE]
> Client-side encryption protects assets at rest and in transit, not against an attacker who controls the browser or host after unlock—keep true secrets and raw 3D geometry on your server. The built-in server (`vs-server`) keeps replay and rate state in memory per process (use a single origin for global single-use token replay protection, and pair with edge rate limiting), and read [SECURITY.md](SECURITY.md) for known limits.

</details>

<details id="ecosystem">
<summary>

## Ecosystem

</summary>

Use VibeSlayer standalone, or pair it with VeilBreak and ProxySnare for full edge-to-asset defense:

| Tool | Role | Runtime |
| :--- | :--- | :--- |
| **VibeSlayer** *(this repo)* | Encrypt web bundles, models, and binaries; stream watermarked 3D; keep private logic server-side | Rust + C / Go / Node SDKs |
| [VeilBreak](https://github.com/HusX99/veilbreak) | Silently block AI browser agents, headless scrapers, and stealth browsers | Node.js 20+ (0 deps) |
| [ProxySnare](https://github.com/HusX99/proxysnare) | Stop Burp Suite, Caido Repeater, `curl`, and API request tampering | Node.js 20+ (0 deps) |

</details>

<details id="ai-agent-skill">
<summary>

## AI Agent Skill

</summary>

Install the VibeSlayer ecosystem skill for Claude Code, Cursor, Codex, Copilot, or Antigravity:

```bash
npx skills add HusX99/vibe-slayer
```

[View on skills.sh](https://skills.sh/husx99/vibe-slayer/vibe-slayer) &nbsp;&bull;&nbsp; [Skill Source](skills/vibe-slayer/SKILL.md) &nbsp;&bull;&nbsp; Built-in stdio MCP server: [`vibe-slayer mcp`](docs/cli-and-configuration.md#mcp-server-mcp)

</details>

<details id="documentation">
<summary>

## Documentation

</summary>

- [Beginner's Guide](docs/getting-started-beginners.md) — Plain-English commands and step-by-step recipes
- [CLI & Configuration](docs/cli-and-configuration.md) — Every subcommand, flag, key input, and MCP server config
- [Websites & Web Components](docs/web-and-web-components.md) — Sealed `.vsweb` delivery, UX/CSP auditing, and browser WASM vault ([`vs-web-wasm`](crates/vs-web-wasm/README.md))
- [3D Streaming & Leak Tracing](docs/3d-shield-and-stream.md) — Server-rendered 3D viewer and invisible forensic watermarking
- [Vaults & Multi-Language SDKs](docs/native-binaries-and-sdks.md) — Streaming file vaults, Rust/Go/C99/Node SDKs, and native binary Reference Kits
- [Vision & Benchmarks](docs/vision-and-benchmarks.md) — Full REA benchmark details, throughput data, and tool comparisons
- [Threat Model & Boundaries](docs/threat-model-and-benchmarks.md) — What each attacker sees, where secrets belong, and operational limits
- [Deployment & Proxies](docs/deployment-and-security-proxies.md) — Nginx, Caddy, VeilBreak/ProxySnare fronting, and error troubleshooting
- [Packaging & Verification](docs/PACKAGING.md) — Install channels, Docker, `systemd`, release signatures, and source builds
- [Security Policy](SECURITY.md) — Cryptography overview, audit status, known limits, and vulnerability reporting

</details>

<details id="license">
<summary>

## License

</summary>

Apache License 2.0. See [LICENSE](LICENSE).

</details>

<p align="right"><a href="#top">Back to top</a></p>
