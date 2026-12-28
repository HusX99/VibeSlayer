---
name: vibe-slayer-web
description: >-
  Operator playbook for sealing and serving static websites, SPAs (.vsweb v2
  WebCrypto SubtleCrypto AES-256-GCM + ECDH P-256), and server-only API policy
  gateways (vibeslayer-policy-kit) with VibeSlayer. Use when packing or serving
  web apps against static scraping and view-source cloning, wiring VeilBreak
  VS_VEILBREAK_KEY handoff headers, or enforcing silent human UX, cross-route
  session continuity, clean URLs, and tablet/mobile WCAG hero contrast.
compatibility: Requires vibe-slayer CLI; pairs with Node.js 20+ for vibeslayer-policy-kit and optional VeilBreak / ProxySnare fronting.
license: Apache-2.0
---

# VibeSlayer Web, `.vsweb` & Policy Gateway

Seal static websites and SPAs into authenticated `.vsweb v2` archives decrypted in browser memory via WebCrypto `SubtleCrypto` (AES-256-GCM + ECDH P-256) and isolate private business formulas behind `vibeslayer-policy-kit`.

## Verified Commands

Every command and flag below matches live `vibe-slayer --help` output:

```bash
# Seal a static site or SPA (use --key-out on first build; reuse --key-file on rebuilds)
vibe-slayer website "./dist" \
  --out "./site.vsweb" \
  --key-out "./site.key" \
  --site-id "my-site" \
  --public-meta \
  --public-assets "og-card.png" \
  --public-assets "favicon.ico"

# Serve a public anonymous site (static-scraper defense; pair with VeilBreak for live bots)
vibe-slayer serve "./site.vsweb" \
  --bind "127.0.0.1:8780" \
  --key-file "./site.key" \
  --allow-anonymous-public-site \
  --public-meta \
  --public-assets "og-card.png" \
  --public-assets "favicon.ico"

# Serve a private authenticated site with scoped web:lease bearer grants
vibe-slayer keygen -o "./auth.key"
vibe-slayer serve "./site.vsweb" \
  --bind "127.0.0.1:8780" \
  --key-file "./site.key" \
  --auth-key-file "./auth.key"
vibe-slayer token mint \
  --key-file "./auth.key" \
  --subject "buyer-42" \
  --origin "my-site" \
  --scope "web:lease" \
  --ttl "300"
```

## Pairing With VeilBreak & `vibeslayer-policy-kit`

- **Fronting `serve` with VeilBreak**: Export the same `>= 32`-byte UTF-8 secret into `VS_VEILBREAK_KEY` on `vibe-slayer serve` (do **not** pass `--require-veilbreak-key <KEY>` on CLI argv; exporting `VS_VEILBREAK_KEY` enables enforcement automatically) and `VEILBREAK_UPSTREAM_SIGN_KEY` on `veilbreak protect`, and add `--trust-proxy "127.0.0.1/32"` on `vibe-slayer serve` so per-IP lease rate limits track forwarded client IPs behind local VeilBreak.
- **Server-only business logic**: Move proprietary pricing, scoring, and sensitive transforms out of client JS into `vibeslayer-policy-kit` on Node.js 20+ (schema validation, field redaction, and ECDH `client-sealed` delivery via `vibeslayer-policy-kit/browser`).
- **Browser runtime distinction**: `.vsweb v2` uses WebCrypto `SubtleCrypto` in the bootstrap loader; the standalone browser WASM vault lives separately in `crates/vs-web-wasm`.

## Non-Negotiable UX & Security Guardrails

Full silent-UX, cross-route cookie, and all-platform rules live in [references/ux-security-playbook.md](references/ux-security-playbook.md):

- **Silent boot**: Never inject blocking cursor/tap modals or flashing loading cards; default `requireHumanKinematics: false` and issue a domain-separated cross-route cookie (`__Host-vs_s`, `difficulty = 0` only when strike/tier state is clean).
- **Keep secrets out of webroot**: Store `.key` and `.vsweb` (`0600`) outside any served static root; exclude sourcemaps (default unless `--include-sourcemaps` is explicitly passed).
- **Honest security boundary**: Anonymous `.vsweb` serving stops static scrapers (`curl`, `wget`, offline rippers). Once decrypted in an authorized browser, assets exist in browser memory/DevTools; keep secrets and authoritative checks server-side.
- **Pre-deploy audit**: Run `vibe-slayer audit-ux "./dist" --strict --json` (or load `vibe-slayer-audit-mcp`) before every release.
