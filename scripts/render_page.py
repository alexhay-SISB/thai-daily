from pathlib import Path
import json,re,base64
ROOT=Path(__file__).resolve().parents[1]
def render_page():
    html=(ROOT/'scripts/page-shell.html').read_text()
    for rel,name in [('icon','icon-192.png'),('apple-touch-icon','icon-180.png')]:
        data=base64.b64encode((ROOT/name).read_bytes()).decode()
        html=html.replace(f'<link rel="{rel}" href="{name}">',f'<link rel="{rel}" href="data:image/png;base64,{data}">')
    html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+(ROOT/'style.css').read_text()+'</style>')
    core=re.sub(r'\bexport\s+', '',(ROOT/'core.js').read_text())
    app=re.sub(r'^import .*?;\n','',(ROOT/'app.js').read_text(),count=1)
    data='window.__WORDS__='+json.dumps(json.loads((ROOT/'words.json').read_text()),ensure_ascii=False,separators=(',',':'))+';\n'
    data+='window.__PRACTICE__='+json.dumps(json.loads((ROOT/'practice.json').read_text()),ensure_ascii=False,separators=(',',':'))+';\n'
    data+='window.__WIDGET__='+json.dumps((ROOT/'widget.js').read_text(),ensure_ascii=False)+';\n'
    script=data+core+'\n'+app
    html=html.replace('<script type="module" src="app.js"></script>','<script>\n'+script.replace('</','<\\/')+'\n</script>')
    (ROOT/'index.html').write_text(html)
    return html
if __name__=='__main__':
    print('Built self-contained app:',len(render_page()),'characters')
