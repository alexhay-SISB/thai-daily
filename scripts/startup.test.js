import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('downloaded app starts with all network requests blocked',async()=>{
 const elements=new Map();const el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',className:''});return elements.get(id);};
 const context={console,Date,JSON,Math,Number,String,Set,Object,Array,RegExp,URL,URLSearchParams,setInterval:()=>0,setTimeout:()=>0,clearTimeout:()=>{},navigator:{},localStorage:{getItem:()=>null,setItem:()=>{}},location:{href:'file:///Downloads/index.html',protocol:'file:',hash:'',search:''},document:{querySelector:el,addEventListener:()=>{}},addEventListener:()=>{},fetch:()=>{throw Error('Network unavailable');}};
 context.window=context;
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 await vm.runInNewContext(script,context);
 assert.match(el('#main').innerHTML,/A little Thai/);
 assert.match(el('#main').innerHTML,/I’ve practised this word/);
 assert.equal(context.__WORDS__.length,300);
});
test('script-disabled viewers receive the live link instead of a permanent spinner',()=>{
 const initial=html.split('<script>')[0];
 assert.ok(initial.includes('https://alexhay-sisb.github.io/thai-daily/'));
 assert.ok(initial.includes('Open the learning app'));
 assert.ok(!initial.includes('Getting your words ready'));
 assert.ok(!html.includes('type="module"'));
});
