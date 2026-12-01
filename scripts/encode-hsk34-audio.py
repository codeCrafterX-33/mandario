"""Transcode validated source recordings to browser-compatible MP3."""
import json
import pathlib
import subprocess

root = pathlib.Path(__file__).resolve().parents[1]
rows = json.loads((root / 'docs/hsk134-audit/hsk34-source-map.json').read_text())
source_root = pathlib.Path('/Users/codecrafterx/Desktop/HSK RESOURCES/真题')
for row in rows:
    source = source_root / f'HSK{row["level"]}级真题 32套' / row['folder'] / row['audio']
    target = root / 'storage/exams' / row['code'].lower() / 'listening.mp3'
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        continue
    temporary = target.with_name('.listening.mp3')
    subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-xerror', '-y', '-i', str(source), '-vn', '-c:a', 'libmp3lame', '-b:a', '64k', str(temporary)], check=True)
    temporary.rename(target)
    print(row['code'], 'audio ready', flush=True)
