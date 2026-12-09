import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DAY,bangkokDate,dailyIndex,freshState,learn,grade,dueIds,validateState,streak,distractors} from '../core.js';
const words=JSON.parse(fs.readFileSync(new URL('../words.json',import.meta.url),'utf8'));
const t=Date.parse('2026-12-07T03:00:00Z');
test('exactly 300 unique words, consecutive IDs, both guides and complete examples',()=>{
 assert.equal(words.length,300);assert.equal(new Set(words.map(w=>w.thai)).size,300);
 for(const [i,w]of words.entries()){assert.equal(w.id,i+1);for(const k of ['english','thai','phonetic','simple','category'])assert.ok(w[k]);for(const k of ['english','thai','phonetic','simple'])assert.ok(w.example[k]);assert.match(w.simple,/[→↓↑↘↗]/);assert.ok(w.example.thai.replace(/ /g,'').includes(w.thai.replace(/ /g,''))||w.id===266,`Example contains target word ${w.id}`);}
});
test('chosen replacement boundaries retained',()=>{
 for(const [id,thai]of [[1,'ตัดสินใจ'],[27,'ใส่ใจ'],[28,'แค่'],[211,'เสนอ'],[240,'รับผิดชอบ'],[241,'เกรงใจ'],[270,'สุดท้าย'],[271,'ผม'],[300,'นะ']])assert.equal(words[id-1].thai,thai);
 assert.equal(words[0].simple,'tat↓ sin↗ jai→');
});
test('Bangkok midnight, 300-day cycle, future start clamped',()=>{
 assert.equal(bangkokDate(Date.parse('2026-12-07T16:59:59Z')),'2026-12-07');
 assert.equal(bangkokDate(Date.parse('2026-12-07T17:00:00Z')),'2026-12-08');
 assert.equal(dailyIndex('2026-12-07','2026-12-07'),0);
 assert.equal(dailyIndex('2026-12-07','2026-12-08'),1);
 assert.equal(dailyIndex('2026-12-08','2026-12-07'),0);
 assert.equal(dailyIndex('2026-01-01','2026-10-28'),0);
 assert.throws(()=>dailyIndex('2026-02-30'));
});
test('learning is idempotent and review grows 1,3,7,14,30,60 days',()=>{
 const s=freshState();assert.ok(learn(s,1,t));assert.equal(learn(s,1,t),false);assert.equal(s.cards[1].due,t+DAY);
 assert.deepEqual(dueIds(s,t),[]);assert.deepEqual(dueIds(s,t+DAY),[1]);
 let now=t+DAY;
 for(const interval of [3,7,14,30,60,60]){grade(s,1,'good',now);assert.equal(s.cards[1].due,now+interval*DAY);now=s.cards[1].due;}
 assert.equal(s.cards[1].attempts,6);assert.equal(s.activity['2026-12-07'].new.length,1);
});
test('forgetting returns in 10 minutes, hard in one day, no unknown grades',()=>{
 const s=freshState();learn(s,1,t);grade(s,1,'good',t+DAY);grade(s,1,'again',t+4*DAY);
 assert.equal(s.cards[1].due,t+4*DAY+600000);assert.equal(s.cards[1].stage,0);assert.equal(s.cards[1].lapses,1);
 grade(s,1,'hard',t+5*DAY);assert.equal(s.cards[1].due,t+6*DAY);
 assert.throws(()=>grade(s,2,'good'));assert.throws(()=>grade(s,1,'bogus'));
});
test('backup round trip, malformed IDs, impossible dates and XSS strings rejected or stripped',()=>{
 const s=freshState('2026-12-07');learn(s,1,t);grade(s,1,'hard',t+DAY);s.favourites=[1,300];assert.deepEqual(validateState(JSON.parse(JSON.stringify(s))),s);
 const invalid=structuredClone(s);invalid.cards['<script>']=invalid.cards[1];assert.throws(()=>validateState(invalid));
 const invalidDate=structuredClone(s);invalidDate.startDate='2026-02-30';assert.throws(()=>validateState(invalidDate));
 const negative=structuredClone(s);negative.cards[1].due=-1;assert.throws(()=>validateState(negative));
 const injected=structuredClone(s);injected.settings.phonetic='<img onerror=alert(1)>';assert.equal(validateState(injected).settings.phonetic,'both');
});
test('streak allows today unfinished, but breaks after a missed full day',()=>{
 const s=freshState();learn(s,1,t);learn(s,2,t+DAY);assert.equal(streak(s,t+DAY),2);assert.equal(streak(s,t+2*DAY),2);assert.equal(streak(s,t+3*DAY),0);
});
test('quiz has exactly one correct answer and three distinct distractors',()=>{
 const slots=new Set();
 for(let i=0;i<100;i++)slots.add(distractors(words,words[0]).findIndex(w=>w.id===1));assert.equal(slots.size,4);
 for(const w of words){const options=distractors(words,w);assert.equal(options.length,4);assert.equal(new Set(options.map(x=>x.id)).size,4);assert.equal(options.filter(x=>x.id===w.id).length,1);}
});
test('Scriptable renders all families offline and selects same daily word as app',async()=>{
 const code=fs.readFileSync(new URL('../widget.js',import.meta.url),'utf8');
 for(const family of ['medium','small','large','accessoryInline','accessoryRectangular','accessoryCircular']){
  const lines=[];let rendered=false,complete=false;
  class Widget{addText(x){lines.push(x);return{centerAlignText(){}};}addStack(){return this;}layoutHorizontally(){}addSpacer(){}setPadding(){}async presentMedium(){rendered=true;}}
  class Color{constructor(x){this.value=x;}}
  const fm={documentsDirectory:()=>'/cache',joinPath:(a,b)=>a+'/'+b,fileExists:()=>false};
  const context={Date,JSON,Math,FileManager:{local:()=>fm},Request:class{async loadJSON(){throw Error('offline');}},ListWidget:Widget,LinearGradient:class{},Color,Font:{systemFont:()=>({}),boldSystemFont:()=>({})},config:{widgetFamily:family,runsInWidget:true},Script:{setWidget:()=>{rendered=true;},complete:()=>{complete=true;}}};
  await vm.runInNewContext(`(async()=>{${code}})()`,context);
  const w=words[dailyIndex('2026-12-07')];assert.ok(rendered&&complete);
  assert.ok(lines.some(l=>l.includes(family==='accessoryCircular'?String(w.id):w.english)));
 }
});
