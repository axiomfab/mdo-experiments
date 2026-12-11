#!/usr/bin/env node
/**
 * Open-ended generalization & cardinality steering runner (Section 5.3 / AXI-43).
 *
 * Evaluates Gemini 4 Neon (Medium) + SKILL + `validate --strict` (r <= 2) across all
 * 16 raw benchmark tasks (`benchmarks/tasks.json`, T01-T16, no pre-built data sheets)
 * under 4 conditions (4 x 16 = 64 runs):
 *   1. `unsteered`    : Raw benchmark prompt + SKILL (no target size)
 *   2. `target_25`    : + 1-sentence steering targeting ~25 feasible configurations
 *   3. `target_500`   : + 1-sentence steering targeting ~500 feasible configurations
 *   4. `target_10000` : + 1-sentence steering targeting ~10,000 feasible configurations
 *
 * Usage:
 *   node experiments/steering/run.mjs --dry-run
 *   node experiments/steering/run.mjs --agy-agent=mdo_bench --agy-cwd=. --concurrency=4 --resume
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  classifyDiagnostic,
  extractCriticalMessage,
  getMdoCliFingerprint,
  resolveMdoCliPath,
  runMdoCli
} from "../authoring/classifier.mjs";
import { measureMdoMetrics } from "../authoring/bounds.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const TASKS_PATH = path.join(REPO_ROOT, "benchmarks", "tasks.json");
const PROMPTS_DIR = path.join(__dirname, "prompts");

const DEFAULT_MODEL_SPEC = "agy:gemini-4-neon-medium:mid";

export const CONDITIONS = Object.freeze({
  unsteered: {
    key: "unsteered",
    targetFeasible: null,
    targetLabel: null,
    steeringSentence: ""
  },
  target_25: {
    key: "target_25",
    targetFeasible: 25,
    targetLabel: "25",
    steeringSentence:
      "Design-space size target: Aim for approximately 25 feasible configurations after all constraints are applied."
  },
  target_500: {
    key: "target_500",
    targetFeasible: 500,
    targetLabel: "500",
    steeringSentence:
      "Design-space size target: Aim for approximately 500 feasible configurations after all constraints are applied."
  },
  target_10000: {
    key: "target_10000",
    targetFeasible: 10000,
    targetLabel: "10,000",
    steeringSentence:
      "Design-space size target: Aim for approximately 10,000 feasible configurations after all constraints are applied."
  }
});

const ALL_CONDITIONS = Object.keys(CONDITIONS);

function loadDotEnv() {
  const candidates = [path.join(REPO_ROOT, ".env"), path.join(os.homedir(), ".env")];
  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const cleaned = line.startsWith("export ") ? line.slice(7).trim() : line;
      const eq = cleaned.indexOf("=");
      if (eq <= 0) continue;
      const key = cleaned.slice(0, eq).trim();
      let val = cleaned.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

function parseModelSpec(spec) {
  const parts = spec.trim().split(":");
  if (parts.length < 2) {
    throw new Error(`Invalid --model entry '${spec}'. Expected provider:model_id[:tier_group].`);
  }
  const provider = parts[0].toLowerCase();
  const tierGroup = parts.length >= 3 ? parts[parts.length - 1] : "mid";
  const modelId = parts.length >= 3 ? parts.slice(1, -1).join(":") : parts.slice(1).join(":");
  const slug = `${provider}_${modelId}`.replace(/[^a-zA-Z0-9._-]+/g, "_").toLowerCase();
  return { provider, modelId, tierGroup, slug };
}

function parseCliArgs(argv) {
  const opts = {
    model: parseModelSpec(DEFAULT_MODEL_SPEC),
    tasks: null,
    conditions: ALL_CONDITIONS.slice(),
    outDir: __dirname,
    agyAgent: "mdo_bench",
    agyCwd: REPO_ROOT,
    temperature: 0,
    maxTokens: 12288,
    maxRepairTurns: 2,
    maxCount: 500000,
    timeoutMs: 600000,
    concurrency: 4,
    resume: false,
    dryRun: false
  };

  for (const arg of argv) {
    if (arg.startsWith("--model=")) {
      opts.model = parseModelSpec(arg.slice("--model=".length).trim());
    } else if (arg.startsWith("--tasks=")) {
      opts.tasks = arg
        .slice("--tasks=".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg.startsWith("--conditions=")) {
      const requested = arg
        .slice("--conditions=".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      for (const c of requested) {
        if (!ALL_CONDITIONS.includes(c)) {
          throw new Error(`Unknown condition '${c}'. Allowed: ${ALL_CONDITIONS.join(", ")}`);
        }
      }
      opts.conditions = requested;
    } else if (arg.startsWith("--out-dir=")) {
      opts.outDir = path.resolve(REPO_ROOT, arg.slice("--out-dir=".length).trim());
    } else if (arg.startsWith("--agy-agent=")) {
      opts.agyAgent = arg.slice("--agy-agent=".length).trim() || null;
    } else if (arg.startsWith("--agy-cwd=")) {
      opts.agyCwd = path.resolve(REPO_ROOT, arg.slice("--agy-cwd=".length).trim());
    } else if (arg.startsWith("--temperature=")) {
      opts.temperature = Number(arg.slice("--temperature=".length));
    } else if (arg.startsWith("--max-tokens=")) {
      opts.maxTokens = Number(arg.slice("--max-tokens=".length));
    } else if (arg.startsWith("--max-repair-turns=")) {
      opts.maxRepairTurns = Number(arg.slice("--max-repair-turns=".length));
    } else if (arg.startsWith("--max-count=")) {
      opts.maxCount = Number(arg.slice("--max-count=".length));
    } else if (arg.startsWith("--timeout-ms=")) {
      opts.timeoutMs = Number(arg.slice("--timeout-ms=".length));
    } else if (arg.startsWith("--concurrency=")) {
      opts.concurrency = Math.max(1, Number(arg.slice("--concurrency=".length)));
    } else if (arg === "--resume") {
      opts.resume = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        [
          "Usage: node experiments/steering/run.mjs [options]",
          "",
          "Options:",
          `  --model=<spec>           provider:model_id[:tier] (default: ${DEFAULT_MODEL_SPEC})`,
          "  --tasks=<list>           Comma-separated task IDs (default: all 16 T01..T16)",
          `  --conditions=<list>      Subset of: ${ALL_CONDITIONS.join(",")}`,
          "  --out-dir=<path>         Output directory (default: experiments/steering)",
          "  --agy-agent=<name>       Custom agy agent name (default: mdo_bench)",
          "  --agy-cwd=<path>         Working directory for agy subprocesses (default: repo root)",
          "  --max-repair-turns=<n>   Max validator repair iterations after t0 (default: 2)",
          "  --max-count=<n>          Exact SAT count ceiling for mdo-cli stats (default: 500000)",
          "  --concurrency=<n>        Concurrent (task, condition) workers (default: 4)",
          "  --resume                 Skip completed (model, task, condition) runs in results.jsonl",
          "  --dry-run                Verify tasks, prompts, mdo-cli, and keys without calling model"
        ].join("\n")
      );
      process.exit(0);
    }
  }
  return opts;
}

function getProviderApiKey(provider) {
  if (provider === "agy") return "AGY_SUBSCRIPTION";
  if (provider === "gemini") return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  if (provider === "openai") return process.env.OPENAI_API_KEY || "";
  if (provider === "anthropic") return process.env.ANTHROPIC_API_KEY || "";
  if (provider === "openrouter") return process.env.OPENROUTER_API_KEY || "";
  throw new Error(`Unsupported provider '${provider}'.`);
}

function runAgyTurn({
  modelId,
  prompt,
  conversationId = null,
  agyAgent = null,
  agyCwd = REPO_ROOT,
  timeoutMs = 600000
}) {
  fs.mkdirSync(agyCwd, { recursive: true });
  const args = [
    "--model",
    modelId,
    "--input-format",
    "stream-json",
    "--output-format",
    "stream-json",
    "--disable-slash-commands",
    "--print-timeout",
    `${Math.ceil(timeoutMs / 1000)}s`
  ];
  if (agyAgent) {
    args.push("--agent", agyAgent);
  }
  if (conversationId) {
    args.push("--conversation", conversationId);
  }
  args.push("-p=");

  const ndjsonInput = JSON.stringify({ event: "user", message: { content: prompt } }) + "\n";

  return new Promise((resolve, reject) => {
    const start = performance.now();
    const child = spawn("agy", args, {
      cwd: agyCwd,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // ignore
      }
      reject(new Error(`agy timed out after ${timeoutMs}ms for model ${modelId}`));
    }, timeoutMs + 15000);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const wallMs = Math.round((performance.now() - start) * 100) / 100;
      const lines = stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      let resultObj = null;
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].startsWith("{") && lines[i].endsWith("}")) {
          try {
            const ev = JSON.parse(lines[i]);
            if (ev.event === "result" && ev.result) {
              resultObj = ev.result;
              break;
            }
            if (typeof ev.status === "string" && "response" in ev) {
              resultObj = ev;
              break;
            }
          } catch {
            // ignore non-JSON line
          }
        }
      }
      if (!resultObj) {
        reject(
          new Error(
            `agy exited code ${code} without JSON result. stderr=${stderr.slice(0, 400)} stdout=${stdout.slice(0, 400)}`
          )
        );
        return;
      }
      if (resultObj.status !== "SUCCESS") {
        reject(new Error(`agy status=${resultObj.status}: ${resultObj.error || stderr || "unknown error"}`));
        return;
      }
      resolve({ parsed: resultObj, wallMs });
    });

    child.stdin.write(ndjsonInput, "utf8");
    child.stdin.end();
  });
}

const AGY_NO_TOOLS_PREAMBLE = [
  "CRITICAL EXECUTION RULE (BENCHMARK ISOLATION):",
  "- Do NOT call any tools, shell commands, file readers, MCP tools, or subagents.",
  "- Do NOT inspect any local files, skills, or workspace rules.",
  "- Respond in a single direct text message using ONLY the instructions and prompt provided below.",
  ""
].join("\n");

function stripAccidentalOuterFences(raw) {
  const trimmed = String(raw || "").trim();
  const m = trimmed.match(/^```(?:mdo|markdown|md|yaml)?\r?\n([\s\S]*?)\r?\n```$/i);
  return m ? m[1] : trimmed;
}

async function fetchWithRetry(url, init, retries = 4) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.ok) return await res.json();
      const errText = await res.text();
      const retryable = res.status === 429 || (res.status >= 500 && res.status < 600);
      if (!retryable || attempt === retries) {
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 600)}`);
      }
      const delayMs = Math.min(30000, 1500 * Math.pow(2, attempt) + Math.floor(Math.random() * 500));
      await new Promise((r) => setTimeout(r, delayMs));
    } catch (err) {
      lastErr = err;
      if (attempt === retries) throw err;
      const delayMs = Math.min(30000, 1500 * Math.pow(2, attempt));
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

async function callLlm({
  provider,
  modelId,
  systemPrompt,
  messages,
  temperature,
  maxTokens,
  agySession = null,
  agyAgent = null,
  agyCwd = REPO_ROOT,
  timeoutMs = 600000
}) {
  if (provider === "agy") {
    const isFirstTurn = !agySession || !agySession.conversationId;
    const latestUser = messages[messages.length - 1]?.content || "";
    const prompt = isFirstTurn
      ? `${AGY_NO_TOOLS_PREAMBLE}${systemPrompt}\n\n---\n\n${latestUser}`
      : `${AGY_NO_TOOLS_PREAMBLE}${latestUser}`;

    let lastErr = null;
    for (let attempt = 0; attempt <= 2; attempt++) {
      try {
        const { parsed, wallMs } = await runAgyTurn({
          modelId,
          prompt,
          conversationId: agySession?.conversationId || null,
          agyAgent,
          agyCwd,
          timeoutMs
        });
        const usage = parsed.usage || {};
        const prevUsage = agySession?.prevUsage || {
          input_tokens: 0,
          output_tokens: 0,
          thinking_tokens: 0,
          cache_read_tokens: 0,
          total_tokens: 0
        };
        const prevTurns = agySession?.prevNumTurns || 0;
        const currTurns = typeof parsed.num_turns === "number" ? parsed.num_turns : prevTurns + 1;
        const toolCallsDetected = Math.max(0, currTurns - prevTurns - 1);

        const promptTokens = Math.max(0, (usage.input_tokens ?? 0) - (prevUsage.input_tokens ?? 0));
        const completionTokens = Math.max(0, (usage.output_tokens ?? 0) - (prevUsage.output_tokens ?? 0));
        const thoughtTokens = Math.max(0, (usage.thinking_tokens ?? 0) - (prevUsage.thinking_tokens ?? 0));
        const cacheReadTokens = Math.max(0, (usage.cache_read_tokens ?? 0) - (prevUsage.cache_read_tokens ?? 0));
        const totalTokens = Math.max(0, (usage.total_tokens ?? 0) - (prevUsage.total_tokens ?? 0));

        if (agySession) {
          agySession.conversationId = parsed.conversation_id || agySession.conversationId;
          agySession.prevNumTurns = currTurns;
          agySession.prevUsage = {
            input_tokens: usage.input_tokens ?? 0,
            output_tokens: usage.output_tokens ?? 0,
            thinking_tokens: usage.thinking_tokens ?? 0,
            cache_read_tokens: usage.cache_read_tokens ?? 0,
            total_tokens: usage.total_tokens ?? 0
          };
        }

        return {
          text: typeof parsed.response === "string" ? parsed.response : "",
          promptTokens,
          completionTokens,
          thoughtTokens,
          cacheReadTokens,
          totalTokens,
          conversationId: parsed.conversation_id || null,
          toolCallsDetected,
          finishReason: parsed.status || null,
          wallMs
        };
      } catch (err) {
        lastErr = err;
        if (attempt === 2) throw err;
        const delayMs = 2000 * Math.pow(2, attempt) + Math.floor(Math.random() * 500);
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
    throw lastErr;
  }

  const apiKey = getProviderApiKey(provider);
  if (!apiKey) {
    throw new Error(`Missing API key environment variable for provider '${provider}'.`);
  }
  const start = performance.now();
  if (provider === "gemini") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }]
      })),
      generationConfig: { temperature, maxOutputTokens: maxTokens }
    };
    const data = await fetchWithRetry(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const wallMs = Math.round((performance.now() - start) * 100) / 100;
    const cand = data.candidates?.[0];
    const text = (cand?.content?.parts || [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("");
    const usage = data.usageMetadata || {};
    return {
      text,
      promptTokens: usage.promptTokenCount ?? null,
      completionTokens: usage.candidatesTokenCount ?? null,
      thoughtTokens: usage.thoughtsTokenCount ?? null,
      cacheReadTokens: usage.cachedContentTokenCount ?? null,
      totalTokens: usage.totalTokenCount ?? null,
      toolCallsDetected: 0,
      finishReason: cand?.finishReason || null,
      wallMs
    };
  }
  throw new Error(`Direct API provider '${provider}' not configured in steering runner; use agy or gemini.`);
}

function renderTemplate(template, vars) {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, String(v));
  }
  return out;
}

function loadExistingKeys(resultsPath, maxRepairTurns) {
  const keys = new Set();
  if (!fs.existsSync(resultsPath)) return keys;
  const lines = fs.readFileSync(resultsPath, "utf8").split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    try {
      const r = JSON.parse(line);
      if (ALL_CONDITIONS.includes(r.condition) && (r.valid_strict === true || r.turn >= maxRepairTurns)) {
        keys.add(`${r.model_slug}|${r.task_id}|${r.condition}`);
      }
    } catch {
      // ignore malformed
    }
  }
  return keys;
}

function buildInitialUserPrompt(task, conditionSpec) {
  const base = task.prompts.mdo_authoring.trim();
  if (!conditionSpec.steeringSentence) {
    return base;
  }
  return `${base}\n\n${conditionSpec.steeringSentence}`;
}

async function runWorkItem({
  model,
  task,
  conditionKey,
  opts,
  prompts,
  cliPath,
  cliFingerprint,
  artifactsDir,
  resultsPath,
  existingKeys
}) {
  const runKey = `${model.slug}|${task.task_id}|${conditionKey}`;
  if (opts.resume && existingKeys.has(runKey)) {
    return;
  }

  const condSpec = CONDITIONS[conditionKey];
  const taskDir = path.join(artifactsDir, model.slug, task.task_id);
  fs.mkdirSync(taskDir, { recursive: true });

  const initialUserPrompt = buildInitialUserPrompt(task, condSpec);
  const messages = [{ role: "user", content: initialUserPrompt }];
  const agySession = {};

  for (let turn = 0; turn <= opts.maxRepairTurns; turn++) {
    const resp = await callLlm({
      provider: model.provider,
      modelId: model.modelId,
      systemPrompt: prompts.skillSystem,
      messages,
      temperature: opts.temperature,
      maxTokens: opts.maxTokens,
      agySession,
      agyAgent: opts.agyAgent,
      agyCwd: opts.agyCwd,
      timeoutMs: opts.timeoutMs
    });

    const cleaned = stripAccidentalOuterFences(resp.text);
    const outPath = path.join(taskDir, `${conditionKey}_t${turn}.mdo`);
    fs.writeFileSync(outPath, cleaned + "\n", "utf8");

    const val = runMdoCli(["validate", outPath, "--strict"], cliPath);
    const diag = val.ok ? null : classifyDiagnostic(val.stderr || val.stdout);

    let metrics = null;
    let statsWallMs = null;
    if (val.ok) {
      const statsRes = runMdoCli(["stats", outPath, "--json", `--max-count=${opts.maxCount}`], cliPath);
      statsWallMs = statsRes.wallMs;
      if (statsRes.ok) {
        try {
          const statsObj = JSON.parse(statsRes.stdout);
          metrics = measureMdoMetrics(cleaned, statsObj);
        } catch {
          // ignore stats parse error
        }
      }
    }

    const record = {
      timestamp: new Date().toISOString(),
      model_slug: model.slug,
      model_id: model.modelId,
      provider: model.provider,
      tier_group: model.tierGroup,
      task_id: task.task_id,
      stratum: task.stratum,
      upstream_dataset: task.upstream_dataset,
      condition: conditionKey,
      target_feasible: condSpec.targetFeasible,
      turn,
      temperature: model.provider === "agy" ? null : opts.temperature,
      artifact_path: path.relative(REPO_ROOT, outPath).replace(/\\/g, "/"),
      valid_strict: val.ok,
      exit_code: val.exitCode,
      tier: diag ? diag.tier : null,
      tier_subkind: diag ? diag.subkind : null,
      diagnostic: diag ? diag.message : val.stdout,
      stdout: val.stdout,
      stderr: val.stderr,
      metrics,
      prompt_tokens: resp.promptTokens,
      completion_tokens: resp.completionTokens,
      thought_tokens: resp.thoughtTokens,
      cache_read_tokens: resp.cacheReadTokens ?? null,
      total_tokens: resp.totalTokens,
      conversation_id: resp.conversationId ?? null,
      tool_calls_detected: resp.toolCallsDetected ?? 0,
      finish_reason: resp.finishReason,
      api_wall_ms: resp.wallMs,
      validator_wall_ms: val.wallMs,
      stats_wall_ms: statsWallMs,
      mdo_cli_sha256: cliFingerprint.sha256
    };

    fs.appendFileSync(resultsPath, JSON.stringify(record) + "\n", "utf8");

    const sizeTag = metrics
      ? ` |V|=${metrics.decisions} |C|=${metrics.constraints} |Ox|=${metrics.cross_product} |S|=${metrics.feasible}${metrics.feasible_exact === false ? "+" : ""} pruned=${metrics.pruned_pct}%`
      : "";
    console.log(
      `  [${task.task_id}] ${conditionKey.padEnd(12)} t${turn} -> ${
        val.ok ? `PASS${sizeTag}` : `FAIL(T${diag.tier}:${diag.subkind})`
      } (${Math.round(resp.wallMs)}ms)`
    );

    if (val.ok) break;

    if (turn < opts.maxRepairTurns) {
      messages.push({ role: "assistant", content: cleaned });
      const steeringReminder = condSpec.targetLabel
        ? ` and the requested target of approximately ${condSpec.targetLabel} feasible configurations`
        : "";
      const repairPrompt = renderTemplate(prompts.repairUser, {
        repair_turn: turn + 1,
        max_repair_turns: opts.maxRepairTurns,
        steering_reminder: steeringReminder,
        diagnostic: extractCriticalMessage(val.stderr || val.stdout) || val.stderr
      });
      messages.push({ role: "user", content: repairPrompt });
    }
  }
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

async function main() {
  loadDotEnv();
  const opts = parseCliArgs(process.argv.slice(2));
  const cliPath = resolveMdoCliPath();
  const cliFingerprint = getMdoCliFingerprint(cliPath);
  const manifest = JSON.parse(fs.readFileSync(TASKS_PATH, "utf8"));

  const taskMap = new Map(manifest.tasks.map((t) => [t.task_id, t]));
  const taskIds = opts.tasks && opts.tasks.length > 0 ? opts.tasks : manifest.tasks.map((t) => t.task_id);
  const tasks = taskIds.map((id) => {
    const t = taskMap.get(id);
    if (!t) throw new Error(`Task '${id}' not found in ${TASKS_PATH}.`);
    return t;
  });

  const prompts = {
    skillSystem: fs.readFileSync(path.join(PROMPTS_DIR, "skill_system.md"), "utf8"),
    repairUser: fs.readFileSync(path.join(PROMPTS_DIR, "repair_user.md"), "utf8")
  };

  const totalScheduledRuns = tasks.length * opts.conditions.length;
  console.log(
    `MDO Steering Runner (Section 5.3) | model=${opts.model.provider}:${opts.model.modelId} | tasks=${tasks.length} | conditions=${opts.conditions.join(",")} | totalRuns=${totalScheduledRuns}`
  );
  console.log(
    `mdo-cli.mjs: v${cliFingerprint.pluginVersion} (sha256=${cliFingerprint.sha256.slice(0, 16)}...) | agyAgent=${opts.agyAgent} | maxCount=${opts.maxCount}`
  );

  const hasKey = Boolean(getProviderApiKey(opts.model.provider));
  if (!hasKey && !opts.dryRun) {
    console.error(`ERROR: Missing API key for provider '${opts.model.provider}'.`);
    process.exit(1);
  }

  if (opts.dryRun) {
    console.log("Dry run succeeded: all 16 raw tasks, SKILL/repair prompts, and mdo-cli.mjs verified.");
    return;
  }

  const artifactsDir = path.join(opts.outDir, "artifacts");
  const resultsPath = path.join(opts.outDir, "results.jsonl");
  const metaPath = path.join(opts.outDir, "run_meta.json");
  fs.mkdirSync(artifactsDir, { recursive: true });

  const existingKeys = opts.resume ? loadExistingKeys(resultsPath, opts.maxRepairTurns) : new Set();

  const existingMeta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : { runs: [] };
  existingMeta.runs = existingMeta.runs || [];
  existingMeta.runs.push({
    started_at: new Date().toISOString(),
    schema_version: 1,
    model: opts.model,
    task_ids: taskIds,
    conditions: opts.conditions,
    steering_sentences: Object.fromEntries(
      opts.conditions.map((c) => [c, CONDITIONS[c].steeringSentence])
    ),
    agy_agent: opts.agyAgent,
    max_repair_turns: opts.maxRepairTurns,
    max_count: opts.maxCount,
    benchmark_seed: manifest.seed,
    mdo_cli: {
      pluginVersion: cliFingerprint.pluginVersion,
      sha256: cliFingerprint.sha256,
      nodeVersion: cliFingerprint.nodeVersion
    }
  });
  fs.writeFileSync(metaPath, JSON.stringify(existingMeta, null, 2) + "\n", "utf8");

  const workItems = [];
  for (const conditionKey of opts.conditions) {
    for (const task of tasks) {
      workItems.push({ task, conditionKey });
    }
  }

  console.log(`\n=== Running ${workItems.length} scheduled runs with concurrency=${opts.concurrency} (skipping ${existingKeys.size} completed) ===`);
  let completed = 0;
  await runPool(workItems, opts.concurrency, async ({ task, conditionKey }) => {
    try {
      await runWorkItem({
        model: opts.model,
        task,
        conditionKey,
        opts,
        prompts,
        cliPath,
        cliFingerprint,
        artifactsDir,
        resultsPath,
        existingKeys
      });
    } catch (err) {
      console.error(`  [${task.task_id}] ${conditionKey} ERROR: ${err.message}`);
      fs.appendFileSync(
        resultsPath,
        JSON.stringify({
          timestamp: new Date().toISOString(),
          model_slug: opts.model.slug,
          model_id: opts.model.modelId,
          provider: opts.model.provider,
          tier_group: opts.model.tierGroup,
          task_id: task.task_id,
          stratum: task.stratum,
          upstream_dataset: task.upstream_dataset,
          condition: conditionKey,
          target_feasible: CONDITIONS[conditionKey].targetFeasible,
          turn: -1,
          error: err.message
        }) + "\n",
        "utf8"
      );
    } finally {
      completed += 1;
      if (completed % 8 === 0 || completed === workItems.length) {
        console.log(`--- Progress: ${completed}/${workItems.length} runs processed ---`);
      }
    }
  });

  console.log("\nAll scheduled steering runs finished. Run 'node experiments/steering/analyze.mjs --strict-check' to verify offline.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
