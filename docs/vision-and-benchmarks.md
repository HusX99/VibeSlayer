# Vision & Benchmarks

[Back to README](../README.md) | [Beginner's Guide](./getting-started-beginners.md) | [Threat Model](./threat-model-and-benchmarks.md)

This page covers why VibeSlayer replaces static obfuscation with encryption, server-side execution, and watermarking, along with verified `reverse-engineer-anything` (REA) results and streaming vault throughput benchmarks. For the attacker matrix, client-side boundaries, and where secrets belong, see [Threat Model & Security Boundaries](./threat-model-and-benchmarks.md).

## 1. Why static obfuscation is no longer enough

Traditional code protection relied on renaming variables, flattening control flow, and padding small scripts into huge unreadable files. That worked against casual manual reading, but AI reverse-engineering agents bypass it quickly:

1. **Agents inspect artifacts statically or dump at runtime:** Tools like `reverse-engineer-anything` (REA) extract JS ASTs, `fetch` routes, model tensor maps, and ELF unwind tables in seconds—or attach to Chrome over CDP to capture live responses directly from the browser.
2. **Heavy obfuscation hurts normal visitors:** Inflating a tiny script by 100x slows page load and still leaves the logic callable offline.
3. **3D models and AI weights are usually left wide open:** Standard 3D viewers send full `.glb` meshes directly to the browser, and `.safetensors` or `.onnx` files sit unencrypted on disk.

Once browser-decrypted `.vsweb` code unlocks inside a browser the attacker controls, it faces the same client-memory limit—which is why VibeSlayer focuses on four practical boundaries instead of bloated obfuscation:

1. **Encrypt files at rest** with authenticated 256-bit encryption (`AES-256-GCM` or `ChaCha20-Poly1305`) and no plaintext headers or embedded keys.
2. **Keep 3D geometry on your server** (`serve-3d`) when you cannot risk mesh extraction, streaming only rendered frames to the browser.
3. **Keep private business logic on your server** (`vibeslayer-policy-kit` `server-only` actions) rather than hiding formulas in browser JS.
4. **Watermark authorized outputs** (`trace-3d` and AI/3D SDK watermarks) so leaks from legitimate accounts can still be traced, and pair with [VeilBreak](https://github.com/HusX99/veilbreak) / [ProxySnare](https://github.com/HusX99/proxysnare) to deny automated browsers before lease issuance.

## 2. Live `reverse-engineer-anything` (REA) benchmarks (`v2.9.2`, `rea-agents` v6.9.0, 2026-12-27)

Measured locally using the official `reverse-engineer-anything` MCP server (`rea-agents` v6.9.0) and Google Chrome:

| Target & Attack Mode | REA Tool Used | Unprotected Baseline | Protected with VibeSlayer (`v2.9.2`) |
| :--- | :--- | :--- | :--- |
| **Static Web Bundle** (`raw-web/` vs `site.vsweb`) | `analyze_javascript_application` | `2` files read, `1` JS parsed, `135` AST nodes, `60` data-flow + `3` call-flow + `3` `fetch` relations | **`0` files parsed, `0` AST nodes, `0` findings, `0` extracted relations** |
| **Static AI Weights** (`raw-model.safetensors` vs `model.vsp3`) | `inspect_model_artifact` + `inspect_byte_entropy` | `100%` metadata (`author`, `dataset`) + `2 / 2` tensor names/shapes (`4,160` params) | **Rejected (`file_format_rejected`)** — `0` metadata/tensors; uniform `7.99` bits/byte ciphertext |
| **Static ELF64 Binary** (`raw_bin` vs `raw_bin.sealed.elf` via `vibeslayer-suite` native Reference Kit) | `inspect_elf_unwind_ranges` + `inspect_binary_hardening` + `strings` | `5` unwind ranges, `3` named symbols (`_start`, `compute_score`, `main`), plaintext app strings | **`0` unwind ranges, `0` symbols, `0` plaintext app strings** (`eh_frame: unknown`; PIE + NX + Full RELRO + stack protector) |
| **Live Runtime SPA Capture** (`vibe-slayer serve` + [VeilBreak](https://github.com/HusX99/veilbreak) `strict`, `VS_VEILBREAK_KEY`) | `capture_browser_scenario` (Launch headless + Connect stealth-UA CDP + direct `POST /__vibeslayer/lease`) | `HTTP 200` on `/`, `/app.js`, `/api/secret-catalog` — `100%` DOM, JS & secret (`ACME-MARGIN-SECRET-991`) captured | **Launch:** `403` on `GET /` (score `6`)<br>**Connect (desktop UA + `--disable-blink-features=AutomationControlled` over CDP):** `403` on `/__vibeslayer/loader.js` (score `14`) — `0` leases, `0` decrypted<br>**Direct lease bypass:** `403` — **`0` secrets leaked** |

*Note: VibeSlayer standalone blocks at-rest/static extraction (`0` parsed artifacts). Blocking live runtime headless and stealth-UA/CDP browser capture on a web app requires pairing `serve` with VeilBreak in `strict` mode (`VS_VEILBREAK_KEY`, since `balanced` allows open DevTools/CDP on its own) or gating leases with `--auth-key-file`.*

## 3. Streaming vault benchmarks ([`benchmarks/results.json`](../benchmarks/results.json), `2026-12-20` baseline)

Measured on Linux `x64` (AMD Ryzen 9 7945HX, `256 MiB` file, 3-round median via `node benchmarks/run-vault-bench.js --size-mb 256`):

| Workload | Seal | Unseal | Size Overhead | Memory Model |
| :--- | ---: | ---: | ---: | :--- |
| `vault` (`AES-256-GCM`, default, `256 MiB`) | `1,458.1 MiB/s` (`175.57 ms`) | `1,560.3 MiB/s` (`164.07 ms`) | `+193 KiB` (`0.074%`) | Constant (`~134 KiB` streaming buffer, `64 KiB` chunks) |
| `vault` (`ChaCha20-Poly1305`, `256 MiB`) | `1,104.3 MiB/s` (`231.82 ms`) | `1,137.7 MiB/s` (`225.01 ms`) | `+193 KiB` (`0.074%`) | Constant (`~134 KiB` streaming buffer, `64 KiB` chunks) |
| Built-in vault + watermark self-test (`vibe-slayer demo`) | `7.56 ms` median | — | — | Constant |

Because `vault` processes files in fixed `64 KiB` chunks (`~134 KiB` core streaming buffer), multi-GB model files encrypt and decrypt without spiking memory.

## 4. Archived baseline comparisons vs. common tools (`benchmarks/results.json`)

The historical tables below (retained in [`benchmarks/results.json`](../benchmarks/results.json)) compare common public tools on identical Linux `x86_64` inputs (Node.js tools run in a warm process).

### JavaScript delivery (878 B module)

| Tool | Output size | Warm build | Callable offline? | Trade-off |
| :--- | ---: | :-: | :-: | :--- |
| Raw unprotected JS | 878 B (1.00x) | 0.00 ms | Yes | Unprotected baseline |
| `esbuild --minify` | 527 B (0.60x) | 2.39 ms | Yes | Fastest minifier; no protection |
| `terser` | 534 B (0.61x) | 8.89 ms | Yes | Standard minifier; no protection |
| `javascript-obfuscator` (default) | 2,169 B (2.47x) | 48.88 ms | Yes | Static CDN; literals remain visible |
| `javascript-obfuscator` (high) | 5,733 B (6.53x) | 35.66 ms | Yes | Hides literals; still callable offline |
| `js-confuser` (medium) | 147,313 B (167.78x) | 889.10 ms | Yes | Heavy bloat (42.75 ms exec); still callable offline |
| VibeSlayer `.vsweb` (fast baseline) | 906 B (+ 8,441 B / 8.2 KiB shared loader) | 1.60 ms | No (encrypted) | Encrypted at rest; `9,347 B` total first load on an 878 B sample (loader amortized across multi-asset apps); requires `serve` runtime |
| VibeSlayer `.vsweb` (archived `paranoid` preset) | 102,783 B (117.06x) (+ 12,068 B / 11.8 KiB loader) | 1.90 ms | No (encrypted) | Archived opt-out 96 KB decoy-VM preset (`114,851 B` total first load in `results.json`) |

### Native Linux `ELF64` binary (15,992 B C binary)

| Tool | Size | Ratio | Cold start | `.rodata` readable? | Trivially unpacked? |
| :--- | ---: | :-: | :-: | :-: | :-: |
| Raw `gcc -O2` binary | 15,992 B | 1.00x | 0.39 ms | Yes | Yes |
| `strip --strip-all` | 14,480 B | 0.91x | 0.35 ms | Yes | Yes |
| `UPX (--best)` | 5,348 B | 0.33x | 0.44 ms | No | Yes (`upx -d` in `9.67 ms`) |
| VibeSlayer archived ELF baseline (`results.json`) | 273,544 B | 17.11x | 2.17 ms | No | No (lease-bound static wrapper) |
| VibeSlayer `vibeslayer-suite` native Reference Kit (`npm run bench`) | 25,656 B | 1.60x | 2.01 ms | No | No (bound to code hash + lease) |

### AI model weights (262,240 B `.safetensors` file)

| Tool | Size | Ratio | Median time | Random access? | Raw weights exposed? |
| :--- | ---: | :-: | :-: | :-: | :-: |
| Raw `.safetensors` | 262,240 B | 1.00x | 0.02 ms | Yes | Yes |
| OpenSSL `AES-256-CBC` (whole file) | 262,256 B | 1.00x | 2.76 ms | No | No (unauthenticated CBC) |
| VibeSlayer `VSPK3 v1` (legacy whole-file) | 263,260 B | 1.004x | 1.66 ms | No | No (authenticated encryption, key-committing AEAD) |
| VibeSlayer `VSRA` (64 KiB chunks) | 327,869 B | 1.25x* | 1.67 ms | Yes (`O(1)`) | No (64 KiB chunks + per-lease watermark) |

*On a 262 KiB sample, the trailing partial chunk pads to 64 KiB; on multi-GB models the trailing pad is under 0.01%. Current Rust `VSPK3 v2` STREAM (`vs-vault`) supports both streaming and `O(1)` 64 KiB random-access chunk seek, while `VSRA`/`VSR2` in `vibeslayer-suite` adds per-lease weight watermarks.*

## 5. `vibeslayer-suite` 7-target footprint (`npm run bench --prefix vibeslayer-suite`)

| Target module | Raw input | Sealed output | Cold unseal | Notes |
| :--- | ---: | ---: | :--- | :--- |
| Web (`webProduct`) | 116 B | 233 B | 2.46 ms | Encrypted bundle + WebCrypto session keys |
| WebAssembly (`wasmProduct`) | 100 B | 220 B | 0.97 ms | No plaintext `\0asm`; full WebAssembly speed |
| 3D Spatial (`spatial3dProduct`) | 581 KiB | 749 KiB | 4.71 ms | Baked GPU buffers + watermark |
| Native Linux (`nativeProduct`, **Reference Kit**) | 16 KiB | 25 KiB | 2.01 ms | Encrypted `.rodata` + live code-hash binding |
| Desktop (`desktopProduct`, **Reference Kit**) | 67 B | 649 B | 0.095 ms | Signed bundle + out-of-process sidecar |
| Mobile (`mobileProduct`, **Reference Kit**) | 44 B | 24 KiB `.so` + 143 B | 1.30 ms | Bound to APK signing certificate |
| AI weights (`dataAiProduct`) | 256 KiB | 256 KiB (+165 B) | 1.45 ms | Random-access 64 KiB chunk unseal + weight watermark |

## 6. Reproducing benchmarks locally

```bash
# Streaming VSPK3 v2 vault throughput (pass --bin if using an installed binary instead of cargo build --release)
node benchmarks/run-vault-bench.js --size-mb 256 --bin "$(command -v vibe-slayer)"

# Built-in vault + watermark latency self-check
vibe-slayer demo

# 7-target footprint & unseal latency benchmarks
npm run bench --prefix vibeslayer-suite

# API policy gateway mode comparison benchmarks
npm run bench --prefix vibeslayer-policy-kit
```

For full verification test commands and the canonical client-side security boundary, see [Threat Model & Security Boundaries](./threat-model-and-benchmarks.md).
