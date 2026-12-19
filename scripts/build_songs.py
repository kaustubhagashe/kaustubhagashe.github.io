#!/usr/bin/env python3
"""Scan the music/ folder and write songs.json.

Layout:   music/<Folder>/<Artist> - <Title>.mp3
          (if there is no " - " in the name, the whole name is the title)
Run from the repository root:  python scripts/build_songs.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
MUSIC = ROOT / "music"
EXT = {".mp3", ".m4a", ".aac", ".ogg", ".opus", ".wav", ".flac"}

songs = []
for p in sorted(MUSIC.rglob("*")):
    if p.suffix.lower() not in EXT or not p.is_file():
        continue
    rel = p.relative_to(ROOT).as_posix()
    parts = p.relative_to(MUSIC).parts
    folder = parts[0] if len(parts) > 1 else "Songs"
    stem = p.stem.replace("_", " ")
    artist, title = ("", stem)
    if " - " in stem:
        artist, title = [x.strip() for x in stem.split(" - ", 1)]
    songs.append({"title": title, "artist": artist, "folder": folder, "file": rel})

(ROOT / "songs.json").write_text(json.dumps(songs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"Wrote songs.json with {len(songs)} songs")
