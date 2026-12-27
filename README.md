# One Hammer Empire — web export (2026-12-24)

Fresh web export from `develop` commit `af23da7f0b59539e9bb16a8810a6b5db7ea3c0f8` (tree `b4bea2422145225673a5a6143d7cd9306d5b07aa`), the same tree as Android build 1.2-godot (code 12) with the 20 painted `ohe-yard-painted` animals.

See `COMMIT.txt` for the exact build command, hashes and template note.

Serve this folder over local HTTP (not `file://`):

    python3 -m http.server 8000 --bind 127.0.0.1 --directory artifacts/ohe-godot-web-20261224

Open `http://127.0.0.1:8000/index.html` for the menu or `index.html?nomenu=1` to start in the yard.
