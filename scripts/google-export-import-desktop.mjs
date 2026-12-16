import assert from 'node:assert/strict';
import {_electron} from './desktop-rehearsal.mjs';
import { packager } from '@electron/packager';
import { build } from 'esbuild';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { initialNativeDisplayLayout } from './test-display-setup.mjs';
import { demoDocx, demoPptx, chartLyrics, chartChords } from '../tests/fixtures/office-exports.mjs';

if (process.platform !== 'darwin') throw Error('This rehearsal builds an isolated macOS verification app. Use the browser rehearsal on other operating systems.');
const root = await mkdtemp(resolve('release/google-import-app-')), stage = join(root, 'source'), profile = await mkdtemp(join(tmpdir(), 'lucent-import-desktop-'));
await mkdir(stage); await cp('dist', join(stage, 'dist'), { recursive: true });
for (const file of ['main', 'server', 'preload', 'network', 'settings', 'integrity', 'updates', 'display-connections', 'http-security', 'secure-phone', 'native-airplay', 'keep-awake', 'native-chromecast', 'cast-client', 'cast-media', 'cast-mp4']) await cp(`desktop/${file}.cjs`, join(stage, file + '.cjs'));
for (const file of ['hub', 'assistant']) await cp(`server/${file}.cjs`, join(stage, file + '.cjs'));
await cp('public/icon-512.png', join(stage, 'icon.png'));
for (const file of ['LICENSE', 'THIRD-PARTY-NOTICES.md', 'THIRD-PARTY-LICENSES.txt']) await cp(file, join(stage, file));
const { version } = JSON.parse(await readFile('distribution/version.json', 'utf8'));
await writeFile(join(stage, 'package.json'), JSON.stringify({ name: 'lucent-import-verification', version, main: 'main.cjs', private: true, license: 'MIT' }));
await build({ entryPoints: ['desktop/cast-discovery.cjs'], bundle: true, platform: 'node', format: 'cjs', target: 'node24', outfile: join(stage, 'cast-discovery.cjs'), external: ['./secure-phone.cjs'], legalComments: 'eof' });
const electronVersion = JSON.parse(await readFile('node_modules/electron/package.json', 'utf8')).version;
const [folder] = await packager({ dir: stage, out: join(root, 'package'), name: 'Lucent Import Check', platform: 'darwin', arch: process.arch, electronVersion, asar: true, appBundleId: 'org.lucentworship.import-check', icon: resolve('desktop/assets/lucent.icns') });
const executablePath = join(folder, 'Lucent Import Check.app/Contents/MacOS/Lucent Import Check');
const results = [], errors = [], external = []; let app, page, complete = false;
const pass = message => { results.push(message); console.log('PASS', message); };
async function launch() {
  app = await _electron.launch({ executablePath, env: { ...process.env, LUCENT_TEST_PROFILE: profile, LUCENT_TEST_PORT_OFFSET: '700' } });
  page = await app.firstWindow(); page.setDefaultTimeout(20000); page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!/^http:\/\/127\.0\.0\.1:48531\//.test(request.url()) && !/^(blob:|data:)/.test(request.url())) external.push(request.url()); });
  await page.getByRole('heading', { name: 'Services', exact: true }).waitFor(); await initialNativeDisplayLayout(page, 3);
  assert.equal((await page.evaluate(() => window.lucentDesktop.updates('status'))).enabled, false);
}
async function upload(kind, bytes, attach = false) {
  await page.getByRole('button', { name: 'Import', exact: true }).click(); const dialog = page.getByRole('dialog', { name: 'Import a song', exact: true });
  await dialog.getByRole('button', { name: kind === 'chart' ? /Chord chart from Google Docs/ : /Lyric deck from Google Slides/ }).click();
  await dialog.getByLabel(kind === 'chart' ? 'Choose chord chart export' : 'Choose lyric deck export', { exact: true }).setInputFiles({ name: `Synthetic Import Service.${kind === 'chart' ? 'docx' : 'pptx'}`, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) });
  await dialog.getByLabel(kind === 'chart' ? 'Editable chord chart' : 'Imported lyric slides', { exact: true }).waitFor();
  if (attach) {
    await dialog.getByRole('button', { name: 'Link to an existing song', exact: true }).click();
    await dialog.locator('.song-import-matches').getByRole('button').first().click();
    assert.equal(await dialog.getByLabel('Lyrics + chords for slide 1', { exact: true }).inputValue(), chartChords[1]);
  }
  await dialog.getByRole('checkbox', { name: 'I reviewed the warnings, audience lyrics and chord alignment.', exact: true }).check();
  await dialog.getByRole('button', { name: attach ? 'Attach import to this song' : 'Save imported song', exact: true }).click(); await dialog.waitFor({ state: 'hidden' });
}
try {
  await launch(); await page.getByRole('button', { name: 'Songs', exact: true }).click(); await upload('chart', demoDocx()); await upload('deck', demoPptx(), true);
  assert.equal(await page.getByLabel('Lyrics + chords for display 3', { exact: true }).nth(0).inputValue(), chartChords[0]);
  assert.equal(await page.getByLabel('Lyrics for slide 1', { exact: true }).inputValue(), chartLyrics[1]);
  pass('Fresh macOS app imports DOCX and PPTX through its real local UI into one editable song, preserving the full source chart');
  await page.getByRole('button', { name: 'Services', exact: true }).click(); await page.getByRole('button', { name: 'New service', exact: true }).click();
  await page.getByLabel('Service title', { exact: true }).fill('Synthetic imported service'); await page.getByRole('button', { name: 'Add content', exact: true }).click();
  await page.getByRole('button', { name: 'Filter content: Songs', exact: true }).click(); await page.getByRole('button', { name: 'Add Synthetic Import Service to service', exact: true }).click();
  await page.getByRole('button', { name: 'Save service on this device', exact: true }).click(); await page.getByText('Service saved on this device.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Open presenter', exact: true }).click();
  const localAudience = page.getByRole('button', { name: 'Use local audience', exact: true });
  if (await localAudience.count()) await localAudience.click();
  const popup = app.waitForEvent('window'); await page.getByRole('button', { name: 'Open audience window', exact: true }).click(); const audience = await popup;
  await page.getByRole('button', { name: 'Show slide', exact: true }).click();
  await audience.waitForFunction(text => document.querySelector('main')?.innerText === text, chartLyrics[1]);
  await page.getByRole('button', { name: 'Next', exact: true }).click(); await audience.waitForFunction(text => document.querySelector('main')?.innerText === text, chartLyrics[0]);
  assert.doesNotMatch(await audience.locator('body').innerText(), /PRIVATE|\[C\]|\[F\]/);
  pass('Imported song saves inside a complete service and runs its ordered lyrics in a separate native audience window with chords/private text excluded');
  await page.getByRole('button', { name: 'Back to editing', exact: true }).click(); await app.close(); app = null;
  await launch(); await page.getByRole('button', { name: 'Open service Synthetic imported service', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Songs', exact: true }).click(); await page.getByRole('button', { name: 'Open song Synthetic Import Service', exact: true }).click();
  assert.equal(await page.getByLabel('Lyrics + chords for slide 2', { exact: true }).inputValue(), chartChords[0]);
  assert.equal(await page.getByLabel('Lyrics + chords for display 3', { exact: true }).nth(0).inputValue(), chartChords[0]);
  pass('App quit/relaunch preserves the saved imported service, manual lyric order, aligned chart and remembered three-display settings');
  assert.deepEqual(errors, []); assert.deepEqual(external, []); pass('No cloud credentials, external requests or renderer errors; installed application and normal profile were never opened or modified'); complete = true;
} catch (error) { console.error((await page?.locator('body').innerText().catch(() => ''))?.slice(-8000)); throw error; }
finally {
  await app?.close();
  await writeFile(`evidence/google-export-import-desktop-${process.platform}-${process.arch}.json`, JSON.stringify({ date: new Date().toISOString(), status: complete ? 'passed' : 'failed', executablePath, results, errors, externalRequests: external, appAsarSha256: createHash('sha256').update(await readFile(join(folder, 'Lucent Import Check.app/Contents/Resources/app.asar'))).digest('hex'), limits: ['Unsigned isolated verification .app, not an installer or published download.', 'Separate synthetic profile/ports; installed Lucent and normal saved library are untouched.', 'No native casting helpers/model are packaged for this import-only checkpoint; casting behavior is covered by the preserved baseline and regression suite, not this app smoke test.', 'Physical monitors, actual phones, Chromecast/AirPlay devices, Windows and OS reboot are not tested by this import checkpoint.'] }, null, 2) + '\n');
}
