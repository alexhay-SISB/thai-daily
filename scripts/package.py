from pathlib import Path
import json, re, base64, zipfile
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT.parent/'exports';OUT.mkdir(exist_ok=True)
html=(ROOT/'index.html').read_text()
html=re.sub(r'<link rel="manifest"[^>]*>','',html)
for rel,name in [('icon','icon-192.png'),('apple-touch-icon','icon-180.png')]:
 data=base64.b64encode((ROOT/name).read_bytes()).decode()
 html=html.replace(f'<link rel="{rel}" href="{name}">',f'<link rel="{rel}" href="data:image/png;base64,{data}">')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+(ROOT/'style.css').read_text()+'</style>')
core=re.sub(r'\bexport\s+', '',(ROOT/'core.js').read_text())
app=re.sub(r'^import .*?;\n','',(ROOT/'app.js').read_text(),count=1)
app=app.replace("const w=todayWord(), n=Object.keys(state.cards).length, due=dueIds(state).length, a=state.activity[bangkokDate()], used=a?.used.includes(w.id), str=streak(state);", "const w=todayWord(), n=Object.keys(state.cards).length, due=dueIds(state).length, a=state.activity[bangkokDate()], used=a?.used.includes(w.id), str=streak(state);")
data='window.__WORDS__='+json.dumps(json.loads((ROOT/'words.json').read_text()),ensure_ascii=False,separators=(',',':'))+';\nwindow.__WIDGET__='+json.dumps((ROOT/'widget.js').read_text(),ensure_ascii=False)+';\nwindow.__PREVIEW__=true;\n'
app=app.replace("if(action==='copy-widget'){try{", "if(action==='copy-widget'){if(window.__PREVIEW__){notify('Publish the app first, then copy the widget from Setup on the live website.',true);return;}try{")
app=app.replace("if(action==='download-widget'){try{", "if(action==='download-widget'){if(window.__PREVIEW__){notify('Publish the app first, then download the widget from the live website.',true);return;}try{")
app=app.replace("main.innerHTML=heading('ONE WORD. A WORLD OF DIFFERENCE.'", "main.innerHTML='<p class=\"inline-notice\">Working preview · The iPhone widget needs the published website. Explore the app below; setup instructions are in Setup.</p>'+heading('ONE WORD. A WORLD OF DIFFERENCE.'")
html=html.replace('<script type="module" src="app.js"></script>','<script>\n'+data.replace('</','<\\/')+core+'\n'+app+'\n</script>')
assert 'src="app.js"' not in html and "from './core.js'" not in html
(OUT/'Thai-Daily-Preview.html').write_text(html)
with zipfile.ZipFile(OUT/'Thai-Daily-Complete.zip','w',zipfile.ZIP_DEFLATED) as z:
 for path in sorted(ROOT.rglob('*')):
  rel=path.relative_to(ROOT)
  if path.is_file() and rel.parts[0] not in ['.openai','dist','.git','node_modules','__pycache__']:
   z.write(path,Path('thai-daily')/rel)
print('Preview:',(OUT/'Thai-Daily-Preview.html').stat().st_size,'bytes')
print('Package:',(OUT/'Thai-Daily-Complete.zip').stat().st_size,'bytes')
