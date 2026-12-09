import {DAY, INTERVALS, bangkokDate, validDate, dailyIndex, freshState, learn, grade, dueIds, validateState, streak, distractors, shuffle, recordPractice, mergeProgress, widgetSchedule, THAI_VOICES} from './core.js';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tonePaths={'→':['M1 7h11m-4-4 4 4-4 4','level'],'↓':['M7 1v11m-4-4 4 4 4-4','low'],'↑':['M7 13V2M3 6l4-4 4 4','high'],'↘':['M2 2l10 10M6 12h6V6','falling'],'↗':['M2 12 12 2M6 2h6v6','rising']};
function toned(text){return esc(text).replace(/[→↓↑↘↗]/g,a=>`<svg class="tone-symbol" viewBox="0 0 14 14" role="img" aria-label="${tonePaths[a][1]} tone"><path d="${tonePaths[a][0]}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`);}
const paths={home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',review:'M4 11a8 8 0 1 1 2 7M4 4v7h7M12 8v5l3 2',book:'M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H3Zm18 0h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-2h5Z',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',speaker:'M11 4 6 8H3v8h3l5 4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z',check:'m5 12 4 4L19 6',arrow:'M5 12h14m-6-6 6 6-6 6',phone:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 17h4',close:'m6 6 12 12M6 18 18 6',copy:'M8 8h12v13H8ZM4 16H2V2h14v3',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',leaf:'M20 3C10 1 3 7 5 14c2 7 15 8 15-11ZM4 21l10-11'};
const icon = (name, cls='') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.sun}"/></svg>`;
let words=[], practiceSentences={}, listeningQuestions=new Map(), state, storageOK=true, session=null, currentRoute='today', openedWord=null, widgetSource='', toastTimer, pendingImport=null, dateAtRender=bangkokDate();
const STORAGE='thai-daily-v1';
let widgetLink = null;
let reviewDueCount = null;
let dueTimer;
let playingAudio;
let playingSpeech;
let speechToken = 0;
const main=$('#main');
const getWord = id => words.find(w=>w.id===Number(id));
const todayWord = () => getWord(widgetLink?.word) || words[dailyIndex(state.startDate, bangkokDate(), words.length)];
function notify(text, warning=false) {const el=$('#toast');el.textContent=text;el.className='visible'+(warning?' toast-warning':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.className='';},5500);}
function save() {try{localStorage.setItem(STORAGE,JSON.stringify(state));storageOK=true;}catch{storageOK=false;notify('Progress could not be saved. Keep this page open and export a backup in Setup.',true);} updateNav();scheduleDueRefresh();return storageOK;}
function loadedState(){try{const s=localStorage.getItem(STORAGE);return s?validateState(JSON.parse(s),words.length):freshState(widgetLink?.start || undefined);}catch{storageOK=false;return freshState(widgetLink?.start || undefined);}}
function updateNav(){
  const count=state?dueIds(state).length:0;
  $('#navigation').innerHTML=[['today','home','Today'],['review','review','Review'],['words','book','Words'],['setup','settings','Setup']].map(([route,i,label])=>`<a class="nav-link ${currentRoute===route?'active':''}" href="#${route}" ${currentRoute===route?'aria-current="page"':''}>${icon(i)}<span>${label}</span>${route==='review'&&count?`<span class="badge">${count}</span>`:''}</a>`).join('');
}
function heading(kicker,title,sub,extra=''){return `<div class="page-heading"><div><div class="eyebrow"><span class="dot"></span>${kicker}</div><h1>${title}</h1><p>${sub}</p></div>${extra}</div>`;}
function phonetics(word){
 const p=state.settings.phonetic;
 return `<div class="pronunciations ${p!=='both'?'single':''}">${p!=='c'?`<div><span class="phonetic-tag">A · TONE MARKS</span><div class="phonetic-a">${esc(word.phonetic)}</div></div>`:''}${p!=='a'?`<div><span class="phonetic-tag">C · SOUND + TONE</span><div class="phonetic-c">${toned(word.simple)}</div></div>`:''}</div>`;
}
function exampleBlock(w){return `<div class="example"><div class="eyebrow">PUT IT IN A SENTENCE</div><div class="thai" lang="th">${esc(w.example.thai)}</div><div class="example-phonetic">${state.settings.phonetic==='c'?toned(w.example.simple):esc(w.example.phonetic)}</div><p class="example-english">“${esc(w.example.english)}”</p><div class="row"><button class="text-btn" data-action="speak-example" data-id="${w.id}">Hear the sentence</button><button class="text-btn" data-action="copy-example" data-id="${w.id}">Copy Thai sentence</button></div></div>`;}
function extraExamples(w) {
 return `<details class="practice-sentences"><summary>3 more practice sentences</summary><ol class="sentence-list">
  ${practiceSentences[w.id].map((sentence, index) => `<li class="example" data-audio-card>
   <div class="thai" lang="th">${esc(sentence.thai)}</div>
   ${phonetics(sentence)}
   <p class="example-english">${esc(sentence.english)}</p>
   <div class="row">
    <button class="text-btn" data-action="speak-example" data-id="${w.id}" data-sentence="${index + 1}">${icon('speaker')}Hear the sentence</button>
    <button class="text-btn" data-action="copy-example" data-id="${w.id}" data-sentence="${index + 1}">Copy Thai sentence</button>
   </div>
   <div class="row" data-audio-help hidden></div>
  </li>`).join('')}
 </ol></details>`;
}
function wordCard(w, context='today'){
 const isLearned=!!state.cards[w.id], isFav=state.favourites.includes(w.id);
 return `<article class="word-card"><div class="card-top"><span class="chip">${esc(w.category)}</span><span class="card-number">${String(w.id).padStart(3,'0')} / 300</span></div><h2 class="word-title">${esc(w.english)}</h2><div class="thai" lang="th">${esc(w.thai)}</div>${phonetics(w)}<div class="row"><button class="btn primary" data-action="speak" data-id="${w.id}">${icon('speaker')}Hear the word</button><button class="icon-btn ${isFav?'saved':''}" data-action="favourite" data-id="${w.id}" aria-label="${isFav?'Remove from':'Add to'} favourites" aria-pressed="${isFav}">${icon('star')}</button><button class="icon-btn" data-action="copy" data-id="${w.id}" aria-label="Copy Thai word">${icon('copy')}</button></div><p class="tone-hint">${toned('→')} level &nbsp; ${toned('↓')} low &nbsp; ${toned('↑')} high &nbsp; ${toned('↘')} falling &nbsp; ${toned('↗')} rising</p>${exampleBlock(w)}<div class="row" data-audio-help hidden></div><div class="word-actions row"><button class="btn primary" data-action="practice-word" data-id="${w.id}">Practise this word</button><button class="btn ${isLearned?'soft':'primary'}" data-action="learn" data-id="${w.id}" ${isLearned?'disabled':''}>${icon('check')}${isLearned?'Added to your review':'I’ve practised this word'}</button></div>${extraExamples(w)}${context==='detail'?`<p class="small-print">${isLearned?`Next review: ${formatDue(state.cards[w.id].due)}.`:'Tap the button after listening and saying it aloud.'}</p><div class="row"><a class="text-btn" href="${translateURL(w.thai)}" target="_blank" rel="noopener">Open in Google Translate ↗</a><span class="small-print">Or copy the Thai into Apple Translate.</span></div>`:''}</article>`;
}
function garden(){return `<svg class="garden-art" viewBox="0 0 350 150" fill="none" aria-hidden="true"><circle cx="273" cy="41" r="22" fill="#e9c67b"/><path d="M16 136C60 97 128 103 182 124s110 16 151-6" stroke="#a6b99b" stroke-width="1.5"/><path d="M166 125c0-35 5-61 7-95" stroke="#4d6e52" stroke-width="2"/><path d="M171 53c-25 1-37-13-37-31 26 0 40 12 37 31Z" fill="#8fa581"/><path d="M170 77c30 4 45-10 46-29-28-3-45 7-46 29Z" fill="#5e7d5c"/><path d="M168 102c-31 0-44-15-45-34 29-1 47 12 45 34Z" fill="#b2c19c"/><path d="M185 132c18-21 22-43 22-69" stroke="#829778" stroke-width="1.5"/><path d="M204 100c20-3 29-15 27-29-21 2-31 13-27 29Z" fill="#b3c29f"/><path d="M54 136c1-13 1-21-3-32m3 20c-15-1-19-9-17-16 12 0 18 7 17 16m0-6c12-5 15-14 11-20-10 5-14 13-11 20" stroke="#91a280" stroke-width="1.5"/><path d="M138 127h60l-7 21h-46Z" fill="#c6ad82"/></svg>`;}
function widgetNotice() {
 if (!widgetLink) return '';
 const match = widgetLink.start && widgetLink.start !== state.startDate;
 const copy = widgetLink.stale ? 'You opened an earlier word from your widget.' : 'You opened this word from your widget.';
 return `<div class="inline-notice">${copy}${match ? ' <button class="text-btn" data-action="match-widget">Match the website to my widget</button>' : ''}</div>`;
}
function renderToday(){
 const w=todayWord(), n=Object.keys(state.cards).length, due=dueIds(state).length, a=state.activity[bangkokDate()], used=a?.used.includes(w.id), str=streak(state);
 main.innerHTML=heading('ONE WORD. A WORLD OF DIFFERENCE.','A little Thai. Every day.','A few minutes today. A little more confidence tomorrow.',`<div class="streak">${icon('sun')} ${str} day${str===1?'':'s'} of practice</div>`)+`${!storageOK?'<p class="inline-notice">Your saved progress could not be loaded or stored. Export a backup in Setup before closing this page.</p>':''}${widgetNotice()}<div class="today-grid"><div>${wordCard(w)}<div class="daily-steps"><div class="step"><span>01</span><div><strong>Listen & repeat</strong><p>Hear the word. Say it three times.</p></div></div><div class="step"><span>02</span><div><strong>Make it yours</strong><p>Try the short sentence out loud.</p></div></div><div class="step"><span>03</span><div><strong>Use it today</strong><p>Say it in a real conversation.</p><button class="text-btn" data-action="used" data-id="${w.id}">${used?'✓ Used in real life':'I used it today'}</button></div></div></div></div><div class="side-stack"><section class="garden-card"><div class="eyebrow">YOUR THAI IS GROWING</div>${garden()}<h2>Little by little.</h2><p>Every word is a new way to connect.<br>There’s no rush. Just keep showing up.</p><div class="progress-track"><div class="progress-fill" style="width:${n/3}%"></div></div><div class="progress-label"><span>${n} word${n===1?'':'s'} practised</span><span>of 300</span></div></section><section class="review-card"><div class="section-top"><span class="icon-tile">${icon('review')}</span><h2>${due?`${due} word${due===1?'':'s'} ready for you`:'Let’s help it stick.'}</h2></div><p>${due?'A little recall goes a long way. Say what you remember before revealing the answer.':n?'Your next review will appear here when it’s time. You can also practise whenever you like.':'Practise your first word and we’ll bring it back tomorrow, then space it out as you remember it.'}</p><a class="btn ${due?'primary':'soft'}" href="#review">${due?'Start a quick review':'Your review space'}${icon('arrow')}</a></section></div></div><div class="widget-promo"><span class="icon-tile">${icon('phone')}</span><div><strong>A little reminder, right on your Home Screen.</strong><p>Keep today’s word in sight with your own iPhone widget.</p></div><a class="btn" href="#setup">Set up my widget ${icon('arrow')}</a></div>`;
}
function formatDue(timestamp){if(timestamp<=Date.now())return 'ready now';return new Date(timestamp).toLocaleString('en-GB',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' Bangkok time';}
function translateURL(text){return 'https://translate.google.com/?sl=th&tl=en&text='+encodeURIComponent(text)+'&op=translate';}
function renderLibrary(){
 main.innerHTML=heading('YOUR POCKET WORD COLLECTION','Words for real life.','Your chosen 300 words. Search, listen, save and revisit.')+`<div class="toolbar"><input id="search-words" class="search" type="search" placeholder="Search English, Thai or pronunciation…" aria-label="Search words"><select id="category-filter" aria-label="Filter by topic"><option value="">All topics</option>${[...new Set(words.map(w=>w.category))].map(x=>`<option>${esc(x)}</option>`).join('')}</select><select id="status-filter" aria-label="Filter by progress"><option value="all">All words</option><option value="learned">Practised</option><option value="new">Not practised</option><option value="due">Due for review</option><option value="favourites">Favourites</option></select></div><p class="library-count" id="library-count"></p><div class="word-list" id="word-list"></div>`; filterLibrary();
}
const normalise = s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[→↓↑↘↗-]/g,' ');
function filterLibrary(){
 const q=normalise($('#search-words').value.trim()), cat=$('#category-filter').value, filter=$('#status-filter').value, due=new Set(dueIds(state));
 const list=words.filter(w=>(!cat||w.category===cat)&&(!q||normalise([w.english,w.thai,w.phonetic,w.simple].join(' ')).includes(q))&&(filter==='all'||filter==='learned'&&state.cards[w.id]||filter==='new'&&!state.cards[w.id]||filter==='due'&&due.has(w.id)||filter==='favourites'&&state.favourites.includes(w.id)));
 $('#library-count').textContent=`${list.length} of 300 words`;
 $('#word-list').innerHTML=list.length?list.map(w=>`<button class="library-item" data-action="open-word" data-id="${w.id}"><span class="number">${String(w.id).padStart(3,'0')}</span><span class="info"><strong>${esc(w.english)}</strong><span class="sub">${state.settings.phonetic==='c'?toned(w.simple):esc(w.phonetic)}</span></span><span class="thai" lang="th">${esc(w.thai)}</span><span class="status">${state.favourites.includes(w.id)?'★ ':''}${due.has(w.id)?'Due':state.cards[w.id]?'✓ Practised':'Explore'}</span></button>`).join(''):'<div class="empty"><h2>No words found.</h2><p>Try a shorter search or change the filters.</p></div>';
}
function openWord(id){const w=getWord(id);if(!w)return;openedWord=id;$('#word-dialog').innerHTML=`<div class="dialog-head"><span class="eyebrow">YOUR WORD COLLECTION</span><button class="icon-btn" data-action="close-word" aria-label="Close word">${icon('close')}</button></div><div class="dialog-body">${wordCard(w,'detail')}</div>`;if(!$('#word-dialog').open)$('#word-dialog').showModal();}
function renderReview(){
 const due=dueIds(state), count=Object.keys(state.cards).length;
 reviewDueCount = due.length;
 scheduleDueRefresh();
 main.innerHTML=heading('A LITTLE RECALL. A LASTING MEMORY.','Make the words stick.','Try remembering before you look. Speaking out loud is the useful bit.')+`<div class="stats-grid"><div class="stat"><strong>${count}</strong><span>words practised</span></div><div class="stat"><strong>${due.length}</strong><span>ready for review</span></div><div class="stat"><strong>${streak(state)}</strong><span>day${streak(state)===1?'':'s'} of practice</span></div></div><section class="wide-card"><h2 class="section-title">Listening quiz</h2><p class="small-print">${count?`Hear the Thai and choose the English meaning. Each practised word gives you one word question and two sentence questions (${count * 3} total).`:'Mark a word as practised to add it to your listening quiz.'}</p><div class="actions"><button class="btn primary" data-action="start-listening" ${count?'':'disabled'}>${icon('speaker')}Start listening quiz</button><button class="btn" data-action="start-listening-words" ${count?'':'disabled'}>Words only</button></div></section><div class="wide-card"><h2 class="section-title">How would you like to practise?</h2><p class="small-print">No Thai reading needed. Choose a way to recall the sounds and meaning.</p><div class="mode-choices">${[['speak','Say it in Thai'],['listen','Listen & remember'],['choice','Quick quiz']].map(([key,label])=>`<button class="btn" data-action="review-mode" data-mode="${key}" aria-pressed="${state.settings.reviewMode===key}">${label}</button>`).join('')}</div>${due.length?`<p class="small-print">${Math.min(10,due.length)} words in this session${due.length>10?` · ${due.length} due in total`:''}. “Again” brings a word back in 10 minutes.</p><div class="row"><button class="btn primary" data-action="start-review">Start due review ${icon('arrow')}</button>${count?'<button class="btn" data-action="start-practice">Extra practice</button>':''}</div>`:count?`<p class="small-print">Your next review: ${formatDue(Math.min(...Object.values(state.cards).map(c=>c.due)))}.</p><button class="btn soft" data-action="start-practice">Practise learned words ${icon('arrow')}</button><p class="small-print">Extra practice leaves your scheduled reviews where they are.</p>`:'<p class="small-print">Completing your first practice schedules a review for tomorrow.</p><button class="btn primary" data-action="start-practice">Practise today’s word '+icon('arrow')+'</button>'}</div><details><summary>How the review timing works</summary><p>After your first practice, a word returns in 1 day. Remember it comfortably and the next gaps grow to 3, 7, 14, 30 and 60 days. Choose “A little hard” for tomorrow, or “Again” for 10 minutes. Each due review has at most 10 cards.</p><p>Browsing or extra practice doesn’t move the review dates. Only marking a word as practised and completing a due review changes its schedule.</p></details>`;
}
function listeningIds(wordsOnly = false) {
 return [...listeningQuestions.values()]
  .filter(question => state.cards[question.wordId] && (!wordsOnly || question.sentenceNumber === 0))
  .map(question => question.id);
}
function startListeningQuiz(ids = listeningIds()) {
 openSession(shuffle(ids), 'listeningQuiz', true);
 if (ids.length) main.querySelector('[data-action="play-quiz-word"]').focus();
}
function startSession(practice = false, wordId = null) {
 const learned = shuffle(Object.keys(state.cards).map(Number));
 const ids = wordId ? [wordId] : practice ? (learned.length ? learned : [todayWord().id]) : dueIds(state);
 openSession(ids.slice(0, 10), state.settings.reviewMode, practice);
}
function openSession(ids, mode, practice) {
 if (!ids.length) {
  renderReview();
  return;
 }
 stopAudio();
 const dialog = $('#word-dialog');
 if (dialog.open) dialog.close();
 openedWord = null;
 session = {ids, index: 0, mode, practice,
  revealed: false, selected: null, correct: 0, answers: [], missed: [], skipped: 0, newlyLearned: 0};
 if (currentRoute !== 'review') {
  currentRoute = 'review';
  history.pushState(null, '', '#review');
 }
 updateNav();
 renderSession();
 window.scrollTo({top: 0});
}
function renderListeningResults() {
 const s = session;
 session = null;
 const answered = s.answers.length;
 main.innerHTML = heading('LISTENING QUIZ', 'Your score', `${s.correct} correct out of ${answered} answered.`) +
  `<div class="wide-card">
    <p class="small-print">${answered} of ${s.ids.length} questions answered${s.skipped ? ` · ${s.skipped} skipped` : ''}</p>
    ${s.unsaved ? '<p class="small-print">Some practice could not be saved. Export a backup in Setup before closing this page.</p>' : ''}
    ${s.missed.length ? `<button class="btn primary" data-action="retry-listening">Retry ${s.missed.length} missed question${s.missed.length===1?'':'s'}</button>` : ''}
    <button class="btn ${s.missed.length?'':'primary'}" data-action="end-session">Back to review ${icon('arrow')}</button>
   </div>`;
 const retry = main.querySelector('[data-action="retry-listening"]');
 if (retry) retry.addEventListener('click', () => startListeningQuiz(s.missed), {once: true});
 main.querySelector('[data-action="retry-listening"], [data-action="end-session"]').focus();
 window.scrollTo({top: 0});
}
function renderListeningQuiz(s, w) {
 const sentence = w.sentenceNumber !== 0;
 if (!s.options) {
  const sameKind = [...listeningQuestions.values()].filter(question =>
   (question.sentenceNumber !== 0) === sentence && question.thai !== w.thai &&
   question.phonetic !== w.phonetic && question.english !== w.english);
  const unique = [...new Map(sameKind.map(question => [question.english, question])).values()];
  const sameType = unique.filter(question => question.english.endsWith('?') === w.english.endsWith('?'));
  const candidates = sentence && sameType.length >= 3 ? sameType : unique;
  const learned = candidates.filter(question => state.cards[question.wordId]);
  s.options = distractors(learned.length >= 3 ? learned : candidates, w);
 }
 const answered = s.selected !== null;
 main.innerHTML = `<div class="review-layout">
  <div class="session-top"><span>LISTENING QUIZ · ${s.index + 1} OF ${s.ids.length}</span><button class="text-btn" data-action="end-session">Finish for now</button></div>
  <div class="progress-track"><div class="progress-fill" style="width:${s.index / s.ids.length * 100}%"></div></div>
  <section class="word-card recall-card">
   <h1 class="section-title">What does this ${sentence ? 'sentence' : 'word'} mean?</h1>
   <button class="btn primary" data-action="play-quiz-word" data-id="${w.wordId}" data-sentence="${w.sentenceNumber}">${icon('speaker')}Play ${sentence ? 'sentence' : 'word'}</button>
   <div class="row" data-audio-help hidden></div>
   <div class="choices">${answerChoices(s, w)}</div>
   ${answered ? `<div class="example">
    <p class="feedback" tabindex="-1">${s.selected === w.id ? 'Correct!' : `The answer is “${esc(w.english)}”.`}</p>
    <div class="thai" lang="th">${esc(w.thai)}</div>${phonetics(w)}
   </div>
   <button class="btn primary" data-action="quiz-next">${s.index + 1 === s.ids.length ? 'See score' : 'Next question'} ${icon('arrow')}</button>`
   : '<button class="text-btn quiz-skip" data-action="skip-listening">Skip question</button>'}
  </section>
 </div>`;
}
function answerChoices(s, w) {
 return s.options.map(o => `<button class="btn ${s.selected !== null ? (o.id === w.id ? 'correct' : o.id === s.selected ? 'incorrect' : '') : ''}" data-action="quiz-answer" data-id="${o.id}" ${s.selected !== null ? 'disabled' : ''}>${esc(o.english)}</button>`).join('');
}
function renderSession(){
 if(!session)return renderReview();
 if (session.mode === 'listeningQuiz') {
  if (session.index >= session.ids.length) return renderListeningResults();
  return renderListeningQuiz(session, listeningQuestions.get(session.ids[session.index]));
 }
 if(session.index>=session.ids.length){const s=session;session=null;reviewDueCount=dueIds(state).length;main.innerHTML=heading('A SMALL STEP, TAKEN.','That’s your little win.','Good work showing up for your Thai today.')+`<div class="empty"><div class="large-icon">${icon('leaf')}</div><h2>${s.ids.length} word${s.ids.length===1?'':'s'} revisited.</h2><p>${s.unsaved?'This session could not be saved. Export your progress in Setup before closing this page.':s.practice?(s.newlyLearned?'Practice saved. Your new word returns for review in one day.':'Practice saved and counted towards your streak.'):`You remembered ${s.correct} comfortably. ${s.answers.filter(a=>a==='again').length?'The words marked “Again” return in 10 minutes.':'Your next reviews are saved.'}`}</p><div class="row" style="justify-content:center"><button class="btn primary" data-action="end-session">Back to review ${icon('arrow')}</button><a class="btn" href="#today">Today’s word</a></div></div>`;updateNav();return;}
 const s=session,w=getWord(s.ids[s.index]);
 const title=s.mode==='speak'?'How would you say this in Thai?':s.mode==='listen'?'What does this word mean?':'Choose the English meaning.';
 if(s.mode==='choice'&&!s.options)s.options=distractors(words,w);
 main.innerHTML=`<div class="review-layout"><div class="session-top"><span>${s.practice?'EXTRA PRACTICE':'DUE REVIEW'} · ${s.index+1} OF ${s.ids.length}</span><button class="text-btn" data-action="end-session">Finish for now</button></div><div class="progress-track"><div class="progress-fill" style="width:${s.index/s.ids.length*100}%"></div></div><div class="word-card recall-card"><div class="eyebrow" style="justify-content:center">${title}</div>${s.mode==='speak'?`<h1 class="word-title">${esc(w.english)}</h1><p class="question-hint">Say it out loud first. Then see how you did.</p>`:s.mode==='listen'?`<h1 class="word-title">Listen closely.</h1><button class="btn primary" data-action="speak" data-id="${w.id}">${icon('speaker')}Play word</button><p class="question-hint">Say the English meaning before revealing it.</p><button class="text-btn" data-action="switch-to-speaking">Switch to speaking practice</button>`:`<div class="thai" lang="th">${esc(w.thai)}</div>${phonetics(w)}<button class="btn soft" data-action="speak" data-id="${w.id}">${icon('speaker')}Hear it</button>`}${s.mode==='choice'?`<div class="choices">${answerChoices(s, w)}</div>${s.selected!==null?`<p class="feedback">${s.selected===w.id?'✓ Yes — you’ve got it.':`The answer is “${esc(w.english)}”. Say the Thai word once more.`}</p><button class="btn primary" data-action="quiz-next">Next word ${icon('arrow')}</button>`:''}`:s.revealed?`<div class="example">${s.mode==='listen'?`<h2 class="section-title">${esc(w.english)}</h2>`:''}<div class="thai" lang="th">${esc(w.thai)}</div>${phonetics(w)}<button class="btn soft" data-action="speak" data-id="${w.id}">${icon('speaker')}Hear the answer</button></div>`:'<button class="btn primary" data-action="reveal">Reveal the answer</button>'}<div class="row" data-audio-help hidden></div></div>${s.revealed&&s.mode!=='choice'?`<div class="ratings"><button class="btn danger" data-action="grade" data-grade="again">Again<small>${s.practice?'Still learning':'In 10 minutes'}</small></button><button class="btn gold" data-action="grade" data-grade="hard">A little hard<small>${s.practice?'Needs practice':'Tomorrow'}</small></button><button class="btn primary" data-action="grade" data-grade="good">Got it<small>${s.practice?'Remembered':`In ${INTERVALS[Math.min(5,state.cards[w.id].stage+1)]} days`}</small></button></div>`:''}</div>`;
}
function nextCard(answer){
 if(!session)return;const id=session.ids[session.index];
 if (session.practice) {
  if (!state.cards[id]) session.newlyLearned++;
  recordPractice(state, id);
 } else {
  grade(state, id, answer);
 }
 if (!save()) session.unsaved = true;
 session.answers.push(answer);if(answer==='good')session.correct++;
 advanceQuestion();
}
function advanceQuestion() {
 stopAudio();
 session.index++;
 session.revealed = false;
 session.selected = null;
 delete session.options;
 renderSession();
 main.querySelector?.('[data-action="play-quiz-word"]')?.focus();
 window.scrollTo({top: 0});
}
function renderSetup(){
 const w=todayWord();
 main.innerHTML=heading('YOUR THAI, YOUR WAY.','Make yourself at home.','Set up your iPhone widget, tune your practice and keep your progress safe.')+`<div class="settings-grid"><div><section class="wide-card"><h2 class="section-title">A word at a glance.</h2><p class="small-print">A free Scriptable widget for your iPhone Home Screen. Tap the widget to open the same word here.</p><div class="widget-preview"><div class="eyebrow">THAI DAILY &nbsp; · &nbsp; ${String(w.id).padStart(3,'0')} / 300</div><strong>${esc(w.english)}</strong><div class="thai" lang="th">${esc(w.thai)}</div><p>${esc(w.phonetic)}</p><p>${toned(w.simple)}</p><small>Tap to listen & practise ↗</small></div><details open><summary>1. Put this app on your iPhone</summary><ol><li>Open this website in <strong>Safari</strong> on your iPhone.</li><li>Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</li><li>If shown, keep <strong>Open as Web App</strong> enabled. Tap <strong>Add</strong>.</li><li>Open the new <strong>Thai Daily</strong> icon and use it for your daily practice.</li></ol><p>If you usually open Thai Daily from the Scriptable widget, do your practice in that same browser. If you switch to the app icon or another device, use Export backup and Import backup below.</p></details><details><summary>2. Install your word widget</summary><ol><li>Install the free <a href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noopener">Scriptable app</a> from the App Store.</li><li>Come back here and tap <strong>Copy my widget script</strong> below.</li><li>Open Scriptable and tap <strong>+</strong> to create a script.</li><li>Paste the whole script. Tap its name and call it <strong>Thai Daily</strong>, then tap <strong>Done</strong>.</li><li>Tap the play button once. You should see a preview with today’s word.</li><li>On your iPhone Home Screen, press and hold an empty area. Tap <strong>Edit → Add Widget</strong> (or <strong>+</strong>).</li><li>Search for <strong>Scriptable</strong>. Choose the <strong>medium</strong> widget and tap <strong>Add Widget</strong>.</li><li>Press and hold the new widget, tap <strong>Edit Widget</strong>, then set <strong>Script</strong> to <strong>Thai Daily</strong>.</li><li>If there is a “When Interacting” setting, choose <strong>Open URL</strong>. Leave Parameter empty. Tap outside the widget.</li></ol><p>Your copied script includes your current start date. The widget and app select the same word using Bangkok time. If you change the start date below, copy the updated script into Scriptable again.</p><div class="actions"><button class="btn primary" data-action="copy-widget">${icon('copy')}Copy my widget script</button><button class="btn" data-action="download-widget">${icon('download')}Download script</button></div><details><summary>Show script for manual copying</summary><textarea id="widget-code" aria-label="Your Scriptable widget code" readonly>Preparing your personalised script…</textarea></details></details><details><summary>3. Optional: add it to your Lock Screen</summary><p>Press and hold the Lock Screen, tap <strong>Customise → Lock Screen → Add Widgets</strong>, then choose <strong>Scriptable’s rectangular widget</strong>. Set its script to <strong>Thai Daily</strong>. Space is limited, so this version shows the meaning and pronunciation. Use the medium Home Screen widget for both phonetic styles and Thai script.</p></details><p class="setup-note">iOS decides when widgets refresh; a new word may appear after midnight rather than exactly at midnight. The widget can show cached words offline. It cannot see the app’s private review progress.</p></section><section class="wide-card"><h2 class="section-title">Your three-minute ritual.</h2><p class="small-print"><strong>Look:</strong> notice today’s word on the widget.<br><strong>Listen:</strong> hear it, then repeat three times.<br><strong>Recall:</strong> look away and say it from memory.<br><strong>Connect:</strong> try the example with someone today.<br><strong>Review:</strong> clear a few due words when you have a moment.</p><p class="small-print">Missed a day? Just come back. You can find every word in Words and practise a missed one whenever you like.</p></section></div><div><section class="wide-card"><h2 class="section-title">Your preferences.</h2><div class="setting"><label for="phonetic-setting">Pronunciation display</label><select id="phonetic-setting">${[['both','A + C · both styles'],['a','A · traditional tone marks'],['c','C · simple sounds + tone arrows']].map(([v,t])=>`<option value="${v}" ${v===state.settings.phonetic?'selected':''}>${t}</option>`).join('')}</select><p>Both styles are guides to the sound. Listen to the Thai audio for the vowels and tones.</p></div><div class="setting" data-audio-card><label for="voice-setting">Thai pronunciation voice</label><select id="voice-setting">${Object.entries(THAI_VOICES).map(([v,label])=>`<option value="${v}" ${v===state.settings.voice?'selected':''}>${label}</option>`).join('')}</select><button class="text-btn" data-action="speak" data-id="${w.id}">${icon('speaker')}Test with today’s word</button><div class="row" data-audio-help hidden></div></div><div class="setting"><label for="rate-setting">Thai speech speed</label><select id="rate-setting">${[[0.6,'Extra slow'],[0.8,'Gently paced'],[1,'Natural pace']].map(([v,t])=>`<option value="${v}" ${v===state.settings.voiceRate?'selected':''}>${t}</option>`).join('')}</select><p id="voice-status">${voiceStatus()}</p></div><div class="setting"><label for="start-date">Your first day (Bangkok time)</label><input id="start-date" type="date" value="${state.startDate}" max="${bangkokDate()}"><p>Word 1 starts on this date. A new word appears each calendar day. After day 300, the sequence repeats. Changing the date keeps your reviews and favourites.</p></div></section><section class="wide-card"><h2 class="section-title">Keep your progress.</h2><p class="small-print">To carry progress to another browser or device, export a backup to Files or iCloud Drive. Open Thai Daily there and import the same backup.</p><div class="actions" style="margin-top:17px"><button class="btn soft" data-action="export">${icon('download')}Export backup</button><button class="btn" data-action="import">Import backup</button><input id="import-file" type="file" accept="application/json,.json" hidden></div><p class="small-print" style="margin-top:13px">A backup includes your word schedule, review dates, favourites and practice history. Importing combines the backup with your current progress and keeps the newest review for each word.</p><details><summary>Start over</summary><p>Export a backup first if you might want your progress again.</p><button class="btn danger" data-action="reset">Reset my progress</button></details></section><details><summary>How to read the pronunciation</summary><p>A uses tone marks; C uses simpler spellings and a tone arrow after every syllable. The arrows show pitch, not English word stress.</p><table class="tone-table"><tr><th>Tone</th><th>A</th><th>C</th><th>Try this</th></tr><tr><td>Mid</td><td>maa</td><td class="arrow">${toned("maa→")}</td><td>Keep pitch level</td></tr><tr><td>Low</td><td>màa</td><td class="arrow">${toned("maa↓")}</td><td>Keep pitch low</td></tr><tr><td>High</td><td>máa</td><td class="arrow">${toned("maa↑")}</td><td>Keep pitch high</td></tr><tr><td>Falling</td><td>mâa</td><td class="arrow">${toned("maa↘")}</td><td>Start higher, fall</td></tr><tr><td>Rising</td><td>mǎa</td><td class="arrow">${toned("maa↗")}</td><td>Dip, then rise</td></tr></table><p>These are sound demonstrations, not five extra vocabulary words. In A, <strong>aa / ii / uu</strong> are held longer; <strong>dt</strong> is an unpuffed t and <strong>bp</strong> an unpuffed p. <strong>ph</strong> and <strong>th</strong> mean p or t with a puff of air — never English f or “th”. <strong>ng</strong> is the sound at the end of “sing”, even at the start of a Thai word.</p><p><strong>C vowel hints:</strong> aa ≈ “ah”; ee ≈ “see”; oo ≈ “food”; oh ≈ “go”; ay ≈ “say”; air ≈ British “air” without an r; or ≈ British “or” without an r; er ≈ British “her” without an r. Keep ue as a Thai vowel: say “oo” with unrounded lips. These are approximations, so copy the audio.</p></details><details><summary>Audio and translation help</summary><p>“Hear” plays a Thai audio clip generated by <a href="https://huggingface.co/VIZINTZOR/VachanaTTS" target="_blank" rel="noopener">VachanaTTS</a>. If the clip is unavailable, the app can use your device’s Thai voice or offer Google Translate. You can also copy the Thai into Apple Translate and tap its speaker.</p><p>The core cards and review work offline after the site has loaded and been cached. Online translation needs internet. Previously played clips can be cached for offline use. A downloaded Thai voice can also play offline.</p></details></div></div>`;
 prepareWidget().catch(()=>{if($('#widget-code'))$('#widget-code').value='Could not load the script. Reconnect to the internet and reopen Setup.';});
}
function thaiVoice() {
 return window.speechSynthesis?.getVoices().find(voice => /^th(?:-|_|$)/i.test(voice.lang));
}
function voiceStatus() {
 return thaiVoice() ? 'Thai audio clips and a Thai device voice are available.' : 'Thai audio clips play without installing a voice.';
}
function stopAudio() {
 speechToken++;
 playingAudio?.pause();
 playingAudio = null;
 if (playingSpeech) window.speechSynthesis?.cancel();
 playingSpeech = null;
}
function audioFallback(text, target) {
 const help = target.closest('.word-card, [data-audio-card]')?.querySelector('[data-audio-help]');
 if (!target.isConnected) return;
 if (!help) {
  notify('Thai audio could not play. Use Hear the word on the Today card for audio options.', true);
  return;
 }
 const voice = thaiVoice();
 const blindQuiz = target.dataset.action === 'play-quiz-word' && session?.selected === null;
 help.hidden = false;
 help.innerHTML = blindQuiz ? (voice ? '' : '<p class="small-print">Audio is unavailable. Try again or skip this question.</p>') : `<a class="text-btn" href="${translateURL(text)}" target="_blank" rel="noopener">Hear it in Google Translate</a>`;
 if (voice) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'text-btn';
  button.textContent = 'Use my Thai device voice';
  button.onclick = () => {
   stopAudio();
   const utterance = new SpeechSynthesisUtterance(text);
   utterance.voice = voice;
   utterance.lang = 'th-TH';
   utterance.rate = state.settings.voiceRate;
   utterance.onerror = event => {
    if (!['canceled', 'interrupted'].includes(event.error)) notify(blindQuiz ? 'The device voice could not play. You can skip this question.' : 'The device voice could not play. Try Google Translate.', true);
   };
   playingSpeech = utterance;
   window.speechSynthesis.speak(utterance);
  };
  help.append(button);
 }
 if (!blindQuiz || voice) notify('Audio could not play. Try an audio option below the play button.', true);
}
function appBase() {
 return location.protocol === 'file:' ? 'https://alexhay-sisb.github.io/thai-daily/' : new URL('.', location.href).href;
}
function speak(word, example, target, sentenceNumber = 0) {
 const practice = practiceSentences[word.id][sentenceNumber - 1];
 const phrase = practice?.thai ?? (example ? word.example.thai : word.thai);
 const clip = practice ? `practice-${word.id}-${sentenceNumber}` : `${example ? 'example' : 'word'}-${word.id}`;
 stopAudio();
 const token = speechToken;
 const audio = new Audio(new URL(`audio/${state.settings.voice}/${clip}.mp3`, appBase()).href);
 playingAudio = audio;
 audio.playbackRate = state.settings.voiceRate;
 const help = target.closest('.word-card, [data-audio-card]')?.querySelector('[data-audio-help]');
 if (help) help.hidden = true;
 audio.play().catch(() => { if (token === speechToken) audioFallback(phrase, target); });
}
async function copy(text,message='Copied.'){
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);}else{const area=document.createElement('textarea');area.value=text;area.style.position='fixed';area.style.top='0';document.body.append(area);area.focus();area.select();if(!document.execCommand('copy'))throw Error('Copy failed');area.remove();}notify(message);}catch{notify('Copy is unavailable here. Use the selectable script or word text.',true);}
}
function download(name,content,type='application/json'){
 const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function prepareWidget(){
 let source=window.__WIDGET__;
 if(!source){const r=await fetch('./widget.js');if(!r.ok)throw Error('Widget unavailable');source=await r.text();}
 const base=appBase();
 widgetSource=source.replace(/^const BASE_URL = .*;$/m,`const BASE_URL = ${JSON.stringify(base)};`).replace(/^const START_DATE = .*;$/m,`const START_DATE = ${JSON.stringify(state.startDate)};`);
 if($('#widget-code'))$('#widget-code').value=widgetSource;
 return widgetSource;
}
function confirmAction(title,text,actionLabel,callback){
 const dlg=$('#confirm-dialog');dlg.innerHTML=`<div class="dialog-body"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="actions"><button class="btn danger" id="confirm-yes">${esc(actionLabel)}</button><button class="btn" id="confirm-no">Keep current progress</button></div></div>`;
 $('#confirm-yes').onclick=()=>{dlg.close();callback();};$('#confirm-no').onclick=()=>dlg.close();dlg.showModal();
}
function route(){
 const next=location.hash.slice(1).split('?')[0]||'today';currentRoute=['today','review','words','setup'].includes(next)?next:'today';
 if(currentRoute!=='review')session=null;
 stopAudio();
 updateNav();dateAtRender=bangkokDate();
 $('#today-date').textContent=new Date().toLocaleDateString('en-GB',{timeZone:'Asia/Bangkok',weekday:'long',day:'numeric',month:'long'});
 if(currentRoute==='today')renderToday();if(currentRoute==='review'){if(session)renderSession();else renderReview();}if(currentRoute==='words')renderLibrary();if(currentRoute==='setup')renderSetup();
}
document.addEventListener('click',async event=>{
 const btn=event.target.closest('[data-action]');if(!btn)return;
 const action=btn.dataset.action,id=Number(btn.dataset.id),w=getWord(id);
 const sentenceNumber = Number(btn.dataset.sentence) || 0;
 if ((action === 'speak' || action === 'play-quiz-word') && w) speak(w, false, btn, sentenceNumber);
 if(action==='speak-example'&&w)speak(w, true, btn, sentenceNumber);
 if(action==='practice-word'&&w)startSession(true, w.id);
 if (action === 'match-widget' && widgetLink?.start) {
  state.startDate = widgetLink.start;
  save();
  renderToday();
  notify('The website now uses your widget’s word schedule.');
 }
 if (action === 'switch-to-speaking' && session) {
  stopAudio();
  session.mode = 'speak';
  session.revealed = false;
  renderSession();
 }
 if(action==='copy'&&w)await copy(w.thai,'Thai word copied.');
 if(action==='copy-example'&&w)await copy((practiceSentences[id][sentenceNumber - 1] ?? w.example).thai,'Thai sentence copied.');
 if(action==='favourite'&&w){state.favourites=state.favourites.includes(id)?state.favourites.filter(x=>x!==id):[...state.favourites,id];save();if($('#word-dialog').open)openWord(id);else renderToday();}
 if(action==='learn'&&w){if(learn(state,id)){save();notify('Practised. We’ll bring it back tomorrow.');if($('#word-dialog').open){openWord(id);}else renderToday();}}
 if(action==='used'&&w){const a=state.activity[bangkokDate()]||={new:[],reviews:0,used:[]};if(!a.used.includes(id)){a.used.push(id);save();notify('That’s the best kind of practice.');renderToday();}}
 if(action==='open-word')openWord(id);
 if(action==='close-word'){$('#word-dialog').close();openedWord=null;if(currentRoute==='words')filterLibrary();}
 if(action==='review-mode'){state.settings.reviewMode=btn.dataset.mode;save();renderReview();}
 if(action==='start-review')startSession(false);
 if(action==='start-practice')startSession(true);
 if (action === 'start-listening') startListeningQuiz();
 if (action === 'start-listening-words') startListeningQuiz(listeningIds(true));
 if (action === 'end-session') {
  stopAudio();
  if (session?.mode === 'listeningQuiz') renderListeningResults();
  else { session = null; renderReview(); }
 }
 if(action==='reveal'&&session){stopAudio();session.revealed=true;renderSession();}
 if(action==='grade'&&session?.revealed)nextCard(btn.dataset.grade);
 if (action === 'quiz-answer' && session?.selected === null && session.options?.some(option => option.id === id)) {
  session.selected = id;
  if (session.mode === 'listeningQuiz') {
   const question = session.ids[session.index];
   recordPractice(state, listeningQuestions.get(question).wordId);
   if (question === id) session.correct++;
   else session.missed.push(question);
   session.answers.push(question === id ? 'good' : 'again');
   if (!save()) session.unsaved = true;
  }
  renderSession();
  if (session.mode === 'listeningQuiz') main.querySelector('.feedback').focus();
 }
 if (action === 'quiz-next' && session && session.selected !== null) {
  if (session.mode === 'listeningQuiz') advanceQuestion();
  else nextCard(session.selected === session.ids[session.index] ? 'good' : 'again');
 }
 if (action === 'skip-listening' && session?.mode === 'listeningQuiz' && session.selected === null) {
  session.skipped++;
  advanceQuestion();
 }
 if(action==='copy-widget'){try{await copy(await prepareWidget(),'Widget script copied. Paste it into Scriptable.');}catch{notify('Could not load your script. Reconnect and try again.',true);}}
 if(action==='download-widget'){try{download('Thai-Daily.js',await prepareWidget(),'text/javascript');notify('Script downloaded.');}catch{notify('Could not load your script. Reconnect and try again.',true);}}
 if(action==='export'){download('Thai-Daily-Backup-'+bangkokDate()+'.json',JSON.stringify(state,null,2));notify('Backup exported. Keep it somewhere safe.');}
 if(action==='import')$('#import-file').click();
 if(action==='reset')confirmAction('Start fresh?','This clears the progress, favourites and history in this app. Export a backup first if you want to restore them later.','Reset progress',()=>{state=freshState();save();renderSetup();notify('Fresh start. Remember to recopy your widget script.');});
});
document.addEventListener('input',event=>{if(event.target.id==='search-words')filterLibrary();});
document.addEventListener('change',async event=>{
 const t=event.target;
 if(['category-filter','status-filter'].includes(t.id))filterLibrary();
 if(t.id==='phonetic-setting'){state.settings.phonetic=t.value;save();notify('Pronunciation display updated.');}
 if (t.id === 'voice-setting' && Object.hasOwn(THAI_VOICES, t.value)) {
  stopAudio();
  state.settings.voice = t.value;
  save();
  t.closest('[data-audio-card]').querySelector('[data-audio-help]').hidden = true;
 }
 if(t.id==='rate-setting'){state.settings.voiceRate=Number(t.value);save();}
 if(t.id==='start-date'){
  if(!validDate(t.value)||t.value>bangkokDate()){t.value=state.startDate;notify('Choose today or an earlier date.',true);return;}
  state.startDate=t.value;widgetLink=null;save();try{await prepareWidget();}catch{}notify('Schedule changed. Recopy the widget script so it matches.');
 }
 if(t.id==='import-file'&&t.files?.[0]){
  const file=t.files[0];if(file.size>2_000_000){notify('This backup is too large.',true);t.value='';return;}
  try {
   pendingImport = validateState(JSON.parse(await file.text()), words.length);
   confirmAction('Import this backup?', `Combine the backup’s ${Object.keys(pendingImport.cards).length} practised words and ${pendingImport.favourites.length} favourites with your current progress?`, 'Import and combine', () => {
    state = mergeProgress(state, pendingImport);
    pendingImport = null;
    save();
    renderSetup();
    notify('Your practice progress has been combined.');
   });
  } catch(e) {
   notify(e.message || 'That backup could not be read.', true);
  }
  t.value = '';
 }
});
window.addEventListener('hashchange',()=>{route();window.scrollTo({top:0});});
function scheduleDueRefresh() {
 clearTimeout(dueTimer);
 const now = Date.now();
 const nextDue = Math.min(...Object.values(state.cards).map(card => card.due).filter(due => due > now));
 if (Number.isFinite(nextDue)) dueTimer = setTimeout(refreshDay, Math.min(nextDue - now + 50, 2147483647));
}
function refreshDay() {
 if (!state) return;
 if (!session && dateAtRender !== bangkokDate()) {
  widgetLink = null;
  route();
  return;
 }
 if (currentRoute === 'review' && !session && reviewDueCount !== dueIds(state).length) renderReview();
 else scheduleDueRefresh();
 updateNav();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay();});
window.addEventListener('focus',refreshDay);setInterval(refreshDay,60000);
window.addEventListener('storage',event=>{if(event.key===STORAGE && event.newValue!==JSON.stringify(state)){try{state=event.newValue?validateState(JSON.parse(event.newValue),words.length):freshState();session=null;route();if($('#word-dialog').open)openWord(openedWord);notify('Progress updated from another tab.');}catch{notify('Could not read the other tab’s progress.',true);}}});
if('speechSynthesis'in window)speechSynthesis.addEventListener('voiceschanged',()=>{if($('#voice-status'))$('#voice-status').textContent=voiceStatus();});
async function boot(){
 try{
  const read = async file => {
   const response = await fetch(file);
   if (!response.ok) throw Error('Learning data unavailable');
   return response.json();
  };
  [words, practiceSentences] = await Promise.all([
   window.__WORDS__ ?? read('./words.json'), window.__PRACTICE__ ?? read('./practice.json'),
  ]);
  if(words.length!==300||!words.every((w,i)=>w.id===i+1&&w.thai&&w.phonetic&&w.simple&&w.example?.thai&&practiceSentences[w.id]?.length===3))throw Error('Word list incomplete');
  listeningQuestions = new Map(words.flatMap(word => [word, ...practiceSentences[word.id].slice(0, 2)].map((phrase, sentenceNumber) => {
   const id = word.id + sentenceNumber * words.length;
   return [id, {...phrase, id, wordId: word.id, sentenceNumber}];
  })));
  widgetLink = widgetSchedule(new URLSearchParams(location.search), bangkokDate(), words.length);
  state = loadedState();
  if (widgetLink?.start && !widgetLink.legacy) state.startDate = widgetLink.start;
  if (storageOK) save();
  route();
  if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
 }catch(e){main.innerHTML='<div class="empty"><h1>Let’s reconnect.</h1><p>The app couldn’t start in this window. Open the live website in Safari.</p><a class="btn primary" href="https://alexhay-sisb.github.io/thai-daily/" target="_blank" rel="noopener">Open Thai Daily</a><button class="btn primary" data-action="reload">Try again</button></div>';main.querySelector('button').onclick=()=>location.reload();}
}
boot();
