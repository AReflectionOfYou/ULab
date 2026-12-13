// Browser checks for U Lab, run against a local copy of the site laid out like GitHub Pages:
// the org landing page at / (from ../AReflectionOfYou.github.io) and U Lab at /ULab/.
//
//   node tests/browser-acceptance.mjs
//
// Needs patchright or playwright, with Chromium. apps.json changes for tests 6 and 7 are made in
// memory by the test server, never on disk.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, extname, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const LAB = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = process.env.SITE_DIR || join(LAB, '..', 'AReflectionOfYou.github.io');

function loadChromium() {
  const roots = [process.cwd() + '/'];
  try { roots.unshift(JSON.parse(readFileSync(join(homedir(), '.codegpt', 'runtime.json'), 'utf8')).modulesRoot); } catch { /* none */ }
  for (const r of roots) for (const n of ['patchright', 'playwright']) { try { return createRequire(r)(n).chromium; } catch { /* next */ } }
  throw new Error('Install playwright (npm i -D playwright) to run these checks.');
}
function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = join(homedir(), 'Library', 'Caches', 'ms-playwright');
  if (existsSync(cache)) {
    for (const d of readdirSync(cache).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse()) {
      const p = join(cache, d, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
      if (existsSync(p)) return p;
    }
  }
  return undefined;
}

let appsOverride = null; // test-only apps.json
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
function serve() {
  const srv = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/ULab/apps.json' && appsOverride) {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify(appsOverride));
    }
    let file;
    if (path.startsWith('/ULab/')) file = join(LAB, path.slice(6));
    else if (path.startsWith('/EnsembleOfYou/')) { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html><title>Ensemble of You</title><p>stub</p>'); }
    else file = join(SITE, path);
    if (path.endsWith('/')) file = join(file, 'index.html');
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

const results = {};
const check = (name, ok, detail = '') => {
  results[name] = ok ? 'pass' : `FAIL ${detail}`;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
};

async function run() {
  const srv = await serve();
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const browser = await loadChromium().launch({ headless: true, executablePath: chromePath(), args: ['--no-sandbox'] });
  const errors = [];
  const fresh = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
    return { ctx, page };
  };
  const apps = JSON.parse(readFileSync(join(LAB, 'apps.json'), 'utf8'));
  try {
    // 1. No invite: the app is listed, no text button, the GitHub button and warning are there.
    let { ctx, page } = await fresh();
    await page.goto(`${origin}/ULab/`);
    await page.waitForSelector('#labList .card');
    const names = await page.locator('#labList h3').allInnerTexts();
    const tryHref = await page.getByRole('link', { name: 'Try it' }).first().getAttribute('href');
    check('1. lab home lists Ensemble of You with Try it', names.includes('Ensemble of You') && /EnsembleOfYou\/$/.test(tryHref), names.join());
    await page.getByRole('link', { name: 'Share feedback' }).first().click();
    await page.waitForSelector('#poll:not([hidden])');
    const noInvite = {
      sms: await page.locator('#creatorRoute').isVisible(),
      issue: await page.locator('#issueBtn').isVisible(),
      warn: await page.locator('.public-warning').innerText(),
    };
    check('1. without an invite: no text button, GitHub button with the public warning', !noInvite.sms && noInvite.issue && /issues are public/i.test(noInvite.warn) && /GitHub name/.test(noInvite.warn), JSON.stringify(noInvite));
    const privacy = await page.locator('.privacy').innerText();
    check('feedback page shows the privacy note', /stores nothing and has no server/.test(privacy), privacy);

    // 5. Post as a GitHub issue: answers in the title and body.
    await page.locator('textarea[data-q=enjoyed]').fill('Hearing all four parts together');
    await page.locator('textarea[data-x=record-with-others]').fill('Our family string quartet');
    await page.check('input[name=credit][value=initials]');
    await page.fill('#creditName', 'M. H.');
    const issue = new URL(await page.getAttribute('#issueBtn', 'href'));
    const body = issue.searchParams.get('body');
    check('5. the GitHub issue link targets AReflectionOfYou/ULab with the answers filled in',
      issue.href.startsWith('https://github.com/AReflectionOfYou/ULab/issues/new?') && issue.searchParams.get('title') === '[Lab feedback] Ensemble of You' &&
      /Enjoyed: Hearing all four parts together/.test(body) && /Would record: Our family string quartet/.test(body) && /Credit: my initials \(M\. H\.\)/.test(body) &&
      issue.searchParams.get('labels') === 'lab-feedback' && issue.searchParams.get('template') === 'lab-feedback.md', issue.href.slice(0, 200));
    await ctx.close();

    // 2 (in Chromium). Make an invite, open it, fill the poll: the text button addresses Mike.
    ({ ctx, page } = await fresh());
    await page.goto(`${origin}/ULab/invite/`);
    await page.fill('#number', '+1 505 555 0123');
    await page.fill('#email', 'mike@example.com');
    await page.selectOption('#target', { label: 'U Lab home' });
    await page.getByRole('button', { name: 'Make the link' }).click();
    const link = await page.inputValue('#link');
    check('8. the invite link does not show the number in plain digits', !/505|555|0123/.test(link) && !/mike|example/.test(link), link);
    await page.goto(link.replace('https://areflectionofyou.github.io', origin));
    await page.waitForSelector('#labList .card');
    const addr = page.url();
    check('opening an invite takes it out of the address bar', !/invite=/.test(addr), addr);
    // 8, continued: the page source of the invite link carries no number either.
    const src = await (await fetch(link.replace('https://areflectionofyou.github.io', origin).split('#')[0])).text();
    check('8. page source has no phone number', !/5055550123|505.555.0123/.test(src));
    await ctx.close().catch(() => {});

    // 4. Later visit, arriving through the app's "Share feedback" link: the text option is still there.
    // (Same browser profile: reuse storage state from the invite visit.)
    ({ ctx, page } = await fresh());
    await page.goto(`${origin}/ULab/invite/`);
    await page.fill('#number', '+1 505 555 0123');
    await page.fill('#email', 'mike@example.com');
    await page.getByRole('button', { name: 'Make the link' }).click();
    await page.goto((await page.inputValue('#link')).replace('https://areflectionofyou.github.io', origin));
    await page.waitForSelector('#labList .card');
    const state = await ctx.storageState();
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: state });
    page = await ctx2.newPage();
    await page.goto(`${origin}/ULab/feedback/?app=EnsembleOfYou`);
    await page.waitForSelector('#poll:not([hidden])');
    check('4. after the browser is closed, a later visit still has the text option', await page.locator('#smsBtn').isVisible() && await page.locator('#mailBtn').isVisible());
    await page.locator('textarea[data-q=change]').fill('A metronome');
    await page.check('input[name=credit][value=first]');
    await page.fill('#creditName', 'Maria');
    const sms = await page.getAttribute('#smsBtn', 'href');
    const smsBody = decodeURIComponent(sms.split('&body=')[1] || '');
    check('2. "Share your experience with the creator" opens a text to the invite number with the answers and credit',
      sms.startsWith('sms:+15055550123?&body=') && /Would change or add: A metronome/.test(smsBody) && /Credit: my first name only \(Maria\)/.test(smsBody), sms.slice(0, 120));
    const mail = await page.getAttribute('#mailBtn', 'href');
    check('email option uses the invite\'s address', mail.startsWith('mailto:mike@example.com?subject='), mail.slice(0, 80));
    await ctx2.close();

    // 6. An extra question added in apps.json appears with no code change.
    appsOverride = structuredClone(apps);
    appsOverride.apps[0].questions.push({ id: 'favourite-song', type: 'text', prompt: 'Which song should we add next?' },
      { id: 'name', type: 'name-vote', prompt: 'Which name do you like?', names: ['Ensemble of You', 'Many of You'] },
      { id: 'device', type: 'choice', prompt: 'What did you record on?', options: ['iPhone', 'Android', 'Laptop'] });
    ({ ctx, page } = await fresh());
    await page.goto(`${origin}/ULab/feedback/?app=EnsembleOfYou`);
    await page.waitForSelector('#poll:not([hidden])');
    const qs = await page.locator('#questions').innerText();
    await page.check('input[name="x-name"][value="__own"]');
    await page.fill('[data-own=name]', 'Chorus of You');
    await page.check('input[name="x-device"][value="Android"]');
    await page.locator('#questions textarea').last().fill('Shenandoah');
    const msg = await page.locator('#preview').textContent();
    check('6. extra questions from apps.json appear (free text, name vote, single choice)',
      /Which song should we add next\?/.test(qs) && /Many of You/.test(qs) && /Laptop/.test(qs) &&
      /Chorus of You \(my own idea\)/.test(msg) && /What did you record on\?: Android/.test(msg) && /Shenandoah/.test(msg), msg);
    await ctx.close();

    // 7. Graduate it with two contributors, then retire it.
    appsOverride = structuredClone(apps);
    Object.assign(appsOverride.apps[0], { status: 'graduated', panel: 'setup', contributors: [{ name: 'Maria H.' }, { name: 'J. R.' }] });
    ({ ctx, page } = await fresh());
    await page.goto(`${origin}/ULab/`);
    await page.waitForSelector('#labList li');
    const labNow = await page.locator('#labList').innerText();
    await page.goto(`${origin}/`);
    await page.waitForFunction(() => document.querySelector('.card-lab'), null, { timeout: 5000 }).catch(() => {});
    const card = await page.locator('#setup-list .card', { hasText: 'Ensemble of You' }).innerText().catch(() => '');
    check('7. graduated: it leaves the lab list and shows on the landing page with "Shaped in U Lab" and both names',
      !/Ensemble of You/.test(labNow) && /Shaped in U Lab, with thanks to Maria H\., J\. R\./.test(card), `${labNow} | ${card}`);
    const labLink = await page.locator('.lab-link a').getAttribute('href');
    check('the landing page links to U Lab', labLink === 'ULab/');
    await page.screenshot({ path: '/tmp/ulab-landing.png', fullPage: true }).catch(() => {});
    appsOverride.apps[0].status = 'retired';
    appsOverride.apps[0].learned = 'People wanted a metronome.';
    await page.goto(`${origin}/ULab/`);
    await page.waitForSelector('#pastSection:not([hidden])');
    const past = await page.locator('#pastList').innerText();
    const labAfter = await page.locator('#labList').innerText();
    check('7. retired: it moves to Past experiments with what was learned', /Ensemble of You/.test(past) && /People wanted a metronome/.test(past) && !/Ensemble of You/.test(labAfter), past);
    await ctx.close();

    check('no errors in the page console', errors.length === 0, errors.slice(0, 3).join(' | '));
  } catch (e) {
    results.error = String(e.stack || e).slice(0, 600);
    console.log('ERROR', results.error);
  } finally {
    await browser.close();
    srv.close();
  }
  const failed = Object.entries(results).filter(([, v]) => v !== 'pass');
  console.log(`\n${Object.keys(results).length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
}

run();
