# Silent-UX, All-Platform & Anti-RE Playbook

Protecting a website against automated AI reverse engineering must never degrade legitimate human browsing.

## Silent Boot & Cross-Page Continuity

- **No blocking cursor/tap modals**: Never inject interactive continuation overlays (for example `"Move cursor or tap anywhere to continue"` / `_vs_gate`) or flashing `"Loading..."` cards (`_vs_boot`) on page loads.
- **Keep cryptographic & hardware attestation silent**: Rely on per-navigation polymorphic Stage-1 scripts, SVG Cubic-Bezier key derivation, Worker-isolated HMAC/AES keys, parallel Worker wall-clock/gap/CPU-contention checks, dual-coordinate WebGL + Canvas/Audio/DOM/font witnesses, ECDH P-256 + AES-256-GCM `.vsweb` WebCrypto `SubtleCrypto` decryption, and persistent IP/subnet ban ledgers.
- **Domain-separated sliding cross-route verified session cookie**:
  - On first verified Stage-1 pass, derive a domain-separated subkey (for example `HMAC-SHA256(secret, "VS_SESSION_V1")`) separate from the per-route asset capability secret, and issue an `HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=300` cookie named `__Host-vs_s` (explicitly omitting `Domain` per RFC 6265bis `__Host-` prefix rules) whose signed payload carries claims `(ip, uaHash, routeKey: "*")`.
  - On intra-site navigation (`/ -> /docs -> /pricing`), verify the session cookie **and** assert clean rate-limiter strike/tier state (`uaStrikes === 0 && tier === 0`) before setting `difficulty = 0`. That keeps page transitions silent and sub-100ms while preserving per-navigation `SubtleCrypto` asset decryption and blocking post-strike cookie replay from bypassing escalated PoW.
  - Never fabricate synthetic kinematics telemetry on the client when `requireHumanKinematics: false`; send `{}` and let server-side `evaluateBlindTelemetry` skip kinematics cleanly.

## All-Platform Zero-FP Checklist

Every site or shield update must pass across all four human surfaces:

- **Desktop (`1440x900`)**: Zero console/CSP/page errors, zero failed network assets, zero horizontal overflow.
- **Tablet (`768x1024`)**: Verify hero typography contrast over animated WebGL/canvas backdrops meets the **`>= 4.5:1` contrast target** via a responsive `@media (max-width: 1024px)` legibility veil and text-shadow.
- **Mobile (`390x844`, touch)**: Include `<meta name="viewport" content="width=device-width, initial-scale=1.0">`, prevent clipped terminals/cards, and apply lower mobile PoW (`powBits - 2`) on initial cold visit.
- **Social Media In-App Browsers (iOS `WKWebView` / Android WebView) & Preview Crawlers**:
  - Serve lightweight Open Graph HTML (`--public-meta` + `--public-assets "og-card.png"`) to link-preview crawlers without minting Stage-1 tickets.
  - Allow atomic single-use script ticket rebind (`allowRebind: true`) for social-app link prefetching and Happy Eyeballs IPv4/IPv6 switches.
  - Include an encrypted capability fallback header (for example `X-VS-C`) inside Stage-2 encrypted metadata for cookie-lagging iOS `WKWebView` instances.

## Clean URLs, Path Traversal & Local-Only Playwright Boundary

- Redirect legacy `.html` paths (`/index.html` -> `301 /`) and forbid internal `.html` links in source HTML.
- Reject raw URI traversal (`..`, `%2e`, `%2f`, `%5c`, `\`, NUL) at reverse proxy, shield, and origin with uniform 0-byte `404`/`403`.
- Keep `.key` and `.vsweb` files (`0600` permissions) strictly outside any served static webroot (`vibe-slayer website` automatically excludes `sealed-deploy/`, `.key`, and `.vsweb` from `.vsweb` bundles; for raw static servers, keep `sealed-deploy/` (`0700`) outside document root) and forbid symlinks escaping the site root.
- **Playwright dev boundary**: Run Playwright visual/UI checks strictly against loopback (`127.0.0.1`) dev/preview servers. Never ship dev bypass flags inside production shields.

## Pre-Deploy Verification

```bash
vibe-slayer audit-ux "<project-path>" --strict --json
```

For full automated setup verification (including JS fallback when native `vibe-slayer` is absent), load the `vibe-slayer-audit-mcp` skill.
