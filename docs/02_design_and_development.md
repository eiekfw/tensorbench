# Design & Development Report — TensorBench

## 1. Visual Identity & Design Philosophy

Most crypto and Bittensor dashboards default to dark `#0A0A0A` backgrounds with neon purple/green gradients and uniform floating card grids. **TensorBench** deliberately adopts a **Swiss-Precision Quantitative Instrument / Daylight Oscilloscope** visual language so judges immediately perceive engineering rigor, high data legibility, and clear differentiation from generic AI templates:

### Color Palette Tokens
| Token | Hex | Role |
| :--- | :---: | :--- |
| `--surface-canvas` | `#F4F6F9` | Cool drafting-paper workspace canvas |
| `--surface-panel` | `#FFFFFF` | Instrument workbench surfaces with 1px `#D5DDE6` structural rules |
| `--ink-primary` | `#0D1B2A` | Deep command navy (top telemetry bar, primary numerals, active headings) |
| `--accent-cobalt` | `#0052FF` | Signal cobalt (active tabs, primary controls, spot curve & actions) |
| `--status-verified` | `#0B7A5C` | Verified emerald (live RPC pulse, passing audit checks, honest validator curve) |
| `--status-warning` | `#B56700` | Drift amber (warnings, moving-price divergence, explicit Sandbox Fork badge) |
| `--status-critical` | `#C9352A` | Calibration crimson (critical audit rules, unstake shock, copycat divergence) |

### Typography & Structural Conventions
- **UI & Headings**: `IBM Plex Sans` (`400, 500, 600, 700`) via `next/font/google`, sentence-case labels, restrained hierarchy without decorative ALL-CAPS eyebrows.
- **Data, Addresses & Code**: `IBM Plex Mono` (`400, 500, 600`) with `font-variant-numeric: tabular-nums` on every numeric KPI, reserve readout, and table cell for instantaneous vertical scanning.
- **Accessible Primitives** (following Modern Web Guidance):
  - Single-row horizontally scrollable `role="tablist"` with `aria-selected`, roving keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), and border-based active underline visible even in forced-colors mode.
  - Semantic `<table>` layouts wrapped in focusable `role="region"` containers with sticky column headers and `prefers-reduced-motion` support.

---

## 2. Page Architecture & Core Functional Modules

1. **Top Telemetry Bar (`TopTelemetryBar.tsx`)**: Sticky deep-navy instrument header housing the custom TensorBench geometric mark, live `Finney Mainnet` / `Finney Testnet` network switcher, live Subtensor RPC block height, runtime version (`node-subtensor v602`), latency readout, and manual refresh trigger.
2. **Ecosystem Pulse Strip (`TensorBenchApp.tsx`)**: First-screen value proposition paired with real-time aggregate metrics computed directly from the live Subtensor snapshot (Active dTAO pools, Total pooled TAO, Commit-Reveal adoption %, Median 100-TAO unstake slippage).
3. **Live Subnet Directory Rail (`SubnetRail.tsx`)**: Searchable and sortable index of all active on-chain subnets (`143` live on Finney Mainnet; `780` live on Finney Testnet) with quick-jump pins (`SN1 Apex`, `SN44 Autonomy`, `SN64 Chutes`, `SN80 OpenRobot`, `SN114 bitts.io`) and live 12-rule Audit Grades (`A–F`).
4. **Selected Subnet Telemetry Ledger**: Hairline-divided 5-column live summary (Spot Alpha Price, Moving Price & Arbitrage Spread, Pool Reserves `TAO / Alpha`, 100-τ Unstake Slippage & Emission Share, Audit Grade) plus copyable owner SS58 address.
5. **Five Interactive Workbench Tabs**:
   - **dTAO Shock Lab (`DtaoShockLab.tsx`)**: Explicit `Sandbox Fork` banner with invariant $k$; Stake/Unstake shock controls (`50 τ` – `5,000 τ` presets + slider); `SubnetMovingPrice` EMA convergence AreaChart; Liquidity Depth & Slippage Cliff BarChart; Two-Hop Cross-Subnet Stake Migration calculator (`SN A α → TAO → SN B α`).
   - **Yuma3 & Liquid Alpha (`YumaLiquidAlphaLab.tsx`)**: Pre-loaded with live on-chain `liquidAlphaOn`, `alphaValues` (`u16/65535`), `commitRevealWeightsEnabled`, and `revealPeriodEpochs`; interactive controls + `Simulate Hardened Preset` + `Reset to On-Chain`; 24-epoch Honest Evaluator vs Lagging Copycat Bond Accumulation LineChart.
   - **Hyperparameter Audit & Diff (`HyperparameterAuditDiff.tsx`)**: 12-rule deterministic linter with severity filter pills (`All`, `Critical`, `Warning`, `Pass`), copyable `btcli` remediation commands, one-click `.md` audit report export, and Live Side-by-Side Subnet Diff.
   - **Codegen & EVM Interop (`CodegenEvmHub.tsx`)**: Instant generation & file download of `subnet-spec.yaml`, `btcli Remediation`, `Python SDK`, `TypeScript @polkadot/api`, and `Solidity Precompile` code, paired with a live **SS58 ↔ Subtensor Frontier EVM H160** address converter (`blake2_256("evm:" || h160)`).
   - **Public REST API (`RestApiExplorer.tsx`)**: Live interactive tester for `/api/subtensor/subnets`, `/api/subtensor/subnet/:netuid`, `/api/subtensor/audit/:netuid`, and `/api/subtensor/convert` with HTTP status, latency readout, and copyable `curl` commands.

---

## 3. Technical Stack & Live Subtensor Integration

- **Framework**: Next.js `16.5.3` (App Router + Turbopack), React `19.2`, TypeScript `5.8` (strict mode), Tailwind CSS `4.1`, Recharts `3.11`, Lucide icons.
- **Live Chain Adapter (`src/lib/subtensor-client.ts`)**:
  - Uses `@polkadot/api` (`17.0.2`) and `@polkadot/util-crypto` (`14.0.3`) connecting directly to:
    - Finney Mainnet: `wss://entrypoint-finney.opentensor.ai:443` (automatic failover to `wss://lite.chain.opentensor.ai:443`)
    - Finney Testnet: `wss://test.finney.opentensor.ai:443`
  - Batch-queries all 27 storage maps via `.entries()` in parallel (1 roundtrip per storage map instead of N×27 sequential calls), backed by a 30-second server-side TTL cache and in-flight request deduplication.
  - Exact `node-subtensor` v602 decoding verified on live chain: `BigInt`-safe RAO (`1e9`) scaling for hex-encoded `u64` supplies (`subnetAlphaOut`), `I96F32` (`bits / 2^32`) decoding for `subnetMovingPrice`, `u16 / 65535` tuple decoding for `alphaValues`, and hex-UTF8 decoding for `subnetIdentitiesV3`.

---

## 4. Verification, Live Browser QA & Issues Resolved

### Automated Verification Gates
- `npm run typecheck` (`tsc --noEmit`): **PASS (0 errors)**
- `npm run lint` (`eslint .` with Next.js 16 flat config): **PASS (0 errors, 0 warnings)**
- `npm test` (`vitest run`): **PASS (6/6 tests)** covering constant-product $k$ invariance, moving-price EMA convergence, two-hop cross-subnet migration slippage, Yuma3 Liquid Alpha copycat suppression, 12-rule linter scoring, and multi-language codegen.
- `npm run build` (`next build`): **PASS (compiled cleanly in 1.7s)**.

### Real Browser QA Results (`http://localhost:3000`)
- **Live Finney Mainnet Hydration**: Verified at blocks `#9,798,484` → `#9,798,523` (`node-subtensor v602`), **143 active dTAO pools**, **1,834,699 τ** total pooled TAO, **30%** Commit-Reveal adoption, **1.89%** median 100-τ slip.
- **Live Finney Testnet Hydration**: Verified at block `#8,736,848`, **780 active dTAO pools**, **1,591,494 τ** total pooled TAO.
- **Interactive Flows Verified**: SN44 (`Autonomy`) & SN1 (`Apex`) selection, 1,500 τ Stake/Unstake shock simulation, SN44 → SN3 Cross-Subnet Migration, Yuma3 Hardened Preset (`50.9%` → `83.6%` honest share; `67.2%` copycat suppression), 12-rule severity filter & SN44 vs SN3 diff, YAML/btcli/Python codegen tabs, EVM H160 → SS58 live conversion, and Public REST API HTTP `200` live JSON response.
- **Console & Network Health**: **0 console errors**, **0 failed HTTP requests (`>= 400`)**.

### Issues Discovered & Resolved During QA
1. **Storage Key & Fixed-Point Verification**: Early probe of live `node-subtensor` v602 metadata revealed `weightsSetRateLimit`, `revealPeriodEpochs`, `networkRegistrationAllowed`, `subnetIdentitiesV3`, and hex-encoded large `u64` values for `subnetAlphaOut`. Updated `subtensor-client.ts` with exact keys and `BigInt` RAO scaling.
2. **Chart SVG Overflow on Narrow Viewports**: Initial mobile (`390×844`) QA showed Recharts SVGs holding `480px` width inside CSS Grid cells. Added `min-w-0 overflow-hidden` on chart wrappers and `minWidth={0}` on `ResponsiveContainer`, verified at `310×256` with zero overflow on mobile and `480×256` on desktop.
3. **12-Rule Audit Table Clipping**: Long `btcli` remediation strings initially forced horizontal scrolling on desktop. Switched to `table-fixed` with balanced percentage columns and `break-all` command wrapping; verified zero horizontal clipping at `1440×900`.
4. **React 19 Hook Lint Cleanliness**: Replaced effect-driven child resets with idiomatic React `key={`${network}-${selectedSubnet.netuid}`}` remounting and Server Component `searchParams` parsing, bringing ESLint to 0 errors / 0 warnings.

---

## 5. Pre-Submission Judge-Grade Checkpoint
- [x] Real live Bittensor Finney Mainnet & Testnet data verified end-to-end (zero mock chain data).
- [x] Sandbox simulations explicitly labeled (`Sandbox Fork` banner with live block height).
- [x] All 5 core modules interactive, responsive (1440×900 & 390×844), zero dead buttons or console errors.
- [x] Ready for Phase 3 real-browser 1920×1080 30 FPS demo recording, natural English voiceover, synchronized subtitles, and custom 1920×1080 cover design.
