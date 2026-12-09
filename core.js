export const DAY = 86400000;
export const INTERVALS = [1, 3, 7, 14, 30, 60];
export const THAI_VOICES = {'vachana-female': 'Female voice', 'vachana-male': 'Male voice'};
export const bangkokDate = (now = Date.now()) => new Date(now + 7 * 3600000).toISOString().slice(0, 10);
export function validDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
}
export function dailyIndex(start, date = bangkokDate(), total = 300) {
  if (!validDate(start) || !validDate(date) || total < 1) throw Error('Invalid daily schedule');
  return ((Math.max(0, Math.round((Date.parse(date) - Date.parse(start)) / DAY))) % total);
}
export function freshState(start = bangkokDate()) {
  return {version: 1, startDate: start, cards: {}, favourites: [], activity: {}, settings: {phonetic: 'both', voice: 'vachana-female', voiceRate: 0.8, reviewMode: 'speak'}};
}
export function widgetSchedule(params, today = bangkokDate(), total = 300) {
  const word = Number(params.get('word'));
  if (!Number.isInteger(word) || word < 1 || word > total) return null;
  const start = params.get('widgetStart');
  const day = params.get('widgetDay');
  const hasDates = params.has('widgetStart') || params.has('widgetDay');
  if (hasDates) {
    const valid = validDate(start) && validDate(day) && start <= day && day <= today;
    return {word, start: valid && dailyIndex(start, day, total) + 1 === word ? start : null, legacy: false, stale: valid && day < today};
  }
  const inferred = new Date(Date.parse(today) - (word - 1) * DAY).toISOString().slice(0, 10);
  return {word, start: inferred, legacy: true, stale: false};
}
function activityFor(state, now) {
  return state.activity[bangkokDate(now)] ||= {new: [], reviews: 0, used: []};
}
export function recordPractice(state, id, now = Date.now()) {
  learn(state, id, now);
  const activity = activityFor(state, now);
  activity.practice = (activity.practice || 0) + 1;
}
export function learn(state, id, now = Date.now()) {
  if (state.cards[id]) return false;
  state.cards[id] = {stage: 0, due: now + DAY, learnedAt: now, lastReviewed: now, attempts: 0, lapses: 0, lastGrade: 'new'};
  const a = activityFor(state, now);
  if (!a.new.includes(id)) a.new.push(id);
  return true;
}
export function grade(state, id, answer, now = Date.now()) {
  const c = state.cards[id];
  if (!c || !['again', 'hard', 'good'].includes(answer)) throw Error('Invalid review');
  c.attempts++;
  c.lastReviewed = now;
  c.lastGrade = answer;
  if (answer === 'again') {
    c.stage = 0;
    c.lapses++;
    c.due = now + 10 * 60000;
  } else if (answer === 'hard') {
    c.stage = Math.max(0, c.stage - 1);
    c.due = now + DAY;
  } else {
    c.stage = Math.min(INTERVALS.length - 1, c.stage + 1);
    c.due = now + INTERVALS[c.stage] * DAY;
  }
  const a = activityFor(state, now);
  a.reviews++;
  return c;
}
export const dueIds = (state, now = Date.now()) => Object.keys(state.cards).filter(id => state.cards[id].due <= now).map(Number).sort((a,b) => state.cards[a].due-state.cards[b].due);
export function validateState(input, total = 300) {
  if (!input || input.version !== 1 || !validDate(input.startDate) || !input.cards || typeof input.cards !== 'object' || Array.isArray(input.cards)) throw Error('This is not a Thai Daily backup.');
  const next = freshState(input.startDate);
  const isId = x => Number.isInteger(Number(x)) && Number(x)>=1 && Number(x)<=total;
  for (const [id, c] of Object.entries(input.cards)) {
    if (!isId(id) || !c || !Number.isInteger(c.stage) || c.stage < 0 || c.stage >= INTERVALS.length || !['due','learnedAt','lastReviewed'].every(k => Number.isFinite(c[k]) && c[k] >= 0 && c[k] <= 8640000000000000) || !['attempts','lapses'].every(k=>Number.isInteger(c[k]) && c[k]>=0)) throw Error('The backup contains invalid review data.');
    next.cards[Number(id)] = {stage:c.stage, due:c.due, learnedAt:c.learnedAt, lastReviewed:c.lastReviewed, attempts:c.attempts, lapses:c.lapses, lastGrade: ['new','again','hard','good'].includes(c.lastGrade)?c.lastGrade:'new'};
  }
  next.favourites = [...new Set((Array.isArray(input.favourites)?input.favourites:[]).filter(isId).map(Number))];
  if (input.settings) {
    if (['both','a','c'].includes(input.settings.phonetic)) next.settings.phonetic=input.settings.phonetic;
    if (Object.hasOwn(THAI_VOICES, input.settings.voice)) next.settings.voice=input.settings.voice;
    if ([0.6,0.8,1].includes(input.settings.voiceRate)) next.settings.voiceRate=input.settings.voiceRate;
    if (['speak','listen','choice'].includes(input.settings.reviewMode)) next.settings.reviewMode=input.settings.reviewMode;
  }
  for (const [date, a] of Object.entries(input.activity || {})) {
    if (!validDate(date) || !a || !Number.isInteger(a.reviews) || a.reviews < 0) continue;
    next.activity[date] = {new: [...new Set((Array.isArray(a.new)?a.new:[]).filter(isId).map(Number))], reviews:a.reviews, used:[...new Set((Array.isArray(a.used)?a.used:[]).filter(isId).map(Number))]};
    if (Number.isSafeInteger(a.practice) && a.practice > 0) next.activity[date].practice = a.practice;
  }
  return next;
}
export function mergeProgress(current, incoming) {
  const isNew = !Object.keys(current.cards).length && !Object.keys(current.activity).length && !current.favourites.length;
  if (isNew) return incoming;
  const cards = {...current.cards};
  for (const [id, card] of Object.entries(incoming.cards)) {
    const existing = cards[id];
    if (!existing || card.lastReviewed > existing.lastReviewed) cards[id] = card;
  }
  const activity = {...current.activity};
  for (const [date, day] of Object.entries(incoming.activity)) {
    const existing = activity[date];
    if (!existing) {
      activity[date] = day;
      continue;
    }
    activity[date] = {
      new: [...new Set([...existing.new, ...day.new])],
      used: [...new Set([...existing.used, ...day.used])],
      reviews: Math.max(existing.reviews, day.reviews),
    };
    const practice = Math.max(existing.practice || 0, day.practice || 0);
    if (practice) activity[date].practice = practice;
  }
  return {...current, cards, activity, favourites: [...new Set([...current.favourites, ...incoming.favourites])]};
}
export function streak(state, now = Date.now()) {
  let date = bangkokDate(now), count = 0;
  const active = d => {const a=state.activity[d];return a && (a.new.length || a.reviews || a.used.length || a.practice);};
  if (!active(date)) date = new Date(Date.parse(date)-DAY).toISOString().slice(0,10);
  while (active(date)) { count++; date = new Date(Date.parse(date)-DAY).toISOString().slice(0,10); }
  return count;
}
export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function distractors(words, word, random = Math.random) {
  const candidates = words.filter(w => w.id !== word.id && w.english !== word.english);
  return shuffle([...shuffle(candidates, random).slice(0, 3), word], random).map(w => ({id:w.id,english:w.english}));
}
