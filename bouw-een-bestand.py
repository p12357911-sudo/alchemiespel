#!/usr/bin/env python3
"""Zet index.html en de taalbestanden om tot één HTML-bestand (voor Drive of e-mail)."""
from pathlib import Path
import re
root = Path(__file__).resolve().parent
html = (root/"index.html").read_text(encoding="utf-8")
nl = (root/"lang"/"nl.js").read_text(encoding="utf-8")
en = (root/"lang"/"en.js").read_text(encoding="utf-8")
html = re.sub(r'<script src="lang/nl\.js[^"]*"></script>', "<script>\n"+nl+"</script>", html)
html = re.sub(r'<script src="lang/en\.js[^"]*"></script>', "<script>\n"+en+"</script>", html)
out = root/"Alleschemie prototype v8.6.1.html"
out.write_text(html, encoding="utf-8")
print("geschreven", out, out.stat().st_size)
