# Project Proposal — TensorBench (2026 Bittensor Global Hackathon)

## 1. Official Hackathon Verification

Verified directly against the live HackQuest event page (`https://www.hackquest.io/hackathons/2026-Bittensor-Global-Hackathon`, hosted by **Federation × OpenTensor Foundation × HackQuest**):

| Field | Verified Official Detail |
| :--- | :--- |
| **Event Name** | 2026 Bittensor Global Hackathon |
| **Submission Deadline** | **January 19, 2027, 23:59 (UTC+8)** *(Note: updated from initial brief's Jan 12 estimate)* |
| **Total Prize Pool** | **$17,000 USD** (USDC payout) |
| **Selected Track** | **Track 2: Developer Tools & Infrastructure** ($3,000 USD: 1st $1,500 · 2nd $1,000 · 5×$100 Community) |
| **Judging Panel** | Bitstarter (Paul Bernheim), General Tensor (Avraham P), Yuma Group (Lindsay Stone), Bitts SN114 (Oli), Score SN44 (Max), Openroboto SN80 (Cameron) |
| **Required Deliverables** | Project overview & track, open-source GitHub repo with working prototype & setup docs, live demo walkthrough video (English voiceover & subtitles), short pitch / GTM summary |
| **Live RPC Verified** | Finney Mainnet (`wss://entrypoint-finney.opentensor.ai:443`, `node-subtensor` spec v602, block `#9,798,422+`), Finney Testnet (`wss://test.finney.opentensor.ai:443`, block `#8,736,774+`), and Lite Mainnet (`wss://lite.chain.opentensor.ai:443`) |

### Official Track 2 Judging Criteria (100%)
1. **Practical Utility & Impact — 25%**
2. **Technical Execution & Reliability — 25%**
3. **Developer Experience & Ease of Adoption — 15%**
4. **Interoperability & Extensibility — 15%**
5. **Problem Relevance & Significance — 10%**
6. **Originality & Differentiation — 10%**

### Competitive Landscape Check (HackQuest Gallery)
Existing public gallery submissions already cover passive monitoring and generic attack simulations (*SubnetScope*, *Subnet Doctor*, *Validator Gauntlet*, *Yuma AttackLab*, *SubnetLab*, *Latchgraph*, *Vantage*). None combine **live Finney Mainnet/Testnet Subtensor state forking**, **dTAO AMM + Moving-Price economic stress testing**, **deterministic Hyperparameter Config-as-Code linting & cross-subnet diffing**, and **instant `btcli` / Python SDK / TypeScript / EVM Precompile code generation** in a single engineering workbench.

---

## 2. Track & Idea Evaluation (5 Candidates)

### Why Track 2 Over Track 1 & Track 3
- **Track 1 (Build a Subnet, $11,000)** requires operating a funded live Testnet Subnet with registered NetUID and continuous miner/validator infrastructure; without funded Testnet TAO and dedicated compute nodes, attempting Track 1 risks shipping a thin wrapper that loses on the 30% Incentive Mechanism + 25% Execution rubric.
- **Track 3 (Build with Bittensor Subnets, $3,000)** awards up to **+10 bonus points** for integrating **5+ distinct live Bittensor subnet APIs**, which requires multiple paid third-party subnet API subscriptions.
- **Track 2 (Developer Tools & Infrastructure, $3,000)** requires zero paid third-party keys, allows direct integration with **live Subtensor Finney Mainnet & Testnet RPCs**, and rewards engineering depth, reliability, developer ergonomics, and interoperability—our exact strengths.

### Candidate Comparison Matrix

| # | Candidate Concept | Originality | dTAO / Theme Fit | Real Pain Point | Technical Feasibility | Demo Impact (90–120s) | Decision |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **1** | **TensorBench** — Live dTAO Economic Forensics, Hyperparameter Linter & Subnet Fork Workbench | High | ★★★★★ | ★★★★★ | High (direct Subtensor RPC + deterministic engines) | ★★★★★ (Judges can fork & audit their own live subnets SN44/80/114!) | **SELECTED** |
| **2** | **Subtensor EVM Precompile Studio** — Interactive H160/SS58 & Precompile Calldata Playground | High | ★★★★☆ | ★★★☆☆ | Medium (read-only without funded EVM wallet) | ★★★☆☆ | Folded SS58↔H160 converter into #1 |
| **3** | **TempoTrace** — Validator Weight-Commit Window & Metagraph Desync Monitor | Low | ★★★★☆ | ★★★★☆ | High | ★★★☆☆ | Rejected (overlaps *Subnet Doctor* / *Vantage*) |
| **4** | **AlphaRoute** — Cross-Subnet dTAO Liquidity Router & Slippage Calculator | Medium | ★★★★★ | ★★★★☆ | High | ★★★★☆ | Folded 2-hop cross-subnet migration simulator into #1 |
| **5** | **SubnetSpec** — Declarative Subnet Config-as-Code Linter & Diff Engine | High | ★★★★☆ | ★★★★☆ | High | ★★★☆☆ (dry alone) | Folded 12-rule linter + YAML/btcli export into #1 |

---

## 3. Final Selected Product: **TensorBench**

> **Tagline**: *Fork any live Bittensor subnet. Stress-test dTAO liquidity, audit hyperparameters, and ship verified `btcli` & SDK configs in seconds.*

### Core Problem & Target Audience
Under Bittensor's **Dynamic TAO (dTAO)** upgrade, every subnet operates a live constant-product AMM pool (`SubnetTAO × SubnetAlphaIn = k`), an EMA-smoothed emission anchor (`SubnetMovingPrice`), and complex consensus hyperparameters (`CommitRevealWeightsEnabled`, `LiquidAlphaOn`, `AlphaValues`, `Tempo`, `ImmunityPeriod`, `WeightsRateLimit`, `Burn`, `MaxAllowedUids`).

Today, **subnet owners, incubators (e.g., Bitstarter), validator operators, and protocol engineers** face three costly blind spots:
1. **Economic Blindness**: A single unstake shock or mis-timed liquidity injection can trigger severe AMM slippage and moving-price emission bleed, yet there is no tool that forks live on-chain pool reserves into an instant multi-tempo shock simulator.
2. **Hyperparameter Footguns**: Changing subnet hyperparameters via raw `btcli` commands has no static linter, no pre-flight safety check against weight-copying or registration starvation, and no side-by-side diff against benchmark subnets.
3. **Fragmented DevEx & Interoperability**: Developers repeatedly hand-write `@polkadot/api` queries, Python `bittensor` SDK scripts, `btcli` remediation flags, and SS58↔EVM H160 address conversions from scratch.

### Key Differentiation & Why Judges Will Love It
- **Real Chain Data First (Zero Mock Pretense)**: Connects directly to live **Finney Mainnet** and **Finney Testnet** Subtensor nodes (`node-subtensor` v602). Every live panel displays exact block height, RPC endpoint, and network badge; any what-if simulation is explicitly badged **`SANDBOX FORK`** derived from real on-chain block state.
- **Judge-Personal "Aha!" Moment**: Judges from **Score (SN44)**, **Openroboto (SN80)**, **Bitts (SN114)**, and **Bitstarter** can select *their own live mainnet subnets* in one click, inspect real-time dTAO pool health, run a whale unstake shock on their actual reserves, audit 12 security & economic rules, and export remediation commands immediately.
- **Built for Programmatic Adoption**: Ships with open REST/JSON API endpoints (`/api/subtensor/*`), downloadable `subnet-spec.yaml` snapshots, copyable `btcli` remediation scripts, Python SDK + TypeScript `@polkadot/api` codegen, and an SS58↔EVM H160 precompile address tool.

### Alignment with Track 2 Rubric (100%)
- **Practical Utility & Impact (25%)**: Solves immediate daily workflows for subnet owners, validators, and dTAO engineers—liquidity stress testing, cross-subnet migration math, and pre-flight hyperparameter auditing.
- **Technical Execution & Reliability (25%)**: Real Substrate WebSocket RPC client with resilient connection pooling, server-side TTL caching, automatic fallback across official OpenTensor nodes, exact fixed-point decoding (`I96F32` for `SubnetMovingPrice`, RAO `1e9` scaling), and deterministic mathematical simulation engines verified with automated tests.
- **Developer Experience & Ease of Adoption (15%)**: Zero wallet or API key required to start; 1-click subnet fork; instant copy/download for `btcli`, Python, TypeScript, and YAML; clean telemetry-instrument UI.
- **Interoperability & Extensibility (15%)**: Public REST JSON APIs + interactive API inspector, `subnet-spec.yaml` declarative schema, SS58↔Subtensor EVM H160 precompile converter, and multi-network (Finney Mainnet / Finney Testnet) switching.
- **Problem Relevance & Significance (10%)**: Directly addresses post-dTAO economic risk, weight-copying defenses (Yuma3 Liquid Alpha + Commit-Reveal), and subnet governance safety.
- **Originality & Differentiation (10%)**: First unified *Live Chain Fork → Economic Stress Lab → Hyperparameter Linter → Codegen* engineering suite on Bittensor.

---

## 4. Technical Stack & System Architecture

```mermaid
flowchart LR
    UI["TensorBench Web Workbench<br/>(Next.js 16 + React + Tailwind + Recharts)"]
    API["Next.js Route Handlers<br/>/api/subtensor/*"]
    RPC["Subtensor RPC Pool<br/>(@polkadot/api WsProvider + TTL Cache)"]
    CHAIN["Live Bittensor Nodes<br/>Finney Mainnet / Finney Testnet"]
    ENG["Deterministic Engines (src/lib/)<br/>1. dTAO AMM & Moving-Price Simulator<br/>2. Yuma3 Liquid Alpha Bond Lab<br/>3. 12-Rule Hyperparameter Linter<br/>4. Codegen + SS58/EVM H160 Codec"]

    UI <--> API
    UI <--> ENG
    API <--> RPC
    API <--> ENG
    RPC <--> CHAIN
```

### Tech Stack
- **Frontend & Backend**: Next.js (App Router, TypeScript strict mode), Tailwind CSS v4, Lucide icons, custom SVG / Recharts interactive telemetry visualizations.
- **Bittensor Chain Layer**: `@polkadot/api` + `@polkadot/util-crypto` connecting directly to official OpenTensor endpoints:
  - Mainnet: `wss://entrypoint-finney.opentensor.ai:443` (fallback `wss://lite.chain.opentensor.ai:443`)
  - Testnet: `wss://test.finney.opentensor.ai:443`
- **Core On-Chain Storage Queried Live**:
  - `subtensorModule.totalNetworks`, `subtensorModule.subnetTAO`, `subtensorModule.subnetAlphaIn`, `subtensorModule.subnetAlphaOut`, `subtensorModule.subnetMovingPrice`, `subtensorModule.subnetVolume`, `subtensorModule.subnetOwner`, `subtensorModule.subnetIdentityV3` (or `subnetIdentitiesV3` — verified dynamically against runtime v602 metadata)
  - Hyperparameters: `tempo`, `immunityPeriod`, `commitRevealWeightsEnabled`, `commitRevealWeightsInterval` / `commitRevealPeriod`, `liquidAlphaOn`, `alphaValues`, `maxAllowedUids`, `maxAllowedValidators`, `minAllowedWeights`, `maxWeightsLimit`, `weightsRateLimit`, `servingRateLimit`, `burn`, `difficulty`, `kappa`, `rho`, `activityCutoff`, `subnetworkN`, `registrationAllowed`, `yuma3On`
- **Verification & Deployment**: Vitest / Node unit tests for AMM math, Liquid Alpha math, Linter rules, and SS58↔H160 encoding; Playwright live browser QA; deployable to Vercel / local production build.

---

## 5. Feature Scope & Priority Roadmap

### P0 — Core MVP (Must Ship & Verify End-to-End)
1. **Live Subtensor Network Header & Subnet Explorer**: Mainnet/Testnet switcher, live block height, RPC latency, searchable/sortable table of real on-chain subnets with Spot Price (`TAO_in / Alpha_in`), Moving Price, Spread %, Pool Depth, Liquidity Rating, and 12-rule Audit Score. Quick-jump pins for active ecosystem subnets including SN1, SN44, SN80, SN114.
2. **dTAO AMM & Emission Shock Workbench (Live Fork)**:
   - Fork any live subnet's actual `tao_in`, `alpha_in`, `alpha_out`, and `moving_price` reserves.
   - Interactive **Stake / Unstake Shock** controls (TAO or Alpha amount, multi-block horizon) computing exact constant-product fill, price impact %, slippage %, post-trade reserves, arbitrage spread vs moving price, and interactive EMA convergence chart.
   - **Two-Hop Cross-Subnet Migration Simulator** (Alpha A → TAO → Alpha B) showing combined slippage and fee/price-impact breakdown across two real live subnets.
3. **Yuma3 Liquid Alpha & Commit-Reveal Simulator**:
   - Pre-loaded with the selected subnet's real `liquidAlphaOn`, `alphaValues` (`alpha_low`, `alpha_high`), `commitRevealWeightsEnabled`, and `tempo`.
   - Interactive simulation comparing **Honest Early Validator** vs **Copycat Lagging Validator** bond curves $B_{ij}(t)$ and dividend share over epochs, proving why Commit-Reveal + Liquid Alpha stops weight copying.
4. **12-Rule Hyperparameter Security Linter & Side-by-Side Subnet Diff**:
   - Deterministic Pass / Warn / Critical audit engine evaluating real live hyperparameters with clear engineering rationales and exact remediation values.
   - Side-by-side live comparison of any two subnets (e.g., SN44 vs SN80) highlighting every parameter delta.
5. **Developer Codegen, SS58↔EVM H160 Tool & Public REST API Inspector**:
   - Generates copyable/downloadable `subnet-spec.yaml`, `btcli` remediation commands, Python `bittensor` SDK snippet, and TypeScript `@polkadot/api` snippet bound to the selected subnet.
   - Built-in **SS58 ↔ Subtensor EVM H160** address converter with live precompile address reference (`0x801` Staking, `0x803` Subnet, `0x805` Metagraph).
   - Interactive REST API tester showing real live JSON payloads from `/api/subtensor/subnets`, `/api/subtensor/subnet/[netuid]`, and `/api/subtensor/audit/[netuid]`.

### P1 — Polish & Judge Delight
- URL-shareable workspace state (`?network=finney&netuid=44&tab=simulator`) so judges can share deep links to specific subnet audits.
- Export full JSON / Markdown Audit Report in one click.
- Responsive desktop-first + mobile-usable layout with full Loading / Error / Retry / Empty states.

---

## 6. Optimal 90–120 Second Demo Video Flow
1. **0:00–0:15 (Hook & Brand)**: Open on TensorBench connected live to Bittensor Finney Mainnet (real block height ticking). Frame the dTAO problem: every subnet is a live AMM + consensus engine, yet builders lack pre-flight stress testing and config auditing.
2. **0:15–0:40 (Live Chain Forensics & Subnet Selection)**: Filter live Finney subnets, click a real ecosystem subnet (e.g. SN44 or SN64), show real on-chain `SubnetTAO`, `SubnetAlphaIn`, `SubnetMovingPrice`, and Spot-vs-Moving spread. Switch briefly to Finney Testnet and back to prove dual-network live RPC.
3. **0:40–1:05 (dTAO Shock Simulator & Cross-Subnet Migration)**: Fork the live pool into the Sandbox Fork, drag a 500 TAO unstake shock, watch the constant-product price impact, slippage curve, and moving-price EMA convergence update instantaneously; switch to Cross-Subnet Migration (SN A → SN B) and Yuma3 Liquid Alpha bond defense chart.
4. **1:05–1:30 (12-Rule Hyperparameter Linter & Diff)**: Open the Hyperparameter Audit showing live Critical/Warning/Pass diagnostics (Commit-Reveal, Liquid Alpha, Immunity/Tempo ratio, Burn exposure), then run a side-by-side Diff between two real mainnet subnets.
5. **1:30–1:50 (Developer Codegen, API & Closing)**: Show auto-generated `subnet-spec.yaml`, `btcli` fix commands, Python/TS SDK snippets, SS58↔EVM H160 converter, and live REST API response. Close with TensorBench brand summary and Track 2 value proposition.
