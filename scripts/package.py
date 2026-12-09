from pathlib import Path
import zipfile
from render_page import render_page
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT.parent/'exports';OUT.mkdir(exist_ok=True)
html=render_page()
(OUT/'Thai-Daily.html').write_text(html)
start='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Thai Daily — Start Here</title><body style="font:20px/1.7 -apple-system,Arial,sans-serif;max-width:650px;margin:40px auto;padding:20px;color:#173f36;background:#f7f6ef"><h1>Thai Daily</h1><p>Use the live website for daily learning and the iPhone widget.</p><p><a href="https://alexhay-sisb.github.io/thai-daily/" target="_blank" rel="noopener">Open Thai Daily</a></p><p>If you are viewing this in ChatGPT, copy the address below into Safari:</p><p>https://alexhay-sisb.github.io/thai-daily/</p><ol><li>Open the website in Safari.</li><li>Tap <strong>Setup</strong> at the bottom right.</li><li>Follow <strong>Install your word widget</strong>.</li></ol><p>The other files are the app’s source code. You do not need to install the ZIP on your phone.</p></body></html>'''
(ROOT/'START-HERE.html').write_text(start)
with zipfile.ZipFile(OUT/'Thai-Daily-Complete.zip','w',zipfile.ZIP_DEFLATED) as z:
    for path in sorted(ROOT.rglob('*')):
        rel=path.relative_to(ROOT)
        if path.is_file() and not any(x in ['.openai','dist','.git','node_modules','__pycache__'] for x in rel.parts):
            z.write(path,Path('thai-daily')/rel)
print('Built Thai-Daily.html and ZIP with START-HERE.html.')
