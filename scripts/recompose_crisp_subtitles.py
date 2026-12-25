import json
import re
import subprocess
from pathlib import Path
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
SUBMISSION_DIR = ROOT / "submission"
SCRATCH_DIR = ROOT / ".demo_tmp"
FRAMES_DIR = SCRATCH_DIR / "qa_frames"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def fmt_srt(sec: float) -> str:
    ms = max(0, int(round(sec * 1000)))
    h = ms // 3_600_000
    m = (ms % 3_600_000) // 60_000
    s = (ms % 60_000) // 1000
    rem = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{rem:03d}"


def fmt_ass(sec: float) -> str:
    cs = max(0, int(round(sec * 100)))
    h = cs // 360_000
    m = (cs % 360_000) // 6000
    s = (cs % 6000) // 100
    rem = cs % 100
    return f"{h}:{m:02d}:{s:02d}.{rem:02d}"


def split_segment_into_cues(text: str, start: float, duration: float) -> list[tuple[float, float, str]]:
    """Split punctuated narration into natural, balanced 1-line/2-line cues proportional to word/char length."""
    # First split on strong punctuation while keeping delimiters
    sentences = [s.strip() for s in re.split(r'(?<=[.!?—])\s+', text.strip()) if s.strip()]
    chunks: list[str] = []
    for sent in sentences:
        if len(sent) <= 78:
            chunks.append(sent)
        else:
            # Split long sentence cleanly at commas or midpoint space
            parts = [p.strip() for p in re.split(r'(?<=,)\s+', sent) if p.strip()]
            buf = ""
            for p in parts:
                if buf and len(buf) + 1 + len(p) > 78:
                    chunks.append(buf)
                    buf = p
                else:
                    buf = f"{buf} {p}".strip() if buf else p
            if buf:
                if len(buf) <= 84:
                    chunks.append(buf)
                else:
                    words = buf.split()
                    mid = len(words) // 2
                    chunks.append(" ".join(words[:mid]))
                    chunks.append(" ".join(words[mid:]))

    weights = [max(8, len(c)) for c in chunks]
    total_w = sum(weights)
    cues: list[tuple[float, float, str]] = []
    cur = start
    for c, w in zip(chunks, weights):
        cdur = duration * (w / total_w)
        cues.append((cur, cur + cdur, c))
        cur += cdur
    return cues


def main():
    timeline = json.loads((SCRATCH_DIR / "timeline.json").read_text(encoding="utf-8"))
    rec_meta = json.loads((SCRATCH_DIR / "recording_meta.json").read_text(encoding="utf-8"))
    raw_video = Path(rec_meta["raw_video"])
    trim_start = float(rec_meta["trim_start"])
    master_audio = Path(timeline["master_audio"])
    total_dur = float(timeline["total_duration"])

    all_cues: list[tuple[float, float, str]] = []
    for seg in timeline["segments"]:
        all_cues.extend(split_segment_into_cues(seg["text"], seg["start"], seg["duration"]))

    # Write clean punctuated standalone SRT
    srt_lines = []
    for i, (s, e, txt) in enumerate(all_cues, start=1):
        srt_lines.append(f"{i}\n{fmt_srt(s)} --> {fmt_srt(e)}\n{txt}\n")
    (SUBMISSION_DIR / "subtitles.srt").write_text("\n".join(srt_lines), encoding="utf-8")

    # Write native 1920x1080 ASS file with compact, broadcast-grade styling
    ass_header = """[Script Info]
Title: TensorBench Demo Subtitles
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Segoe UI,30,&H00FFFFFF,&H00FFFFFF,&H300D1B2A,&H300D1B2A,0,0,0,0,100,100,0.3,0,3,10,0,2,180,180,22,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_events = []
    for s, e, txt in all_cues:
        safe = txt.replace("\n", "\\N")
        ass_events.append(f"Dialogue: 0,{fmt_ass(s)},{fmt_ass(e)},Default,,0,0,0,,{safe}")

    ass_name = "subtitles_1080p.ass"
    (SCRATCH_DIR / ass_name).write_text(ass_header + "\n".join(ass_events) + "\n", encoding="utf-8")

    out_mp4 = SUBMISSION_DIR / "demo.mp4"
    vf = (
        f"scale=1920:1080:force_original_aspect_ratio=decrease,"
        f"pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=#F4F6F9,"
        f"setsar=1,fps=30,ass='{ass_name}'"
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
    proc = subprocess.run(cmd, cwd=str(SCRATCH_DIR), capture_output=True, text=True, encoding="utf-8", errors="ignore")
    if proc.returncode != 0:
        print(proc.stderr[-1500:])
        raise RuntimeError(f"FFmpeg failed: {proc.returncode}")

    print(f"Re-composed {out_mp4} ({out_mp4.stat().st_size / (1024*1024):.2f} MB), cues={len(all_cues)}")

    # Print final stream metadata
    probe = subprocess.run([FFMPEG, "-i", str(out_mp4)], capture_output=True, text=True, encoding="utf-8", errors="ignore")
    for line in probe.stderr.splitlines():
        if any(k in line for k in ("Duration:", "Stream #", "Input #")):
            print(line)

    # Re-extract 6 QA frames
    for idx, ts in enumerate([6, 24, 44, 64, 80, 98], start=1):
        frame_out = FRAMES_DIR / f"v2_frame_{idx:02d}_{ts:03d}s.png"
        subprocess.run(
            [FFMPEG, "-y", "-ss", str(ts), "-i", str(out_mp4), "-frames:v", "1", str(frame_out)],
            check=True,
            capture_output=True,
        )
        print(f"Extracted {frame_out.name}")


if __name__ == "__main__":
    main()
