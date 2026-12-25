from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "submission" / "cover.png"
OUT_PATH.parent.mkdir(exist_ok=True)

COVER_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1920px;
    height: 1080px;
    overflow: hidden;
    font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    background: #F4F6F9;
    color: #0D1B2A;
    position: relative;
  }
  /* Subtle architectural blueprint drafting grid */
  .grid-bg {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(to right, rgba(13, 27, 42, 0.05) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(13, 27, 42, 0.05) 1px, transparent 1px);
    background-size: 64px 64px;
  }
  /* Top navy telemetry bar echoing the live web instrument */
  .top-bar {
    position: relative;
    z-index: 2;
    height: 84px;
    background: #0D1B2A;
    border-bottom: 3px solid #0052FF;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 72px;
    color: #FFFFFF;
  }
  .top-left {
    display: flex;
    align-items: center;
    gap: 18px;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 20px;
    color: #DCE6F2;
  }
  .live-pill {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    background: rgba(11, 122, 92, 0.22);
    border: 1.5px solid #22C59B;
    color: #5CE6C2;
    padding: 8px 18px;
    border-radius: 6px;
    font-size: 18px;
    font-weight: 600;
  }
  .dot {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: #22C59B;
  }
  .track-badge {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 19px;
    font-weight: 600;
    color: #9BB8DC;
    border: 1.5px solid #2A4361;
    background: #13253A;
    padding: 9px 20px;
    border-radius: 6px;
  }

  .main {
    position: relative;
    z-index: 2;
    display: grid;
    grid-template-columns: 1.08fr 0.92fr;
    gap: 56px;
    padding: 76px 72px 64px 72px;
    height: calc(1080px - 84px);
    align-items: center;
  }

  /* Left editorial hero */
  .brand-lockup {
    display: flex;
    align-items: center;
    gap: 24px;
    margin-bottom: 36px;
  }
  .logo-box {
    width: 92px;
    height: 92px;
    border-radius: 14px;
    background: #0D1B2A;
    border: 2px solid #2C4663;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 14px 36px rgba(13, 27, 42, 0.16);
  }
  .brand-name {
    font-size: 86px;
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1;
    color: #0D1B2A;
  }
  .brand-sub {
    margin-top: 8px;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 21px;
    font-weight: 600;
    color: #0052FF;
  }
  .headline {
    font-size: 46px;
    font-weight: 600;
    line-height: 1.22;
    letter-spacing: -0.02em;
    color: #0D1B2A;
    max-width: 880px;
    margin-bottom: 26px;
  }
  .subcopy {
    font-size: 24px;
    line-height: 1.5;
    color: #415266;
    max-width: 840px;
    margin-bottom: 44px;
  }
  .pillars {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
    max-width: 840px;
  }
  .pillar {
    background: #FFFFFF;
    border: 1.5px solid #D5DDE6;
    border-left: 5px solid #0052FF;
    padding: 20px 24px;
  }
  .pillar.emerald { border-left-color: #0B7A5C; }
  .pillar.amber { border-left-color: #B56700; }
  .pillar.navy { border-left-color: #0D1B2A; }
  .pillar-title {
    font-size: 21px;
    font-weight: 700;
    color: #0D1B2A;
    margin-bottom: 6px;
  }
  .pillar-desc {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 16px;
    color: #52657A;
  }

  /* Right bespoke quantitative vector graphic (NOT a UI screenshot) */
  .diagram-panel {
    background: #FFFFFF;
    border: 2px solid #CBD5E1;
    box-shadow: 0 24px 64px rgba(13, 27, 42, 0.10);
    padding: 36px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .diag-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1.5px solid #E2E8F0;
    padding-bottom: 18px;
  }
  .diag-title {
    font-size: 22px;
    font-weight: 700;
    color: #0D1B2A;
  }
  .diag-formula {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 18px;
    font-weight: 600;
    color: #0052FF;
    background: #EFF5FF;
    border: 1px solid #C2D6FF;
    padding: 6px 14px;
    border-radius: 4px;
  }
  .metrics-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    border: 1.5px solid #E2E8F0;
    background: #F8FAFC;
  }
  .metric-cell {
    padding: 18px 20px;
    border-right: 1.5px solid #E2E8F0;
  }
  .metric-cell:last-child { border-right: none; }
  .metric-k {
    font-size: 15px;
    color: #52657A;
    margin-bottom: 6px;
  }
  .metric-v {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 20px;
    font-weight: 600;
    color: #0D1B2A;
    white-space: nowrap;
  }
  .metric-v.green { color: #0B7A5C; }
  .metric-v.cobalt { color: #0052FF; }
  .footer-strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 12px;
    border-top: 1.5px solid #E2E8F0;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 14px;
    color: #52657A;
    white-space: nowrap;
  }
</style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="top-bar">
    <div class="top-left">
      <span class="live-pill"><span class="dot"></span>FINNEY MAINNET &amp; TESTNET RPC</span>
      <span>node-subtensor v602</span>
    </div>
    <div class="track-badge">2026 BITTENSOR GLOBAL HACKATHON · TRACK 2</div>
  </div>

  <div class="main">
    <div>
      <div class="brand-lockup">
        <div class="logo-box">
          <svg width="54" height="54" viewBox="0 0 24 24" fill="none">
            <path d="M4 7H20M12 7V20M7 12L12 7L17 12" stroke="#4DA3FF" stroke-width="2.3" stroke-linecap="square"/>
            <circle cx="12" cy="19" r="2.2" fill="#22C59B"/>
          </svg>
        </div>
        <div>
          <div class="brand-name">TensorBench</div>
          <div class="brand-sub">Bittensor dTAO Forensics &amp; Subnet Fork Workbench</div>
        </div>
      </div>

      <h1 class="headline">
        Fork any live Bittensor subnet to stress-test dTAO liquidity, audit hyperparameters, and ship verified configs.
      </h1>
      <p class="subcopy">
        Zero mock chain data. Real-time Substrate RPC hydration across Finney Mainnet and Testnet with deterministic AMM shock modeling, Yuma3 Liquid Alpha defense simulation, and instant SDK &amp; btcli codegen.
      </p>

      <div class="pillars">
        <div class="pillar">
          <div class="pillar-title">dTAO AMM Shock Lab</div>
          <div class="pillar-desc">Slippage cliffs · EMA convergence · 2-hop routing</div>
        </div>
        <div class="pillar emerald">
          <div class="pillar-title">Yuma3 &amp; Liquid Alpha</div>
          <div class="pillar-desc">Honest vs copycat validator bond trajectories</div>
        </div>
        <div class="pillar amber">
          <div class="pillar-title">12-Rule Security Linter</div>
          <div class="pillar-desc">Static config audit · Live subnet side-by-side diff</div>
        </div>
        <div class="pillar navy">
          <div class="pillar-title">Codegen, EVM &amp; REST API</div>
          <div class="pillar-desc">subnet-spec.yaml · btcli · SS58↔H160 · JSON API</div>
        </div>
      </div>
    </div>

    <div class="diagram-panel">
      <div class="diag-header">
        <div class="diag-title">dTAO Equilibrium &amp; Yuma3 Bond Telemetry</div>
        <div class="diag-formula">R_TAO × R_α = k</div>
      </div>

      <!-- Bespoke Vector Oscilloscope Graphic -->
      <svg viewBox="0 0 740 370" width="100%" height="370" style="display:block; background:#0D1B2A; border-radius:4px;">
        <defs>
          <linearGradient id="areaCobalt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0052FF" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#0052FF" stop-opacity="0.02"/>
          </linearGradient>
          <linearGradient id="areaEmerald" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#22C59B" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#22C59B" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <!-- Gridlines -->
        <g stroke="#1E344D" stroke-width="1">
          <line x1="56" y1="50" x2="700" y2="50"/>
          <line x1="56" y1="115" x2="700" y2="115"/>
          <line x1="56" y1="180" x2="700" y2="180"/>
          <line x1="56" y1="245" x2="700" y2="245"/>
          <line x1="56" y1="310" x2="700" y2="310"/>
          <line x1="180" y1="40" x2="180" y2="310"/>
          <line x1="350" y1="40" x2="350" y2="310"/>
          <line x1="520" y1="40" x2="520" y2="310"/>
          <line x1="690" y1="40" x2="690" y2="310"/>
        </g>

        <!-- Post-shock Spot baseline -->
        <line x1="56" y1="120" x2="700" y2="120" stroke="#4DA3FF" stroke-width="2.5" stroke-dasharray="8 7"/>

        <!-- Honest Validator Bond Curve (Emerald) -->
        <path d="M56,280 C150,210 240,145 360,108 C470,76 585,68 700,64 L700,310 L56,310 Z" fill="url(#areaEmerald)"/>
        <path d="M56,280 C150,210 240,145 360,108 C470,76 585,68 700,64" fill="none" stroke="#22C59B" stroke-width="4.5"/>

        <!-- MovingPrice EMA Convergence Curve (Cobalt) -->
        <path d="M56,198 C165,172 280,148 420,134 C540,124 620,122 700,121 L700,310 L56,310 Z" fill="url(#areaCobalt)"/>
        <path d="M56,198 C165,172 280,148 420,134 C540,124 620,122 700,121" fill="none" stroke="#4DA3FF" stroke-width="4"/>

        <!-- Copycat Lagging Bond Curve (Crimson dashed) -->
        <path d="M56,286 C175,274 300,262 435,256 C550,252 630,250 700,248" fill="none" stroke="#F87171" stroke-width="3.5" stroke-dasharray="9 6"/>

        <!-- Highlight nodes -->
        <circle cx="360" cy="108" r="7" fill="#22C59B" stroke="#0D1B2A" stroke-width="3"/>
        <circle cx="520" cy="126" r="7" fill="#4DA3FF" stroke="#0D1B2A" stroke-width="3"/>
        <circle cx="520" cy="253" r="7" fill="#F87171" stroke="#0D1B2A" stroke-width="3"/>

        <!-- Labels -->
        <g font-family="IBM Plex Mono, monospace" font-size="14" fill="#DCE6F2">
          <rect x="74" y="20" width="212" height="28" rx="4" fill="#13263B" stroke="#22C59B"/>
          <text x="88" y="39" fill="#5CE6C2">Honest Bond B_ij(t)</text>

          <rect x="302" y="20" width="212" height="28" rx="4" fill="#13263B" stroke="#4DA3FF"/>
          <text x="316" y="39" fill="#93C5FD">MovingPrice EMA (τ)</text>

          <rect x="530" y="20" width="166" height="28" rx="4" fill="#13263B" stroke="#F87171"/>
          <text x="544" y="39" fill="#FCA5A5">Copycat Lag</text>
        </g>

        <!-- Axis labels -->
        <g font-family="IBM Plex Mono, monospace" font-size="13" fill="#7E97B3">
          <text x="56" y="340">T+0</text>
          <text x="170" y="340">T+6</text>
          <text x="338" y="340">T+12</text>
          <text x="508" y="340">T+18</text>
          <text x="662" y="340">T+24</text>
        </g>
      </svg>

      <div class="metrics-row">
        <div class="metric-cell">
          <div class="metric-k">Live Networks</div>
          <div class="metric-v cobalt">Finney + Test</div>
        </div>
        <div class="metric-cell">
          <div class="metric-k">Security Rules</div>
          <div class="metric-v green">12 Static Checks</div>
        </div>
        <div class="metric-cell">
          <div class="metric-k">Artifacts</div>
          <div class="metric-v">YAML / btcli / SDK</div>
        </div>
      </div>

      <div class="footer-strip">
        <span>@polkadot/api · Next.js 16 · Open-Source MIT</span>
        <span>Developer Tools &amp; Infrastructure</span>
      </div>
    </div>
  </div>
</body>
</html>
"""

with sync_playwright() as p:
    try:
        browser = p.chromium.launch(channel="msedge")
    except Exception:
        browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    page.set_content(COVER_HTML, wait_until="networkidle")
    page.screenshot(path=str(OUT_PATH), full_page=False)
    browser.close()

print(f"Generated standalone 1920x1080 cover at {OUT_PATH}")
