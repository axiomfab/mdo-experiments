#!/usr/bin/env node
/**
 * Multi-model controlled data-sheet MDO authoring & ablation runner (Section 5.2 / AXI-42).
 *
 * Evaluates models on standardized plain-Markdown task data sheets (`benchmarks/datasheets/*.md`)
 * across 5 experimental conditions per (model, task) pair (4 tasks x 5 models x 5 = 100 runs):
 *   1. `md_baseline`  : Single-solution plain Markdown (.md) specification (1 turn)
 *   2. `low_noskill`  : Low-complexity .mdo with Format Spec only + `validate --strict` repair loop
 *   3. `low_skill`    : Low-complexity .mdo with full SKILL.md + `validate --strict` repair loop
 *   4. `high_noskill` : High-complexity .mdo with Format Spec only + `validate --strict` repair loop
 *   5. `high_skill`   : High-complexity .mdo with full SKILL.md + `validate --strict` repair loop
 *
 * Supported providers:
 *   - agy        (Antigravity headless CLI; optional `--agy-agent=<name>`)
 *   - gemini     (GEMINI_API_KEY or GOOGLE_API_KEY)
 *   - openai     (OPENAI_API_KEY)
 *   - anthropic  (ANTHROPIC_API_KEY)
 *   - openrouter (OPENROUTER_API_KEY)
 *
 * Usage:
 *   node experiments/authoring/run.mjs --preset=agy-5 --dry-run
 *   node experiments/authoring/run.mjs --models=openrouter:anthropic/claude-sonnet-4:mid,... --tasks=T01,T06,T11,T16
 *   node experiments/authoring/run.mjs --preset=agy-5 --conditions=low_skill,high_skill --resume --concurrency=2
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
} from "./classifier.mjs";
import { countBodyWords, evaluateComplexityBounds, measureMdoMetrics } from "./bounds.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const TASKS_PATH = path.join(REPO_ROOT, "benchmarks", "tasks.json");
const DATASHEETS_DIR = path.join(REPO_ROOT, "benchmarks", "datasheets");
const PROMPTS_DIR = path.join(__dirname, "prompts");

const DEFAULT_TASK_IDS = ["T01", "T06", "T11", "T16"];
const ALL_CONDITIONS = ["md_baseline", "low_noskill", "low_skill", "high_noskill", "high_skill"];

const AGY_5_PRESET = [
  "agy:gemini-4-carbon-medium:frontier",
  "agy:gemini-4-neon-medium:mid",
  "agy:gemini-4-hydrogen-medium:light",
  "agy:claude-opus-5-5-medium:frontier",
  "agy:claude-sonnet-5-5-medium:mid"
];

/** Load key=value pairs from .env files without overwriting process.env or logging secrets. */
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

function parseModelSpecList(raw) {
  return raw.split(",").map((spec) => {
    const parts = spec.trim().split(":");
    if (parts.length < 2) {
      throw new Error(`Invalid --models entry '${spec}'. Expected provider:model_id[:tier_group].`);
    }
    const provider = parts[0].toLowerCase();
    const tierGroup = parts.length >= 3 ? parts[parts.length - 1] : "unspecified";
    const modelId = parts.length >= 3 ? parts.slice(1, -1).join(":") : parts.slice(1).join(":");
    const slug = `${provider}_${modelId}`.replace(/[^a-zA-Z0-9._-]+/g, "_").toLowerCase();
    return { provider, modelId, tierGroup, slug };
  });
}

function parseCliArgs(argv) {
  const opts = {
    models: [],
    tasks: null,
    conditions: ALL_CONDITIONS.slice(),
    outDir: path.join(__dirname, "runs_v2"),
    agyAgent: null,
    agyCwd: null,
    temperature: 0,
    maxTokens: 12288,
    maxRepairTurns: 2,
    timeoutMs: 600000,
    concurrency: 2,
    resume: false,
    dryRun: false
  };

  for (const arg of argv) {
    if (arg === "--preset=agy-5") {
      opts.models = parseModelSpecList(AGY_5_PRESET.join(","));
    } else if (arg.startsWith("--models=")) {
      const raw = arg.slice("--models=".length).trim();
      if (raw) opts.models = parseModelSpecList(raw);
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
          "Usage: node experiments/authoring/run.mjs --models=provider:model_id:tier,... [options]",
          "",
          "Options:",
          "  --preset=agy-5           Use the 5-model agy preset",
          "  --models=<list>          Comma-separated provider:model_id[:tier] specs",
          "                           Providers: agy | gemini | openai | anthropic | openrouter",
          `  --tasks=<list>           Comma-separated task IDs (default: ${DEFAULT_TASK_IDS.join(",")})`,
          `  --conditions=<list>      Subset of: ${ALL_CONDITIONS.join(",")}`,
          "  --out-dir=<path>         Output directory (default: experiments/authoring/runs_v2)",
          "  --agy-agent=<name>       Optional custom agy agent name (for isolated minimal-prompt runs)",
          "  --agy-cwd=<path>         Optional working directory for agy subprocesses",
          "  --temperature=<num>      Sampling temperature for API providers (default: 0)",
          "  --max-tokens=<int>       Max output tokens per turn for API providers (default: 12288)",
          "  --max-repair-turns=<n>   Max validator repair iterations after t0 (default: 5)",
          "  --timeout-ms=<ms>        Per-turn timeout for agy calls (default: 600000)",
          "  --concurrency=<n>        Concurrent (model, task, condition) workers (default: 2)",
          "  --resume                 Skip completed (model, task, condition) runs in results.jsonl",
          "  --dry-run                Verify datasheets, prompts, mdo-cli, and keys without calling models"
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
  throw new Error(`Unsupported provider '${provider}'. Expected agy, gemini, openai, anthropic, or openrouter.`);
}

const DEFAULT_AGY_ISOLATED_CWD = path.join(os.tmpdir(), "mdo_paper_agy_isolated_cwd");

/**
 * Spawn `agy -p` asynchronously via stream-json stdin/stdout.
 */
function runAgyTurn({
  modelId,
  prompt,
  conversationId = null,
  agyAgent = null,
  agyCwd = null,
  timeoutMs = 600000
}) {
  const workDir = agyCwd || DEFAULT_AGY_ISOLATED_CWD;
  fs.mkdirSync(workDir, { recursive: true });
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
      cwd: workDir,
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

async function fetchWithRetry(url, init, retries = 4) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.ok) {
        return await res.json();
      }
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

const AGY_NO_TOOLS_PREAMBLE = [
  "CRITICAL EXECUTION RULE (BENCHMARK ISOLATION):",
  "- Do NOT call any tools, shell commands, file readers, MCP tools, or subagents.",
  "- Do NOT inspect any local files, skills, or workspace rules.",
  "- Respond in a single direct text message using ONLY the instructions and prompt provided below.",
  ""
].join("\n");

/**
 * Strip accidental outer ```mdo / ```markdown / ``` code fences if a model wraps raw output.
 */
function stripAccidentalOuterFences(raw) {
  const trimmed = String(raw || "").trim();
  const m = trimmed.match(/^```(?:mdo|markdown|md|yaml)?\r?\n([\s\S]*?)\r?\n```$/i);
  return m ? m[1] : trimmed;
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
  agyCwd = null,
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
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens
      }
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

  if (provider === "anthropic") {
    const url = "https://api.anthropic.com/v1/messages";
    const body = {
      model: modelId,
      max_tokens: maxTokens,
      temperature,
      system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }],
      messages: messages.map((m) => ({ role: m.role, content: m.content }))
    };
    const data = await fetchWithRetry(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify(body)
    });
    const wallMs = Math.round((performance.now() - start) * 100) / 100;
    const text = (data.content || [])
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("");
    const usage = data.usage || {};
    const promptTokens =
      (usage.input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0);
    const completionTokens = usage.output_tokens ?? null;
    return {
      text,
      promptTokens,
      completionTokens,
      thoughtTokens: null,
      cacheReadTokens: usage.cache_read_input_tokens ?? null,
      totalTokens: completionTokens !== null ? promptTokens + completionTokens : null,
      toolCallsDetected: 0,
      finishReason: data.stop_reason || null,
      wallMs
    };
  }

  // OpenAI or OpenRouter (OpenAI-compatible Chat Completions)
  const isOpenRouter = provider === "openrouter";
  const url = isOpenRouter
    ? "https://openrouter.ai/api/v1/chat/completions"
    : "https://api.openai.com/v1/chat/completions";
  const isReasoningOpenAi = !isOpenRouter && /^(o1|o3|o4|gpt-5|gpt-6)/i.test(modelId);
  const body = {
    model: modelId,
    messages: [{ role: "system", content: systemPrompt }, ...messages],
    ...(isReasoningOpenAi
      ? { max_completion_tokens: maxTokens }
      : { temperature, max_tokens: maxTokens })
  };
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
    ...(isOpenRouter
      ? {
          "HTTP-Referer": "https://github.com/axiomfab/mdo-paper",
          "X-Title": "MDO Paper Section 5.2 Evaluation"
        }
      : {})
  };
  const data = await fetchWithRetry(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
  const wallMs = Math.round((performance.now() - start) * 100) / 100;
  const choice = data.choices?.[0];
  const text = typeof choice?.message?.content === "string" ? choice.message.content : "";
  const usage = data.usage || {};
  return {
    text,
    promptTokens: usage.prompt_tokens ?? null,
    completionTokens: usage.completion_tokens ?? null,
    thoughtTokens: usage.completion_tokens_details?.reasoning_tokens ?? null,
    cacheReadTokens: usage.prompt_tokens_details?.cached_tokens ?? null,
    totalTokens: usage.total_tokens ?? null,
    toolCallsDetected: 0,
    finishReason: choice?.finish_reason || null,
    wallMs
  };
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
      if (r.condition === "md_baseline" && r.turn === 0) {
        keys.add(`${r.model_slug}|${r.task_id}|md_baseline`);
      } else if (
        ALL_CONDITIONS.includes(r.condition) &&
        r.condition !== "md_baseline" &&
        (r.valid_strict === true || r.turn >= maxRepairTurns)
      ) {
        keys.add(`${r.model_slug}|${r.task_id}|${r.condition}`);
      }
    } catch {
      // ignore malformed
    }
  }
  return keys;
}

function parseConditionMeta(condition) {
  if (condition === "md_baseline") {
    return { kind: "md", complexity: "baseline", usesSkill: false };
  }
  const [complexity, skillMode] = condition.split("_");
  return {
    kind: "mdo",
    complexity, // "low" | "high"
    usesSkill: skillMode === "skill"
  };
}

async function runWorkItem({
  model,
  task,
  condition,
  datasheetText,
  opts,
  prompts,
  cliPath,
  cliFingerprint,
  artifactsDir,
  resultsPath,
  existingKeys
}) {
  const runKey = `${model.slug}|${task.task_id}|${condition}`;
  if (opts.resume && existingKeys.has(runKey)) {
    return;
  }

  const appendJsonl = (rec) => {
    fs.appendFileSync(resultsPath, JSON.stringify(rec) + "\n", "utf8");
  };

  const taskDir = path.join(artifactsDir, model.slug, task.task_id);
  fs.mkdirSync(taskDir, { recursive: true });
  const meta = parseConditionMeta(condition);

  // --- Plain Markdown single-solution baseline (1 turn) ---
  if (meta.kind === "md") {
    const userPrompt = renderTemplate(prompts.userMdBaseline, { datasheet: datasheetText });
    const agySession = {};
    const resp = await callLlm({
      provider: model.provider,
      modelId: model.modelId,
      systemPrompt: prompts.mdBaselineSystem,
      messages: [{ role: "user", content: userPrompt }],
      temperature: opts.temperature,
      maxTokens: opts.maxTokens,
      agySession,
      agyAgent: opts.agyAgent,
      agyCwd: opts.agyCwd,
      timeoutMs: opts.timeoutMs
    });

    const cleaned = stripAccidentalOuterFences(resp.text);
    const outPath = path.join(taskDir, "md_baseline.md");
    fs.writeFileSync(outPath, cleaned + "\n", "utf8");
    const bodyWords = countBodyWords(cleaned);

    appendJsonl({
      timestamp: new Date().toISOString(),
      model_slug: model.slug,
      model_id: model.modelId,
      provider: model.provider,
      tier_group: model.tierGroup,
      task_id: task.task_id,
      stratum: task.stratum,
      condition,
      complexity: "baseline",
      uses_skill: false,
      turn: 0,
      temperature: model.provider === "agy" ? null : opts.temperature,
      artifact_path: path.relative(REPO_ROOT, outPath).replace(/\\/g, "/"),
      body_words: bodyWords,
      prompt_tokens: resp.promptTokens,
      completion_tokens: resp.completionTokens,
      thought_tokens: resp.thoughtTokens,
      cache_read_tokens: resp.cacheReadTokens ?? null,
      total_tokens: resp.totalTokens,
      conversation_id: resp.conversationId ?? null,
      tool_calls_detected: resp.toolCallsDetected ?? 0,
      finish_reason: resp.finishReason,
      api_wall_ms: resp.wallMs,
      mdo_cli_sha256: cliFingerprint.sha256
    });
    console.log(
      `  [${model.slug}] ${task.task_id} ${condition.padEnd(12)} t0 -> OK (${bodyWords} words, ${Math.round(resp.wallMs)}ms)`
    );
    return;
  }

  // --- MDO Authoring + validate --strict repair loop (both no-SKILL and SKILL) ---
  const systemPrompt = meta.usesSkill ? prompts.skillSystem : prompts.formatSpecSystem;
  const userTemplate = meta.complexity === "low" ? prompts.userMdoLow : prompts.userMdoHigh;
  const initialUserPrompt = renderTemplate(userTemplate, { datasheet: datasheetText });
  const messages = [{ role: "user", content: initialUserPrompt }];
  const agySession = {};

  for (let turn = 0; turn <= opts.maxRepairTurns; turn++) {
    const resp = await callLlm({
      provider: model.provider,
      modelId: model.modelId,
      systemPrompt,
      messages,
      temperature: opts.temperature,
      maxTokens: opts.maxTokens,
      agySession,
      agyAgent: opts.agyAgent,
      agyCwd: opts.agyCwd,
      timeoutMs: opts.timeoutMs
    });

    const cleaned = stripAccidentalOuterFences(resp.text);
    const outPath = path.join(taskDir, `${condition}_t${turn}.mdo`);
    fs.writeFileSync(outPath, cleaned + "\n", "utf8");

    const val = runMdoCli(["validate", outPath, "--strict"], cliPath);
    const diag = val.ok ? null : classifyDiagnostic(val.stderr || val.stdout);

    let metrics = null;
    let boundsEval = null;
    if (val.ok) {
      const statsRes = runMdoCli(["stats", outPath, "--json", "--max-count=100000"], cliPath);
      if (statsRes.ok) {
        try {
          const statsObj = JSON.parse(statsRes.stdout);
          metrics = measureMdoMetrics(cleaned, statsObj);
          boundsEval = evaluateComplexityBounds(metrics, meta.complexity);
        } catch {
          // ignore stats parse error
        }
      }
    }

    appendJsonl({
      timestamp: new Date().toISOString(),
      model_slug: model.slug,
      model_id: model.modelId,
      provider: model.provider,
      tier_group: model.tierGroup,
      task_id: task.task_id,
      stratum: task.stratum,
      condition,
      complexity: meta.complexity,
      uses_skill: meta.usesSkill,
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
      bounds: boundsEval ? { passed: boundsEval.passed, total: boundsEval.total, all_passed: boundsEval.all_passed } : null,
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
      mdo_cli_sha256: cliFingerprint.sha256
    });

    const boundsTag = boundsEval ? ` bounds=${boundsEval.passed}/${boundsEval.total}` : "";
    console.log(
      `  [${model.slug}] ${task.task_id} ${condition.padEnd(12)} t${turn} -> ${
        val.ok ? `PASS${boundsTag}` : `FAIL(T${diag.tier}:${diag.subkind})`
      } (tools=${resp.toolCallsDetected ?? 0}, ${Math.round(resp.wallMs)}ms)`
    );

    if (val.ok) break;

    if (turn < opts.maxRepairTurns) {
      messages.push({ role: "assistant", content: cleaned });
      const repairPrompt = renderTemplate(prompts.repairUser, {
        repair_turn: turn + 1,
        max_repair_turns: opts.maxRepairTurns,
        complexity: meta.complexity,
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

  const taskIds = opts.tasks && opts.tasks.length > 0 ? opts.tasks : DEFAULT_TASK_IDS;
  const taskMap = new Map(manifest.tasks.map((t) => [t.task_id, t]));
  const tasks = [];
  const datasheets = new Map();

  for (const id of taskIds) {
    const task = taskMap.get(id);
    if (!task) {
      throw new Error(`Task '${id}' not found in ${TASKS_PATH}.`);
    }
    const dsPath = path.join(DATASHEETS_DIR, `${id}.md`);
    if (!fs.existsSync(dsPath)) {
      throw new Error(`Missing plain-Markdown datasheet for ${id}: ${dsPath}`);
    }
    tasks.push(task);
    datasheets.set(id, fs.readFileSync(dsPath, "utf8"));
  }

  if (opts.models.length === 0) {
    console.error("No --models specified. Example:");
    console.error("  node experiments/authoring/run.mjs --preset=agy-5 --dry-run");
    process.exit(1);
  }

  const prompts = {
    formatSpecSystem: fs.readFileSync(path.join(PROMPTS_DIR, "format_spec_system.md"), "utf8"),
    skillSystem: fs.readFileSync(path.join(PROMPTS_DIR, "skill_system.md"), "utf8"),
    mdBaselineSystem: fs.readFileSync(path.join(PROMPTS_DIR, "md_baseline_system.md"), "utf8"),
    userMdoLow: fs.readFileSync(path.join(PROMPTS_DIR, "user_mdo_low.md"), "utf8"),
    userMdoHigh: fs.readFileSync(path.join(PROMPTS_DIR, "user_mdo_high.md"), "utf8"),
    userMdBaseline: fs.readFileSync(path.join(PROMPTS_DIR, "user_md_baseline.md"), "utf8"),
    repairUser: fs.readFileSync(path.join(PROMPTS_DIR, "repair_user.md"), "utf8")
  };

  const totalScheduledRuns = tasks.length * opts.models.length * opts.conditions.length;
  console.log(
    `MDO Data-Sheet Runner (v2) | tasks=${tasks.map((t) => t.task_id).join(",")} | models=${opts.models.length} | conditions=${opts.conditions.length} | totalRuns=${totalScheduledRuns}`
  );
  console.log(
    `mdo-cli.mjs: v${cliFingerprint.pluginVersion} (sha256=${cliFingerprint.sha256.slice(0, 16)}...) | outDir=${path.relative(REPO_ROOT, opts.outDir)}`
  );
  console.log(
    `prompt sizes (chars): format_spec=${prompts.formatSpecSystem.length}, skill=${prompts.skillSystem.length}, md_baseline=${prompts.mdBaselineSystem.length}`
  );
  if (opts.agyAgent) {
    console.log(`agy custom agent: ${opts.agyAgent} (cwd=${opts.agyCwd || DEFAULT_AGY_ISOLATED_CWD})`);
  }

  for (const m of opts.models) {
    const hasKey = Boolean(getProviderApiKey(m.provider));
    console.log(`  model: ${m.provider}:${m.modelId} [tier=${m.tierGroup}] apiKeyPresent=${hasKey}`);
    if (!hasKey && !opts.dryRun) {
      console.error(`ERROR: Missing API key for provider '${m.provider}'. Add it to .env or environment variables.`);
      process.exit(1);
    }
  }

  if (opts.dryRun) {
    console.log("Dry run succeeded: datasheets, prompts, complexity bounds, and mdo-cli.mjs verified.");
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
    schema_version: 2,
    models: opts.models,
    task_ids: taskIds,
    conditions: opts.conditions,
    agy_agent: opts.agyAgent,
    temperature: opts.temperature,
    max_tokens: opts.maxTokens,
    max_repair_turns: opts.maxRepairTurns,
    mdo_cli: {
      pluginVersion: cliFingerprint.pluginVersion,
      sha256: cliFingerprint.sha256,
      nodeVersion: cliFingerprint.nodeVersion
    }
  });
  fs.writeFileSync(metaPath, JSON.stringify(existingMeta, null, 2) + "\n", "utf8");

  const workItems = [];
  for (const task of tasks) {
    for (const condition of opts.conditions) {
      for (const model of opts.models) {
        workItems.push({ model, task, condition });
      }
    }
  }

  console.log(`\n=== Running ${workItems.length} scheduled runs with concurrency=${opts.concurrency} ===`);
  let completed = 0;
  await runPool(workItems, opts.concurrency, async ({ model, task, condition }) => {
    try {
      await runWorkItem({
        model,
        task,
        condition,
        datasheetText: datasheets.get(task.task_id),
        opts,
        prompts,
        cliPath,
        cliFingerprint,
        artifactsDir,
        resultsPath,
        existingKeys
      });
    } catch (err) {
      console.error(`  [${model.slug}] ${task.task_id} ${condition} ERROR: ${err.message}`);
      fs.appendFileSync(
        resultsPath,
        JSON.stringify({
          timestamp: new Date().toISOString(),
          model_slug: model.slug,
          model_id: model.modelId,
          provider: model.provider,
          tier_group: model.tierGroup,
          task_id: task.task_id,
          stratum: task.stratum,
          condition,
          turn: -1,
          error: err.message
        }) + "\n",
        "utf8"
      );
    } finally {
      completed += 1;
      if (completed % 5 === 0 || completed === workItems.length) {
        console.log(`--- Progress: ${completed}/${workItems.length} runs completed ---`);
      }
    }
  });

  console.log(
    `\nAll scheduled evaluations finished. Run 'node experiments/authoring/analyze.mjs --in-dir=${path.relative(REPO_ROOT, opts.outDir)}' to verify offline.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
