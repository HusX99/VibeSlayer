# Threat Model & Security Boundaries

[Back to README](../README.md) | [Security Policy](../.github/SECURITY.md) | [Websites & Web Components](./web-and-web-components.md) | [3D Streaming](./3d-shield-and-stream.md) | [Vision & Benchmarks](./vision-and-benchmarks.md)

This page is the canonical reference for what VibeSlayer stops, when to pair it with [VeilBreak](https://github.com/HusX99/veilbreak) and [ProxySnare](https://github.com/HusX99/proxysnare), and where client-side protection ends. For throughput figures, REA benchmarks, and tool comparisons, see [Vision & Benchmarks](./vision-and-benchmarks.md).

## 1. What each attacker sees

| Attacker type | Sealed website (`website` + `serve`) | 3D pixel streaming (`serve-3d`) | Encrypted file vault (`vault`) |
| :--- | :--- | :--- | :--- |
| **Static scrapers & static AI RE (`curl`, `wget`, `reverse-engineer-anything` static parsers)** | Blocked. `GET /` returns only a bootstrap shell; static analysis parses `0` JS files / `0` AST nodes from `.vsweb`. | Blocked. No `.glb` mesh or WebGL endpoints exist. | Blocked. Ciphertext only (`7.99` bits/byte); no embedded keys, `0` headers/tensors recovered. |
| **Automated headless browsers & live AI RE (`reverse-engineer-anything` `capture_browser_scenario`)** | Standalone `--allow-anonymous-public-site` serves leases to any JS-capable browser; pair `serve` with [VeilBreak](https://github.com/HusX99/veilbreak) (`VS_VEILBREAK_KEY`) or `--auth-key-file` to deny leases before unlock (`0` secrets leaked in live REA tests). | Geometry stays on the server; view-sphere cap (`--max-sphere-coverage`) and camera jitter disrupt 3D reconstruction. Pair with VeilBreak (`VS_VEILBREAK_KEY`) to gate session/frame APIs. | Files stay encrypted on disk until an authorized process provides the key. |
| **Stealth / anti-detect browsers (CloakBrowser, Camoufox, stealth-UA CDP)** | Blocked before lease issuance when paired with [VeilBreak](https://github.com/HusX99/veilbreak) (`VS_VEILBREAK_KEY` handoff enforced). | Blocked before session init when paired with VeilBreak; mesh never leaves the server regardless. | Not applicable (server/native key control). |
| **Authorized user who controls their own browser or OS** | Client-side limit: any code running in a browser the user controls can be read from memory once unlocked. Keep true secrets server-side (`vibeslayer-policy-kit`). | No `.glb` mesh or texture recovery. Only rate-limited 2D frames leave the server, each carrying an invisible 64-bit forensic watermark (`trace-3d`). | Host-root limit: an attacker with root access on the host running decryption can inspect live RAM. |

## 2. Where secrets belong

Keep this rule simple:

- **Secrets you cannot afford to expose** (API keys, private pricing formulas, billing logic, raw 3D geometry): **keep them on your server** using `vibeslayer-policy-kit` (`server-only` actions) or `serve-3d`.
- **Assets that must ship to the client** (front-end UI bundles, offline AI weights, native payloads): **encrypt them at rest** with `website` / `vault` / `vibeslayer-suite`, gate access with signed tokens (`token mint`), and watermark leaks where supported.
- **Active bot and proxy blocking:** Place [VeilBreak](https://github.com/HusX99/veilbreak) (for Playwright/Puppeteer/Firecrawl/stealth browsers) and [ProxySnare](https://github.com/HusX99/proxysnare) (for Burp/Caido/`curl`/tampering) in front of your web or 3D server.

## 3. Operational boundaries to keep in mind

1. **Public vs. private web sites & `--mode observe`:** `vibe-slayer serve --mode observe` is non-blocking (logs only), and `--allow-anonymous-public-site` serves web leases to any browser so public sites work without logins. Use `--auth-key-file` and/or VeilBreak (`VS_VEILBREAK_KEY`) when access must be gated.
2. **Signed VeilBreak handoff (`X-VeilBreak-Verified` / `VB_VERIFIED_V1`):** Share a `>= 32`-byte secret via `VS_VEILBREAK_KEY` (prefer the env var over `--require-veilbreak-key`) and keep `vibe-slayer serve` / `serve-3d` bound strictly to loopback or an internal network (`30s` timestamp skew window; proves VeilBreak transit only, not user auth).
3. **Privacy browsers and open DevTools (Node.js SDK `antiStealth`):** Setting `antiStealth: "strict"` in `vibeslayer-suite` or `vibeslayer-policy-kit` can block Tor Browser, Brave Aggressive Shields, Firefox `privacy.resistFingerprinting`, or open DevTools. Use `balanced` or `off` if your audience relies on those tools.
4. **Root access on the decryption host:** Userspace memory hardening (such as `vs_harden_process()` setting `PR_SET_DUMPABLE=0` on Linux) raises the bar against casual dumps, but an attacker with `root` or kernel privileges on the same machine can still inspect live RAM.
5. **3D watermark limits:** `trace-3d` survives moderate crops, scaling, and normal JPEG recompression, but heavy blurring, extreme downscaling, or painting over the image will reduce recovery confidence.
6. **Client-side & native Reference Kit boundary:** No client-side tool can make JavaScript, native binaries, or local pixels mathematically unreadable to an attacker who owns the device and holds a valid lease key during an authorized session (for example, the `vibeslayer-suite` native Reference Kit's live `PF_X` code hash stops binary patching and breakpoint injection, not offline decryption by someone who already has the unmodified binary and lease key).

For vulnerability reporting and cryptographic invariants, see [SECURITY.md](../.github/SECURITY.md). For full build and test verification commands, see [Vaults & Multi-Language SDKs](./native-binaries-and-sdks.md#5-build-and-verification-commands).
