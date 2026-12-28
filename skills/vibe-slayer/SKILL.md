---
name: vibe-slayer
description: >-
  Deterministic stack advisor and modular skill router for the VibeSlayer
  security suite (vibe-slayer, veilbreak, proxysnare, and crushgrid). Use when
  choosing the right protection stack for a repository, running the deterministic
  advisor script, or routing to focused VibeSlayer modules for sealed websites,
  encrypted vaults, 3D streaming, UX/CSP audits, or stdio MCP tooling.
compatibility: Requires Node.js 20+ for deterministic advisor scripts; pairs with vibe-slayer, veilbreak, proxysnare, and crushgrid CLIs.
license: Apache-2.0
---

# VibeSlayer Stack Advisor & Router

Pick the smallest right protection stack for a repository deterministically, then load only the focused modular skill(s) needed for your task.

> **Path convention:** Replace `<skill-dir>` with the directory containing this `SKILL.md` (for example `~/.agents/skills/vibe-slayer`, or `skills/vibe-slayer` inside the `vibe-slayer` repository).

## Pick the Right Stack Deterministically

Never guess which tool or hardness preset fits a project. Run the deterministic advisor first:

```bash
node "<skill-dir>/scripts/recommend.js" --dir "<project-path>" --json
# Or target specific asset types without scanning a directory:
node "<skill-dir>/scripts/recommend.js" --targets "web,api" --exposure "public" --json
```

Preview plain-English CLI intents safely without modifying files:

```bash
vibe-slayer explain "audit website ux and contrast ./site" --json
vibe-slayer demo --json
```

## Modular Skill Routing

Install all VibeSlayer modules together (`npx skills add "HusX99/vibe-slayer"`) or install a single module with `--skill "<name>"`. Full tool comparison and hardness presets live in [references/tool-matrix.md](references/tool-matrix.md).

| Task / Asset | Focused Skill Module | Install Target |
| :--- | :--- | :--- |
| Static sites, SPAs (`.vsweb v2`), `vibeslayer-policy-kit`, silent UX | `vibe-slayer-web` | `HusX99/vibe-slayer` |
| AI model weights, native binaries (`VSPK3 v2`), Rust/Go/C99/Node/WASM SDKs | `vibe-slayer-vault` | `HusX99/vibe-slayer` |
| Server-rendered 3D `.glb` streaming, anti-3DGS, blind forensic tracing | `vibe-slayer-3d` | `HusX99/vibe-slayer` |
| `audit-ux`, SARIF `scan`, `doctor --probe`, `vibe-slayer mcp` server | `vibe-slayer-audit-mcp` | `HusX99/vibe-slayer` |
| Anti-stealth browser gate (Playwright, Puppeteer, Firecrawl, CDP forks) | `veilbreak`, `veilbreak-protect`, `veilbreak-mcp-triage` | `HusX99/veilbreak` |
| Anti-Repeater & MITM API shield (Burp, Caido, curl replay, `PS_ECDH_V2`) | `proxysnare`, `proxysnare-protect`, `proxysnare-mcp-triage` | `HusX99/proxysnare` |
| Local or 2-to-100+ host high-ratio `.sqz v3` archive compression | `crushgrid`, `crushgrid-cluster` | `HusX99/crushgrid` |

## Cross-Cutting Guardrails

- **Keep secrets off CLI argv**: Supply keys and tokens via `0600` `--key-file`, `--secret-file`, or environment variables (`VIBESLAYER_KEY`, `VS_VEILBREAK_KEY`, `PROXYSNARE_SECRET`, `VEILBREAK_UPSTREAM_SIGN_KEY`, `CRUSHGRID_TOKEN`), never plaintext flags.
- **Silent human UX**: Never gate page loads or route switches with blocking cursor/tap modals; keep `requireHumanKinematics: false` by default.
- **Zero production Playwright bypasses**: Restrict Playwright UI checks strictly to loopback (`127.0.0.1`) dev servers; never ship dev bypass flags in production shields.
- **Separate ban files per daemon**: Use distinct `--ban-file` paths (for example `./proxysnare-bans.json` and `./veilbreak-bans.json`) when running both proxies.
- **Verify before shipping**: Load `vibe-slayer-audit-mcp` to run `vibe-slayer audit-ux`, `vibe-slayer scan`, `vibe-slayer doctor`, or `verify-setup.js` before deploying.

## Self-Test (Standalone & Source Checkout)

```bash
node "<skill-dir>/scripts/self-test.js"
```
