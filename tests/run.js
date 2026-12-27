#!/usr/bin/env node
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const SESSION_START_HOOK = path.join(__dirname, "..", "hooks", "session-start.js");
const POST_TOOL_USE_HOOK = path.join(__dirname, "..", "hooks", "post-tool-use.js");
const FIXTURES = path.join(__dirname, "fixtures");
const skills = require("./skills.js");

const names = fs.readdirSync(FIXTURES).filter(n =>
  fs.statSync(path.join(FIXTURES, n)).isDirectory()
);

let pass = 0, fail = 0;
for (const name of names) {
  const cwd = path.join(FIXTURES, name);
  const expPath = path.join(cwd, ".expected-context");
  const expected = fs.existsSync(expPath) ? fs.readFileSync(expPath, "utf8").trim() : null;

  const result = spawnSync(process.execPath, [SESSION_START_HOOK], { cwd, encoding: "utf8" });
  if (result.status !== 0 || result.error) {
    console.log(`FAIL ${name}: hook crashed: ${result.error || result.stderr}`);
    fail++;
    continue;
  }

  const trimmed = result.stdout.trim();

  if (expected === "none") {
    if (trimmed === "") {
      console.log(`PASS ${name} (silent)`);
      pass++;
    } else {
      console.log(`FAIL ${name}: expected silent, got: ${trimmed.slice(0, 80)}`);
      fail++;
    }
    continue;
  }

  if (trimmed === "") {
    console.log(`FAIL ${name}: hook was silent but expected context`);
    fail++;
    continue;
  }

  try {
    const parsed = JSON.parse(trimmed);
    const ctx = parsed.hookSpecificOutput && parsed.hookSpecificOutput.additionalContext;
    if (!ctx) {
      console.log(`FAIL ${name}: missing additionalContext`);
      fail++;
      continue;
    }
    if (expected && !ctx.includes(expected)) {
      console.log(`FAIL ${name}: expected context to contain "${expected}"`);
      console.log(`  actual: ${ctx.slice(0, 160)}`);
      fail++;
      continue;
    }
    console.log(`PASS ${name}`);
    pass++;
  } catch (e) {
    console.log(`FAIL ${name}: invalid JSON: ${e.message}`);
    fail++;
  }
}

const postToolCases = [
  {
    name: "build command",
    input: { tool_name: "Bash", tool_input: { command: "npm run build" } },
    expected: "Build command detected"
  },
  {
    name: "lighthouse command with report path",
    input: { tool_name: "Bash", tool_input: { command: "npx --yes lighthouse@13.9.1 https://example.com --output-path=./audit.json" } },
    expected: "/web-vitals-auditor:vitals-diagnose ./audit.json"
  },
  {
    name: "unrelated command",
    input: { tool_name: "Bash", tool_input: { command: "git status --short" } },
    expected: null
  },
  {
    name: "other tool",
    input: { tool_name: "Read", tool_input: { command: "npm run build" } },
    expected: null
  }
];

for (const testCase of postToolCases) {
  const result = spawnSync(process.execPath, [POST_TOOL_USE_HOOK], {
    cwd: path.join(__dirname, ".."),
    encoding: "utf8",
    input: JSON.stringify(testCase.input)
  });

  if (result.status !== 0 || result.error) {
    console.log(`FAIL post-tool-use ${testCase.name}: hook crashed: ${result.error || result.stderr}`);
    fail++;
    continue;
  }

  const trimmed = result.stdout.trim();
  if (testCase.expected === null) {
    if (trimmed === "") {
      console.log(`PASS post-tool-use ${testCase.name} (silent)`);
      pass++;
    } else {
      console.log(`FAIL post-tool-use ${testCase.name}: expected silent, got: ${trimmed.slice(0, 100)}`);
      fail++;
    }
    continue;
  }

  try {
    const parsed = JSON.parse(trimmed);
    const ctx = parsed.hookSpecificOutput && parsed.hookSpecificOutput.additionalContext;
    if (!ctx || !ctx.includes(testCase.expected)) {
      console.log(`FAIL post-tool-use ${testCase.name}: expected context to contain "${testCase.expected}"`);
      fail++;
      continue;
    }
    console.log(`PASS post-tool-use ${testCase.name}`);
    pass++;
  } catch (e) {
    console.log(`FAIL post-tool-use ${testCase.name}: invalid JSON: ${e.message}`);
    fail++;
  }
}

const ROOT = path.join(__dirname, "..");
// Runs from a copy of the skill folder alone, as it would in another agent.
const COMPARE = path.join(skills.copyAlone("compare-lighthouse-reports"), "scripts", "compare-reports.js");
const COMPARE_FIXTURES = path.join(__dirname, "compare-fixtures");

// In .expected-output, the first line is the exit code, "!" means the text must be absent.
for (const name of fs.readdirSync(COMPARE_FIXTURES)) {
  const dir = path.join(COMPARE_FIXTURES, name);
  const sides = JSON.parse(fs.readFileSync(path.join(dir, "reports.json"), "utf8"));
  const [exit, ...expected] = fs.readFileSync(path.join(dir, ".expected-output"), "utf8").trim().split("\n");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "compare-reports-"));
  const args = ["before", "after"].flatMap(side => [`--${side}`, ...sides[side].map((report, i) => {
    const file = path.join(tmp, `${side}-${i + 1}.json`);
    fs.writeFileSync(file, JSON.stringify(report));
    return file;
  })]);
  const result = spawnSync(process.execPath, [COMPARE, ...args], { encoding: "utf8" });
  fs.rmSync(tmp, { recursive: true });
  const output = result.stdout + result.stderr;
  const problems = expected.filter(line => line.startsWith("!") ? output.includes(line.slice(1)) : !output.includes(line));
  if (`exit ${result.status}` !== exit) problems.unshift(`expected ${exit}, got exit ${result.status}`);
  if (problems.length === 0) {
    console.log(`PASS compare-reports ${name}`);
    pass++;
  } else {
    console.log(`FAIL compare-reports ${name}: ${problems.join("; ")}\n${output}`);
    fail++;
  }
}

const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const filesIn = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? filesIn(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const shipped = ["README.md", ...["agents", "commands", "hooks", "skills"].flatMap(filesIn)];

function check(name, problems) {
  if (problems.length === 0) {
    console.log(`PASS advice ${name}`);
    pass++;
  } else {
    console.log(`FAIL advice ${name}: ${problems.join("; ")}`);
    fail++;
  }
}

for (const tool of ["lighthouse", "@lhci/cli", "serve"]) {
  const pins = new Set(shipped.flatMap(f =>
    [...read(f).matchAll(new RegExp(`(?:^|[\\s\`])${tool}@(\\d[\\d.]*\\d)`, "g"))].map(m => m[1])));
  check(`${tool} is pinned to one version`, pins.size === 1 ? [] : [`found ${[...pins].join(", ") || "none"}`]);
}

const current = new Set(JSON.parse(read("tests/data/lighthouse-13-audits.json")).performanceAudits);
const diagnose = read("skills/vitals-diagnose/SKILL.md");
const [, mapping = ""] = diagnose.split("## Audit IDs by Lighthouse version");
const mapped = [...mapping.matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map(m => m[1]);
const bullets = [...diagnose.split("## Metric-to-audit map")[1].matchAll(/^- `([a-z0-9-]+)`/gm)].map(m => m[1]);
check("vitals-diagnose uses audit IDs that Lighthouse 13 reports",
  mapped.length && bullets.length ? [...mapped, ...bullets].filter(id => !current.has(id)) : ["no audit IDs found"]);

const configs = [...read("skills/performance-budget/SKILL.md").matchAll(/```json\n([\s\S]*?)```/g)].map(m => JSON.parse(m[1]));
const ciConfigs = configs.filter(c => c.ci);
check("Lighthouse CI examples enforce the budget", [
  ...(ciConfigs.some(c => c.ci.assert.budgetsFile) ? [] : ["no example uses assert.budgetsFile"]),
  ...ciConfigs.filter(c => c.ci.collect?.settings?.budgetPath).map(() => "budgetPath was removed in Lighthouse 12"),
  ...ciConfigs.filter(c => c.ci.assert.budgetsFile && c.ci.assert.assertions).map(() => "budgetsFile cannot be combined with assertions")
]);

check("Chrome keeps its sandbox by default", shipped.filter(f =>
  /```bash\n(?:(?!```)[\s\S])*--no-sandbox/.test(read(f))).map(f => `${f} turns it off`));

for (const [name, problems] of skills.checks({ plugin: "web-vitals-auditor", subject: /lighthouse|vitals|performance|bundle|image|font/ })) check(name, problems);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
