# Thai Daily

One Thai word per day, with the 300 words selected in “Thai Learning Widget Options” on 7 December 2026. Original numbering is retained, including the requested replacements for 1–27, 211–240 and 241–270.

## What is included

- A mobile web app you can add to the iPhone Home Screen.
- Traditional phonetics with tone marks (A), simple pronunciation with tone arrows (C), and Thai script for all 300 words.
- Four Thai examples for every word, each with an English meaning and pronunciation guide.
- Female and male Thai audio, adjustable speed, copying and Google Translate links. GitHub Pages builds both voices with [VachanaTTS](https://huggingface.co/VIZINTZOR/VachanaTTS).
- Recall cards, listening practice and a quiz with one word question and two sentence questions per practised word. Use Words only for a shorter round.
- Spaced reviews after 1, 3, 7, 14, 30 and 60 days. “Again” returns after 10 minutes; “A little hard” returns tomorrow.
- Search, topics, favourites, practice history and progress backup/restore.
- A Scriptable widget with medium, small and Lock Screen layouts. Its complete vocabulary fallback works offline even on first run.
- Offline web app support after initial caching, with no third-party scripts or analytics.

## Open the app

The live app is https://alexhay-sisb.github.io/thai-daily/ — open this address in Safari on iPhone.

Do not use ChatGPT’s attachment viewer to run the app. If a file is displayed there without its code running, its opening screen contains a direct website link. In the ZIP, START-HERE.html contains the link and plain instructions. The index.html file is now self-contained: opening it in a browser does not require loading JavaScript modules or a separate vocabulary file.

## Start using it on iPhone

First publish the project. Then open the published site in Safari, tap Share → Add to Home Screen, and launch the resulting Thai Daily icon. Open **Setup** inside the app for step-by-step instructions.

For the widget, install Scriptable from the App Store. In the published app, use **Setup → Install your word widget → Copy my widget script**. This script contains the actual app address and your personal start date. Paste it into a Scriptable script named “Thai Daily”, run once to preview, and add a medium Scriptable widget to the Home Screen. Choose the Thai Daily script and, if shown, “Open URL” for interaction. The medium size is recommended for both phonetic formats and Thai script.

The widget.js in this package is preconfigured for the intended alexhay-SISB/ thai-daily GitHub Pages address and a 7 December 2026 start. **That address is not evidence that the site has been published.** Always use the personalised copy from the live app after publishing.

## A simple daily habit

1. Look at the widget.
2. Tap it and hear the word. Repeat it three times.
3. Read the English pronunciation of the short example and say it aloud.
4. Tap “I’ve practised this word” to schedule tomorrow’s review.
5. Complete the due review cards. Try recalling before revealing.
6. Use today’s word in a real conversation and tap “I used it today”.

One new word and a few due reviews is enough. Extra practice counts toward your streak. Practising a new word schedules its first review, and revisiting an existing word in extra practice keeps its due date. A missed day does not create a compulsory new-word backlog: find missed words in Words whenever you want.

## How dates and progress work

The app sets its start date on its first use, using Bangkok time. Word 1 appears on that start date; the following words advance at midnight Bangkok time. After 300 days the sequence repeats. Completing a word’s practice or marking it as practised adds it to the review schedule. Browsing a future word does not mark it as learned.

The personalised widget uses the same date calculation. Tapping the current widget opens its exact word. Scripts from Setup also pass the widget’s start date, so the website can align the sequence. Older scripts offer a manual match on the first page if the dates differ. Widgets do not read browser progress or sync review counts.

Progress is saved locally in the current browser or installed web app. Different browsers, devices and Home Screen installations may have separate storage. Use the same Home Screen icon each day. Export a JSON backup in Setup before clearing data or changing phones, then import it on the new installation. Import combines progress and keeps the most recent review for each word.

## Practical limits

- iOS decides the actual widget refresh time; an update exactly at midnight is not guaranteed.
- Thai playback uses hosted synthetic speech clips. If a clip cannot play, the app offers Google Translate and the device’s Thai voice when available.
- Online translation needs internet. Offline speech depends on locally installed voices.
- Browser recall, scheduling, backup validation and widget rendering are tested. The real iPhone/Scriptable display and speech still need an on-device check after installation.
- Romanisation is approximate. Tone marks and arrows describe pitch, not English stress. Copy the Thai audio for vowel length and pronunciation.

## Publish to a separate GitHub repository

Use a dedicated repository, such as **thai-daily**, rather than adding this to a class game or date site.

1. Create an empty public repository in the intended GitHub account.
2. Put the contents of this directory in its main branch (retain .github/workflows/pages.yml).
3. Under Settings → Pages → Build and deployment → Source, select **GitHub Actions**.
4. The included workflow runs the tests and deploys the static assets. If necessary, open Actions → Test and publish Thai Daily → Run workflow.
5. Use the successful deployment’s actual page URL. Open Setup there and copy the personalised widget script.

Alternatively, the buildless root can be published directly from the main branch’s root in GitHub Pages. No API keys, paid backend or npm install is needed.

## Development

- `npm test` or `node --test scripts/core.test.js` — review logic, date boundaries, backups, quizzes and Scriptable offline rendering.
- `python3 scripts/build.py` — rebuild words.json, config.json, icons and widget.js from scripts/vocabulary.tsv. Requires Pillow for the icons.
- `python3 scripts/build_practice.py` — compile practice.json from scripts/practice-sentences.tsv and generate the pronunciation guides using VachanaTTS. Then run `python3 scripts/render_page.py` to embed the updated sentences in index.html.
- Serve the root with a static HTTP server for local development.

words.json is the shared app/widget data source. Keep IDs stable when editing; progress refers to those IDs. Update the embedded fallback with the build script after changing vocabulary.

Official setup references:
- https://scriptable.app/docs/reference/listwidget/
- https://support.apple.com/guide/iphone/iphea86e5236/ios
- https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
