"""Generate natural neural Mandarin MP3s for all Mandario course lessons.

Uses Microsoft neural voices via `edge-tts`:
  - female: zh-CN-XiaoxiaoNeural (words, phonetics, grammar, phrases, Speaker A)
  - male:   zh-CN-YunxiNeural    (Speaker B in two-person dialogues)

Outputs compact MP3 files to `public/audio/course/` and updates
`content/course/elementary-1/audio-manifest.json`.
"""

import asyncio
import hashlib
import json
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parents[1]
LESSONS_DIR = ROOT / "content" / "course" / "elementary-1" / "lessons"
MANIFEST_PATH = ROOT / "content" / "course" / "elementary-1" / "audio-manifest.json"
OUT_DIR = ROOT / "public" / "audio" / "course"

VOICES = {
    "female": "zh-CN-XiaoxiaoNeural",
    "male": "zh-CN-YunxiNeural",
}
RATE = "-8%"


def collect_clips() -> list[tuple[str, str]]:
    """Return sorted unique (role, chinese_text) pairs across all lessons."""
    clips: set[tuple[str, str]] = set()

    def add(text: str | None, role: str = "female") -> None:
        if not text:
            return
        clean = text.strip()
        if clean:
            clips.add((role, clean))

    for lesson_path in sorted(LESSONS_DIR.glob("lesson-*.json")):
        data = json.loads(lesson_path.read_text(encoding="utf-8"))

        for word in data.get("words", []):
            add(word.get("hanzi"), "female")
            ex = word.get("example")
            if isinstance(ex, dict):
                add(ex.get("zh"), "female")

        phonetics = data.get("phonetics") or {}
        for item in phonetics.get("items", []):
            add(item.get("chinese"), "female")
        add(phonetics.get("tipAudioText"), "female")

        for point in data.get("grammar", []):
            for ex in point.get("examples", []):
                add(ex.get("zh"), "female")

        for ch in data.get("characters", []):
            add(ch.get("hanzi"), "female")

        for phrase in data.get("phrases", []):
            add(phrase.get("chinese"), "female")

        for builder in data.get("builders", []):
            tokens = builder.get("tokens", [])
            order = builder.get("answerOrder", [])
            if tokens and order:
                sentence = "".join(tokens[i]["zh"] for i in order if i < len(tokens))
                add(sentence, "female")

        for ex_item in data.get("exercises", []):
            add(ex_item.get("audioText"), "female")
            add(ex_item.get("speakerLine"), "female")
            if ex_item.get("kind") == "fill-blank":
                opts = ex_item.get("options", [])
                ans = ex_item.get("answer", 0)
                if 0 <= ans < len(opts):
                    full_sentence = (
                        f"{ex_item.get('sentenceBefore', '')}"
                        f"{opts[ans].get('text', '')}"
                        f"{ex_item.get('sentenceAfter', '')}"
                    )
                    add(full_sentence, "female")

        texts = data.get("texts")
        if texts:
            for text_block in texts:
                for idx, line in enumerate(text_block.get("lines", [])):
                    role = "male" if idx % 2 == 1 else "female"
                    add(line.get("chinese"), role)
        else:
            for idx, line in enumerate(data.get("dialogue", [])):
                role = "male" if idx % 2 == 1 else "female"
                add(line.get("chinese"), role)

    return sorted(clips)


def clip_filename(role: str, text: str) -> str:
    digest = hashlib.sha1(f"{role}:{text}".encode("utf-8")).hexdigest()[:12]
    prefix = "m" if role == "male" else "f"
    return f"{prefix}-{digest}.mp3"


async def generate_all() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    clips = collect_clips()
    manifest: dict[str, str] = {}
    if MANIFEST_PATH.exists():
        try:
            manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        except Exception:
            manifest = {}

    sem = asyncio.Semaphore(4)
    generated = 0
    skipped = 0
    failed = 0

    async def worker(role: str, text: str) -> None:
        nonlocal generated, skipped, failed
        filename = clip_filename(role, text)
        out_path = OUT_DIR / filename
        public_url = f"/audio/course/{filename}"
        key = f"{role}:{text}"

        if out_path.exists() and out_path.stat().st_size > 200:
            manifest[key] = public_url
            skipped += 1
            return

        async with sem:
            for attempt in range(3):
                try:
                    comm = edge_tts.Communicate(text, VOICES[role], rate=RATE)
                    await comm.save(str(out_path))
                    if out_path.exists() and out_path.stat().st_size > 200:
                        manifest[key] = public_url
                        generated += 1
                        return
                except Exception as exc:
                    if attempt == 2:
                        print(f"FAILED [{role}] {text}: {exc}", flush=True)
                        failed += 1
                    else:
                        await asyncio.sleep(0.8 * (attempt + 1))

    print(f"Preparing {len(clips)} unique neural Mandarin clips...", flush=True)
    await asyncio.gather(*(worker(role, text) for role, text in clips))

    MANIFEST_PATH.write_text(
        json.dumps(dict(sorted(manifest.items())), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"Done: {generated} generated, {skipped} reused, {failed} failed. "
        f"Manifest has {len(manifest)} entries.",
        flush=True,
    )


if __name__ == "__main__":
    asyncio.run(generate_all())
