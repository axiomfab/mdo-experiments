#!/usr/bin/env node
/**
 * Deterministic 4 x 4 = 16 benchmark task selector for MDO Paper (Section 5).
 *
 * Strata:
 *   1. PURE (Public Requirements Dataset, Ferrari et al. 2017; Zenodo 1414117)
 *      -> 4 software/system requirements & architecture tasks
 *   2. ClaferMoo (Murashkin et al. 2013; gsdlab/ClaferMooVisualizer)
 *      -> 4 attributed hardware BOM & system-sizing tasks
 *   3. Natural Plan (Zheng et al. 2024) + TravelPlanner (Xie et al. 2024)
 *      -> 4 multi-stage sequencing & budget-constrained planning tasks (2 + 2)
 *   4. WildBench (Lin et al. 2025; allenai/WildBench v2 test split)
 *      -> 4 real-world user architecture/planning prompts
 *
 * Usage:
 *   node benchmarks/select_tasks.mjs           # Verify/re-emit deterministically from existing tasks.json or fetch
 *   node benchmarks/select_tasks.mjs --fetch   # Re-fetch live upstream pools from GitHub/HuggingFace and write tasks.json
 *   node benchmarks/select_tasks.mjs --check   # Verify benchmarks/tasks.json matches deterministic selection invariants
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.join(__dirname, "tasks.json");

export const BENCHMARK_SEED = 20260401;

/** Mulberry32 deterministic 32-bit PRNG */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic Fisher-Yates sample of k items from a pre-sorted array */
function deterministicSample(sortedItems, k, seed) {
  if (sortedItems.length < k) {
    throw new Error(`Pool size ${sortedItems.length} is smaller than requested sample size ${k}.`);
  }
  const rng = mulberry32(seed);
  const arr = sortedItems.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, k);
}

/** Uniform prompt wrappers shared across Sections 5.2, 5.3, and 5.4 */
const PROMPT_WRAPPERS = {
  mdo_authoring: [
    "You are authoring a technical specification as an MDO (`.mdo`) document.",
    "Task: {{title}} (Domain: {{domain_label}})",
    "",
    "Specification Brief:",
    "{{brief}}",
    "",
    "Requirements:",
    "- Capture the genuinely open architectural, sizing, sequencing, or policy forks as typed MDO decisions (`select`, `boolean`, `integer`/`number`, and/or `permutation` as appropriate).",
    "- Attach quantitative `attributes` where trade-offs involve budgets, capacities, latency, mass, power, or duration, and include derived `<Value>` summaries.",
    "- Encode cross-cutting compatibility rules, precedences, and quantitative budgets as formal Boolean and pseudo-Boolean constraints.",
    "- Use `<When>` blocks for branch-specific prose that depends on open decisions.",
    "- Return ONLY the raw `.mdo` document starting with `---` on line 1 (no surrounding Markdown code fences)."
  ].join("\n"),
  md_baseline: [
    "You are authoring a concrete technical specification as a plain Markdown (`.md`) document.",
    "Task: {{title}} (Domain: {{domain_label}})",
    "",
    "Specification Brief:",
    "{{brief}}",
    "",
    "Requirements:",
    "- Produce a complete, self-contained specification committing to one coherent, constraint-consistent configuration that satisfies all stated budgets, compatibilities, and ordering rules.",
    "- Include a concise summary of key numeric budgets/metrics and a brief rationale for the chosen design.",
    "- Return ONLY the raw Markdown document (no surrounding code fences)."
  ].join("\n")
};

/**
 * Stratum 1: PURE (Public Requirements Dataset, Ferrari et al. 2017; Zenodo 10.5281/zenodo.1414117)
 * Canonical XML-annotated SRS catalog from the 19-document PURE XML subset.
 */
const PURE_CANDIDATE_POOL = [
  {
    upstream_id: "pure:2001-esa",
    upstream_doc: "2001 - esa.xml",
    title: "Spacecraft Telemetry and Command Ground-Station Interface",
    brief:
      "Design the software architecture for an ESA ground-station telemetry and telecommand processing subsystem based on the PURE `2001 - esa` SRS. Key open forks include telemetry ingestion protocol (CCSDS packet stream vs. raw frame relay), persistent archive backend (relational store vs. time-series archive vs. flat-file tape staging), redundant failover mode, operator command-verification strictness, telemetry buffer retention window (hours), and pre-pass startup sequence (link sync, frame decrypt, archive mount, operator handoff). Enforce hard constraints on maximum end-to-end telemetry latency, archive storage budget, and mandatory command verification when autonomous uplinking is enabled."
  },
  {
    upstream_id: "pure:2005-themas",
    upstream_doc: "2005 - themas.xml",
    title: "Building Thermal and Energy Management System (THEMAS)",
    brief:
      "Specify the control and monitoring architecture for a multi-zone building thermal and energy management system based on the PURE `2005 - themas` SRS. Open design forks include sensor bus topology (BACnet/IP vs. Modbus RTU vs. wireless Zigbee mesh), zone control strategy (PID feedback vs. model-predictive scheduling vs. rule-based hysteresis), local override switches, number of monitored thermal zones (4 to 32), polling interval (seconds), and peak-load shedding priority order. Enforce constraints linking wireless meshes to battery-budget ceilings, total monthly controller cost, and safety interlocks requiring local override capability when predictive control is active."
  },
  {
    upstream_id: "pure:2007-eirene-fun-7",
    upstream_doc: "2007 - eirene fun 7.xml",
    title: "Railway Digital Radio Communications Subsystem (EIRENE)",
    brief:
      "Design the functional architecture for a railway voice and signaling radio communications subsystem based on the PURE `2007 - eirene fun 7` (GSM-R) SRS. Open forks include bearer redundancy mode (single-carrier vs. dual-SIM active-standby vs. dual-active), emergency railway call preemption support, cab-radio authentication tier, maximum concurrent group-call channels (2 to 16), and emergency-call setup sequence (priority preempt, dispatcher alert, voice bridge, audit log). Enforce hard constraints on call-setup latency ceiling, channel power/bandwidth budget, and mandatory preemption when high-speed line operation is enabled."
  },
  {
    upstream_id: "pure:2008-cctns",
    upstream_doc: "2008 - cctns.xml",
    title: "Distributed Law-Enforcement Case Tracking Network (CCTNS)",
    brief:
      "Architect a multi-tier crime and case tracking information system across regional stations and a central data center based on the PURE `2008 - cctns` SRS. Open forks include synchronization topology (hub-and-spoke batch sync vs. event-driven replication vs. federated query), offline-first local cache support, biometric record indexing, regional replication shard count (2 to 12), and evidence-intake workflow sequence (intake capture, checksum hash, supervisor sign-off, central sync). Enforce constraints on annual infrastructure budget, maximum replication lag, and mandatory encryption-at-rest whenever offline caching is enabled."
  },
  {
    upstream_id: "pure:2008-peering",
    upstream_doc: "2008 - peering.xml",
    title: "Content Delivery Network Peering and Routing Controller",
    brief:
      "Specify the routing and peering control plane for a distributed content delivery network based on the PURE `2008 - peering` SRS. Open forks include peering policy engine (BGP-only vs. latency-aware anycast vs. hybrid cost-latency optimizer), automated DDoS scrubbing toggle, route-verification mode (RPKI strict vs. advisory), edge POP cluster count (4 to 24), and failover execution sequence (health probe, BGP withdraw, traffic drain, secondary announce). Enforce constraints on monthly transit spend, maximum failover convergence time, and incompatibility between BGP-only routing and sub-50ms latency SLAs."
  },
  {
    upstream_id: "pure:2009-video-search",
    upstream_doc: "2009 - video search.xml",
    title: "Large-Scale Indexed Video Search Platform",
    brief:
      "Architect a multimedia ingestion and semantic video search service based on the PURE `2009 - video search` SRS. Open forks include indexing pipeline (keyframe-only vs. ASR transcript + keyframe vs. multimodal dense embeddings), GPU transcoding acceleration toggle, index storage engine (inverted Lucene vs. hybrid vector+BM25 vs. columnar scan), worker pool size (2 to 16), and ingestion pipeline order (ingest validate, transcode, feature extract, index commit). Enforce constraints on monthly compute budget, query p95 latency cap, and GPU requirement for multimodal embeddings."
  },
  {
    upstream_id: "pure:2010-blitdraft",
    upstream_doc: "2010 - blitdraft.xml",
    title: "Laboratory Instrument Data Acquisition and Analysis Suite",
    brief:
      "Specify a laboratory data acquisition, calibration, and audit-reporting software system based on the PURE `2010 - blitdraft` SRS. Open forks include instrument driver bus (USB-TMC vs. Ethernet LXI vs. GPIB bridge), automated drift calibration toggle, audit trail storage (local SQLite vs. append-only PostgreSQL vs. WORM object store), sample batch size (10 to 100), and experiment execution order (calibration check, sample capture, outlier filter, report export). Enforce constraints on hardware interface budget, regulatory audit immutability when clinical mode is active, and maximum cycle duration."
  },
  {
    upstream_id: "pure:0000-gamma",
    upstream_doc: "0000 - gamma.xml",
    title: "Online Retail Storefront and Order Fulfillment System (Gamma-J)",
    brief:
      "Design the software architecture for a web storefront, inventory, and order fulfillment platform based on the PURE `0000 - gamma` SRS. Open forks include checkout consistency model (synchronous inventory lock vs. optimistic reservation vs. async saga), fraud-scoring sidecar toggle, payment gateway integration tier, concurrent fulfillment worker count (2 to 12), and order lifecycle stages (cart validate, payment auth, stock reserve, dispatch notify). Enforce constraints on checkout p95 latency, monthly transaction-infrastructure cost, and mandatory fraud scoring for high-value fulfillment tiers."
  }
];

/**
 * Stratum 2: ClaferMoo (Murashkin et al. 2013; gsdlab/ClaferMooVisualizer/Server/Examples)
 * Real attributed Clafer models with cost, mass, power/battery, performance, and resource allocation.
 */
const CLAFERMOO_FILES = [
  {
    file: "AADL_Complete.cfr",
    upstream_id: "clafermoo:AADL_Complete",
    title: "Embedded Avionics AADL Hardware-Software Allocation",
    fallback_summary:
      "Attributed embedded architecture model mapping software components onto processor/memory/bus hardware with latency, memory footprint, power consumption, and cost budgets."
  },
  {
    file: "Bike.cfr",
    upstream_id: "clafermoo:Bike",
    title: "Attributed Bicycle Bill of Materials (Cost and Mass Sizing)",
    fallback_summary:
      "Attributed mechanical BOM model selecting frame, drivetrain, wheelset, brake, and accessory options subject to decimal cost and total weight budgets."
  },
  {
    file: "Car4D.cfr",
    upstream_id: "clafermoo:Car4D",
    title: "Automotive Subsystem Configuration (Cost, Mass, Comfort, Fuel)",
    fallback_summary:
      "Attributed automotive feature model (ABS, transmission, engine, cruise control, climate, infotainment) balancing cost, curb mass, comfort score, and fuel consumption."
  },
  {
    file: "MobilePhone_4.cfr",
    upstream_id: "clafermoo:MobilePhone_4",
    title: "Mobile Device Hardware BOM (Battery, Security, Productivity, Cost)",
    fallback_summary:
      "Attributed mobile phone hardware/platform configuration (connectivity, Bluetooth, WiFi, display, battery pack, security module) subject to battery-life, security, productivity, and BOM cost trade-offs."
  },
  {
    file: "allocation.cfr",
    upstream_id: "clafermoo:allocation",
    title: "Multi-Machine Service Deployment and Capacity Sizing",
    fallback_summary:
      "Attributed compute cluster allocation model assigning services with CPU, memory, and bandwidth demands onto heterogeneous server nodes under capacity and cost ceilings."
  }
];

async function fetchClaferMooPool() {
  const results = [];
  for (const item of CLAFERMOO_FILES) {
    const url = `https://raw.githubusercontent.com/gsdlab/ClaferMooVisualizer/master/Server/Examples/${item.file}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch ClaferMoo ${item.file}: HTTP ${res.status}`);
    }
    const text = await res.text();
    const lines = text.split(/\r?\n/);
    const attrs = [...new Set([...text.matchAll(/\b([a-zA-Z_][a-zA-Z0-9_]*)\s*->\s*(?:integer|double|real)/g)].map((m) => m[1]))];
    const xors = [...new Set([...text.matchAll(/\bxor\s+([a-zA-Z_][a-zA-Z0-9_]*)/g)].map((m) => m[1]))];
    const snippet = lines.slice(0, 45).join("\n").trim();

    results.push({
      upstream_id: item.upstream_id,
      upstream_source: "gsdlab/ClaferMooVisualizer",
      upstream_url: url,
      title: item.title,
      brief: [
        `Model the attributed hardware/system configuration from ClaferMoo benchmark \`${item.file}\` (${lines.length} lines).`,
        item.fallback_summary,
        attrs.length > 0 ? `Key numeric attributes from the upstream model: ${attrs.slice(0, 8).join(", ")}.` : "",
        xors.length > 0 ? `Representative exclusive choice groups: ${xors.slice(0, 8).join(", ")}.` : "",
        "Include concrete quantitative attributes on options, numeric sizing parameters where appropriate, derived `<Value>` totals, and hard pseudo-Boolean budget/compatibility constraints.",
        "Upstream model excerpt:\n" + snippet.slice(0, 650)
      ]
        .filter(Boolean)
        .join("\n")
    });
  }
  return results.sort((a, b) => a.upstream_id.localeCompare(b.upstream_id));
}

async function fetchNaturalPlanAndTravelPlanner() {
  // 1. Natural Plan: trip_planning (filter to 3-5 cities for tractable permutation N in [2,10])
  const tripRes = await fetch(
    "https://raw.githubusercontent.com/google-deepmind/natural-plan/main/data/trip_planning.json"
  );
  if (!tripRes.ok) throw new Error(`Failed to fetch Natural Plan trip_planning: HTTP ${tripRes.status}`);
  const tripData = await tripRes.json();
  const tripPool = Object.entries(tripData)
    .filter(([, v]) => v.num_cities >= 3 && v.num_cities <= 5)
    .map(([key, v]) => ({
      upstream_id: `naturalplan:${key}`,
      upstream_source: "google-deepmind/natural-plan",
      upstream_url: "https://github.com/google-deepmind/natural-plan/blob/main/data/trip_planning.json",
      title: `Multi-City European Trip Sequencing (${v.num_cities} Cities)`,
      brief: [
        `Encode the multi-city trip planning problem from NATURAL PLAN (\`${key}\`) as an MDO design space with explicit city visit order (permutation), stay-duration or transport decisions, and precedence/connectivity constraints.`,
        `Upstream task prompt:\n${v.prompt_0shot.trim()}`
      ].join("\n")
    }))
    .sort((a, b) => a.upstream_id.localeCompare(b.upstream_id));

  // 2. Natural Plan: meeting_planning (filter to 3-5 people)
  const meetRes = await fetch(
    "https://raw.githubusercontent.com/google-deepmind/natural-plan/main/data/meeting_planning.json"
  );
  if (!meetRes.ok) throw new Error(`Failed to fetch Natural Plan meeting_planning: HTTP ${meetRes.status}`);
  const meetData = await meetRes.json();
  const meetPool = Object.entries(meetData)
    .filter(([, v]) => v.num_people >= 3 && v.num_people <= 5)
    .map(([key, v]) => ({
      upstream_id: `naturalplan:${key}`,
      upstream_source: "google-deepmind/natural-plan",
      upstream_url: "https://github.com/google-deepmind/natural-plan/blob/main/data/meeting_planning.json",
      title: `Urban Multi-Stop Meeting Schedule (${v.num_people} Contacts)`,
      brief: [
        `Encode the multi-stop meeting scheduling problem from NATURAL PLAN (\`${key}\`) as an MDO design space capturing meeting sequence (permutation), optional attendance or buffer policies, travel-time budgets, and availability-window constraints.`,
        `Upstream task prompt:\n${v.prompt_0shot.trim()}`
      ].join("\n")
    }))
    .sort((a, b) => a.upstream_id.localeCompare(b.upstream_id));

  // 3. TravelPlanner validation split (filter to queries with explicit budget & 3-5 days)
  const tpRes = await fetch(
    "https://datasets-server.huggingface.co/rows?dataset=osunlp/TravelPlanner&config=validation&split=validation&offset=0&length=100"
  );
  if (!tpRes.ok) throw new Error(`Failed to fetch TravelPlanner: HTTP ${tpRes.status}`);
  const tpJson = await tpRes.json();
  const tpPool = tpJson.rows
    .map((entry) => {
      const r = entry.row;
      return {
        upstream_id: `travelplanner:val_${entry.row_idx}`,
        upstream_source: "osunlp/TravelPlanner",
        upstream_url: "https://huggingface.co/datasets/osunlp/TravelPlanner",
        title: `Budgeted ${r.days}-Day Itinerary: ${r.org} to ${r.dest} ($${r.budget})`,
        days: r.days,
        budget: r.budget,
        level: r.level,
        brief: [
          `Design a budget-constrained travel itinerary specification from TravelPlanner (\`validation[${entry.row_idx}]\`, difficulty: ${r.level}, ${r.days} days, budget ceiling: $${r.budget}).`,
          `Model open choices across transport mode, accommodation tier, daily dining/activity packages, and visit sequencing, with explicit per-choice cost attributes, a derived \`<Value>\` total spend, and a hard \`sum(cost_usd) <= ${r.budget}\` pseudo-Boolean budget constraint alongside local preference rules.`,
          `Upstream user query:\n${r.query}`
        ].join("\n")
      };
    })
    .filter((x) => x.budget > 0 && x.days >= 3 && x.days <= 5)
    .sort((a, b) => a.upstream_id.localeCompare(b.upstream_id));

  const pickedTrip = deterministicSample(tripPool, 1, BENCHMARK_SEED + 31);
  const pickedMeet = deterministicSample(meetPool, 1, BENCHMARK_SEED + 32);
  const pickedTp = deterministicSample(tpPool, 2, BENCHMARK_SEED + 33);

  return [...pickedTrip, ...pickedMeet, ...pickedTp];
}

async function fetchWildBenchPool() {
  const technicalPlanningRe =
    /\b(deploy|docker|full-stack|platform|offline|architecture|circuit breaker|schedule|incident|database|api|website|application|system|fpga|server|microservice|partition|rust|laravel)\b/i;
  const asciiOnlyRe = /^[\x00-\x7F\u2018-\u201F\u2013-\u2014\u2026\u00A0-\u00FF\s]+$/;

  const pool = [];
  for (let offset = 0; offset < 1024; offset += 100) {
    const url = `https://datasets-server.huggingface.co/rows?dataset=allenai/WildBench&config=v2&split=test&offset=${offset}&length=100`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch WildBench offset=${offset}: HTTP ${res.status}`);
    const json = await res.json();
    for (const entry of json.rows) {
      const row = entry.row;
      if (row.primary_tag !== "Planning") continue;
      if (!Array.isArray(row.conversation_input) || row.conversation_input.length !== 1) continue;
      const promptText = (row.conversation_input[0].content || "").trim();
      if (promptText.length < 150 || promptText.length > 1200) continue;
      if (!asciiOnlyRe.test(promptText)) continue;
      if (!technicalPlanningRe.test(`${row.intent || ""} ${promptText}`)) continue;

      // Build concise title from intent
      const cleanIntent = (row.intent || "")
        .replace(/^The user wants to\s+/i, "")
        .replace(/\.$/, "")
        .trim();
      const shortTitle =
        cleanIntent.length > 68 ? cleanIntent.slice(0, 65).replace(/\s+\S*$/, "") + "..." : cleanIntent;
      const title = shortTitle.charAt(0).toUpperCase() + shortTitle.slice(1);

      pool.push({
        upstream_id: `wildbench:${row.id}`,
        upstream_source: "allenai/WildBench",
        upstream_url: "https://huggingface.co/datasets/allenai/WildBench",
        title,
        brief: [
          `Real-world user architecture/planning prompt from WildBench (\`v2/test\`, id \`${row.id}\`, primary tag: \`${row.primary_tag}\`).`,
          `User intent summary: ${row.intent}`,
          `Original user prompt:\n${promptText}`
        ].join("\n")
      });
    }
  }
  return pool.sort((a, b) => a.upstream_id.localeCompare(b.upstream_id));
}

function renderPrompt(template, task) {
  return template
    .replaceAll("{{title}}", task.title)
    .replaceAll("{{domain_label}}", task.domain_label)
    .replaceAll("{{brief}}", task.brief);
}

async function buildDataset() {
  const pureSorted = PURE_CANDIDATE_POOL.slice().sort((a, b) =>
    a.upstream_id.localeCompare(b.upstream_id)
  );
  const pureSelected = deterministicSample(pureSorted, 4, BENCHMARK_SEED + 10).map((t, idx) => ({
    task_id: `T${String(idx + 1).padStart(2, "0")}`,
    stratum: "software_requirements",
    domain_label: "Software Requirements & Architecture",
    upstream_dataset: "PURE",
    upstream_id: t.upstream_id,
    upstream_source: "Ferrari et al. (2017), Zenodo 10.5281/zenodo.1414117",
    upstream_url: "https://doi.org/10.5281/zenodo.1414117",
    title: t.title,
    brief: t.brief
  }));

  const claferPool = await fetchClaferMooPool();
  const claferSelected = deterministicSample(claferPool, 4, BENCHMARK_SEED + 20).map((t, idx) => ({
    task_id: `T${String(idx + 5).padStart(2, "0")}`,
    stratum: "hardware_bom",
    domain_label: "Attributed Hardware BOM & System Sizing",
    upstream_dataset: "ClaferMoo",
    upstream_id: t.upstream_id,
    upstream_source: t.upstream_source,
    upstream_url: t.upstream_url,
    title: t.title,
    brief: t.brief
  }));

  const planSelected = (await fetchNaturalPlanAndTravelPlanner()).map((t, idx) => ({
    task_id: `T${String(idx + 9).padStart(2, "0")}`,
    stratum: "constrained_planning",
    domain_label: "Multi-Stage Sequencing & Budgeted Planning",
    upstream_dataset: t.upstream_id.startsWith("naturalplan:") ? "Natural Plan" : "TravelPlanner",
    upstream_id: t.upstream_id,
    upstream_source: t.upstream_source,
    upstream_url: t.upstream_url,
    title: t.title,
    brief: t.brief
  }));

  const wbPool = await fetchWildBenchPool();
  const wbSelected = deterministicSample(wbPool, 4, BENCHMARK_SEED + 40).map((t, idx) => ({
    task_id: `T${String(idx + 13).padStart(2, "0")}`,
    stratum: "wildbench_prompts",
    domain_label: "Real-World User Architecture & Planning",
    upstream_dataset: "WildBench",
    upstream_id: t.upstream_id,
    upstream_source: t.upstream_source,
    upstream_url: t.upstream_url,
    title: t.title,
    brief: t.brief
  }));

  const tasks = [...pureSelected, ...claferSelected, ...planSelected, ...wbSelected].map((task) => ({
    ...task,
    prompts: {
      mdo_authoring: renderPrompt(PROMPT_WRAPPERS.mdo_authoring, task),
      md_baseline: renderPrompt(PROMPT_WRAPPERS.md_baseline, task)
    }
  }));

  return {
    schema_version: 1,
    seed: BENCHMARK_SEED,
    prng: "mulberry32",
    strata_count: 4,
    tasks_per_stratum: 4,
    total_tasks: tasks.length,
    pool_sizes: {
      pure_catalog: pureSorted.length,
      clafermoo_examples: claferPool.length,
      wildbench_filtered_planning: wbPool.length
    },
    prompt_wrappers: PROMPT_WRAPPERS,
    tasks
  };
}

function validateDataset(data) {
  if (!data || !Array.isArray(data.tasks) || data.tasks.length !== 16) {
    throw new Error(`Expected exactly 16 tasks, got ${data?.tasks?.length ?? 0}`);
  }
  const counts = {};
  const seenIds = new Set();
  const seenUpstream = new Set();
  for (const t of data.tasks) {
    if (seenIds.has(t.task_id)) throw new Error(`Duplicate task_id: ${t.task_id}`);
    if (seenUpstream.has(t.upstream_id)) throw new Error(`Duplicate upstream_id: ${t.upstream_id}`);
    seenIds.add(t.task_id);
    seenUpstream.add(t.upstream_id);
    counts[t.stratum] = (counts[t.stratum] || 0) + 1;
    if (!t.prompts?.mdo_authoring || !t.prompts?.md_baseline) {
      throw new Error(`Missing rendered prompts for ${t.task_id}`);
    }
  }
  for (const [stratum, count] of Object.entries(counts)) {
    if (count !== 4) throw new Error(`Stratum ${stratum} has ${count} tasks (expected 4)`);
  }
  if (Object.keys(counts).length !== 4) {
    throw new Error(`Expected 4 strata, got ${Object.keys(counts).length}`);
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--check")) {
    const existing = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf8"));
    validateDataset(existing);
    console.log(
      `OK: ${OUTPUT_PATH} validated (${existing.total_tasks} tasks, 4x4 strata, seed=${existing.seed}).`
    );
    return;
  }

  if (!args.has("--fetch") && fs.existsSync(OUTPUT_PATH)) {
    const existing = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf8"));
    validateDataset(existing);
    console.log(
      `Loaded existing ${OUTPUT_PATH} (${existing.total_tasks} tasks, seed=${existing.seed}). Pass --fetch to re-fetch upstream pools.`
    );
    return;
  }

  const dataset = await buildDataset();
  validateDataset(dataset);
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(dataset, null, 2) + "\n", "utf8");
  console.log(`Wrote ${OUTPUT_PATH} (${dataset.total_tasks} tasks, seed=${dataset.seed}):`);
  for (const t of dataset.tasks) {
    console.log(`  ${t.task_id} | ${t.upstream_dataset.padEnd(13)} | ${t.upstream_id.padEnd(36)} | ${t.title}`);
  }
}

main().catch((err) => {
  console.error("CRITICAL:", err.message);
  process.exit(1);
});
