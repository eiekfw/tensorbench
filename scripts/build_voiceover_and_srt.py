import asyncio
import json
import os
import subprocess
from pathlib import Path
import edge_tts
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
SUBMISSION_DIR = ROOT / "submission"
SCRATCH_DIR = ROOT / ".demo_tmp"
SUBMISSION_DIR.mkdir(exist_ok=True)
SCRATCH_DIR.mkdir(exist_ok=True)

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = "en-US-AndrewNeural"
RATE = "+12%"

SEGMENTS = [
    (
        "seg1_hook",
        "Under Bittensor's Dynamic TAO upgrade, every subnet runs a live constant-product AMM pool, a moving-price emission controller, and Yuma3 consensus hyperparameters. Yet builders still lack a pre-flight workbench to stress-test liquidity shocks or audit live configs before capital is at risk. Meet TensorBench.",
    ),
    (
        "seg2_live_chain",
        "TensorBench connects directly to public OpenTensor Subtensor RPC nodes with zero mock chain data. We are streaming live Finney Mainnet telemetry across more than one hundred forty active dTAO pools, including SN1 Apex and SN44 Autonomy—and switching to Finney Testnet re-hydrates real on-chain pools in seconds.",
    ),
    (
        "seg3_shock_lab",
        "Selecting SN44 forks its live reserves into an isolated Sandbox Fork. Simulating a 1,500 TAO unstake shock computes exact constant-product slippage, spot impact, equilibrium emission drift, and a twenty-four tempo SubnetMovingPrice convergence curve alongside the full liquidity depth cliff. Below, the two-hop migration calculator models cross-subnet rebalancing friction.",
    ),
    (
        "seg4_yuma3",
        "In the Yuma3 and Liquid Alpha lab, TensorBench loads the subnet's real Commit-Reveal and alpha bounds. Activating Simulate Hardened Preset demonstrates how pairing Commit-Reveal with Liquid Alpha suppresses lagging weight-copying validators and restores dividends to honest evaluators.",
    ),
    (
        "seg5_audit_diff",
        "Next, our deterministic twelve-rule linter audits live on-chain hyperparameters, flagging weight-copying risk, pool thinness, and immunity-to-tempo mismatches with copy-ready btcli fixes. Below, teams can diff any two live subnets side-by-side.",
    ),
    (
        "seg6_codegen_api",
        "For instant adoption, TensorBench exports subnet-spec YAML, btcli scripts, Python SDK monitors, TypeScript Polkadot queries, and Solidity precompiles—plus a live SS58 to Frontier EVM H160 converter and a zero-auth JSON REST API for CI/CD pipelines.",
    ),
    (
        "seg7_closing",
        "Live Subtensor state, deterministic economic forensics, and instant verified configs—TensorBench is open-source infrastructure built for Bittensor's dTAO era.",
    ),
]


def fmt_srt_time(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    h = ms_total // 3_600_000
    m = (ms_total % 3_600_000) // 60_000
    s = (ms_total % 60_000) // 1000
    ms = ms_total % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def get_audio_duration(path: Path) -> float:
    proc = subprocess.run(
        [FFMPEG, "-i", str(path)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    for line in proc.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = part.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    raise RuntimeError(f"Could not parse duration for {path}")


def chunk_words_to_captions(word_events: list[dict], offset_sec: float) -> list[tuple[float, float, str]]:
    """Group word events into clean readable 9-12 word subtitle cues."""
    captions: list[tuple[float, float, str]] = []
    buf: list[dict] = []
    for ev in word_events:
        buf.append(ev)
        text_so_far = " ".join(w["text"] for w in buf)
        ends_sentence = ev["text"].endswith((".", "!", "?", ":", ";"))
        if len(buf) >= 11 or len(text_so_far) >= 68 or (ends_sentence and len(buf) >= 5):
            start = offset_sec + buf[0]["start"]
            end = offset_sec + buf[-1]["end"]
            captions.append((start, max(start + 0.6, end), text_so_far))
            buf = []
    if buf:
        start = offset_sec + buf[0]["start"]
        end = offset_sec + buf[-1]["end"]
        captions.append((start, max(start + 0.6, end), " ".join(w["text"] for w in buf)))
    return captions


async def synthesize_all():
    gap_sec = 0.45
    timeline = []
    all_captions: list[tuple[float, float, str]] = []
    cursor = 0.4  # 0.4s clean lead-in

    for seg_id, text in SEGMENTS:
        mp3_path = SCRATCH_DIR / f"{seg_id}.mp3"
        wav_path = SCRATCH_DIR / f"{seg_id}.wav"
        communicate = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
        word_events: list[dict] = []
        with open(mp3_path, "wb") as f:
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    start_s = chunk["offset"] / 10_000_000.0
                    dur_s = chunk["duration"] / 10_000_000.0
                    word_events.append(
                        {"text": chunk["text"], "start": start_s, "end": start_s + dur_s}
                    )

        # Convert to 48kHz stereo WAV for exact gap-accurate concatenation
        subprocess.run(
            [
                FFMPEG,
                "-y",
                "-i",
                str(mp3_path),
                "-ar",
                "48000",
                "-ac",
                "2",
                str(wav_path),
            ],
            check=True,
            capture_output=True,
        )
        dur = get_audio_duration(wav_path)
        all_captions.extend(chunk_words_to_captions(word_events, cursor))
        timeline.append(
            {
                "id": seg_id,
                "start": round(cursor, 3),
                "duration": round(dur, 3),
                "end": round(cursor + dur, 3),
                "wav": str(wav_path),
                "text": text,
            }
        )
        cursor += dur + gap_sec

    total_duration = round(cursor + 0.8, 3)

    # Write standalone SRT file
    srt_lines = []
    for idx, (s, e, txt) in enumerate(all_captions, start=1):
        srt_lines.append(f"{idx}\n{fmt_srt_time(s)} --> {fmt_srt_time(e)}\n{txt}\n")
    srt_path = SUBMISSION_DIR / "subtitles.srt"
    srt_path.write_text("\n".join(srt_lines), encoding="utf-8")

    # Build combined voiceover WAV using adelay + amix + loudnorm
    inputs = []
    filter_parts = []
    mix_labels = []
    for i, seg in enumerate(timeline):
        inputs.extend(["-i", seg["wav"]])
        delay_ms = int(round(seg["start"] * 1000))
        filter_parts.append(f"[{i}:a]adelay={delay_ms}|{delay_ms}[a{i}]")
        mix_labels.append(f"[a{i}]")

    # Add gentle warm ambient synth pad (low volume -28dB, fades in/out smoothly)
    filter_parts.append(
        f"aevalsrc='0.015*sin(2*PI*130.81*t)+0.012*sin(2*PI*196.00*t)+0.009*sin(2*PI*246.94*t)+0.006*sin(2*PI*329.63*t)':s=48000:d={total_duration},"
        f"lowpass=f=480,afade=t=in:st=0:d=2.0,afade=t=out:st={max(0, total_duration - 2.5):.2f}:d=2.5,volume=0.35[bgm]"
    )
    filter_parts.append(
        f"{''.join(mix_labels)}amix=inputs={len(timeline)}:normalize=0[voice_raw];"
        f"[voice_raw]loudnorm=I=-16:TP=-1.5:LRA=9[voice_norm];"
        f"[voice_norm][bgm]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95[outa]"
    )

    mixed_wav = SCRATCH_DIR / "master_audio.wav"
    subprocess.run(
        [
            FFMPEG,
            "-y",
            *inputs,
            "-filter_complex",
            ";".join(filter_parts),
            "-map",
            "[outa]",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-t",
            f"{total_duration:.3f}",
            str(mixed_wav),
        ],
        check=True,
        capture_output=True,
    )

    meta = {
        "voice": VOICE,
        "total_duration": total_duration,
        "segments": timeline,
        "caption_count": len(all_captions),
        "master_audio": str(mixed_wav),
    }
    (SCRATCH_DIR / "timeline.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Synthesized {len(timeline)} segments, total duration = {total_duration:.2f}s, captions = {len(all_captions)}")
    for seg in timeline:
        print(f"  {seg['id']}: {seg['start']:.2f}s -> {seg['end']:.2f}s ({seg['duration']:.2f}s)")


if __name__ == "__main__":
    asyncio.run(synthesize_all())
