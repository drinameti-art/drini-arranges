# LilyPond engraving service for DriniArranges: MusicXML in, PDF out.
# Runs anywhere Docker runs (Hugging Face Spaces, Google Cloud Run, Fly.io, Render, a VPS).
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends lilypond python3 ghostscript fonts-urw-base35 fonts-texgyre fontconfig ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && fc-cache -f

RUN useradd -m -u 1000 engraver
WORKDIR /app
COPY server.py /app/server.py

USER engraver
ENV PORT=7860
EXPOSE 7860
CMD ["python3", "/app/server.py"]
