import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DAY, bangkokDate, freshState, learn, grade, recordPractice, mergeProgress, validateState, streak, widgetSchedule} from '../core.js';

const today = '2026-12-09';
const now = Date.parse(today + 'T04:00:00Z');

test('widget links preserve the word shown and verify the start of the sequence', () => {
  const modern = new URLSearchParams('word=2&widgetStart=2026-12-07&widgetDay=2026-12-08');
  assert.deepEqual(widgetSchedule(modern, today), {word:2, start:'2026-12-07', legacy:false, stale:true});
  assert.deepEqual(widgetSchedule(new URLSearchParams('word=2'), today), {word:2, start:'2026-12-08', legacy:true, stale:false});
  modern.set('word', '1');
  assert.equal(widgetSchedule(modern, today).start, null);
  assert.equal(widgetSchedule(new URLSearchParams('word=301'), today), null);
});

test('extra practice counts and keeps existing review dates', () => {
  const state = freshState(today);
  learn(state, 1, now - 3 * DAY);
  const due = state.cards[1].due;
  recordPractice(state, 1, now);
  recordPractice(state, 2, now);
  assert.equal(state.cards[1].due, due);
  assert.equal(state.cards[2].due, now + DAY);
  assert.equal(streak(state, now), 1);
  assert.equal(validateState(state).activity[today].practice, 2);
});

test('import keeps both devices’ words and the newest review, without doubling history', () => {
  const phone = freshState(today);
  learn(phone, 1, now - DAY);
  recordPractice(phone, 2, now);
  const backup = structuredClone(phone);
  grade(backup, 1, 'good', now);
  recordPractice(backup, 3, now);
  phone.favourites = [1];
  backup.favourites = [2];
  const merged = mergeProgress(phone, backup);
  assert.deepEqual(Object.keys(merged.cards), ['1','2','3']);
  assert.deepEqual(merged.favourites, [1,2]);
  assert.equal(merged.cards[1].due, now + 3 * DAY);
  assert.equal(mergeProgress(merged, backup).activity[today].practice, 2);
});

test('Review refreshes when a card becomes due without leaving the page', async () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {innerHTML:'', textContent:'', className:''});
    return elements.get(id);
  };
  const events = {};
  const environment = {
    URL, URLSearchParams, Date, console, setTimeout:()=>0, clearTimeout:()=>{}, setInterval:()=>{},
    location:{hash:'#review', search:'', protocol:'https:', href:'https://example.com/thai/#review'},
    document:{querySelector:element, addEventListener:(name, cb)=>{events[name]=cb;}},
    addEventListener:()=>{}, navigator:{}, scrollTo:()=>{}, localStorage:{getItem:()=>null, setItem:()=>{}},
  };
  environment.window = environment;
  const context = vm.createContext(environment);
  const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  await vm.runInContext(source, context);
  assert.match(element('#main').innerHTML, /Practise today’s word/);
  const click = async (action, grade) => events.click({target:{closest:()=>({dataset:{action,grade}})}});
  await click('start-practice');
  await click('reveal');
  await click('grade', 'good');
  assert.match(element('#main').innerHTML, /Practice saved/);
  assert.equal(vm.runInContext('state.activity[bangkokDate()].practice', context), 1);
  await click('end-session');
  assert.doesNotMatch(element('#main').innerHTML, /Start due review/);
  vm.runInContext('state.cards[1].due = Date.now() - 1; refreshDay()', context);
  assert.match(element('#main').innerHTML, /Start due review/);
});
