---
name: vibe-slayer-audit-mcp
description: >-
  Operator playbook for VibeSlayer pre-deploy audits (audit-ux, SARIF secret
  scanning, distroless doctor probes), deterministic setup verification, and
  the built-in Rust stdio MCP server (vibe-slayer mcp). Use when configuring
  MCP in OpenCode, Claude Code, Cursor, or VS Code, running strict UX/CSP or
  secret gates in CI, or probing local VibeSlayer services.
compatibility: Requires vibe-slayer CLI; Node.js 20+ needed only for optional verify-setup.js wrapper/fallback script.
license: Apache-2.0
---

# VibeSlayer Audits, Diagnostics & Stdio MCP Server

Run deterministic pre-deploy security and silent-UX checks (`audit-ux`, `scan`, `doctor`) and connect IDE/coding agents to VibeSlayer's `#![forbid(unsafe_code)]` Rust stdio MCP server (`vibe-slayer mcp`).

> **Path convention:** Replace `<skill-dir>` with the directory containing this `SKILL.md` (for example `~/.agents/skills/vibe-slayer-audit-mcp`, or `skills/vibe-slayer-audit-mcp` inside the `vibe-slayer` repository).

## Verified Audit & Diagnostic Commands

```bash
# Strict silent-UX, shield, WCAG hero contrast & .vsweb SHELL_CSP audit
vibe-slayer audit-ux "./site" --strict --json

# Working-tree hardcoded secret scan (text, json, or OASIS SARIF 2.1.0 for GitHub Code Scanning)
vibe-slayer scan "." --format "sarif"

# Offline key/bundle/env diagnostics and loopback /healthz probe
vibe-slayer doctor --key-file "./site.key" --bundle "./site.vsweb" --probe "127.0.0.1:8780"
vibe-slayer doctor --check-veilbreak-env

# Deterministic setup & UX verifier (uses native audit-ux with automatic zero-dep JS fallback)
node "<skill-dir>/scripts/verify-setup.js" --dir "<project-path>" --strict --json
```

## Built-In Stdio MCP Server (`vibe-slayer mcp`)

`vibe-slayer mcp` ships inside the single VibeSlayer binary (`2025-11-25` stateful + `2026-07-28` `server/discover` and `_meta` stateless parity) and defaults to **read-only** confined strictly inside `--root`.

```bash
# Read-only default (safe for CI, triage, and everyday IDE use)
vibe-slayer mcp --root "./site"

# Opt-in write tools and pinned loopback /healthz probing
vibe-slayer mcp --root "./site" --allow-write --allow-probe "127.0.0.1:8780"
```

| Mode | Exposed MCP Tools |
| :--- | :--- |
| **Read-only *(default)*** | `vs_recommend_stack`, `vs_scan_secrets`, `vs_audit_ux`, `vs_doctor`, `vs_vault_inspect`, `vs_trace_3d` |
| **Opt-in (`--allow-write`)** | `vs_keygen`, `vs_vault_seal`, `vs_vault_unseal`, `vs_seal_website` |

## Non-Negotiable MCP & CI Guardrails

- **Strict `--root` jail**: Every file argument must resolve inside `--root`; symlinks and `..` traversal are rejected.
- **Zero raw keys on the wire**: Never pass raw hex keys, PEM blocks, `VIBESLAYER_KEY`, `PROXYSNARE_SECRET`, or `VEILBREAK_UPSTREAM_SIGN_KEY` in MCP tool arguments; use workspace-confined `0600` key files (or opt in explicitly with `--allow-env-key` for `VIBESLAYER_KEY`).
- **Keep long-running servers in CLI**: Run `serve`, `serve-3d`, and `demo` via CLI/systemd, not through stdio MCP calls.
- **Loopback probes only**: Pin `--allow-probe` explicitly to loopback (`127.0.0.1:<port>`, `[::1]:<port>`, or `localhost:<port>`).

See [references/mcp-and-audit-rules.md](references/mcp-and-audit-rules.md) for OpenCode/Claude Code/Cursor/VS Code MCP JSON configs, full `audit-ux` rule codes, and `verify-setup.js` fallback details.
