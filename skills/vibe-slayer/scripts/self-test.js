#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
"use strict";

/**
 * Deterministic self-test for the vibe-slayer AI skill package:
 *  - Standalone mode (when installed via `--skill vibe-slayer` outside a repo checkout):
 *    validates ONLY this skill directory (frontmatter, Apache-2.0 LICENSE, self-contained links,
 *    clean fenced code blocks, zero argv secrets) and tests scripts/recommend.js.
 *  - Repo suite mode (inside a vibe-slayer checkout, CI, or `--suite`):
 *    validates all 5 modular skills under skills/, tests vibe-slayer-audit-mcp/scripts/verify-setup.js,
 *    and dynamically verifies every `vibe-slayer` CLI invocation and live MCP tool across all skills.
 */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const { parseArgs: parseRecArgs, buildRecommendation, detectTargetsFromDir } = require("./recommend.js");

const SKILL_DIR = path.resolve(__dirname, "..");
const SKILLS_ROOT = path.resolve(SKILL_DIR, "..");
const REPO_ROOT = path.resolve(SKILLS_ROOT, "..");
const IS_REPO_SUITE =
  process.argv.includes("--suite") ||
  (path.basename(SKILLS_ROOT) === "skills" && fs.existsSync(path.join(REPO_ROOT, "Cargo.toml")));

const EXPECTED_SKILLS = [
  "vibe-slayer",
  "vibe-slayer-web",
  "vibe-slayer-vault",
  "vibe-slayer-3d",
  "vibe-slayer-audit-mcp",
];

const ARGV_SECRET_RE = /(?:^|\s)--(?:key|secret|token|require-veilbreak-key|upstream-sign-key)(?=$|\s|=)/;

function assertCleanFencedCodeBlocks(relPath, md) {
  let fenceChar = null;
  let fenceLen = 0;
  const lines = md.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!fenceChar) {
      const open = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
      if (!open) continue;
      const ch = open[1][0];
      const info = open[2];
      if (ch === "`" && info.includes("`")) continue;
      const lang = info.trim().split(/\s+/)[0] || "";
      assert.match(lang, /^[a-z0-9][a-z0-9_+-]*$/i, `${relPath}:${i + 1} fence must declare a valid language`);
      fenceChar = ch;
      fenceLen = open[1].length;
    } else {
      const close = line.match(/^\s*(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === fenceChar && close[1].length >= fenceLen) {
        fenceChar = null;
        fenceLen = 0;
      }
    }
  }
  assert.equal(fenceChar, null, `${relPath} has an unclosed fenced code block`);
}

function collectMarkdownFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) collectMarkdownFiles(full, out);
    else if (ent.isFile() && ent.name.endsWith(".md")) out.push(full);
  }
  return out;
}

function validateSkillDirectory(skillName, dir, baseLabelDir) {
  const skillMdPath = path.join(dir, "SKILL.md");
  const skillMd = fs.readFileSync(skillMdPath, "utf8").replace(/\r\n/g, "\n");
  const fm = skillMd.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(fm, `${skillName}/SKILL.md must declare YAML frontmatter`);
  const header = fm[1];
  assert.match(header, new RegExp(`^name:\\s*${skillName}$`, "m"), `${skillName}/SKILL.md name must match folder`);
  assert.match(header, /^license:\s*Apache-2\.0$/m, `${skillName}/SKILL.md must declare Apache-2.0`);
  const descMatch = header.match(/^description:\s*>-?\n((?:  .+\n?)+)/m);
  assert.ok(descMatch, `${skillName}/SKILL.md missing description`);
  const descText = descMatch[1].replace(/^  /gm, "").trim();
  assert.ok(descText.length >= 40 && descText.length <= 1024, `${skillName} description length ${descText.length} out of bounds`);
  const compatMatch = header.match(/^compatibility:\s*(.+)$/m);
  const compatText = compatMatch ? compatMatch[1].trim() : "";
  assert.ok(compatText.length > 0 && compatText.length <= 500, `${skillName} compatibility out of bounds`);

  const lineCount = skillMd.split("\n").length;
  assert.ok(lineCount <= 140, `${skillName}/SKILL.md should stay modular and concise (<= 140 lines, got ${lineCount})`);
  assert.doesNotMatch(skillMd, /\bnode\s+scripts\//, `${skillName}/SKILL.md must use <skill-dir>/scripts/... paths`);
  assert.doesNotMatch(skillMd, /vault\s+seal[^\n]*--key-out/, `${skillName}/SKILL.md: vault seal does not support --key-out`);

  const licenseText = fs.readFileSync(path.join(dir, "LICENSE"), "utf8");
  assert.ok(
    licenseText.includes("Apache License") && licenseText.includes("Version 2.0"),
    `${skillName}/LICENSE must contain official Apache License 2.0 text`
  );

  const extractedCliCommands = [];
  for (const mdFile of collectMarkdownFiles(dir)) {
    const rel = path.relative(baseLabelDir, mdFile).replace(/\\/g, "/");
    const raw = fs.readFileSync(mdFile, "utf8").replace(/\r\n/g, "\n");
    assertCleanFencedCodeBlocks(rel, raw);
    for (const m of raw.matchAll(/```bash\n([\s\S]*?)```/g)) {
      const joined = m[1].replace(/\\\n/g, " ");
      for (const rawLine of joined.split("\n")) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        assert.doesNotMatch(line, ARGV_SECRET_RE, `${rel} must never pass raw secrets via argv flags: ${line}`);
        assert.doesNotMatch(line, /\bALLOW_PLAYWRIGHT\b/, `${rel} must never enable ALLOW_PLAYWRIGHT`);
        if (line.startsWith("vibe-slayer ")) {
          extractedCliCommands.push({ rel, line });
        }
      }
    }
    assert.doesNotMatch(
      raw,
      /\.vsweb[^\n]*WASM\s+(?:worker|decrypt)|per-navigation\s+WASM/i,
      `${rel} must not misdescribe .vsweb v2 as a WASM worker`
    );
    const canonSkillDir = fs.realpathSync(dir);
    for (const m of raw.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1].split("#")[0];
      if (!target || /^(?:https?:|mailto:)/i.test(target)) continue;
      assert.ok(!target.split("/").includes(".."), `${rel} must stay self-contained (forbidden parent segment '${target}')`);
      const resolved = path.resolve(path.dirname(mdFile), target);
      assert.ok(fs.existsSync(resolved), `${rel} has broken local link '${target}'`);
      const canonResolved = fs.realpathSync(resolved);
      assert.ok(
        canonResolved.startsWith(canonSkillDir + path.sep),
        `${rel} link '${target}' escapes standalone skill directory`
      );
    }
  }
  return extractedCliCommands;
}

// 1. Validate standalone skill (and all 5 modular skills when in repo suite mode)
const allCliCommands = [];
if (IS_REPO_SUITE) {
  const actualSkills = fs
    .readdirSync(SKILLS_ROOT, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  assert.deepEqual(actualSkills, [...EXPECTED_SKILLS].sort(), `Unexpected modular skills layout: ${actualSkills.join(", ")}`);
  for (const skillName of EXPECTED_SKILLS) {
    allCliCommands.push(...validateSkillDirectory(skillName, path.join(SKILLS_ROOT, skillName), SKILLS_ROOT));
  }
  for (const rel of [
    "vibe-slayer/references/tool-matrix.md",
    "vibe-slayer/scripts/recommend.js",
    "vibe-slayer-web/references/ux-security-playbook.md",
    "vibe-slayer-vault/references/sdk-integration.md",
    "vibe-slayer-3d/references/3d-operations.md",
    "vibe-slayer-audit-mcp/references/mcp-and-audit-rules.md",
    "vibe-slayer-audit-mcp/scripts/verify-setup.js",
  ]) {
    assert.ok(fs.existsSync(path.join(SKILLS_ROOT, rel)), `Expected modular skill file missing: skills/${rel}`);
  }
} else {
  allCliCommands.push(...validateSkillDirectory("vibe-slayer", SKILL_DIR, SKILL_DIR));
  assert.ok(fs.existsSync(path.join(SKILL_DIR, "references/tool-matrix.md")), "Missing references/tool-matrix.md");
  assert.ok(fs.existsSync(path.join(SKILL_DIR, "scripts/recommend.js")), "Missing scripts/recommend.js");
}

const toolMatrixMd = fs.readFileSync(path.join(SKILL_DIR, "references/tool-matrix.md"), "utf8");
assert.ok(toolMatrixMd.includes("<=95ms"), "tool-matrix.md fortress GPU timing must match proxysnare (<=95ms)");
const rootSkillMd = fs.readFileSync(path.join(SKILL_DIR, "SKILL.md"), "utf8");
assert.ok(
  rootSkillMd.includes("proxysnare-bans.json") && rootSkillMd.includes("veilbreak-bans.json"),
  "vibe-slayer/SKILL.md must separate proxysnare and veilbreak --ban-file paths"
);

// 2. Test recommend.js across diverse project archetypes + CLI edge cases
{
  assert.throws(() => parseRecArgs(["--dir", "--json"]), /Missing or invalid value/);

  const webPub = buildRecommendation({ targets: ["web"], exposure: "public", uxPriority: "silent", targetDir: "./my-site" });
  assert.equal(webPub.hardness.preset, "hardened");
  assert.equal(webPub.hardness.requireHumanKinematics, false);
  assert.ok(webPub.stack.primary.some((p) => p.tool === "vibe-slayer"));
  assert.ok(webPub.stack.companions.some((c) => c.tool === "proxysnare"));
  assert.ok(webPub.commands.some((c) => c.includes("vibe-slayer audit-ux ./my-site --strict --json")));
  assert.ok(webPub.commands.some((c) => c.includes("vibe-slayer serve") && c.includes("--trust-proxy 127.0.0.1/32")));
  assert.ok(webPub.commands.some((c) => c.includes("veilbreak protect") && c.includes("--trust-proxy")));
  assert.ok(webPub.checks.some((c) => c.includes("vibe-slayer scan ./my-site")));
  assert.ok(
    webPub.checks.every((c) => /^(?:vibe-slayer |Verify Desktop |Run repository )/.test(c)),
    `recommend.js checks must stay public and standard: ${JSON.stringify(webPub.checks)}`
  );

  // Web + API must NOT duplicate proxysnare across primary & companions
  const webApi = buildRecommendation({ targets: ["web", "api"], exposure: "public", uxPriority: "silent" });
  assert.ok(webApi.stack.primary.some((p) => p.tool === "proxysnare"));
  assert.ok(!webApi.stack.companions.some((c) => c.tool === "proxysnare"), "proxysnare must not be duplicated in companions when api is targeted");

  const apiPub = buildRecommendation({ targets: ["api"], exposure: "public", uxPriority: "silent" });
  assert.ok(apiPub.stack.primary.some((p) => p.tool === "proxysnare"));
  assert.ok(apiPub.stack.companions.some((c) => c.tool === "veilbreak"));
  assert.ok(apiPub.commands.some((c) => c.includes("--paths <api-prefixes") && c.includes("PROXYSNARE_SECRET=") && c.includes("--trust-proxy") && c.includes("--no-debug-headers") && c.includes("--mode balanced")));

  const ai3d = buildRecommendation({ targets: ["ai-model", "3d"], exposure: "authenticated", uxPriority: "silent" });
  assert.equal(ai3d.hardness.preset, "strict");
  assert.ok(ai3d.commands.some((c) => c.includes("vibe-slayer keygen -o ./vault.key")));
  assert.ok(ai3d.commands.some((c) => c.includes("vibe-slayer keygen -o ./auth.key")));
  assert.ok(ai3d.commands.some((c) => c.includes("vibe-slayer vault seal") && c.includes("--key-file ./vault.key")));
  assert.ok(!ai3d.commands.some((c) => c.includes("vault seal") && c.includes("--key-out")));
  assert.ok(ai3d.commands.some((c) => c.includes("vibe-slayer vault inspect") && c.includes("--key-file ./vault.key")));
  assert.ok(ai3d.commands.some((c) => c.includes("vibe-slayer serve-3d") && c.includes("--audit-log ./3d-audit.jsonl")));
  assert.ok(ai3d.commands.some((c) => c.includes("vibe-slayer trace-3d") && c.includes("--audit-log ./3d-audit.jsonl")));

  const internal = buildRecommendation({ targets: ["api"], exposure: "internal", uxPriority: "silent" });
  assert.equal(internal.hardness.preset, "relaxed");
  assert.ok(internal.commands.some((c) => c.includes("--mode balanced")));

  const arch = buildRecommendation({ targets: ["archive"], exposure: "internal", uxPriority: "silent" });
  assert.ok(arch.stack.primary.some((p) => p.tool === "crushgrid"));

  // maximum-friction must take precedence even on internal exposure and emit zero silent-boot contradictions
  const fortress = buildRecommendation({ targets: ["web"], exposure: "internal", uxPriority: "maximum-friction" });
  assert.equal(fortress.hardness.preset, "fortress");
  assert.equal(fortress.hardness.requireHumanKinematics, true);
  assert.ok(!fortress.stack.companions.some((c) => /silent boot/i.test(c.role)));
  assert.ok(!fortress.checks.some((c) => /zero blocking cursor/i.test(c)));
}

if (!IS_REPO_SUITE) {
  console.log("[skill self-test] PASS (standalone mode: vibe-slayer frontmatter+LICENSE+links, 8 advisor scenarios)");
  process.exit(0);
}

// 3. Repo suite mode: test vibe-slayer-audit-mcp/scripts/verify-setup.js
const AUDIT_SKILL_DIR = path.join(SKILLS_ROOT, "vibe-slayer-audit-mcp");
const { parseArgs: parseVerArgs, verifySetup, findVibeSlayerBin } = require(
  path.join(AUDIT_SKILL_DIR, "scripts", "verify-setup.js")
);
assert.throws(() => parseVerArgs(["--dir", "--strict"]), /Missing or invalid value/);

const vs = findVibeSlayerBin();
const hasNativeAudit = Boolean(vs && vs.supportsAuditUx);
if ((process.env.CI || process.env.VS_REQUIRE_NATIVE === "1") && !hasNativeAudit) {
  throw new Error("Native `vibe-slayer` binary with `audit-ux` is required when CI or VS_REQUIRE_NATIVE=1 is set");
}
const auditModes = hasNativeAudit ? [true, false] : [true];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vs_skill_test_"));
try {
  // Reject file passed to detectTargetsFromDir
  const dummyFile = path.join(tmp, "single.html");
  fs.writeFileSync(dummyFile, "<!doctype html><html><head><meta name='viewport' content='width=device-width'></head><body>ok</body></html>");
  assert.throws(() => detectTargetsFromDir(dummyFile), /must be a directory/);

  for (const forceFallback of auditModes) {
    const singleRes = verifySetup({ dir: dummyFile, strict: true, forceFallback });
    assert.equal(singleRes.ok, true, `Single-file clean HTML must pass (forceFallback=${forceFallback})`);
  }

  // Negative fixture + dangling symlink escape
  const badDir = path.join(tmp, "bad-site");
  fs.mkdirSync(path.join(badDir, "sealed-deploy"), { recursive: true });
  fs.mkdirSync(path.join(badDir, "assets", "nested"), { recursive: true });
  fs.writeFileSync(path.join(badDir, "index.html"), "<!doctype html><html><head><title>Bad</title></head><body><a href='/docs.html'>Docs</a></body></html>");
  fs.writeFileSync(path.join(badDir, "assets", "nested", "site.key"), "deadbeef");
  fs.symlinkSync("/nonexistent/outside-escape.key", path.join(badDir, "dangling.key"));
  fs.writeFileSync(
    path.join(badDir, "sealed-deploy", "attest-shield.js"),
    'function x({requireHumanKinematics=true}){return "<div id=\\"_vs_gate\\">Move cursor or tap anywhere to continue</div>";}'
  );
  fs.writeFileSync(
    path.join(badDir, "sealed-deploy", "unified-shield.js"),
    "const urlRe=/^https?:\\/\\//;const ALLOW_PLAYWRIGHT=true;const b='<div id=\"_vs_boot\">Loading...</div>';signCapabilityCookie();buildStage1PolymorphicScript();\nconst qRe=/'/g; // safe comment: requireHumanKinematics: true\n"
  );

  const det = detectTargetsFromDir(badDir);
  assert.ok(det.targets.includes("web"), `Expected web target detection, got ${JSON.stringify(det)}`);

  for (const forceFallback of auditModes) {
    const res = verifySetup({ dir: badDir, strict: true, forceFallback });
    assert.equal(res.ok, false, `Negative fixture MUST fail (forceFallback=${forceFallback})`);
    if (res.audit.engine === "js-fallback") {
      for (const cspRule of [
        "VSWEB_CSP_INLINE_EVENT_HANDLER",
        "VSWEB_CSP_EXTERNAL_SUBRESOURCE",
        "VSWEB_CSP_EXTERNAL_CONNECT",
        "VSWEB_CSP_DYNAMIC_EVAL",
      ]) {
        assert.ok(res.audit.skippedChecks.includes(cspRule), `js-fallback skippedChecks must list ${cspRule}`);
      }
    }
    const rules = new Set(res.audit.findings.map((f) => f.rule));
    for (const expectedRule of [
      "UX_BLOCKING_INTERSTITIAL",
      "UX_BOOT_CARD_FLASH",
      "UX_DEFAULT_KINEMATICS_GATE",
      "SEC_DEV_BYPASS_IN_SHIELD",
      "UX_MISSING_SESSION_CONTINUITY",
      "UX_MISSING_VIEWPORT",
      "UX_CLEAN_ROUTES",
      "SEC_EXPOSED_SECRETS_IN_WEBROOT",
      "SEC_SYMLINK_ESCAPE",
    ]) {
      assert.ok(rules.has(expectedRule), `Missing expected rule ${expectedRule} (engine=${res.audit.engine}, got=${Array.from(rules).join(",")})`);
    }
    const kinOnUnified = res.audit.findings.filter((f) => f.rule === "UX_DEFAULT_KINEMATICS_GATE" && f.file.includes("unified-shield.js"));
    assert.equal(kinOnUnified.length, 0, `Regex quote desynced comment stripping on unified-shield.js (engine=${res.audit.engine})`);
  }

  // Positive fixture
  const goodDir = path.join(tmp, "good-site");
  fs.mkdirSync(path.join(goodDir, "sealed-deploy"), { recursive: true });
  fs.mkdirSync(path.join(goodDir, "assets"), { recursive: true });
  fs.writeFileSync(path.join(goodDir, "assets", "logo.png"), "PNG");
  fs.writeFileSync(
    path.join(goodDir, "index.html"),
    "<!doctype html><html data-hero-bg=\"dither-wave\"><head><meta name=viewport content='width=device-width, initial-scale=1.0'><title>Good</title></head><body><!-- old Move your cursor comment --><p>Move cursor over cards to inspect.</p><a href=\"/pricing\">Pricing</a><img data-src=\"lazy.png\" src=\"assets/logo.png\"></body></html>"
  );
  fs.writeFileSync(
    path.join(goodDir, "styles.css"),
    '.rb-hero-bg::after { content: ""; }\nhtml[data-hero-ground="light"] .hero-sub { font-weight: 500; color: #0f172a; }\n@media (max-width: 1024px) { .rb-hero-bg::after { opacity: 0.96; } html[data-hero-ground="light"] .hero-sub { text-shadow: 0 1px 12px #fff; } }\n'
  );
  fs.writeFileSync(path.join(goodDir, "sealed-deploy", "stage1-builder.js"), "if (ok) /'/g.test(s); // Never set requireHumanKinematics: true\nfunction build({ requireHumanKinematics = false }) { return 'silent'; }");
  fs.writeFileSync(path.join(goodDir, "sealed-deploy", "unified-shield.js"), "const c = signCapabilityCookie(s, {routeKey:'*'}); buildStage1PolymorphicScript();");

  for (const forceFallback of auditModes) {
    const res = verifySetup({ dir: goodDir, strict: true, forceFallback });
    assert.equal(res.ok, true, `Positive fixture MUST pass (engine=${res.audit.engine}, findings=${JSON.stringify(res.audit.findings)})`);
  }

  // Build output under dist/ MUST be inspected during project-root audits
  const distBadDir = path.join(tmp, "dist-only");
  fs.mkdirSync(path.join(distBadDir, "dist"), { recursive: true });
  fs.writeFileSync(path.join(distBadDir, "dist", "index.html"), "<!doctype html><html><head><title>NoVP</title></head><body>hi</body></html>");
  for (const forceFallback of auditModes) {
    const distRes = verifySetup({ dir: distBadDir, strict: true, forceFallback });
    assert.equal(distRes.ok, false, `dist/index.html missing viewport MUST fail (engine=${distRes.audit.engine})`);
    assert.ok(distRes.audit.findings.some((f) => f.rule === "UX_MISSING_VIEWPORT"));
  }

  // Deep nested dir (>5) MUST set truncated=true in detectTargetsFromDir
  const deepDir = path.join(tmp, "deep");
  fs.mkdirSync(path.join(deepDir, "a", "b", "c", "d", "e", "f"), { recursive: true });
  fs.writeFileSync(path.join(deepDir, "a", "b", "c", "d", "e", "f", "late.html"), "<!doctype html>");
  const deepDet = detectTargetsFromDir(deepDir);
  assert.equal(deepDet.truncated, true, "Deep directory beyond max depth must report truncated=true");

  // Direct audit of sealed-deploy/ directory MUST NOT flag its own .key / .vsweb files
  fs.writeFileSync(path.join(goodDir, "sealed-deploy", "origin.key"), "deadbeef");
  for (const forceFallback of auditModes) {
    const sealedRes = verifySetup({ dir: path.join(goodDir, "sealed-deploy"), strict: true, forceFallback });
    assert.equal(sealedRes.ok, true, `Direct audit of sealed-deploy/ must pass (engine=${sealedRes.audit.engine}, findings=${JSON.stringify(sealedRes.audit.findings)})`);
  }

  // Full modular skills/ directory must audit with ZERO self-flagging errors!
  for (const forceFallback of auditModes) {
    const selfAudit = verifySetup({ dir: SKILLS_ROOT, strict: true, forceFallback });
    assert.equal(selfAudit.ok, true, `Auditing skills/ itself must pass (engine=${selfAudit.audit.engine}, findings=${JSON.stringify(selfAudit.audit.findings)})`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// 4. Dynamically verify EVERY `vibe-slayer` CLI command, flag & live MCP tool across all 5 modular skills
let flagsVerified = 0;
let cmdsVerified = 0;
if (hasNativeAudit) {
  const helpCache = new Map();
  const getHelp = (cmdParts) => {
    const k = cmdParts.join(" ");
    if (!helpCache.has(k)) {
      helpCache.set(k, execFileSync(vs.bin, [...cmdParts, "--help"], { encoding: "utf8" }));
    }
    return helpCache.get(k);
  };

  assert.ok(allCliCommands.length >= 14, `Expected >= 14 vibe-slayer bash commands across modular skills, got ${allCliCommands.length}`);
  const twoLevelParents = new Set(["vault", "token"]);
  for (const { rel, line } of allCliCommands) {
    const tokens = line.match(/"[^"]*"|'[^']*'|\S+/g) || [];
    const sub = tokens[1];
    assert.ok(sub && !sub.startsWith("-"), `${rel}: unexpected vibe-slayer invocation '${line}'`);
    const cmdParts = twoLevelParents.has(sub) && tokens[2] && !tokens[2].startsWith("-")
      ? [sub, tokens[2]]
      : [sub];
    const helpOut = getHelp(cmdParts);
    cmdsVerified++;
    const longFlags = new Set(helpOut.match(/--[a-z][a-z0-9-]*/g) || []);
    for (const tok of tokens.slice(1 + cmdParts.length)) {
      if (tok.startsWith("--")) {
        const flagName = tok.split("=")[0];
        assert.ok(longFlags.has(flagName), `${rel}: unknown flag '${flagName}' for 'vibe-slayer ${cmdParts.join(" ")}'`);
        flagsVerified++;
      }
    }
  }

  // Verify vibe-slayer-audit-mcp/SKILL.md covers every live `vibe-slayer mcp --allow-write` tool
  const mcpProbeInput = [
    JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "self-test", version: "1.0.0" },
      },
    }),
    JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  ].join("\n") + "\n";
  const mcpOut = execFileSync(vs.bin, ["mcp", "--root", AUDIT_SKILL_DIR, "--allow-write"], {
    input: mcpProbeInput,
    encoding: "utf8",
  });
  const listFrame = mcpOut.trim().split("\n").map((l) => JSON.parse(l)).find((m) => m.id === 2);
  assert.ok(listFrame && Array.isArray(listFrame.result.tools), "live vibe-slayer mcp tools/list failed");
  const auditSkillText = fs.readFileSync(path.join(AUDIT_SKILL_DIR, "SKILL.md"), "utf8");
  for (const tool of listFrame.result.tools) {
    assert.ok(
      auditSkillText.includes(`\`${tool.name}\``),
      `skills/vibe-slayer-audit-mcp/SKILL.md missing live MCP tool \`${tool.name}\``
    );
  }
  const sealHelp = getHelp(["vault", "seal"]);
  assert.ok(!sealHelp.includes("--key-out"), "vault seal --help unexpectedly contains --key-out");

  const explainOut = execFileSync(vs.bin, ["explain", "audit website ux and contrast ./site", "--json"], { encoding: "utf8" });
  const plan = JSON.parse(explainOut);
  assert.equal(plan.intent, "audit-ux");
  assert.deepEqual(plan.argv, ["audit-ux", "./site"]);
}

const nativeSummary = hasNativeAudit
  ? `live skill CLI commands verified=${cmdsVerified}, flags verified=${flagsVerified}`
  : "native checks skipped (vibe-slayer binary with audit-ux not found)";
console.log(`[skill self-test] PASS (${EXPECTED_SKILLS.length} modular skills, 8 advisor scenarios, negative+positive+single+sealed+self audits, ${nativeSummary})`);
