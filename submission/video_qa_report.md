# TensorBench — Demo Video & Submission Media QA Report

## 1. Stream & Technical Spec Verification (`submission/demo.mp4`)

Verified via FFmpeg stream probe (`imageio-ffmpeg` `ffmpeg-win-x86_64-v9.0.2.exe`):

| Requirement | Official Spec | Verified Actual Output | Status |
| :--- | :--- | :--- | :---: |
| **Recording Source** | Real live browser operation (no slides/mockups) | Live Playwright Chromium (`msedge`) 1920×1080 capture of production `http://localhost:3000` connected to live Finney Mainnet (`#9,798,573`) & Testnet (`#8,736,925`) | **PASS** |
| **Duration** | `90–120 seconds` | `00:01:56.05` (`116.05s`) | **PASS** |
| **Resolution & Aspect** | `1920×1080` (`16:9`) | `1920×1080 [SAR 1:1 DAR 16:9]` (progressive) | **PASS** |
| **Frame Rate** | `30 FPS` | `30 fps (30 tbr)` | **PASS** |
| **Video Codec** | `MP4 (H.264)` | `h264 (High) (avc1)`, `yuv420p`, `1116 kb/s`, `+faststart` | **PASS** |
| **Audio Codec & Rate** | `AAC 48 kHz` | `aac (LC) (mp4a)`, `48000 Hz`, `stereo`, `192 kb/s` | **PASS** |
| **Voiceover & Loudness** | Clear English narration, balanced BGM | Natural Edge TTS (`en-US-AndrewNeural`), EBU R128 `-16 LUFS` loudnorm, subtle `-28 dB` ambient pad | **PASS** |
| **Subtitles** | Burned-in + standalone `.srt`, exact match | 34 punctuated cues synced to segment timelines; native `1920×1080` ASS (`30px` white on dark navy pill, `MarginV=22`) + standalone `submission/subtitles.srt` | **PASS** |
| **File Size** | Clean web-ready deliverable | `18.22 MB` | **PASS** |

---

## 2. Visual Frame Extraction Audit (6 Sampled Frames)

All 6 verification frames extracted from the final encoded `submission/demo.mp4` were visually inspected at full resolution:

| Frame | Timestamp | Verified Visual Content & Layout Check | Status |
| :--- | :---: | :--- | :---: |
| **Frame 1** | `00:06` | Live Finney Mainnet `#9,798,573`, 143 pools, `1,834,735 τ`, SN44 Autonomy telemetry ledger, compact bottom subtitle pill, zero black bars or clipping | **PASS** |
| **Frame 2** | `00:24` | Live network toggle cursor clicking `Finney Testnet` right on narration cue, clean typography and spacing | **PASS** |
| **Frame 3** | `00:44` | `1,500 τ` Unstake Shock active (`2.59% execution slippage`, `-5.12% spot shift`), both Recharts SVG charts (`SubnetMovingPrice EMA Convergence` & `Liquidity Depth`) crisp and unobstructed | **PASS** |
| **Frame 4** | `01:04` | `Yuma3 & Liquid Alpha` tab showing live SN44 parameters and 24-epoch Bond Accumulation chart (`Honest` vs `Lagging Copycat`) cleanly framed above subtitle bar | **PASS** |
| **Frame 5** | `01:20` | `Hyperparameter Audit & Diff` 12-rule `table-fixed` table (`CR-01 Critical`, `LA-02/LA-03 Warning`, `AMM-04 Pass`) with wrapped `btcli` fix commands and `Live Side-by-Side Subnet Diff` below, zero horizontal clipping | **PASS** |
| **Frame 6** | `01:38` | `Codegen & EVM Interop` showing generated Python SDK monitor and live `SS58 ↔ EVM H160` Frontier conversion (`5Ha1yegRNUq...W5MXz`) + Subtensor Precompiles card | **PASS** |

*Note*: During first-pass visual inspection, SRT-default libass scaling produced oversized subtitles; fixed immediately by converting to native `PlayResX: 1920 / PlayResY: 1080` ASS styling with full script punctuation and re-verifying all 6 v2 frames.

---

## 3. Standalone Cover Artwork Audit (`submission/cover.png`)

- **Dimensions**: Exact `1920×1080` (`16:9` PNG), independently designed in HTML/CSS + bespoke SVG vector oscilloscope (zero video screenshot capture).
- **Brand Consistency**: Matches TensorBench's Swiss Daylight Instrument palette (`#F4F6F9`, `#0D1B2A`, `#0052FF`, `#0B7A5C`) and `IBM Plex Sans / IBM Plex Mono` typography.
- **Visual Verification**: Inspected at full resolution after tightening `.metric-v` and footer strip spacing—zero awkward line breaks, crisp hierarchy, clear Track 2 & live RPC callouts.

---

## 4. Final Submission Package Verification (`submission/`)

- [x] `submission/demo.mp4` — 1920×1080, 30 FPS, H.264/AAC 48 kHz, `116.05s`, real live browser capture with English voiceover & burned subtitles
- [x] `submission/cover.png` — Independently designed 1920×1080 cover poster
- [x] `submission/subtitles.srt` — Synchronized standalone English subtitle file (34 cues)
- [x] `submission/voiceover_script.md` — Complete English narration script
- [x] `submission/video_qa_report.md` — Stream probe, frame audit, and final QA sign-off
