# TensorBench — Short Pitch & Go-To-Market Summary

## 1. The Problem
Since Bittensor's **Dynamic TAO (dTAO)** upgrade, every subnet is simultaneously a decentralized AI network, a constant-product AMM liquidity pool (`SubnetTAO × SubnetAlphaIn = k`), and an economic game governed by `SubnetMovingPrice`, Yuma Consensus v3, Liquid Alpha, and Commit-Reveal hyperparameters.

Yet subnet founders, incubators (such as Bitstarter), and validator teams still manage multi-million-dollar pools using raw `btcli` flags and passive block explorers:
- No pre-flight tool forks live Finney reserves to stress-test whale unstake slippage or two-hop cross-subnet migration friction.
- No static linter catches misconfigured Commit-Reveal, Liquid Alpha bounds, immunity-to-tempo ratios, or weight rate limits before they leak emissions.
- Every developer writes boilerplate `@polkadot/api` storage decoders (`I96F32`, `u16` alpha tuples, `SubnetIdentitiesV3` hex strings) and SS58↔EVM H160 conversions from scratch.

## 2. The Solution: TensorBench
**TensorBench** is an open-source, zero-config engineering workbench connected directly to live **Bittensor Finney Mainnet & Testnet** Subtensor RPCs:
- **1-Click Live Subnet Forking**: Pulls real on-chain pool state for all 140+ Mainnet and 780+ Testnet subnets and runs deterministic AMM shock, EMA convergence, and cross-subnet migration simulations in an isolated `Sandbox Fork`.
- **Yuma3 Anti-Copying Lab**: Quantifies how enabling Commit-Reveal + calibrated Liquid Alpha suppresses lagging weight-copying validators.
- **12-Rule Hyperparameter Linter & Live Diff**: Audits real on-chain configurations, compares any two live subnets side-by-side, and generates exact `btcli` remediation commands.
- **Drop-In Interoperability**: Exports `subnet-spec.yaml`, Python/TypeScript/Solidity starter code, SS58↔EVM H160 conversions, and exposes live JSON REST endpoints (`/api/subtensor/*`) for CI/CD integration.

## 3. Target Users & Go-To-Market Strategy
1. **Phase 1 — Subnet Owners & Incubator Cohorts (Months 1–2)**:
   - Open-source GitHub release + hosted zero-login web tool + GitHub Action (`tensorbench-audit`) that runs our 12-rule linter against Testnet/Mainnet NetUIDs on every PR.
   - Partner directly with Bittensor incubators (e.g., Bitstarter) and active subnet engineering teams to include `subnet-spec.yaml` pre-flight audits in subnet launch checklists.
2. **Phase 2 — Validator & Liquidity Operations (Months 3–6)**:
   - Add webhook alerts for moving-price divergence (>15%), sudden pool depth drops, and hyperparameter changes (`CommitRevealWeightsEnabled`, `WeightsSetRateLimit`).
   - Publish `@tensorbench/sdk` (TypeScript + Python) wrapping the constant-product router, `I96F32` decoder, and Frontier EVM address codec.
3. **Phase 3 — Sustainable Open-Core Model (Months 6+)**:
   - Core web workbench, CLI linter, and public RPC connectors remain 100% free and MIT open-source.
   - Optional hosted enterprise tier for institutional validators, market makers, and subnet treasuries: dedicated archive-node historical backtesting, multi-subnet treasury rebalancing alerts, and SLA-backed REST endpoints.
