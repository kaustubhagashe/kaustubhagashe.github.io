#!/usr/bin/env python3
"""Scan the music/ folder and write data/songs.json (the list the Music page reads).

Layout:  music/<Folder>/<Artist> - <Title>.mp3     (the sub-folder becomes a filter on the page)
         If a name has no " - ", the whole name is used as the title.
Run from the site folder:   python tools/build_songs.py
The GitHub deploy workflow also runs this, so you only need to upload the music files.
"""
import json, os, pathlib

ROOT = pathlib.Path(os.environ.get("SITE_ROOT") or pathlib.Path(__file__).resolve().parent.parent)
MUSIC = ROOT / "music"
OUT = ROOT / "data" / "songs.json"
EXT = {".mp3", ".m4a", ".aac", ".ogg", ".opus", ".wav", ".flac"}

songs = []
if MUSIC.is_dir():
    for p in MUSIC.rglob("*"):
        if not p.is_file() or p.suffix.lower() not in EXT:
            continue
        parts = p.relative_to(MUSIC).parts
        folder = parts[0] if len(parts) > 1 else "Songs"
        stem = p.stem.replace("_", " ").strip()
        artist, title = "", stem
        if " - " in stem:
            artist, title = [x.strip() for x in stem.split(" - ", 1)]
        songs.append({"title": title, "artist": artist, "folder": folder, "file": p.relative_to(ROOT).as_posix()})
songs.sort(key=lambda s: (s["folder"].lower(), s["artist"].lower(), s["title"].lower()))

OUT.parent.mkdir(exist_ok=True)
OUT.write_text(json.dumps(songs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"Wrote {OUT.relative_to(ROOT).as_posix()} with {len(songs)} songs")
