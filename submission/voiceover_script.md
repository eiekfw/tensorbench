# TensorBench — Demo Video Voiceover Script (English)

- **Target Duration**: 95–115 seconds (strictly inside 90–120s spec)
- **Voice**: Natural English narration (`en-US-AndrewNeural` via Edge TTS)
- **Tone**: Crisp, confident protocol-engineering walkthrough explaining the engineering impact of each live interaction

---

### Segment 1 — Hook, Brand & dTAO Problem (0:00 – ~0:14)
> Under Bittensor's Dynamic TAO upgrade, every subnet runs a live constant-product AMM pool, a moving-price emission controller, and Yuma3 consensus hyperparameters. Yet builders still lack a pre-flight workbench to stress-test liquidity shocks or audit live configs before capital is at risk. Meet TensorBench.

### Segment 2 — Live Finney Mainnet & Testnet Telemetry (~0:14 – ~0:30)
> TensorBench connects directly to public OpenTensor Subtensor RPC nodes with zero mock chain data. We are streaming live Finney Mainnet telemetry across more than one hundred forty active dTAO pools, including SN1 Apex and SN44 Autonomy—and switching to Finney Testnet re-hydrates real on-chain pools in seconds.

### Segment 3 — dTAO Shock Lab & Cross-Subnet Migration (~0:30 – ~0:50)
> Selecting SN44 forks its live reserves into an isolated Sandbox Fork. Simulating a 1,500 TAO unstake shock computes exact constant-product slippage, spot impact, equilibrium emission drift, and a twenty-four tempo SubnetMovingPrice convergence curve alongside the full liquidity depth cliff. Below, the two-hop migration calculator models cross-subnet rebalancing friction.

### Segment 4 — Yuma3 Liquid Alpha & Commit-Reveal Defense (~0:50 – ~1:05)
> In the Yuma3 and Liquid Alpha lab, TensorBench loads the subnet's real Commit-Reveal and alpha bounds. Activating Simulate Hardened Preset demonstrates how pairing Commit-Reveal with Liquid Alpha suppresses lagging weight-copying validators and restores dividends to honest evaluators.

### Segment 5 — 12-Rule Hyperparameter Linter & Live Diff (~1:05 – ~1:21)
> Next, our deterministic twelve-rule linter audits live on-chain hyperparameters, flagging weight-copying risk, pool thinness, and immunity-to-tempo mismatches with copy-ready btcli fixes. Below, teams can diff any two live subnets side-by-side.

### Segment 6 — Codegen, EVM Codec & Open REST API (~1:21 – ~1:38)
> For instant adoption, TensorBench exports subnet-spec YAML, btcli scripts, Python SDK monitors, TypeScript Polkadot queries, and Solidity precompiles—plus a live SS58 to Frontier EVM H160 converter and a zero-auth JSON REST API for CI/CD pipelines.

### Segment 7 — Closing Value Proposition (~1:38 – ~1:46)
> Live Subtensor state, deterministic economic forensics, and instant verified configs—TensorBench is open-source infrastructure built for Bittensor's dTAO era.
