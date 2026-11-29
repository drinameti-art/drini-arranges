"""LilyPond engraving service for DriniArranges.

POST /render   body: {"ly": "<LilyPond source>"}  (what the website sends: DriniArranges writes LilyPond itself)
               or   {"scores": ["<MusicXML>", ...], "staffSize": 19}  (MusicXML through musicxml2ly)
               header: X-Render-Key: <RENDER_KEY>
               → application/pdf (several scores become one PDF, each starting on a new page)
GET  /         → "ok" (health check)

Only the standard library is used. Each request runs musicxml2ly and lilypond in a fresh temporary
folder with time limits; at most MAX_JOBS renders run at the same time.
"""
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

KEY = os.environ.get("RENDER_KEY", "")
PORT = int(os.environ.get("PORT", "7860"))
MAX_BODY = 4 * 1024 * 1024
MAX_SCORES = 40
JOBS = threading.BoundedSemaphore(int(os.environ.get("MAX_JOBS", "2")))

COPYRIGHT = "© DriniArranges"

PAPER = r"""
\paper {
  #(set-paper-size "a4")
  top-margin = 12\mm
  bottom-margin = 12\mm
  left-margin = 15\mm
  right-margin = 15\mm
  ragged-last-bottom = ##t
  ragged-bottom = ##f
  system-system-spacing.basic-distance = #14
  score-system-spacing.basic-distance = #16
  markup-system-spacing.basic-distance = #10
  print-page-number = ##t
  print-first-page-number = ##f
  oddHeaderMarkup = \markup \fill-line { \unless \on-first-page \italic \fromproperty #'header:title \if \should-print-page-number \fromproperty #'page:page-number-string }
  evenHeaderMarkup = \markup \fill-line { \if \should-print-page-number \fromproperty #'page:page-number-string \unless \on-first-page \italic \fromproperty #'header:title }
  oddFooterMarkup = \markup \fill-line { \abs-fontsize #8 \fromproperty #'header:copyright }
  evenFooterMarkup = \markup \fill-line { \abs-fontsize #8 \fromproperty #'header:copyright }
  #(define fonts (set-global-fonts #:roman "TeX Gyre Schola" #:sans "TeX Gyre Heros" #:factor (/ staff-height pt 20)))
}
"""

LAYOUT = r"""
\layout {
  \context { \Score
    \override BarNumber.break-visibility = ##(#f #t #t)
    \override MetronomeMark.font-size = #0
  }
  \context { \Staff \override InstrumentName.self-alignment-X = #RIGHT }
}
"""


def prepare(ly: str, staff_size: int) -> str:
    """Adds DriniArranges' page layout to the LilyPond file that musicxml2ly wrote."""
    ly = re.sub(r"^#\(set-global-staff-size[^\n]*\n", "", ly, flags=re.M)
    head = f'#(set-global-staff-size {staff_size})\n'
    version = re.search(r'^\\version "[^"]*"\n', ly, flags=re.M)
    pos = version.end() if version else 0
    ly = ly[:pos] + head + ly[pos:]
    ly += PAPER + LAYOUT + '\n\\header { tagline = ##f copyright = "%s" }\n' % COPYRIGHT
    return ly


def run(cmd, cwd, timeout):
    return subprocess.run(cmd, cwd=cwd, timeout=timeout, capture_output=True, text=True)


def render_ly(source):
    work = tempfile.mkdtemp(prefix="ly-")
    try:
        with open(os.path.join(work, "score.ly"), "w", encoding="utf-8") as f:
            f.write(source)
        r = run(["lilypond", "-dno-point-and-click", "-o", "score", "score.ly"], work, 150)
        out = os.path.join(work, "score.pdf")
        if not os.path.exists(out):
            raise RuntimeError("lilypond failed: " + r.stderr[-2000:])
        with open(out, "rb") as f:
            return f.read()
    finally:
        shutil.rmtree(work, ignore_errors=True)


def render(scores, staff_size):
    work = tempfile.mkdtemp(prefix="ly-")
    try:
        pdfs = []
        for i, xml in enumerate(scores):
            src = os.path.join(work, f"s{i}.musicxml")
            with open(src, "w", encoding="utf-8") as f:
                f.write(xml)
            r = run(["musicxml2ly", "--no-page-layout", "-o", f"s{i}.ly", src], work, 60)
            if r.returncode != 0 or not os.path.exists(os.path.join(work, f"s{i}.ly")):
                raise RuntimeError("musicxml2ly failed: " + r.stderr[-800:])
            with open(os.path.join(work, f"s{i}.ly"), encoding="utf-8") as f:
                ly = prepare(f.read(), staff_size)
            with open(os.path.join(work, f"s{i}.ly"), "w", encoding="utf-8") as f:
                f.write(ly)
            r = run(["lilypond", "-dno-point-and-click", "-o", f"s{i}", f"s{i}.ly"], work, 120)
            out = os.path.join(work, f"s{i}.pdf")
            if not os.path.exists(out):
                raise RuntimeError("lilypond failed: " + r.stderr[-1500:])
            pdfs.append(out)
        if len(pdfs) == 1:
            with open(pdfs[0], "rb") as f:
                return f.read()
        merged = os.path.join(work, "all.pdf")
        r = run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", f"-sOutputFile={merged}", *pdfs], work, 120)
        if r.returncode != 0:
            raise RuntimeError("merging failed")
        with open(merged, "rb") as f:
            return f.read()
    finally:
        shutil.rmtree(work, ignore_errors=True)


class Handler(BaseHTTPRequestHandler):
    server_version = "DriniLilyPond/1.0"

    def _send(self, code, body, ctype="text/plain; charset=utf-8"):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._send(200, b"ok")

    def do_POST(self):
        if self.path.rstrip("/") != "/render":
            return self._send(404, b"not found")
        if not KEY or self.headers.get("X-Render-Key") != KEY:
            return self._send(401, b"unauthorized")
        size = int(self.headers.get("Content-Length") or 0)
        if size <= 0 or size > MAX_BODY:
            return self._send(413, b"too large")
        try:
            data = json.loads(self.rfile.read(size).decode("utf-8"))
            ly = data.get("ly")
            if isinstance(ly, str) and ly.strip():
                # LilyPond can run Scheme; refuse file, shell and system access from the source
                if re.search(r"\\include|\(\s*(system\*?|ly:system|open-input-file|open-output-file|open-file|open-input-pipe|open-output-pipe|primitive-load|load|load-from-path|getenv|delete-file|rename-file|chdir|ly:gulp-file|ly:parse-file|eval-string|eval|ly:command-line-options)[\s)]", ly):
                    return self._send(400, b"not allowed")
                if not JOBS.acquire(timeout=90):
                    return self._send(503, b"busy")
                try:
                    pdf = render_ly(ly)
                except subprocess.TimeoutExpired:
                    return self._send(504, b"timeout")
                except Exception as e:  # noqa: BLE001
                    return self._send(500, str(e).encode("utf-8", "replace")[:3000])
                finally:
                    JOBS.release()
                return self._send(200, pdf, "application/pdf")
            scores = data.get("scores") or []
            if not isinstance(scores, list) or not scores or len(scores) > MAX_SCORES or not all(isinstance(s, str) and s.lstrip().startswith("<?xml") for s in scores):
                return self._send(400, b"bad request")
            staff = int(data.get("staffSize") or 19)
            staff = max(14, min(24, staff))
        except Exception:
            return self._send(400, b"bad request")
        if not JOBS.acquire(timeout=90):
            return self._send(503, b"busy")
        try:
            pdf = render(scores, staff)
        except subprocess.TimeoutExpired:
            return self._send(504, b"timeout")
        except Exception as e:  # noqa: BLE001
            return self._send(500, str(e).encode("utf-8", "replace")[:2000])
        finally:
            JOBS.release()
        self._send(200, pdf, "application/pdf")

    def log_message(self, fmt, *args):
        print("%s %s" % (self.address_string(), fmt % args), flush=True)


if __name__ == "__main__":
    print(f"LilyPond service on port {PORT}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
