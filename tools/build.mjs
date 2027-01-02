// Builds the web app into dist/: wraps src/app.html in a full page with the web platform layer,
// copies the PWA files and the data. Run: node tools/build.mjs   (Node 18+, no dependencies)
// src/app.html on its own is also the page published inside Claude.
import { readFile, writeFile, mkdir, cp, rm, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const at = p => new URL(p, root);
const exists = p => access(at(p)).then(() => true, () => false);

const app = await readFile(at('src/app.html'), 'utf8');
const cut = app.indexOf('\n<div class="app">');
if (cut < 0) throw new Error('src/app.html: could not find <div class="app">');
const headPart = app.slice(0, cut).replace(/<meta name="claude:[^>]*>\n?/g, '');
// the app's own code goes into a file of its own: the browser keeps it compiled, so later starts skip that work
const body = app.slice(cut + 1), codeAt = body.lastIndexOf('\n<script>\n'), codeEnd = body.lastIndexOf('</script>');
if (codeAt < 0 || codeEnd < codeAt || body.slice(codeEnd + 9).trim()) throw new Error('src/app.html: the app script should be the last thing in it');
const code = body.slice(codeAt + 10, codeEnd), bodyPart = body.slice(0, codeAt) + '\n<script src="app.js?v=__BUILD__"></script>';

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="Practise the fretboard, ukulele, chess, your vocabulary and paintings, ten minutes at a time.">
<meta name="theme-color" content="#2b5c8e">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<script src="firebase-config.js"></script>
<script src="access.js"></script>
<script src="account-storage.js"></script>
<script src="native.js"></script>
<script src="platform.js"></script>
${headPart}
</head>
<body>
${bodyPart}
</body>
</html>
`;

await rm(at('dist'), { recursive: true, force: true });
await mkdir(at('dist'), { recursive: true });
await cp(at('web'), at('dist'), { recursive: true });
for (const f of ['puzzles.json', 'paintings.json', 'es-quiz.json', 'scores.json']) {
  if (await exists('data/' + f)) await cp(at('data/' + f), at('dist/' + f));
  else console.warn(`data/${f} is missing: that section will say it isn't available yet`);
}
// Who sees the whole app: the accounts in the repository secrets FULL_ACCESS_IDS, or else OWNER_UID and
// SHARED_WITH_UIDS (the ones the dictionaries go to). The page gets only a salted SHA-256 of each Account ID,
// which can't be turned back into the ID; everyone else sees Guitar, Ukulele and Read music. A build on
// GitHub with no IDs at all shows everyone only those three; a local build without them shows everything.
const idList = v => { const t = String(v || '').trim(); if (!t) return []; try { const j = JSON.parse(t); if (Array.isArray(j)) return j.map(String); } catch (e) {} return t.split(/[\s,;]+/).filter(Boolean); };
const fullIds = process.env.FULL_ACCESS_IDS ? idList(process.env.FULL_ACCESS_IDS) : [...idList(process.env.OWNER_UID), ...idList(process.env.SHARED_WITH_UIDS)];
const accessJs = fullIds.length || process.env.CI
  ? `self.FW_FULL_IDS=${JSON.stringify([...new Set(fullIds)].map(id => createHash('sha256').update('fretwise-full-access:' + id).digest('hex')))};\n`
  : 'self.FW_FULL_IDS=null;\n';
await writeFile(at('dist/access.js'), accessJs);
console.log(fullIds.length ? `full app for ${new Set(fullIds).size} accounts` : process.env.CI ? 'no Account IDs given: everyone sees the music sections only' : 'local build: every section shown');
// a new service-worker version whenever anything it keeps changes, so phones pick up updates; the page carries it too
const h = createHash('sha256').update(page).update(code).update(accessJs);
for (const f of ['web/native.js', 'web/platform.js', 'web/account-storage.js', 'web/firebase-config.js', 'web/manifest.webmanifest', 'web/sw.js', 'data/puzzles.json', 'data/es-quiz.json', 'data/scores.json', 'data/paintings.json']) if (await exists(f)) h.update(await readFile(at(f)));
const hash = h.digest('hex').slice(0, 12);
await writeFile(at('dist/index.html'), page.replace('app.js?v=__BUILD__', 'app.js?v=' + hash).replace('<meta name="theme-color"', `<meta name="fretwise-version" content="${hash}">
<meta name="theme-color"`));
await writeFile(at('dist/app.js'), code + `// fretwise ${hash}\n`);
const sw = await readFile(at('web/sw.js'), 'utf8');
await writeFile(at('dist/sw.js'), sw.replace('__BUILD__', hash));
await writeFile(at('dist/.nojekyll'), '');
console.log('dist/ built, version ' + hash);
