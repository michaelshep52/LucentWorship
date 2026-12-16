import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { startLocalServer } from '../desktop/server.cjs';
import { createHub, hubHttpHandler } from '../server/hub.cjs';
import { presetDisplayLayout, setOperatorTheme } from './test-display-setup.mjs';
import { demoDocx, demoPptx, tableDocx, chartChords, chartLyrics, officeZip, pptxParts } from '../tests/fixtures/office-exports.mjs';

await mkdir('evidence', { recursive: true });
const engine = process.env.LUCENT_BROWSER_ENGINE || 'chromium', origin = `http://127.0.0.1:${engine === 'webkit' ? 4249 : 4248}`;
const directory = await mkdtemp(join(tmpdir(), 'lucent-google-import-')), hub = createHub({ directory, setupCode: 'SYNTHETIC-IMPORT' });
await hub.setDisplaySetup({ count: 3, expectedRevision: 0 });
let server = await startLocalServer('dist', Number(new URL(origin).port), { requestHandler: hubHttpHandler(hub) });
const browser = await (engine === 'webkit' ? webkit : chromium).launch(engine === 'webkit' ? { headless: true } : { ...(process.platform === 'darwin' ? { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' } : {}), headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
await presetDisplayLayout(context, 3);
const page = await context.newPage(), results = [], errors = [], external = [], contexts = [context];
context.setDefaultTimeout(20000);
page.on('pageerror', error => errors.push(error.message));
context.on('request', request => { if (!request.url().startsWith(origin) && !/^(blob:|data:)/.test(request.url())) external.push(request.url()); });
const pass = message => { results.push(message); console.log('PASS', message); };
const file = (name, bytes) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) });
const title = 'Synthetic Import Service';
let complete = false;
async function importFile(kind, name, bytes) {
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Import a song', exact: true });
  await dialog.getByRole('button', { name: kind === 'chart' ? /Chord chart from Google Docs/ : /Lyric deck from Google Slides/ }).click();
  await dialog.getByLabel(kind === 'chart' ? 'Choose chord chart export' : 'Choose lyric deck export', { exact: true }).setInputFiles(file(name, bytes));
  return dialog;
}
async function reviewed(dialog) { await dialog.getByRole('checkbox', { name: 'I reviewed the warnings, audience lyrics and chord alignment.', exact: true }).check(); }
async function link(dialog, name = title) {
  await dialog.getByRole('button', { name: 'Link to an existing song', exact: true }).click();
  await dialog.getByLabel('Find a saved song', { exact: true }).fill(name);
  await dialog.locator('.song-import-matches').getByRole('button').filter({ has: page.getByText(name, { exact: true }) }).click();
}
async function saveImport(dialog, attached = false) {
  await reviewed(dialog);
  await dialog.getByRole('button', { name: attached ? 'Attach import to this song' : 'Save imported song', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByText('Import saved on this device.', { exact: false }).waitFor();
}
async function receiver(code) {
  const c = await browser.newContext(); contexts.push(c);
  const p = await c.newPage(); p.on('pageerror', error => errors.push(error.message));
  await p.goto(origin + '/local-display'); await p.getByLabel('Display code', { exact: true }).fill(code);
  await p.getByRole('button', { name: 'Join display', exact: true }).click();
  await p.getByLabel('display program', { exact: true }).waitFor(); return p;
}
const program = (p, text) => p.waitForFunction(text => document.querySelector('[aria-label="display program"]')?.innerText === text, text);
const audienceText = (p, text) => p.waitForFunction(text => document.querySelector('main')?.innerText === text, text);
try {
  await page.goto(origin + '/local-library'); await page.getByRole('heading', { name: 'Services', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Songs', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Import', exact: true }).count(), 1);
  let dialog = await importFile('chart', title + '.docx', demoDocx());
  await dialog.getByLabel('Editable chord chart', { exact: true }).waitFor();
  assert.match(await dialog.getByLabel('Editable chord chart').inputValue(), /  C              G/);
  assert.doesNotMatch(await dialog.locator('.song-import-chart-pages').innerText(), /PRIVATE/);
  await saveImport(dialog);
  assert.deepEqual(await page.getByLabel('Lyrics', { exact: true }).allTextContents(), chartLyrics);
  assert.equal(await page.getByLabel('Lyrics + chords for display 3', { exact: true }).nth(0).inputValue(), chartChords[0]);
  pass('Actual Songs → Import reads DOCX in a local worker, previews it, and saves editable stanza labels, line breaks and aligned chords in one song');

  dialog = await importFile('deck', title + '.pptx', demoPptx());
  await dialog.getByLabel('Imported lyric slides', { exact: true }).waitFor();
  assert.equal(await dialog.getByRole('button', { name: 'Save imported song', exact: true }).isDisabled(), true);
  await link(dialog);
  assert.equal(await dialog.getByLabel('Lyrics for slide 1', { exact: true }).inputValue(), chartLyrics[1]);
  assert.equal(await dialog.getByLabel('Lyrics + chords for slide 1', { exact: true }).inputValue(), chartChords[1]);
  assert.equal(await dialog.getByLabel('Lyrics + chords for slide 2', { exact: true }).inputValue(), chartChords[0]);
  assert.doesNotMatch(await dialog.innerText(), /PRIVATE/);
  await saveImport(dialog, true);
  assert.equal(await page.getByLabel('Lyrics + chords for display 3', { exact: true }).nth(0).inputValue(), chartChords[0]);
  assert.equal(await page.getByLabel('Lyrics for slide 1', { exact: true }).inputValue(), chartLyrics[1]);
  await page.getByRole('button', { name: '← All songs', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: `Open song ${title}`, exact: true }).count(), 1);
  await page.getByRole('button', { name: `Open song ${title}`, exact: true }).click();
  pass('PPTX declared slide order and manual page divisions attach to the same named song; the full DOCX chart stays unchanged and chord pages map to reordered lyrics');

  dialog = await importFile('deck', title + '.pptx', demoPptx());
  await dialog.getByLabel('Imported lyric slides').waitFor(); await link(dialog); await reviewed(dialog);
  assert.equal(await dialog.getByRole('button', { name: 'Attach import to this song', exact: true }).isDisabled(), true);
  await dialog.getByRole('button', { name: 'Cancel import', exact: true }).click();
  pass('A repeated deck cannot overwrite the existing deck by default; cancel leaves the song intact');

  dialog = await importFile('chart', 'Damaged.docx', new TextEncoder().encode('not a ZIP file'));
  await dialog.getByRole('alert').filter({ hasText: 'Damaged.docx:' }).waitFor();
  await dialog.getByLabel('Choose chord chart export', { exact: true }).setInputFiles(file('Synthetic table.docx', tableDocx()));
  await dialog.getByLabel('Table reading order', { exact: true }).selectOption('columns');
  assert.match(await dialog.getByLabel('Editable chord chart').inputValue(), /Verse 1\nC     G\nSynthetic table verse/);
  await saveImport(dialog);
  assert.equal(await page.getByLabel('Lyrics', { exact: true }).nth(0).inputValue(), 'Synthetic table verse');
  assert.equal(await page.getByLabel('Lyrics', { exact: true }).nth(1).inputValue(), 'Synthetic table chorus');
  pass('A malformed upload has a file-specific error and recovers; a two-column DOCX table is previewed with an explicit reading-order choice before save');

  const issueDeck = officeZip(pptxParts([{ image: true }, {}, { texts: ['Synthetic body', 'Synthetic admin box'] }]));
  dialog = await importFile('deck', 'Synthetic slide issues.pptx', issueDeck);
  await dialog.getByLabel('Imported lyric slides').waitFor();
  assert.equal(await dialog.getByLabel('Slide 1 action').inputValue(), '');
  await reviewed(dialog); await dialog.getByRole('button', { name: 'Save imported song', exact: true }).click();
  await dialog.getByRole('alert').filter({ hasText: 'Review every slide' }).waitFor();
  await dialog.getByLabel('Slide 1 action').selectOption('skip');
  await dialog.getByLabel('Slide 2 action').selectOption('blank');
  await dialog.getByLabel('Import slide 3', { exact: true }).getByRole('checkbox', { name: 'Synthetic admin box', exact: true }).uncheck();
  await dialog.getByLabel('Lyrics + chords for slide 3', { exact: true }).fill('[C]Synthetic body');
  assert.equal(await dialog.getByLabel('Lyrics for slide 3', { exact: true }).inputValue(), 'Synthetic body');
  await saveImport(dialog);
  assert.equal(await page.getByLabel('Song lyric deck').getByText(/Blank cue/).count(), 1);
  pass('Image-only and blank PPTX pages require explicit skip/blank/include actions; multiple text boxes can be excluded before saving, with no silently dropped pages');

  await page.getByRole('button', { name: '← All songs', exact: true }).click();
  await page.getByRole('button', { name: `Open song ${title}`, exact: true }).click();
  dialog = await importFile('deck', title + '.pptx', demoPptx()); await dialog.getByLabel('Imported lyric slides').waitFor(); await link(dialog);
  const other = await context.newPage(); await other.goto(origin + '/local-library'); await other.getByRole('button', { name: 'Songs', exact: true }).click();
  await other.getByRole('button', { name: `Open song ${title}`, exact: true }).click();
  await other.getByLabel('Artist / writer', { exact: true }).fill('Synthetic concurrent winner');
  await other.getByRole('button', { name: 'Save on this device', exact: true }).click(); await other.getByText('Song saved on this device.', { exact: false }).waitFor();
  await dialog.getByRole('checkbox', { name: /I explicitly want to replace/ }).check(); await reviewed(dialog);
  await dialog.getByRole('button', { name: 'Attach import to this song', exact: true }).click();
  await dialog.getByRole('alert').filter({ hasText: 'This item changed' }).waitFor();
  assert.equal(await dialog.getByLabel('Lyrics for slide 1', { exact: true }).inputValue(), chartLyrics[1]);
  await dialog.getByRole('button', { name: 'Create a copy', exact: true }).click(); await saveImport(dialog);
  assert.equal(await page.getByLabel('Title', { exact: true }).inputValue(), title + ' (imported copy)');
  await other.close();
  pass('A competing edit rejects a stale import save and retains its preview; explicit Create a copy recovers without overwriting the winning song');

  dialog = await importFile('chart', 'Retry.cho', new TextEncoder().encode('{title: Synthetic storage retry}\nVerse 1\n[C]Synthetic retry lyric'));
  await dialog.getByLabel('Editable chord chart').waitFor(); await reviewed(dialog);
  await page.evaluate(() => { window.importOriginalPut = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (record, ...args) { if (record?.collection === 'songs') throw new DOMException('Synthetic import storage full', 'QuotaExceededError'); return window.importOriginalPut.call(this, record, ...args); }; });
  await dialog.getByRole('button', { name: 'Save imported song', exact: true }).click(); await dialog.getByRole('alert').filter({ hasText: 'Synthetic import storage full' }).waitFor();
  assert.match(await dialog.getByLabel('Editable chord chart').inputValue(), /Synthetic retry lyric/);
  await page.evaluate(() => { IDBObjectStore.prototype.put = window.importOriginalPut; });
  await saveImport(dialog); pass('A failed local save retains the chart preview; retry succeeds without losing text or creating a partial song');

  const inertMarkup = '<img src="https://do-not-fetch.invalid/image" onerror="window.__importExecuted=true">';
  dialog = await importFile('chart', 'Synthetic literal text.cho', new TextEncoder().encode(`{title: Synthetic literal text}\nVerse 1\n[C]${inertMarkup}`));
  await dialog.getByLabel('Editable chord chart').waitFor();
  assert.equal(await dialog.locator('.song-import-preview img').count(), 0);
  assert.ok((await dialog.locator('.song-import-chart-pages').innerText()).includes(inertMarkup));
  assert.equal(await page.evaluate(() => window.__importExecuted), undefined);
  await dialog.getByRole('button', { name: 'Cancel import', exact: true }).click();
  pass('Imported markup is displayed as inert editable text; it creates no HTML element, image request or script execution');

  await page.getByRole('button', { name: '← All songs', exact: true }).click(); await page.getByRole('button', { name: `Open song ${title}`, exact: true }).click();
  assert.equal(await page.getByLabel('Artist / writer').inputValue(), 'Synthetic concurrent winner');
  for (const theme of ['light', 'dark']) {
    await setOperatorTheme(page, theme);
    dialog = await importFile('deck', title + '.pptx', demoPptx()); await dialog.getByLabel('Imported lyric slides').waitFor(); await link(dialog);
    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.ok(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `evidence/google-import-${engine}-${theme}-${width}.png` });
    }
    await dialog.getByRole('button', { name: 'Cancel import', exact: true }).click();
  }
  await page.setViewportSize({ width: 1440, height: 1000 }); pass('Import preview fits desktop, tablet and phone in light/dark modes');

  const setup = page.getByLabel('Device sync and display setup', { exact: true }); await setup.locator(':scope > summary').click();
  await setup.getByLabel('Pairing code', { exact: true }).fill('SYNTHETIC-IMPORT'); await setup.getByRole('button', { name: 'Pair this device', exact: true }).click();
  // Loopback receivers are test-only. The venue setup correctly rejects localhost as a shareable Wi-Fi address.
  await setup.getByRole('button', { name: 'Create display links', exact: true }).click();
  const lyricsCode = await setup.getByLabel('Lyrics display code', { exact: true }).innerText(), chordCode = await setup.getByLabel('Chord display code', { exact: true }).innerText();
  const first = await receiver(lyricsCode), second = await receiver(lyricsCode), third = await receiver(chordCode);
  await setup.locator(':scope > summary').click();
  await page.getByRole('button', { name: 'Rehearse current draft', exact: true }).click();
  await page.getByRole('button', { name: 'Go Live', exact: true }).click(); await page.getByRole('button', { name: 'Show slide', exact: true }).click();
  for (const p of [first, second]) await program(p, chartLyrics[1]); await program(third, chartChords[1]);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  for (const p of [first, second]) await program(p, chartLyrics[0]); await program(third, chartChords[0]);
  await page.getByRole('button', { name: 'Blank', exact: true }).click(); for (const p of [first, second, third]) await program(p, '');
  await page.getByRole('button', { name: 'Show slide', exact: true }).click(); await program(third, chartChords[0]);
  await third.reload(); await program(third, chartChords[0]);
  await page.getByRole('button', { name: 'End Live', exact: true }).click(); for (const p of [first, second, third]) await program(p, '');
  await page.getByRole('button', { name: 'Back to editing', exact: true }).click();
  pass('Imported song runs through the real local hub into two matching lyric receivers and an independent chord receiver; next, blank, reconnect and end-live preserve output separation');

  await page.getByRole('button', { name: 'Prepare offline launch', exact: true }).click(); await page.getByText(/Offline files verified/).waitFor();
  await new Promise(resolve => server.close(resolve)); server = null;
  await page.reload(); await page.getByRole('button', { name: 'Songs', exact: true }).click(); await page.getByRole('button', { name: `Open song ${title}`, exact: true }).click();
  assert.equal(await page.getByLabel('Lyrics for slide 1', { exact: true }).inputValue(), chartLyrics[1]);
  assert.equal(await page.getByLabel('Lyrics + chords for display 3', { exact: true }).nth(0).inputValue(), chartChords[0]);
  dialog = await importFile('chart', 'Offline.cho', new TextEncoder().encode('{title: Synthetic offline import}\nVerse 1\n[C]Synthetic offline lyric'));
  await dialog.getByLabel('Editable chord chart').waitFor(); await saveImport(dialog);
  dialog = await importFile('deck', 'Offline deck.pptx', demoPptx()); await dialog.getByLabel('Imported lyric slides').waitFor(); await dialog.getByRole('button', { name: 'Cancel import', exact: true }).click();
  await page.getByRole('button', { name: '← All songs', exact: true }).click(); await page.getByRole('button', { name: `Open song ${title}`, exact: true }).click();
  await page.getByRole('button', { name: 'Rehearse current draft', exact: true }).click();
  await page.getByRole('button', { name: 'Use local audience', exact: true }).click();
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Open audience window', exact: true }).click(); const audience = await popup;
  await audienceText(audience, chartLyrics[1]); await page.getByRole('button', { name: 'Next', exact: true }).click(); await audienceText(audience, chartLyrics[0]);
  assert.doesNotMatch(await audience.locator('body').innerText(), /PRIVATE|C {2,}G|\[F\]/);
  pass('With server stopped, refresh reopens the same editable chart/deck, local Office inspection still works, and the saved ordered lyrics run in a separate audience window offline');
  assert.deepEqual(errors, []); assert.deepEqual(external, []); pass('No cloud credentials, external file requests or browser errors'); complete = true;
} catch (error) {
  console.error('FAIL', error.message);
  for(const c of contexts)for(const p of c.pages())console.error('SURFACE',await p.evaluate(()=>({path:location.pathname,hidden:document.hidden,body:document.body.innerText.slice(-900)})).catch(()=>({closed:true})));
  console.error((await page.locator('[role="dialog"]').allInnerTexts()).join('\n').slice(-9000));
  await page.screenshot({ path: `evidence/google-import-${engine}-failure.png`, fullPage: true });
  throw error;
} finally {
  await writeFile(`evidence/google-export-import-${engine}.json`, JSON.stringify({ date: new Date().toISOString(), status: complete ? 'passed' : 'failed', browser: engine, results, errors, externalRequests: external, fixtures: { docx: createHash('sha256').update(demoDocx()).digest('hex'), pptx: createHash('sha256').update(demoPptx()).digest('hex') }, limits: ['Synthetic Office exports and isolated temporary browser profiles only; normal installed app and saved library untouched.', 'Direct Google OAuth/picking is not configured or tested.', 'Receiver tests use three disposable browser contexts on local hub HTTP; physical casting, Chromecast hardware and separate phones are not tested by this import rehearsal.'] }, null, 2) + '\n');
  await browser.close(); if (server) await new Promise(resolve => server.close(resolve)); hub.close();
}
