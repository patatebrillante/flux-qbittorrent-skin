#!/usr/bin/env python3
"""Build docs/index.html: a single-file demo of Flux with the mock API inlined (for GitHub Pages)."""
import base64, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
pub = root / 'flux' / 'public'
s = (pub / 'index.html').read_text()
s = s.replace('<link rel="stylesheet" href="app.css">', '<style>\n' + (pub / 'app.css').read_text() + '\n</style>')
s = s.replace('<link rel="manifest" href="manifest.json">\n', '').replace('<link rel="apple-touch-icon" href="icon-180.png">\n', '')
s = s.replace('href="icon.svg"', 'href="data:image/svg+xml;base64,' + base64.b64encode((pub / 'icon.svg').read_bytes()).decode() + '"')
s = s.replace('<script src="app.js"></script>', '<script>window.__FLUX_DEMO=1;\n' + (pub / 'mock.js').read_text() + '\n</script>\n<script>\n' + (pub / 'app.js').read_text() + '\n</script>')
s = s.replace('<title>Flux · qBittorrent</title>', '<title>Flux · qBittorrent (demo)</title>')
(root / 'docs' / 'index.html').write_text(s)
print('wrote docs/index.html')
