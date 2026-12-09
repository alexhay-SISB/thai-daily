from pathlib import Path
import json, unicodedata
from PIL import Image, ImageDraw, ImageFont
ROOT=Path(__file__).resolve().parents[1]
def simple(text):
    out=[]
    # A readable guide, not IPA: each syllable keeps its own tone arrow.
    for token in text.replace('-', ' ').split():
        n=unicodedata.normalize('NFD',token)
        tone=next((v for k,v in [('\u0300','↓'),('\u0301','↑'),('\u0302','↘'),('\u030c','↗')] if k in n),'→')
        plain=''.join(c for c in n if not unicodedata.combining(c))
        import re
        sounds={'dt':'t','bp':'p','ooe':'er','oe':'er','aw':'or','ae':'air','eo':'eow','ee':'ay','oo':'oh','ii':'ee','uu':'oo'}
        plain=re.sub('|'.join(sounds),lambda m:sounds[m.group()],plain)
        out.append(plain+tone)
    return ' '.join(out)
sections=['Conversation & expression','Questions & connecting ideas','Everyday actions','Feelings','People & relationships','Descriptions','Time & plans','Practical actions','Nuance & natural speech','Useful building blocks']
words=[]
for idx,line in enumerate((ROOT/'scripts/vocabulary.tsv').read_text().splitlines(),1):
    english,thai,phonetic,example,examplePhonetic,translation=line.split('|')
    words.append(dict(id=idx,english=english,thai=thai,phonetic=phonetic,simple=simple(phonetic),category=sections[(idx-1)//30],example=dict(thai=example,phonetic=examplePhonetic,simple=simple(examplePhonetic),english=translation)))
assert len(words)==300
assert len({w['thai'] for w in words})==300
(ROOT/'words.json').write_text(json.dumps(words,ensure_ascii=False,indent=2)+'\n')
(ROOT/'config.json').write_text(json.dumps(dict(version=1,timeZone='Asia/Bangkok',wordCount=300,defaultStartDate='2026-12-07'),indent=2)+'\n')
for size in (180,192,512):
    img=Image.new('RGB',(size,size),'#173f36'); d=ImageDraw.Draw(img)
    s=size/512
    d.ellipse((int(318*s),int(80*s),int(416*s),int(178*s)),fill='#e6bb6d')
    d.arc((int(-100*s),int(330*s),int(620*s),int(700*s)),180,360,fill='#759c85',width=max(1,int(8*s)))
    d.line([(int(250*s),int(350*s)),(int(250*s),int(185*s))],fill='#f4efdf',width=max(2,int(9*s)))
    d.ellipse((int(250*s),int(170*s),int(330*s),int(230*s)),fill='#a7c9a3')
    d.ellipse((int(170*s),int(235*s),int(251*s),int(295*s)),fill='#a7c9a3')
    font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',int(53*s))
    d.text((int(109*s),int(395*s)),'THAI / 1',fill='#f4efdf',font=font)
    img.save(ROOT/f'icon-{size}.png')
print('Built 300 words, dual phonetics, 300 examples, icons.')
short=[{k:w[k] for k in ('id','english','thai','phonetic','simple')} for w in words]
(ROOT/'widget.js').write_text((ROOT/'scripts/widget-template.js').read_text().replace('__FALLBACK_WORDS__',json.dumps(short,ensure_ascii=False,separators=(',',':'))))

from render_page import render_page
render_page()
