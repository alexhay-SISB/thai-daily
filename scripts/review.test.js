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

async function bootReview(saved = null) {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      innerHTML:'', textContent:'', className:'',
      querySelector: selector => id === '#main' ? element(selector) : null,
      focus() {}, addEventListener(name, handler) { this[name] = handler; },
    });
    return elements.get(id);
  };
  const events = {};
  const audio = [];
  const environment = {
    URL, URLSearchParams, Date, console, setTimeout:()=>0, clearTimeout:()=>{}, setInterval:()=>{},
    location:{hash:'#review', search:'', protocol:'https:', href:'https://example.com/thai/#review'},
    document:{querySelector:element, addEventListener:(name, cb)=>{events[name]=cb;}},
    addEventListener:()=>{}, navigator:{}, scrollTo:()=>{}, localStorage:{getItem:()=>saved, setItem:()=>{}},
    Audio: class { constructor(url) { audio.push(url); } play() { return Promise.resolve(); } pause() {} },
  };
  environment.window = environment;
  const context = vm.createContext(environment);
  const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  await vm.runInContext(source, context);
  const click = (action, data = {}) => events.click({target:{closest:()=>({dataset:{action,...data},closest:()=>null})}});
  return {click, element, audio, read: source => vm.runInContext(source, context)};
}

test('Review refreshes when a card becomes due without leaving the page', async () => {
  const {click, element, read} = await bootReview();
  assert.match(element('#main').innerHTML, /Practise today’s word/);
  await click('start-practice');
  await click('reveal');
  await click('grade', {grade:'good'});
  assert.match(element('#main').innerHTML, /Practice saved/);
  assert.equal(read('state.activity[bangkokDate()].practice'), 1);
  await click('end-session');
  assert.doesNotMatch(element('#main').innerHTML, /Start due review/);
  read('state.cards[1].due = Date.now() - 1; refreshDay()');
  assert.match(element('#main').innerHTML, /Start due review/);
});

test('listening quiz covers all practised words and reveals Thai only after an answer', async () => {
  const saved = freshState(today);
  for (let id = 1; id <= 12; id++) learn(saved, id, now);
  saved.settings.voice = 'vachana-male';
  const {click, element, read, audio} = await bootReview(JSON.stringify(saved));
  const main = element('#main');
  await click('start-listening');
  assert.match(main.innerHTML, /1 OF 12/);
  assert.equal(read('new Set(session.ids).size'), 12);
  const visited = [];
  for (let index = 0; index < 12; index++) {
    const id = read('session.ids[session.index]');
    visited.push(id);
    assert.doesNotMatch(main.innerHTML, /lang="th"/);
    assert.equal(read('session.options.length'), 4);
    assert.ok(read('session.options.every(option => state.cards[option.id])'));
    if (index === 0) {
      await click('play-quiz-word', {id});
      assert.equal(audio[0], `https://example.com/thai/audio/vachana-male/word-${id}.mp3`);
    }
    if (index === 1) {
      await click('skip-listening');
      continue;
    }
    const answer = index === 0 ? read('session.options.find(o => o.id !== session.ids[0]).id') : id;
    await click('quiz-answer', {id:answer});
    assert.match(main.innerHTML, /lang="th"/);
    await click('quiz-next');
  }
  assert.deepEqual(visited.sort((a, b) => a - b), Array.from({length:12}, (_, i) => i + 1));
  assert.match(main.innerHTML, /10 correct out of 11 answered/);
  assert.match(main.innerHTML, /1 skipped/);
  assert.match(main.innerHTML, /Retry 1 missed word/);
  assert.equal(read('state.activity[bangkokDate()].practice'), 11);
  assert.deepEqual(JSON.parse(read('JSON.stringify(state.cards)')), saved.cards);
  element('[data-action="retry-listening"]').click();
  assert.match(main.innerHTML, /1 OF 1/);
  await click('end-session');
  assert.match(main.innerHTML, /0 of 1 questions answered/);
});

test('a single practised word gets three extra choices, older backups get the default Thai voice', async () => {
  const saved = freshState(today);
  delete saved.settings.voice;
  learn(saved, 1, now);
  const {click, element, read} = await bootReview(JSON.stringify(saved));
  await click('start-listening');
  assert.equal(read('state.settings.voice'), 'vachana-female');
  assert.equal(read('session.options.length'), 4);
  assert.match(element('#main').innerHTML, /1 OF 1/);
});
