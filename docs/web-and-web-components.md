# Websites & Web Components

[Back to README](../README.md) | [Beginner's Guide](./getting-started-beginners.md) | [CLI & Configuration](./cli-and-configuration.md) | [3D Streaming](./3d-shield-and-stream.md) | [Threat Model](./threat-model-and-benchmarks.md)

VibeSlayer bundles static websites, Single-Page Applications (React, Vue, Svelte, Vite, Lit), and Web Components into an encrypted `.vsweb` v2 archive so scrapers and static AI analysis tools cannot read plaintext HTML, CSS, or JavaScript straight from disk or a CDN.

> [!NOTE]
> **Bundling:** The loader rewrites relative `./` and `../` ES imports into in-memory `blob:` URLs automatically, but pre-bundling your app (for example with Vite or esbuild) is recommended if you use bare package imports or complex module graphs.

## 1. How `.vsweb` delivery works

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as vibe-slayer serve
    B->>S: GET /
    S-->>B: Minimal bootstrap shell + /__vibeslayer/loader.js
    B->>S: POST /__vibeslayer/lease (ephemeral session key + optional bearer token)
    S-->>B: 200 OK (wrapped session key + sealed manifest)
    B->>S: GET /assets/... (encrypted immutable chunks)
    S-->>B: Ciphertext blobs
    Note over B: Decrypt in memory via WebCrypto -> mount page
```

- `GET /` returns only a small bootstrap page without your site's HTML, CSS, or JS (opt into SEO/Open Graph `<head>` tags and public non-code assets like `og-card.png` or `robots.txt` via `--public-meta` and `--public-assets`).
- Source maps (`*.map`) are excluded by default unless you explicitly pass `--include-sourcemaps`.
- Assets on disk and over the wire stay encrypted inside the `.vsweb` archive (`AES-256-GCM` per asset, with an authenticated manifest).
- Each browser session requests a temporary key from `POST /__vibeslayer/lease` and decrypts assets in memory with WebCrypto (or inside private WASM memory with the independent [`vs-web-wasm`](../crates/vs-web-wasm/README.md) browser vault crate).
- Deep links in SPAs fall back to the loader page automatically (pass `--no-spa-fallback` to return `404` for unknown routes instead).

## 2. Quickstart

### Public website

```bash
# 1. Check UX hygiene and .vsweb CSP readiness before sealing
vibe-slayer audit-ux "./dist" --strict --json

# 2. Bundle your site into a sealed .vsweb archive
#    Add --public-meta --public-assets "og-card.png" --public-assets "favicon.ico" for social link previews
vibe-slayer website "./dist" --out "./site.vsweb" --key-out "./site.key" --site-id "my-site"

# 3. Serve locally (pass matching --public-meta / --public-assets flags if enabled above)
vibe-slayer serve "./site.vsweb" \
  --bind "127.0.0.1:8080" \
  --key-file "./site.key" \
  --allow-anonymous-public-site
```

### Private app with per-user session tokens

For paid apps or private portals, require a signed bearer token on `/__vibeslayer/lease`:

```bash
# 1. Create a separate 32-byte signing key once (0600, fails if it already exists)
vibe-slayer keygen -o "./auth.key"

# 2. Start serve with auth enforcement (fails closed without a valid token)
vibe-slayer serve "./site.vsweb" \
  --bind "127.0.0.1:8080" \
  --key-file "./site.key" \
  --auth-key-file "./auth.key"

# 3. Mint a short-lived token from your login backend
vibe-slayer token mint \
  --key-file "./auth.key" \
  --subject "alice@acme" \
  --origin "my-site" \
  --scope "web:lease" \
  --ttl "900"
```

Minting a token alone does not authenticate a fresh browser tab. After login, redirect the browser to your app with the token in the URL fragment (`https://app.example.com/#vs_token=<token>`). The loader reads and strips `#vs_token`, uses it to obtain a session lease, and stores a short-lived resume token for subsequent loads.

## 3. Silent human UX & CSP auditing (`audit-ux`)

Security wrappers fail if real visitors get stuck on annoying "move your cursor to verify" screens every time they click a link, see broken `/index.html` URLs, hit CSP errors, or cannot read text on a tablet.

Run `vibe-slayer audit-ux <PATH> --strict` (or `--format sarif` in CI) before deploying to check five areas automatically:

1. **Silent verification:** Flags blocking human-challenge prompts or forced cursor rituals on page navigation.
2. **Cross-page session continuity:** Warns when multi-page sites do not keep an authenticated session across route transitions.
3. **Clean URLs:** Flags exposed `/index.html` links instead of clean `/` routes.
4. **Tablet and mobile contrast:** Checks hero text contrast so copy stays readable on smaller viewports.
5. **`.vsweb` `SHELL_CSP` readiness:** Flags inline scripts, inline event handlers, external script/style origins, and conflicting `<meta>` CSP tags before sealing.

## 4. Blocking scrapers, replay tools, and stealth browsers

`vibe-slayer serve` handles encryption and lease delivery (`--mode observe` logs checks without blocking visitors by default). To actively block automated browsers, API replay tools, and scrapers in front of your site:

- Put **[VeilBreak](https://github.com/HusX99/veilbreak)** in front to block Playwright, Puppeteer, Firecrawl, Selenium, and stealth browsers silently (enforcing `VS_VEILBREAK_KEY` / `VB_VERIFIED_V1` signed handoff on lease and asset routes—see [Deployment & Proxies](./deployment-and-security-proxies.md#1-recommended-production-stack) and [`packaging/docker-compose.yml`](../packaging/docker-compose.yml)).
- Put **[ProxySnare](https://github.com/HusX99/proxysnare)** in front to block Burp Suite, Caido Repeater, `curl`, and API tampering.
- Need help picking the right combination? Use the bundled AI agent skill at [`skills/vibe-slayer/SKILL.md`](../skills/vibe-slayer/SKILL.md).

## 5. Programmatic Web Component and API protection (Node.js SDKs)

Install `vibeslayer-policy-kit` or `vibeslayer-suite` (`Node.js >= 20`, zero external dependencies).

### Keeping secret business logic on the server (`vibeslayer-policy-kit`)

Never ship secret pricing formulas or private keys into browser JavaScript. Put them behind a `server-only` action and enforce VeilBreak's signed upstream handoff (`veilbreakKey`) in production:

```js
const { definePolicy, createGateway } = require("vibeslayer-policy-kit");

async function main() {
  const veilbreakKey = process.env.VS_VEILBREAK_KEY;
  if (!veilbreakKey || Buffer.byteLength(veilbreakKey, "utf8") < 32) {
    throw new Error("VS_VEILBREAK_KEY (>= 32 bytes) must be set before starting the gateway");
  }

  const policy = definePolicy({
    enabled: true,
    veilbreakKey,
    signingSecret: process.env.VS_SIGNING_SECRET,
    actions: {
      "pricing.quote": {
        mode: "server-only",
        allowedOrigins: ["https://app.example.com"],
        redactFields: ["costBasisUsd"],
        params: { plan: { type: "enum", values: ["starter", "pro", "enterprise"] } },
        handler: async ({ params }) => computeQuote(params.plan),
      },
    },
  });

  const gateway = createGateway(policy);
  await gateway.listen(8090);

  // Front `:8090` with VeilBreak for browser callers:
  //   VEILBREAK_UPSTREAM_SIGN_KEY="$VS_VEILBREAK_KEY" \
  //   npx veilbreak protect --target "http://127.0.0.1:8090" --port "8080" --mode "balanced" --paths "/v1/action"
  // Browsers with `/__veilbreak/gate.js` POST to `/v1/action/pricing.quote` via `:8080` so VeilBreak attaches
  // a fresh per-request `X-VeilBreak-Verified` MAC (30s window, bound to method + path).
  // For trusted server-to-server Node callers (`createClient`), either omit `veilbreakKey` on an internal-only
  // gateway or mint a fresh per-request `VB_VERIFIED_V1` header bound to `POST` + `/v1/action/<name>`.
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

### Sealing client assets programmatically (`vibeslayer-suite`)

```js
const { webProduct } = require("vibeslayer-suite");

async function loadComponent({ serverTicket, req, vspkBytes, grant, PINNED_AUTHORITY_PUBLIC_KEY_SPKI_B64 }) {
  const session = await webProduct.createBrowserEphemeralSession({
    antiStealth: "balanced", // "off" | "balanced" | "strict"
    ticket: serverTicket,
  });

  await webProduct.verifyStealthAttestation({
    mode: "balanced",
    headers: req.headers,
    attest: req.body.attest,
    ticket: serverTicket,
    publicKey: req.body.clientPublicKeySpkiB64,
  });

  return webProduct.unsealWebAssetWithSession({
    vspkBytes,
    grant,
    session,
    expectedOrigin: "https://app.example.com",
    // Pin this public key in your app/build config; never read it from an untrusted grant.
    authorityPublicKeySpkiB64: PINNED_AUTHORITY_PUBLIC_KEY_SPKI_B64,
    antiStealth: "balanced",
  });
}
```

### Picking an `antiStealth` mode in the Node.js SDKs

For full 20-invariant + active CDP browser blocking, prefer fronting with [VeilBreak](https://github.com/HusX99/veilbreak) (`veilbreakKey`). When using the lightweight built-in SDK `antiStealth` option (see [Operational boundaries](./threat-model-and-benchmarks.md#3-operational-boundaries-to-keep-in-mind)):

| Mode | Best for | Trade-off |
| :--- | :--- | :--- |
| `off` | Local development and CI tests | No built-in browser fingerprinting checks |
| `observe` | First rollout (`vibeslayer-policy-kit`) | Logs checks without blocking |
| `balanced` | Public consumer sites | Tolerates single-API privacy tweaks; blocks multi-signal automation |
| `strict` | Paid SaaS and high-value dashboards | Blocks headless UAs and requires a signed check; may block Tor Browser, Brave Aggressive Shields, Firefox `privacy.resistFingerprinting`, or open DevTools |
