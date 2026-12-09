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

async function bootReview(saved = null, route = 'review') {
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
    location:{hash:'#' + route, search:'', protocol:'https:', href:'https://example.com/thai/#' + route},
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

test('words-only quiz covers all practised words and reveals Thai only after an answer', async () => {
  const saved = freshState(today);
  for (let id = 1; id <= 12; id++) learn(saved, id, now);
  saved.settings.voice = 'vachana-male';
  const {click, element, read, audio} = await bootReview(JSON.stringify(saved));
  const main = element('#main');
  await click('start-listening-words');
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
  assert.match(main.innerHTML, /Retry 1 missed question/);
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
  await click('start-listening-words');
  assert.equal(read('state.settings.voice'), 'vachana-female');
  assert.equal(read('session.options.length'), 4);
  assert.match(element('#main').innerHTML, /1 OF 1/);
});

test('the mixed quiz uses two sentences per practised word and retries the same sentence', async () => {
  const saved = freshState(today);
  learn(saved, 1, now);
  learn(saved, 300, now);
  const {click, element, read, audio} = await bootReview(JSON.stringify(saved));
  const main = element('#main');
  await click('start-listening');
  assert.match(main.innerHTML, /1 OF 6/);
  const seen = [];
  for (let index = 0; index < 6; index++) {
    const question = JSON.parse(read('JSON.stringify(listeningQuestions.get(session.ids[session.index]))'));
    const choices = JSON.parse(read('JSON.stringify(session.options)'));
    assert.equal(new Set(choices.map(choice => choice.english)).size, 4);
    assert.doesNotMatch(main.innerHTML, /lang="th"/);
    assert.match(main.innerHTML, question.sentenceNumber ? /Play sentence/ : /Play word/);
    await click('play-quiz-word', {id:question.wordId, sentence:question.sentenceNumber});
    const clip = question.sentenceNumber ? `practice-${question.wordId}-${question.sentenceNumber}` : `word-${question.wordId}`;
    assert.equal(audio.at(-1), `https://example.com/thai/audio/vachana-female/${clip}.mp3`);
    const wrong = question.wordId === 300 && question.sentenceNumber === 2;
    await click('quiz-answer', {id:wrong ? choices.find(item => item.id !== question.id).id : question.id});
    assert.ok(main.innerHTML.includes(question.thai));
    seen.push([question.wordId, question.sentenceNumber].join('-'));
    await click('quiz-next');
  }
  assert.deepEqual(seen.sort(), ['1-0', '1-1', '1-2', '300-0', '300-1', '300-2']);
  assert.match(main.innerHTML, /5 correct out of 6/);
  assert.deepEqual(JSON.parse(read('JSON.stringify(state.cards)')), saved.cards);
  element('[data-action="retry-listening"]').click();
  assert.match(main.innerHTML, /1 OF 1/);
  assert.equal(read('listeningQuestions.get(session.ids[0]).wordId'), 300);
  assert.equal(read('listeningQuestions.get(session.ids[0]).sentenceNumber'), 2);
});

test('every word has three distinct extra Thai sentences with a translation and both guides', () => {
  const json = name => JSON.parse(fs.readFileSync(new URL(`../${name}.json`, import.meta.url), 'utf8'));
  const words = json('words');
  const practice = json('practice');
  assert.equal(Object.keys(practice).length, words.length);
  const allThai = new Set();
  const flatThai = thai => thai.replace(/\s+/g, '');
  for (const word of words) {
    assert.equal(practice[word.id].length, 3);
    for (const sentence of practice[word.id]) {
      assert.ok(sentence.thai.includes(word.thai));
      assert.notEqual(flatThai(sentence.thai), flatThai(word.example.thai));
      assert.ok(!allThai.has(flatThai(sentence.thai)));
      allThai.add(flatThai(sentence.thai));
      assert.ok(sentence.english && sentence.phonetic);
      assert.ok(sentence.simple.split(' ').every(syllable => /[→↓↑↘↗]$/.test(syllable)));
    }
  }
  assert.equal(allThai.size, 900);
});

test('today’s word shows all three extra sentences and plays the third one', async () => {
  const {click, element, audio} = await bootReview(null, 'today');
  assert.match(element('#main').innerHTML, /3 more practice sentences/);
  assert.match(element('#main').innerHTML, /We have to decide tonight/);
  assert.equal((element('#main').innerHTML.match(/class="example" data-audio-card/g) || []).length, 3);
  await click('speak-example', {id:1, sentence:3});
  assert.equal(audio[0], 'https://example.com/thai/audio/vachana-female/practice-1-3.mp3');
});
