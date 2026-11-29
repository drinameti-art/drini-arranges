---
title: DriniArranges LilyPond
emoji: 🎼
colorFrom: red
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

# DriniArranges LilyPond service

Turns the LilyPond source that DriniArranges writes into an engraved PDF.

- `POST /render` with `{"ly": "<LilyPond source>"}` and the header `X-Render-Key: <RENDER_KEY>` returns the PDF.
- `GET /` returns `ok`.

## Run it on Hugging Face Spaces (free)

1. Create a new Space, choose **Docker** → **Blank**, and upload `Dockerfile`, `server.py` and this `README.md`.
2. In the Space's **Settings → Variables and secrets**, add the secret `RENDER_KEY` with a long random value.
3. The service address is `https://<your-name>-<space-name>.hf.space`.
4. In Lovable, add the secrets `LILYPOND_URL` (the address) and `LILYPOND_KEY` (the same value as `RENDER_KEY`), then publish again.

Any host that runs Docker works the same way (Google Cloud Run, Fly.io, Render, a VPS): build this folder and set `RENDER_KEY`.
