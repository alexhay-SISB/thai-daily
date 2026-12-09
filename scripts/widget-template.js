// Thai Daily — paste this whole file into a Scriptable script called “Thai Daily”.
// No account, API key or paid service is needed. This only downloads vocabulary JSON.
// Use Setup in the web app to copy a version matching your personal start date.
const BASE_URL = "https://alexhay-sisb.github.io/thai-daily/";
const START_DATE = "2026-12-07";
const FALLBACK_WORDS = __FALLBACK_WORDS__;

const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), 'thai-daily-words-v1.json');
function validWords(value) {
  return Array.isArray(value) && value.length === 300 && value.every((w,i) => w && w.id === i+1 && ['english','thai','phonetic','simple'].every(k => typeof w[k] === 'string' && w[k].length > 0));
}
let words = FALLBACK_WORDS;
if (fm.fileExists(cachePath)) {
  try { const cached = JSON.parse(fm.readString(cachePath)); if (validWords(cached)) words = cached; } catch (_) {}
}
// The complete selected list is embedded as an offline fallback, even on first run.
// Refresh a cached list at most once per day; a failed request never hides the word.
const lastUpdate = fm.fileExists(cachePath) ? fm.modificationDate(cachePath) : null;
if (!lastUpdate || Date.now() - lastUpdate.getTime() > 24 * 3600000) {
  try {
    const req = new Request(BASE_URL + 'words.json');
    req.timeoutInterval = 8;
    const incoming = await req.loadJSON();
    if (validWords(incoming)) {
      words = incoming;
      try { fm.writeString(cachePath, JSON.stringify(incoming)); } catch (_) {}
    }
  } catch (_) {}
}
const date = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const elapsed = Math.max(0, Math.round((Date.parse(date) - Date.parse(START_DATE)) / 86400000));
const word = words[elapsed % words.length];
const w = new ListWidget();
const family = config.widgetFamily || 'medium';
const accessory = family.startsWith('accessory');
const small = family === 'small';
const ink = new Color('173f36');
const paper = new Color('f7f6ef');
const gold = new Color('e9be70');
if (!accessory) {
  w.backgroundColor = ink;
  w.setPadding(small ? 13 : 17, small ? 13 : 19, small ? 13 : 15, small ? 13 : 19);
}
w.url = BASE_URL + '?word=' + word.id + '&widgetStart=' + START_DATE + '&widgetDay=' + date + '#today';
// Refresh is requested for next midnight in Bangkok; iOS chooses the actual refresh time.
w.refreshAfterDate = new Date(Date.parse(date + 'T00:00:00+07:00') + 86400000 + 60000);
function line(text, size, colour, weight = 'regular', limit = 1) {
  const t = w.addText(text);
  t.font = weight === 'bold' ? Font.boldSystemFont(size) : Font.systemFont(size);
  if (!accessory) t.textColor = colour;
  t.lineLimit = limit;
  t.minimumScaleFactor = 0.65;
  return t;
}
if (family === 'accessoryInline') {
  line(word.english + ' · ' + word.phonetic, 12, paper);
} else if (family === 'accessoryCircular') {
  line('THAI', 9, paper, 'bold');
  line(String(word.id) + '/300', 11, paper);
} else if (family === 'accessoryRectangular') {
  line(word.english, 13, paper, 'bold', 2);
  line(word.simple, 11, paper, 'regular', 2);
} else if (family === 'medium') {
  w.setPadding(4, 12, 4, 12);
  w.spacing = 0;
  const gradient = new LinearGradient();
  gradient.colors = [new Color('214f43'), new Color('102f29')];
  gradient.locations = [0, 1];
  w.backgroundGradient = gradient;
  const header = w.addStack();
  header.layoutHorizontally();
  header.addSpacer();
  const number = header.addText(word.id + ' / ' + words.length);
  number.font = Font.systemFont(10);
  number.textColor = new Color('c2d4c5');
  const centered = (value, size, colour, bold = false) => {
    const row = w.addStack();
    row.layoutHorizontally();
    row.addSpacer();
    const label = row.addText(value);
    label.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
    label.textColor = colour;
    label.centerAlignText();
    label.lineLimit = 1;
    label.minimumScaleFactor = 0.5;
    row.addSpacer();
  };
  w.addSpacer();
  centered(word.english, 32, paper, true);
  centered(word.thai, 38, paper);
  centered(word.phonetic, 27, new Color('f0cb84'));
  centered(word.simple, 25, gold);
  w.addSpacer();
} else {
  line('THAI DAILY   ·   ' + String(word.id).padStart(3, '0') + ' / 300', small ? 8 : 9, new Color('bccbb7'), 'bold');
  w.addSpacer(small ? 5 : 7);
  line(word.english, small ? 17 : 21, paper, 'bold', 2);
  w.addSpacer(small ? 2 : 3);
  line(word.thai, small ? 18 : 23, paper, 'regular', 1);
  line(word.phonetic, small ? 11 : 13, gold, 'regular', 1);
  line(word.simple, small ? 10 : 12, gold, 'regular', small ? 2 : 1);
  w.addSpacer();
  if (!small) line('Tap to listen & practise ↗', 9, new Color('bccbb7'));
}
if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
