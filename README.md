# TensorBench — Live Bittensor dTAO Forensics, Hyperparameter Linter & Subnet Fork Workbench

> **2026 Bittensor Global Hackathon · Track 2: Developer Tools & Infrastructure**  
> **Live Demo**: [https://tensorbench.vercel.app](https://tensorbench.vercel.app) · **Demo Video**: [https://youtu.be/PDLBzjXbF0I](https://youtu.be/PDLBzjXbF0I)  
> Built for subnet owners, incubators, validators, and protocol engineers navigating Bittensor Dynamic TAO (dTAO), Yuma Consensus v3, and Subtensor EVM.

## What TensorBench Does

TensorBench connects directly to live public **Bittensor Subtensor Substrate RPC nodes** (`Finney Mainnet` and `Finney Testnet`, `node-subtensor` v602) — with zero mock chain data and zero paid API keys — and turns any live subnet into an interactive engineering workbench:

1. **Live Subtensor Network Index (Finney Mainnet & Testnet)**
   - Batch-hydrates all active dTAO subnets via `@polkadot/api` storage `.entries()` queries (`SubnetTAO`, `SubnetAlphaIn`, `SubnetAlphaOut`, `SubnetMovingPrice` decoded from `I96F32`, `SubnetIdentitiesV3`, and consensus hyperparameters).
   - Displays exact block height, runtime version, RPC latency, total pooled TAO, Commit-Reveal adoption rate, and live 12-rule security grades (`A`–`F`).

2. **dTAO AMM & Moving-Price Shock Lab (`Sandbox Fork` Mode)**
   - Fork any live subnet's real on-chain `taoIn` / `alphaIn` reserves into a deterministic constant-product AMM simulator ($k = R_{\text{TAO}} \cdot R_{\alpha}$).
   - Stress-test whale stake injections or validator unstake shocks, inspect post-trade spot price, execution slippage, liquidity depth cliff (`10 τ` to `5,000 τ`), and multi-tempo `SubnetMovingPrice` EMA convergence.
   - Calculate **Two-Hop Cross-Subnet Stake Migration** ($\text{SN}_A\ \alpha \to \text{TAO} \to \text{SN}_B\ \alpha$) with exact compound friction and emission share delta.

3. **Yuma3 Liquid Alpha & Commit-Reveal Defense Lab**
   - Pre-populated with each live subnet's actual on-chain `LiquidAlphaOn`, `AlphaValues` (`α_low`, `α_high`), and `CommitRevealWeightsEnabled` / `RevealPeriodEpochs`.
   - Models Honest Early-Discovery Validator vs Lagging Copycat Validator bond accumulation $B_{ij}(t) = \alpha_{\text{liquid}} \Delta B_{ij} + (1 - \alpha_{\text{liquid}}) B_{ij}(t-1)$ over 24 miner-turnover epochs.

4. **12-Rule Hyperparameter Security Linter & Side-by-Side Subnet Diff**
   - Deterministic static audit covering Commit-Reveal protection, Liquid Alpha bounds, 100-TAO unstake slippage depth, spot-vs-moving-price divergence, circulating Alpha overhang, immunity-to-tempo runway, weight rate-limit alignment, validator permit decentralization, and registration burn calibration.
   - Export full Markdown audit reports (`.md`) and compare any two live subnets side-by-side.

5. **Developer Codegen, SS58 ↔ Subtensor EVM H160 Codec & Open REST API**
   - One-click generation & download of `subnet-spec.yaml`, copyable `btcli` remediation commands, Python `bittensor` SDK monitors, TypeScript `@polkadot/api` queries, and Solidity Subtensor Precompile interfaces.
   - Bidirectional **SS58 ↔ Subtensor Frontier EVM H160** address converter (`blake2_256("evm:" || h160)` + `bytes32` public keys).
   - Zero-auth JSON REST API (`/api/subtensor/subnets`, `/api/subtensor/subnet/[netuid]`, `/api/subtensor/audit/[netuid]`, `/api/subtensor/convert`) ready for CI/CD and monitoring bots.

---

## Quick Start

### Prerequisites
- Node.js `>= 20.x`
- npm `>= 10.x`
- Outbound WebSocket access (`wss://`) to official OpenTensor Subtensor endpoints (`wss://entrypoint-finney.opentensor.ai:443` and `wss://test.finney.opentensor.ai:443`)

### Install & Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build & Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run start
```

---

## REST API Reference

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/api/subtensor/subnets?network=finney\|test` | `GET` | Live directory of all active dTAO subnets, pool reserves, prices, and audit scores |
| `/api/subtensor/subnet/:netuid?network=finney\|test` | `GET` | Complete live telemetry, 12-rule audit, and generated artifacts for a single subnet |
| `/api/subtensor/audit/:netuid?network=finney\|test` | `GET` | Lightweight JSON security audit report for CI/CD hyperparameter guardrails |
| `/api/subtensor/convert?address=<ss58\|h160\|bytes32>` | `GET` | Bidirectional Bittensor SS58 / bytes32 / Subtensor EVM H160 converter |

---

## Architecture & Project Structure

```text
src/
├── app/
│   ├── api/subtensor/
│   │   ├── subnets/route.ts          # Batch live Subtensor RPC hydrator
│   │   ├── subnet/[netuid]/route.ts  # Single-subnet snapshot + codegen API
│   │   ├── audit/[netuid]/route.ts   # CI/CD 12-rule audit endpoint
│   │   └── convert/route.ts          # SS58 <-> EVM H160 address codec API
│   ├── globals.css                   # Precision daylight instrument theme tokens
│   ├── layout.tsx                    # IBM Plex Sans + IBM Plex Mono typography
│   └── page.tsx                      # Server Component URL deep-link entry
├── components/
│   ├── TensorBenchApp.tsx            # Split-bench workbench shell & accessible tabs
│   ├── TopTelemetryBar.tsx           # Network switcher & live RPC block ticker
│   ├── SubnetRail.tsx                # Live searchable/sortable subnet index
│   ├── DtaoShockLab.tsx              # AMM shock, EMA convergence & 2-hop migration
│   ├── YumaLiquidAlphaLab.tsx        # Yuma3 Liquid Alpha & Commit-Reveal bond lab
│   ├── HyperparameterAuditDiff.tsx   # 12-rule linter table & side-by-side diff
│   ├── CodegenEvmHub.tsx             # YAML/btcli/SDK codegen & EVM codec UI
│   └── RestApiExplorer.tsx           # Interactive live REST endpoint tester
└── lib/
    ├── subtensor-client.ts           # @polkadot/api WsProvider pool + TTL cache
    ├── dtao-engine.ts                # Constant-product AMM & moving-price math
    ├── yuma3-engine.ts               # Liquid Alpha sigmoid & bond EMA model
    ├── linter-engine.ts              # 12 deterministic security/economic rules
    ├── codegen-engine.ts             # Multi-language artifact generator
    ├── address-codec.ts              # SS58 / bytes32 / Frontier EVM H160 codec
    ├── types.ts                      # Strict TypeScript domain models
    └── __tests__/engines.test.ts     # Vitest mathematical & linter unit suite
```

## Documentation
- [Project Proposal & Rubric Alignment](docs/01_project_proposal.md)
- [Design System, Architecture & Live QA Report](docs/02_design_and_development.md)
- [Pitch Summary & Go-To-Market Strategy](docs/03_pitch_and_gtm.md)

## License
MIT
