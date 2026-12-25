import json
import os
import shutil
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
SUBMISSION_DIR = ROOT / "submission"
SCRATCH_DIR = ROOT / ".demo_tmp"
FRAMES_DIR = SCRATCH_DIR / "qa_frames"
FRAMES_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
APP_URL = "http://localhost:3000"


def warm_up_caches():
    """Warm up both Finney Mainnet and Testnet caches so live browser demo has zero spinner lag."""
    for net in ("finney", "test"):
        url = f"{APP_URL}/api/subtensor/subnets?network={net}"
        print(f"Warming up {url} ...")
        with urllib.request.urlopen(url, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            print(f"  {net}: block #{data['meta']['blockNumber']}, {data['count']} subnets")


def wait_until_t(t0: float, target_sec: float):
    rem = target_sec - (time.perf_counter() - t0)
    if rem > 0:
        time.sleep(rem)


def smooth_scroll(page, target_y: int, steps: int = 18, step_delay: float = 0.03):
    current_y = page.evaluate("window.scrollY")
    for i in range(1, steps + 1):
        y = current_y + (target_y - current_y) * (i / steps)
        page.evaluate(f"window.scrollTo(0, {int(y)})")
        time.sleep(step_delay)


def inject_cursor_highlight(page):
    """Inject a crisp non-intrusive cursor dot so viewers clearly follow real clicks in 1080p video."""
    page.evaluate(
        """() => {
        if (document.getElementById('tb-demo-cursor')) return;
        const c = document.createElement('div');
        c.id = 'tb-demo-cursor';
        c.style.cssText = 'position:fixed;width:16px;height:16px;border-radius:50%;background:rgba(0,82,255,0.28);border:2px solid #0052FF;pointer-events:none;z-index:999999;transform:translate(-50%,-50%);transition:transform 0.08s ease-out;left:-40px;top:-40px;';
        document.body.appendChild(c);
        window.addEventListener('mousemove', e => {
          c.style.left = e.clientX + 'px';
          c.style.top = e.clientY + 'px';
        });
        window.addEventListener('mousedown', () => {
          c.style.transform = 'translate(-50%,-50%) scale(1.45)';
          c.style.background = 'rgba(0,82,255,0.55)';
        });
        window.addEventListener('mouseup', () => {
          c.style.transform = 'translate(-50%,-50%) scale(1)';
          c.style.background = 'rgba(0,82,255,0.28)';
        });
      }"""
    )


def move_and_click(page, locator, pause_after: float = 0.6):
    box = locator.bounding_box()
    if box:
        cx = box["x"] + box["width"] / 2
        cy = box["y"] + box["height"] / 2
        page.mouse.move(cx, cy, steps=14)
        time.sleep(0.18)
        page.mouse.click(cx, cy)
    else:
        locator.click()
    time.sleep(pause_after)


def record_live_browser(timeline: dict) -> Path:
    segs = {s["id"]: s for s in timeline["segments"]}
    total_dur = float(timeline["total_duration"])

    video_dir = SCRATCH_DIR / "raw_video"
    if video_dir.exists():
        shutil.rmtree(video_dir)
    video_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="msedge", headless=True)
        except Exception:
            browser = p.chromium.launch(channel="chrome", headless=True)

        # Pre-load once in a clean context or immediately navigate and wait before timing?
        # Even better: record_video starts on context creation, so we wait for load, mark exact trim_start!
        context = browser.new_context(
            viewport={"width": 1920, "height": 1080},
            device_scale_factor=1,
            record_video_dir=str(video_dir),
            record_video_size={"width": 1920, "height": 1080},
        )
        page = context.new_page()
        rec_start = time.perf_counter()

        page.goto(APP_URL, wait_until="networkidle")
        # Wait until live SN44 reserves appear (cache is warm so this takes <1s)
        page.wait_for_selector("text=Sandbox Fork", timeout=20000)
        inject_cursor_highlight(page)
        time.sleep(0.35)

        # Record exact offset when the clean live UI is ready (trim pre-load frames in FFmpeg!)
        trim_start = time.perf_counter() - rec_start
        t0 = time.perf_counter()
        print(f"Live UI ready at +{trim_start:.2f}s; starting choreographed walkthrough...")

        # --- SEG 1: Hook & Overview ---
        s1 = segs["seg1_hook"]
        # Gently move cursor over top live telemetry bar & ecosystem pulse
        page.mouse.move(480, 120, steps=20)
        wait_until_t(t0, s1["start"] + 4.5)
        page.mouse.move(1320, 120, steps=22)
        wait_until_t(t0, s1["start"] + 9.0)
        smooth_scroll(page, 260, steps=20, step_delay=0.03)
        wait_until_t(t0, s1["end"] - 1.5)
        smooth_scroll(page, 0, steps=16, step_delay=0.03)
        wait_until_t(t0, segs["seg2_live_chain"]["start"])

        # --- SEG 2: Live Mainnet & Testnet Telemetry ---
        s2 = segs["seg2_live_chain"]
        sn1_btn = page.locator("aside button", has_text="SN1 Apex").first
        move_and_click(page, sn1_btn, pause_after=2.2)
        sn44_btn = page.locator("aside button", has_text="SN44 Autonomy").first
        move_and_click(page, sn44_btn, pause_after=2.0)

        # Switch to Finney Testnet (already warmed in cache!)
        testnet_btn = page.get_by_role("button", name="Finney Testnet")
        move_and_click(page, testnet_btn, pause_after=3.4)
        mainnet_btn = page.get_by_role("button", name="Finney Mainnet")
        move_and_click(page, mainnet_btn, pause_after=1.8)
        # Ensure SN44 is selected
        sn44_pin = page.locator("aside button", has_text="SN44 Autonomy").first
        if sn44_pin.count() > 0:
            move_and_click(page, sn44_pin, pause_after=0.8)
        wait_until_t(t0, segs["seg3_shock_lab"]["start"])

        # --- SEG 3: dTAO Shock Lab & Cross-Subnet Migration ---
        s3 = segs["seg3_shock_lab"]
        preset_1500 = page.get_by_role("button", name="1,500 τ")
        move_and_click(page, preset_1500, pause_after=2.4)
        stake_btn = page.get_by_role("button", name="Stake Injection (Buy α)")
        move_and_click(page, stake_btn, pause_after=2.2)
        unstake_btn = page.get_by_role("button", name="Unstake Shock (Sell α)")
        move_and_click(page, unstake_btn, pause_after=1.8)

        # Scroll down to show both EMA Convergence & Slippage Depth charts + Cross-Subnet Migration
        smooth_scroll(page, 560, steps=22, step_delay=0.03)
        wait_until_t(t0, s3["start"] + 13.5)
        smooth_scroll(page, 820, steps=16, step_delay=0.03)
        mig_select = page.locator("#migration-target")
        if mig_select.count() > 0:
            opts = mig_select.locator("option").all()
            if len(opts) > 2:
                val = opts[2].get_attribute("value")
                if val:
                    mig_select.select_option(val)
        wait_until_t(t0, segs["seg4_yuma3"]["start"] - 0.5)

        # --- SEG 4: Yuma3 & Liquid Alpha ---
        smooth_scroll(page, 0, steps=16, step_delay=0.025)
        yuma_tab = page.get_by_role("tab", name="Yuma3 & Liquid Alpha")
        move_and_click(page, yuma_tab, pause_after=3.5)
        smooth_scroll(page, 210, steps=14, step_delay=0.025)
        wait_until_t(t0, segs["seg4_yuma3"]["start"] + 6.5)
        hardened_btn = page.get_by_role("button", name="Simulate Hardened Preset")
        move_and_click(page, hardened_btn, pause_after=2.0)
        wait_until_t(t0, segs["seg5_audit_diff"]["start"] - 0.4)

        # --- SEG 5: 12-Rule Hyperparameter Linter & Diff ---
        smooth_scroll(page, 0, steps=14, step_delay=0.025)
        audit_tab = page.get_by_role("tab", name="Hyperparameter Audit & Diff")
        move_and_click(page, audit_tab, pause_after=2.5)
        crit_btn = page.locator("button", has_text="Critical (").first
        if crit_btn.count() > 0:
            move_and_click(page, crit_btn, pause_after=2.4)
        all_btn = page.locator("button", has_text="All (12)").first
        if all_btn.count() > 0:
            move_and_click(page, all_btn, pause_after=1.4)
        smooth_scroll(page, 680, steps=22, step_delay=0.03)
        diff_select = page.locator('select[aria-label="Select subnet to compare against"]')
        if diff_select.count() > 0:
            opts = diff_select.locator("option").all()
            if len(opts) > 3:
                val = opts[3].get_attribute("value")
                if val:
                    diff_select.select_option(val)
        wait_until_t(t0, segs["seg6_codegen_api"]["start"] - 0.4)

        # --- SEG 6: Codegen, EVM Codec & Public REST API ---
        smooth_scroll(page, 0, steps=16, step_delay=0.025)
        codegen_tab = page.get_by_role("tab", name="Codegen & EVM Interop")
        move_and_click(page, codegen_tab, pause_after=2.0)
        btcli_tab = page.get_by_role("button", name="btcli Remediation")
        move_and_click(page, btcli_tab, pause_after=2.0)
        py_tab = page.get_by_role("button", name="Python SDK")
        move_and_click(page, py_tab, pause_after=1.8)
        smooth_scroll(page, 460, steps=16, step_delay=0.025)
        evm_btn = page.get_by_role("button", name="Test EVM H160 → SS58")
        move_and_click(page, evm_btn, pause_after=2.4)

        smooth_scroll(page, 0, steps=14, step_delay=0.025)
        api_tab = page.get_by_role("tab", name="Public REST API")
        move_and_click(page, api_tab, pause_after=1.0)
        send_btn = page.get_by_role("button", name="Send Live Request")
        move_and_click(page, send_btn, pause_after=2.5)
        wait_until_t(t0, segs["seg7_closing"]["start"] - 0.3)

        # --- SEG 7: Closing Live Hero Frame ---
        shock_tab = page.get_by_role("tab", name="dTAO Shock Lab")
        move_and_click(page, shock_tab, pause_after=1.2)
        smooth_scroll(page, 180, steps=16, step_delay=0.03)
        wait_until_t(t0, total_dur + 0.8)

        video_path = Path(page.video.path())
        context.close()
        browser.close()

    # Save trim_start metadata
    (SCRATCH_DIR / "recording_meta.json").write_text(
        json.dumps({"raw_video": str(video_path), "trim_start": round(trim_start, 3)}, indent=2),
        encoding="utf-8",
    )
    print(f"Recorded raw browser video: {video_path} (trim_start={trim_start:.2f}s)")
    return video_path


def compose_final_mp4(raw_video: Path, trim_start: float, timeline: dict):
    master_audio = Path(timeline["master_audio"])
    total_dur = float(timeline["total_duration"])
    srt_path = SUBMISSION_DIR / "subtitles.srt"
    out_mp4 = SUBMISSION_DIR / "demo.mp4"

    # Copy SRT to local relative path inside SCRATCH_DIR so FFmpeg subtitles filter never trips on Windows drive colons
    rel_srt = "subtitles_burn.srt"
    shutil.copyfile(srt_path, SCRATCH_DIR / rel_srt)

    subtitle_style = (
        "FontName=Segoe UI,FontSize=20,PrimaryColour=&H00FFFFFF,"
        "OutlineColour=&H000D1B2A,BackColour=&HC80D1B2A,BorderStyle=4,"
        "Outline=1,Shadow=0,Bold=1,Alignment=2,MarginV=26"
    )
    vf = (
        f"scale=1920:1080:force_original_aspect_ratio=decrease,"
        f"pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=#F4F6F9,"
        f"setsar=1,fps=30,"
        f"subtitles='{rel_srt}':force_style='{subtitle_style}'"
    )

    cmd = [
        FFMPEG,
        "-y",
        "-ss",
        f"{trim_start:.3f}",
        "-i",
        str(raw_video.resolve()),
        "-i",
        str(master_audio.resolve()),
        "-vf",
        vf,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-profile:v",
        "high",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "30",
        "-c:a",
        "aac",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        "-t",
        f"{total_dur:.3f}",
        "-shortest",
        str(out_mp4.resolve()),
    ]
    print("Composing final 1920x1080 30FPS H.264/AAC MP4 with burned subtitles...")
    proc = subprocess.run(cmd, cwd=str(SCRATCH_DIR), capture_output=True, text=True, encoding="utf-8", errors="ignore")
    if proc.returncode != 0:
        print("FFmpeg stderr:\n", proc.stderr[-2000:])
        raise RuntimeError(f"FFmpeg failed with exit code {proc.returncode}")

    print(f"Created {out_mp4} ({out_mp4.stat().st_size / (1024*1024):.2f} MB)")

    # Inspect final MP4 streams
    probe = subprocess.run(
        [FFMPEG, "-i", str(out_mp4)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    print("=== FINAL MP4 STREAM METADATA ===")
    for line in probe.stderr.splitlines():
        if any(k in line for k in ("Duration:", "Stream #", "Input #")):
            print(line)

    # Extract 6 QA frames across the video
    timestamps = [6, 24, 44, 64, 80, 98]
    for idx, ts in enumerate(timestamps, start=1):
        if ts >= total_dur - 1:
            ts = max(1, int(total_dur - 3))
        frame_out = FRAMES_DIR / f"frame_{idx:02d}_{ts:03d}s.png"
        subprocess.run(
            [
                FFMPEG,
                "-y",
                "-ss",
                str(ts),
                "-i",
                str(out_mp4),
                "-frames:v",
                "1",
                str(frame_out),
            ],
            check=True,
            capture_output=True,
        )
        print(f"Extracted QA frame: {frame_out.name}")


if __name__ == "__main__":
    timeline = json.loads((SCRATCH_DIR / "timeline.json").read_text(encoding="utf-8"))
    warm_up_caches()
    raw_vid = record_live_browser(timeline)
    rec_meta = json.loads((SCRATCH_DIR / "recording_meta.json").read_text(encoding="utf-8"))
    compose_final_mp4(raw_vid, rec_meta["trim_start"], timeline)
