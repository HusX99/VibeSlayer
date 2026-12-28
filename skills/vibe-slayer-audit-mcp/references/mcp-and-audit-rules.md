# MCP Client Setup & `audit-ux` Reference

## IDE & Coding-Agent MCP Configurations

### OpenCode (`opencode.json`)

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "vibe-slayer": {
      "type": "local",
      "command": ["vibe-slayer", "mcp", "--root", "/absolute/path/to/project"],
      "enabled": true
    }
  }
}
```

### Claude Code / Cursor / VS Code (`mcpServers`)

```json
{
  "mcpServers": {
    "vibe-slayer": {
      "command": "vibe-slayer",
      "args": ["mcp", "--root", "/absolute/path/to/project"]
    }
  }
}
```

Add `"--allow-write"` only when the agent must create keys or seal `.vsweb`/`VSPK3` bundles; add `"--allow-env-key"` only if `VIBESLAYER_KEY` is intentionally exported to the MCP process. Tune concurrency and per-tool timeouts via `--max-concurrent` (`1..=8`, default `4`) and `--timeout-ms` (`1000..=300000`, default `30000`).

## Key `audit-ux` & `verify-setup.js` Rules

| Rule Code | Severity | What It Catches |
| :--- | :--- | :--- |
| `UX_BLOCKING_INTERSTITIAL` | Error | Blocking cursor/tap modals (`_vs_gate`, `"Move cursor or tap..."`) |
| `UX_DEFAULT_KINEMATICS_GATE` | Error | `requireHumanKinematics: true` hardcoded in shield defaults |
| `SEC_DEV_BYPASS_IN_SHIELD` | Error | Dev/Playwright bypass flags inside production shield code |
| `SEC_EXPOSED_SECRETS_IN_WEBROOT` | Error | `.key` or `.vsweb` files (or symlinks to them) inside served webroot |
| `SEC_SYMLINK_ESCAPE` | Error | Symlinks resolving outside the site root |
| `UX_MISSING_VIEWPORT` / `UX_CLEAN_ROUTES` | Error | Missing responsive viewport meta or internal `.html` links |
| `AUDIT_UNINSPECTED_FILE` | Error | Oversized (`> 4 MiB`) or unreadable file that cannot be verified |
| `UX_BOOT_CARD_FLASH` | Warning | Visible `_vs_boot` `"Loading..."` flash on navigation |
| `UX_MISSING_SESSION_CONTINUITY` | Warning | Missing cross-route verified session cookie (`__Host-vs_s`) |
| `VSWEB_CSP_INLINE_EVENT_HANDLER` / `VSWEB_CSP_EXTERNAL_SUBRESOURCE` / `VSWEB_CSP_EXTERNAL_CONNECT` / `VSWEB_CSP_DYNAMIC_EVAL` | Warning (native only) | `.vsweb` `SHELL_CSP` readiness checks (inline handlers, external subresources/connects, `eval`; fail under `--strict`) |
| `UX_HERO_CONTRAST` / `UX_TABLET_HERO_CONTRAST` / `UX_BROKEN_LOCAL_ASSET` | Error (native only) | WCAG hero contrast and broken local asset checks (native `vibe-slayer audit-ux` only) |

## Native vs JS Fallback Verification

`scripts/verify-setup.js` checks installed versions of `vibe-slayer`, `proxysnare`, `veilbreak`, and `crushgrid`, then invokes native `vibe-slayer audit-ux --json`. If the native binary is absent or older than `2.0.0`, it automatically falls back to its zero-dependency JS static auditor and reports `skippedChecks` honestly in JSON output.
