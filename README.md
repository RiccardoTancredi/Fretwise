# Fretwise

A little every day: learn the guitar and ukulele fretboards, solve chess puzzles and drill openings, learn the words from your own Notion dictionaries, get to know paintings, famous ones and deep cuts, conjugate verbs and learn to read music.

Live app: **https://riccardotancredi.github.io/Fretwise/**: it installs on a phone like an app (browser menu → *Add to Home screen*) and works offline.

## What's inside

| Section | What you practise | Data |
|---|---|---|
| Guitar, Ukulele | Name the note, find the note, all positions (timed), chords, intervals (find one, find every one, or name the interval between two dots), scales (major and minor, pentatonic and blues, the modes, and jazz colours such as altered, whole-tone and diminished; one position or the whole neck), **triads on string sets** (name a three-string shape, or build a given triad and inversion on a set: E A D to G B E on guitar, G C E and C E A on ukulele, where the lowest pitch decides the inversion), **voicings** (name or build a grip: CAGED and sus, barre 7ths, shells, drop-2, drop-3, 6ths and extended chords, and diminished and augmented: dim triads, dim7, m7♭5, aug, 7♯5 and maj7♯5, where any note of an aug or dim7 counts as the root; on ukulele too, every inversion on four strings), and a Theory area with an interactive circle of fifths, a free chord reference, **scale formulas** (every scale against the major scale, its alterations highlighted, spelled from any root, played, or opened on the neck in Scales; the modes of major from bright to dark) and a tuner. Triads, voicings and the interval names come from Tonic, a friend's trainer, with permission | — |
| Chess | Lichess puzzles with a rating (optionally linked to your own Lichess account, so results count there); the puzzle you are solving stays, where you left it, after a reload or a change of tab, and Skip puts it aside to come back five puzzles later; and an opening trainer (77 lines in 20 openings, with the idea of each and why every move is played), and a coordinates trainer (find the named square against the clock, with bests) | [Lichess puzzle and openings databases](https://database.lichess.org/) (CC0), in `data/puzzles.json` |
| Words | New words each day (your daily goal, per dictionary), matched with their definitions, then spaced reviews: the next day, after 3 days, a week, a month and three months while you get them right; a mistake brings the word back tomorrow. Review brings back every word due. Tap ☆ on a word to keep it in ★ Favorites. | Your Notion dictionaries, **private** (see below) From the one-week review on there are no options: the answer is hidden until you show it, then you say Remembered or Forgot; forgotten, the word steps back to the five options and comes back tomorrow. |
| Paintings | Who painted it? What is it called? Which movement? The question rotates each time a work comes back. Spaced reviews: the next day, after 3 days, a week, 16 days, 35 days, then every three months while you get it right; a mistake brings it back in your next round, and once more at the end of the same round, with the same question. A work counts as known after three right review days in a row. Once answered, the caption shows the painter, the year, the museum where it hangs now with its country, and the movement; tap ☆ to keep a work in ★ Favorites. **Who painted it? By period**: pick one of twelve periods (Wikidata's hundred-odd movement names folded together) and, for most, a school (Early Renaissance, High Renaissance, Venice, Northern Renaissance; Caravaggio, Flanders, the Dutch Golden Age…), then name the painter among painters of the same school; **About the periods** explains each period and school and how to tell them apart. The movement question and the gallery use the same grouped names (43 instead of over a hundred). Michelangelo's, Bernini's and Canova's sculptures, Leonardo's drawings, Mucha's posters and the buildings of Bernini and Borromini are in too, asked as such (Who sculpted this? Who designed this building?). The gallery can be organized by progress, date, artist or movement, with a search box that finds any artist or movement by any word of its name | [Wikidata](https://www.wikidata.org/) (CC0) and public-domain images on [Wikimedia Commons](https://commons.wikimedia.org/), in `data/paintings.json` |
| Conjugate | Choose a language: Spanish, French or Catalan, 1800 common verbs each, with every tense (Spanish as in Conjugato, progressives included; French passé simple to subjonctif plus-que-parfait; Catalan with the passat perifràstic). Each language has its own daily goal, today’s count and history; the streak is shared, and a day counts once you answer anything. All three languages' tables were checked form by form against Wiktionary (Catalan in the post-2016 spelling: soc, feu, ves). A covered card asks a form of one of the verbs: say it out loud, tap to see it, tap again for the next, up to your daily goal (forms already done today count when you raise it). Verbs, tenses and persons come at random (the third person as él, ella or usted…), each form with its own spaced review; history shows the week, today’s hard and easy answers, review stars, and the circled arrows change a rating given by mistake; your answer history, and full tables (indicative, subjunctive, imperatives, gerund and participle) with irregular parts in red, stem changes in fuchsia and spelling changes in blue **Quiz** (Spanish): por or para, ser or estar, subjunctive or indicative, the gender of nouns, and look-alike verbs (one letter apart). Rounds of 15 with their own spaced reviews, a reason after each answer and a guide sheet per game. | Conjugations written for the app Reviews come first; new forms arrive once they are done, up to a daily number set in Settings (10 by default, 0 for reviews only). A Rules tab, checked against reference grammars (RAE, OQLF and Bescherelle, IEC and Optimot), gathers how each tense is built, the regular endings (tables made from the app’s own data), the spelling and stem changes and the irregular groups, for each language. A **Translate** tab teaches what each verb means: new verbs five at a time (3, 5, 10 or 20 a day), swiped through and then recalled once, by meaning, without options, tap to check, Remembered or Forgot; reviews after 1, 3, 7, 30 and 90 days, each time the other way round, and Practise at any time (only words that were due count as reviewed), apart from Train and its daily goal.; the quiz sentences and their translations are from [Tatoeba](https://tatoeba.org/) (CC BY 2.0 FR, each linked to its page and authors), read and tagged one by one, and the nouns’ genders from Wikidata and Wiktionary, in `data/es-quiz.json` |
| Read music | Notes and chords on the treble and bass staff, the cards of your Anki decks *Music Reading — Single Notes* and *— Chords*: 42 single notes up to three ledger lines, and chords on one staff in five levels (triads, major and minor inversions, sevenths, diminished and augmented inversions, seventh inversions), every root, both clefs. The two levels of the Anki deck with sus, sixth and add9 chords and ninths to thirteenths stacked on one staff are retired, since real music doesn't write them that way. **Grand staff**: notes from E2 to A5 on both staves at once, and triads and seventh chords as a pianist plays them: the bass alone in the bass clef, the other notes in the right hand in the treble clef; the answer is the chord and its inversion (a slash chord when inverted). **Rhythm**: read a rhythm, then tap it in time after one bar of clicks, coming in when you're ready: it is timed from your first tap, each tap read against what the speakers were playing at that moment, and Start over begins again before it's judged; it is never played before you answer. Three sets, after Tonic's rhythm trainer: simple time (2/4, 3/4, 4/4: 19 figures from quarters to sixteenths, syncopation, ties, triplets and 32nds), compound time (6/8, 9/8, 12/8: 13 figures) and odd meters (5/4, 5/8 and 7/8 in their groupings). Each figure is a card, asked in a new pattern with the figures before it; a new figure comes in once the one before is right. The taps are judged against each note's start, forgiving a steady delay of up to 150 ms; afterwards the notes turn green or red, and the right rhythm and your taps can be heard. Tempo adjustable (40–200), a bar a line on a phone. Notes are answered by tapping the letter; chords show their symbol, name, inversion and notes once the card is tapped, then 👎 or 👍. Each card has its own spaced review (1, 3, 7, 30 and 90 days) and new cards come from the easiest set turned on. Every card can be heard at any time, chords as a chord and as an arpeggio, on piano, guitar or ukulele; a wrong note is drawn in red next to the right one, and you hear both. **Ear training**, the other way round: hear it, then name it: intervals going up, going down and together, triads, triad inversions, sevenths, sus/sixth/add9 chords and ninths to thirteenths, each played from a new root every time and then shown on the staff; a wrong answer can be heard next to the right one, from the same note, and a wrong interval is followed by songs that start with the right interval and with the one you chose. Reading and ear training are chosen at the top of Train and share the daily goal, week, streak and history. **Learn**: fifteen short lessons. Ten on what the cards train (the staff and clefs, accidentals, intervals, the major scale and key signatures, the modes, minor, whole-tone and diminished scales, triads, inversions, seventh chords, sixth/sus/add9, ninths to thirteenths) and five on harmony (the chords of a major key, cadences with the II–V–I and the turnaround, minor keys, which scale on which chord, blues with secondary dominants and tritone substitution), in the order of Andrea Avena’s *Teoria & Armonia* and with his Italian terms; each has examples on the staff to play and a few check questions, which then come back in training as theory cards with their own reviews, and a button to practise the sets it explains. With the harmony lessons come key cards (the chord on each degree of the twelve major keys, and the key of a V7 or a half-diminished chord, shown afterwards in the key signature) and three more ear sets: cadences, progressions (II–V–I, turnaround, minor II–V–I, I–V–VI–IV) played in a new key each time, and scales (major, three minors, four modes) **Today** mixes ear training, reading and rhythm (about 45 : 40 : 15) into one session. One number a day (Cards a day) is split about 45 : 40 : 15 between ear training, reading and rhythm; within it reviews come first, least known first, and new cards take a share that shrinks while reviews pile up (see Daily plan). A card remembered after a long gap moves further on. Ear path: intervals open three at a time; the next opens once every open one has 9 of its last 10 answers right (practice counts). Key cards: each major scale spelled, key signatures both ways, and the seven seventh chords of each key in one row. | Staves drawn by the app with glyphs from [Bravura](https://github.com/steinbergmedia/bravura) (SIL Open Font License; the rhythm glyphs via Verovio's copy of it); the rhythm cells, meters and tap judging are ported from Tonic, a friend's ear and rhythm trainer, with permission; the piano is the [Salamander Grand Piano](https://tonejs.github.io/audio/salamander/) by Alexander Holm (CC-BY 3.0), in `web/sounds/piano`; guitar and ukulele are synthesised in the browser; the reading cards were checked one by one against the Anki decks Reviews come first; new cards arrive once they are done, up to a daily number for reading and for ear training each (10 by default). **Scale formulas** (four sets, off until turned on or opened from the guitar's Scale formulas): mark a scale's degrees against the major scale, name a degree of it from a root (the 3rd of G natural minor), and pick its right spelling among scales one alteration away; opened from the guitar, Read music shows only these cards until Show everything. In Learn, *Intervals one by one* teaches each interval going up, then going down: listen from several notes, with the opening of a tune (played note by note for 46 of the 61 tunes; the others, whose notes have no reliable source, play the bare interval), compare it with its neighbours, then a six-question check; five right and its card comes in training. The Scores tab reads real pieces in time, four bars at a time, in five levels from Ode to Joy to Für Elise: for each hand and then both, tap the rhythm, press the notes, then both in time (graded note by note; 90% passes), or play on your own piano and judge yourself. Scores: [Mutopia Project](https://www.mutopiaproject.org/), cut into phrases and simplified in `data/scores.json`; each piece there has its typesetter and licence (CC0, or CC BY-SA 4.0 for the Schumann pieces, which stay under that licence) |

Today’s words and paintings stay on screen until midnight (Italian time), and you can look back at what you saw on each of the last 60 days. Each start card turns green once you’ve done something there today: one exercise, or your daily goal of words and paintings (1, 5, 10 or 20, in their settings) and of read music (20 cards unless changed). A daily notification reminds you of the ones you haven't done.

Chord exercises spell notes from the chord itself, show which tones are required or optional, and offer an optional **Altered dominants (7alt)** group on guitar and ukulele. The **Circle of 5ths → How chords work** section compares chord formulas on the selected root and plays a sample voicing. A saved shape is a preview: **Continue building**, **Clear**, or editing the neck returns to your own selection.

**Theory → All Chords** lets you choose a root and any chord type, browse suggested guitar or ukulele voicings, hear them and switch between note names and degrees. Its fret range and bass preference are independent of practice settings. Suggestions use a four-fret box, neighbouring sounding strings and up to four fingers; they do not cover every possible fingering.

**Theory → Scale finder**: type or pick one or more chords (C Am, Dm7 G7 Cmaj7, F♯m7♭5…) and it lists the scales that hold every chord tone (the closest ones, with what's missing, when none does), ranked by fit and naming scales with the same notes together; the chosen scale is drawn over the whole neck with a chord's tones lit, root in orange, to see its arpeggios inside the scale. The Circle of fifths' neck also shows frets 0–15 at once.

**Theory → Tuner** tunes one string at a time with the microphone: pick a string from the palette (on a phone: 3 + 3 for guitar, 4 in a row for ukulele, 5 + 5 for 12-string), play it alone, and it moves on once it holds within 3 cents. Guitar: standard, Drop D, half a step down, a whole step down, Open G, DADGAD and 12-string (ten notes: each string of the four octave pairs, then 1–2 and 3–4, which are unisons); ukulele: high G, low G and baritone. The reference A is adjustable (430–450 Hz, 440 by default); every string's pitch is worked out from it. By default it also detects which string you are playing, in any order (switch to “I choose the string” to pick it yourself). “Play this string” pauses listening while it sounds, so the reference can't tick a string off. While it listens the screen stays on, where the browser supports it. Pitch detection listens only around the string, so a louder overtone isn't taken for the note. A quiet room helps; for a 12-string or a noisy room a clip-on tuner is easier.

Answers with several parts score partly: a chord asking for three shapes counts each shape (right first time, or how many notes its first try had right), a scale counts the notes found less any extra, every position of an interval the ones found less wrong taps. The dot turns green when all of it is right, yellow from 60%, red below; accuracy adds up these scores.

**Previous exercises** opens a read-only history in every practice section (not under Theory, which has no exercises): music solutions and chord shapes, word answers, paintings, chess puzzle solutions and opening drills, and coordinate runs. Previous/Next scroll through exercises; chess replays have separate move controls. Closing the review returns to the current question without changing scores or spaced reviews. It keeps up to 100 completed exercises per section and account, synced through your account: exercises done on the computer show on the phone too, merged in order of time. Private word contents are not duplicated in history: word IDs resolve against the signed-in account’s loaded dictionaries. Timed runs and animated chess sequences must finish before opening history.

After a chord exercise, **Explore this shape** (or a tap on the finished fretboard) opens an editable copy. Move or mute notes to see common chord interpretations, the actual bass and alternative names. **Undo**, **Redo** and **Restore original** affect only the copy. The explorer is also available from All Chords and past chord exercises. It recognises the app’s common chord formulas, explicitly marks contextual rootless readings, and lists the notes when no common name fits.

Changing practice settings keeps completed results and the current draft; new fret ranges, chord groups, inversions and shape counts apply to the next question. Round length accepts any whole number from 1 to 100 on guitar and ukulele, with quick choices of 1, 5, 10 and 20, and updates the active round: shortening below the completed count shows every completed result, and a summary is counted only once. Each music mode keeps its active question and results for this account, including after a reload, and syncs them: the round you left on the computer is the one the phone shows, and the other way round (a timed run in progress is never interrupted). An interrupted timed run resumes only after pressing Resume. Word answers are saved individually before Finish; changing word/painting daily goals keeps the active session, with the new size used by the next session. Chess puzzle difficulty and coordinate settings also leave the current exercise running. Guitar and ukulele practice settings (round length, frets, strings, chord types, scales, intervals, accidentals, sound) are synced through your account: the last change on any device wins. Conjugate keeps its tenses, daily goal, verbs, voice and reading aloud separately for each language, also synced.

## Who sees what

The public site shows only the music sections: **Guitar**, **Ukulele** and **Read music**. Chess, Words, Paintings and Conjugate appear only after signing in with an account the owner has listed. Every other visitor, signed in or not, sees the three music sections.

The listed accounts are the repository secrets `OWNER_UID` and `SHARED_WITH_UIDS` (see step 10), or, if it is set, a secret `FULL_ACCESS_IDS` (Account IDs separated by commas or newlines) that takes their place. The deploy ([`pages.yml`](.github/workflows/pages.yml)) passes them to [`tools/build.mjs`](tools/build.mjs), which writes to the site only a salted SHA-256 hash of each ID (`access.js`), never the IDs themselves. After sign-in the app hashes the account's ID and compares. To give someone the whole app, add their Account ID to one of those secrets and run **Deploy the app** again. A local build without these variables shows every section.

This hides the other sections from the interface; it does not lock their data. The words are private in any case (below); the paintings, puzzles and verb tables are public data in this public repository.

## How your words stay private

The repository is public, but your dictionaries are never in it:

1. A scheduled job ([`sync-words.yml`](.github/workflows/sync-words.yml)) reads the four Notion databases with your Notion token and writes them to Firestore under `users/<your account id>/dict`. The token, the Firebase key and your account ID are repository **secrets**, and the job logs only counts, never words.
2. [`firestore.rules`](firestore.rules) lets an account read only its own data, and nobody can write the dictionaries from a browser.
3. The app reads them only after you sign in with Google. Signing out removes the dictionary cache for that account. Local progress and settings are stored separately for each account, including a separate guest session.

Progress (scores, review schedule, practice time) is saved in your browser and, once you sign in, synced through your account. The account panel also sets the appearance: like the device, always light or always dark, on every device. Switching accounts reloads the app before opening the other account’s data. Guest progress is not automatically imported on sign-in. Conjugate splits its progress into 33 documents (`verbs3`, sixteen for Spanish, eight each for French and Catalan), so every form of every tense fits within Firestore’s limits; it warns on screen if the browser can no longer store answers.

Older unscoped browser saves are left untouched but are not imported automatically: their owner cannot be established safely. Previously synced progress is restored from the signed-in account; local-only preferences and fretboard accuracy maps start fresh once.

## Setting it up

Do these once, in order. Each step says where to click.

### 1. GitHub Pages
1. GitHub → the **Fretwise** repository → **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.

Every push to `main` now publishes the app at https://riccardotancredi.github.io/Fretwise/.

### 2. Push your changes
From Terminal:
```sh
sh ~/Documents/FretWise/push.sh "what changed"
```
It first pulls what GitHub's own jobs committed (for example the monthly paintings update), then commits and pushes your changes.

### 3. Firebase project (free plan)
1. [console.firebase.google.com](https://console.firebase.google.com/) → **Add project** (Google Analytics not needed). ✔ done: `fretwise-6f6db`.
2. **Project settings (gear) → General → Your apps → Web (</>)** → register an app called Fretwise (no Hosting). Copy `firebaseConfig` into [`web/firebase-config.js`](web/firebase-config.js). ✔ done.

### 4. Google sign-in
1. **Build → Authentication → Get started → Sign-in method → Google → Enable**, choose your support e-mail, **Save**.
2. **Authentication → Settings → Authorized domains → Add domain** → `riccardotancredi.github.io`. Without this, *Sign in* fails on the live site.

### 5. Database and its rules
1. **Build → Firestore Database → Create database** → *Start in production mode*, location `eur3 (europe-west)`.
2. Open the **Rules** tab, replace everything with the contents of [`firestore.rules`](firestore.rules), click **Publish**.

These rules are what keep your data private: each account can only read and write its own data, and nobody can write the dictionaries from a browser.

### 6. Limit the web key to your sites (recommended)
The `apiKey` in `firebase-config.js` is not a password, since every Firebase website shows it, but you can make sure it only works from your own pages:
1. [console.cloud.google.com](https://console.cloud.google.com/) → select the project **fretwise-6f6db** → **APIs & Services → Credentials**.
2. Open **Browser key (auto created by Firebase)**.
3. **Application restrictions → Websites** → add these three, then **Save**:
   - `https://riccardotancredi.github.io/*`
   - `https://fretwise-6f6db.firebaseapp.com/*`
   - `http://localhost/*`
4. Leave **API restrictions** as they are (restricting APIs can break sign-in or notifications).

### 7. Notification key
1. Firebase → **Project settings → Cloud Messaging**. If *Firebase Cloud Messaging API (V1)* says disabled, enable it.
2. **Web Push certificates → Generate key pair**. Copy the key into `vapidKey` in [`web/firebase-config.js`](web/firebase-config.js), then push (step 2).

### 8. Notion integration
1. [notion.so/profile/integrations](https://www.notion.so/profile/integrations) → **New integration** → type *Internal*, workspace: yours → **Save**. Under **Capabilities** keep only *Read content*. Copy the **Internal Integration Secret**.
2. Open each of the four dictionary databases (Italiano, English, Español, Català) → **••• (top right) → Connections → Connect to** → your integration.

### 9. Firebase service account
1. Firebase → **Project settings → Service accounts → Generate new private key**. A JSON file downloads.
2. **Never commit it** or paste it in a chat. You'll paste it into a GitHub secret in the next step, then you can delete the file.

### 10. GitHub secrets
1. Open https://riccardotancredi.github.io/Fretwise/, **Sign in** with Google, tap your name → **Account ID → Copy**.
2. GitHub → repository → **Settings → Secrets and variables → Actions → New repository secret**, three times:

| Name | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | the whole content of the JSON file from step 9 |
| `NOTION_TOKEN` | the integration secret from step 8 |
| `OWNER_UID` | the Account ID you just copied |

To share the four dictionaries with a trusted person, have them sign in to Fretwise with their own Google account and copy their **Account ID**. Add an optional repository secret `SHARED_WITH_UIDS` containing the invited Account IDs, separated by commas or newlines (a JSON array also works). Keep `OWNER_UID` unchanged. Run the word sync again.

The job verifies that every recipient is an existing, active Firebase account, then writes the same dictionaries into each account’s own `dict` collection. It never copies scores, review schedules or practice time. Other accounts receive no dictionaries automatically, and recipients need no Notion account or access to the Notion integration. Each future sync updates all configured recipients. Removing an ID stops future updates; it does not delete a copy already shared.

### 11. First word sync
1. GitHub → **Actions → Sync words from Notion → Run workflow**.
2. When it finishes, the log shows how many words each dictionary has (and how many accounts were synced). A dictionary that says *not shared with the Notion integration* still needs step 8.2.
3. In the app, open **Words**: your dictionaries are there. From now on the sync runs once a day, scheduled for 06:23 UTC.

### 12. Reminders
1. On your phone, open the site and install it: browser menu → **Add to Home screen**.
2. In the app, tap your name → **Remind me on this device**, choose the hour and the sections. Allow notifications when asked. **Send a test notification** checks that the phone can show them.
3. To test the real thing: GitHub → **Actions → Daily reminders → Run workflow**, tick **force**, **Run**. A notification should arrive within a minute.

Enable reminders separately on each phone, while signed in to that person's own account. The job checks every account with registered devices; sharing dictionaries does not turn notifications on automatically. Notifications are handled both while the app is open and while it is in the background. Opening the app refreshes a previously enabled device's registration without enabling another account or overriding an explicit opt-out.

If an older installation stops receiving reminders, reload it, then check **Remind me on this device** (turn it off and on if necessary). **Send a test notification** checks local display only. The Actions log reports device counts, expired registrations and messages accepted by FCM for each account; acceptance by FCM does not confirm that the phone displayed the notification.

## Android app (optional)

`android/` is a small Kotlin app that shows the live site full screen, so an update to the site reaches it without a new APK. After the first visit it opens from the copy on the phone, at once and offline too; a newer version is fetched meanwhile and swapped in on the home screen, or at the next opening. A picture of the last home screen fills the moment Android needs to start the page. Kotlin adds what a page inside an app can't do: Google sign-in through the phone's own account window, the phone's voices, and the daily reminder, rung by the phone itself on time (it knows what was practised up to the last time the app was open), and whether the phone is in dark mode. Progress is in the same account as on the web. It needs Android 8 or later.

1. **Signing key, once.** On your computer run `android/make-key.sh`. It makes the key in `~/.fretwise-android`, puts it in the GitHub secrets `KEYSTORE_B64` and `KEYSTORE_PASSWORD`, and prints the SHA-1 for the next step. Keep a copy of that folder: without it a new version can't be installed over the old one.
2. **Firebase, once.** Project settings → **Your apps → Add app → Android**: package name `it.fretwise.app`, and the SHA-1. Skip the rest (`google-services.json` isn't needed). Without this the app works, but Google sign-in doesn't.
3. **APK.** GitHub → **Actions → Android app → Run workflow**. When it has passed its checks the APK appears in [Releases](https://github.com/RiccardoTancredi/Fretwise/releases/latest), the link to share: open it on the phone, download the `.apk` and allow the installation. A new one is needed only when `android/` changes.

The same workflow opens the app on a virtual phone and checks the bridge, the voice, the reminder, dark mode, the back button and opening offline. If the site is also installed on the phone from Chrome with reminders on, turn them off there, or you get both.

## Scheduled jobs

| Workflow | When | What |
|---|---|---|
| Deploy the app | every push | builds `dist/` and publishes it |
| Build paintings | 1st of every month | rebuilds `data/paintings.json` from Wikidata (the painters of the Renaissance, Romanticism and Impressionism the world over, with every work a few Wikipedias cover, up to 100 per Renaissance painter and 60 for the others; the other painters' best-known works, frescoes and wall paintings included, such as the Raphael Rooms, the Sistine Chapel and the Last Supper; the best-known works of the great museums, up to 40 from the Vatican, and every painting at the Orangerie and the Marmottan, such as Monet's Water Lilies; and every work already in the collection), commits it, redeploys |
| Sync words from Notion | once a day, 06:23 UTC | Notion → your private Firestore space |
| Daily reminders | every 10 minutes | one notification a day per device, from the hour you picked (GitHub delays and drops scheduled runs, so it asks often; the first run after that hour sends) |

GitHub pauses scheduled jobs in a repository with no commits for 60 days. The monthly paintings commit keeps it active.

## Working on it

```sh
node --test tools/tests/*.test.mjs   # privacy and dictionary sync checks
node tools/build.mjs                 # builds dist/
python3 -m http.server -d dist 8000  # then open http://localhost:8000
node tools/build-paintings.mjs       # refresh the paintings list
```

`src/app.html` is the whole app: one page, no build step, no framework. It is also the version that runs inside Claude. `web/` holds the web-only parts: sign-in and sync (`platform.js`), the page's half of the Android app (`native.js`), the service worker, the manifest and the icons.

Paintings are limited to painters who died more than 70 years ago, because the rest are still under copyright in the EU. The cut-off moves forward every January.

## Daily plan

Read music and Conjugate have one setting: how many cards or forms a day. Reviews come first, the least known and longest due first, as many as were due at the start of the day; new ones fill the rest, so the two add up to the number. While reviews pile up, new ones keep a share that depends on that backlog: a third when it is under half the day, a quarter under a whole day, an eighth under two days, a tenth beyond. Past the number the rest wait for the next days, anything missed today comes back anyway, and carrying on after the number brings the waiting reviews forward before any practice. Words and Paintings keep Review and Learn new apart: their number is new words or works a day, and Review always brings back everything due.

## Streaks

Read music and Conjugate keep a streak of the days you trained. A day off is covered by a shield (dashed circle in the week strip) and doesn't break it; only 6 days off in a row lose it. The number counts the days you actually trained. Streaks are worked out from the day history each time, so the rule applies to past days too.
