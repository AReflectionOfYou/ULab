// Node tests for lab.js: invites, the message, text and email links, GitHub issue links, apps.json.
// Run: node --test tests/

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeInvite, decodeInvite, inviteLink, captureInvite, loadInvite, buildMessage, hasAnswers, smsLink, mailLink, issueLink, inLab, graduated, retired, MAX_ISSUE_URL } from '../lab.js';

const apps = JSON.parse(readFileSync(new URL('../apps.json', import.meta.url), 'utf8')).apps;
const ens = apps.find((a) => a.id === 'EnsembleOfYou');

test('apps.json: Ensemble of You is in the lab with its extra question', () => {
  assert.equal(ens.status, 'in-lab');
  assert.match(ens.description, /voices, instruments and spoken word/);
  assert.deepEqual(ens.questions.map((q) => q.prompt), ['What would you like to record with others using this app?']);
  for (const a of apps) {
    assert.ok(['in-lab', 'graduated', 'retired'].includes(a.status), `${a.id} status`);
    assert.ok(a.id && a.name && a.url, `${a.id} has id, name, url`);
  }
});

test('invites round-trip, and the link never shows the number in plain digits', () => {
  const code = encodeInvite({ number: '+1 (505) 555-0123', email: 'mike@example.com' });
  assert.deepEqual(decodeInvite(code), { number: '+15055550123', email: 'mike@example.com' });
  const link = inviteLink('https://areflectionofyou.github.io/ULab/', code);
  for (const digits of ['5055550123', '505', '0123', '555']) assert.ok(!link.includes(digits), `no "${digits}" in ${link}`);
  assert.ok(!link.includes('mike') && !link.includes('example'));
  assert.equal(decodeInvite('not-a-code'), null);
  assert.throws(() => encodeInvite({ number: '12' }));
});

test('an invite in the address is saved, removed from the address, and remembered', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const code = encodeInvite({ number: '5055550123' });
  let replaced = null;
  const inv = captureInvite({ hash: `#invite=${code}`, pathname: '/ULab/', search: '' }, { replaceState: (a, b, url) => { replaced = url; } });
  assert.equal(inv.number, '5055550123');
  assert.equal(replaced, '/ULab/');
  assert.equal(loadInvite().number, '5055550123');
  // Storage that throws (private mode, blocked cookies): keep the invite for this visit only.
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const inv2 = captureInvite({ hash: `#invite=${encodeInvite({ number: '5055559999' })}`, pathname: '/x', search: '' }, null);
  assert.equal(inv2.number, '5055559999');
  assert.equal(loadInvite().number, '5055559999');
  delete globalThis.localStorage;
});

test('the message carries the answers, extra questions and credit choice, and skips blanks', () => {
  const answers = { enjoyed: 'Singing with my sister', confusing: '', change: 'A metronome', other: '  ', extra: { 'record-with-others': 'Our church choir' }, credit: { choice: 'first', name: 'Maria' } };
  const msg = buildMessage(ens, answers);
  assert.equal(msg, [
    'U Lab feedback: Ensemble of You',
    'Enjoyed: Singing with my sister',
    'Would change or add: A metronome',
    'Would record: Our church choir',
    'Credit: my first name only (Maria)',
  ].join('\n'));
  assert.ok(hasAnswers(ens, answers));
  assert.ok(!hasAnswers(ens, { extra: {}, credit: { choice: 'none' } }));
  assert.match(buildMessage(ens, { extra: {}, credit: { choice: 'none' } }), /Credit: no credit/);
});

test('text, email and GitHub issue links', () => {
  const msg = 'U Lab feedback: Ensemble of You\nEnjoyed: it & more';
  assert.equal(smsLink('+1 505 555 0123', msg), `sms:+15055550123?&body=${encodeURIComponent(msg)}`);
  assert.match(mailLink('mike@example.com', ens, msg), /^mailto:mike@example\.com\?subject=U%20Lab%20feedback/);
  const { url, trimmed } = issueLink(ens, msg);
  assert.ok(!trimmed);
  const u = new URL(url);
  assert.equal(u.origin + u.pathname, 'https://github.com/AReflectionOfYou/ULab/issues/new');
  assert.equal(u.searchParams.get('title'), '[Lab feedback] Ensemble of You');
  assert.equal(u.searchParams.get('labels'), 'lab-feedback');
  assert.ok(u.searchParams.get('body').startsWith(msg));
  const long = issueLink(ens, `U Lab feedback: Ensemble of You\nOther: ${'é'.repeat(9000)}`);
  assert.ok(long.trimmed && long.url.length <= MAX_ISSUE_URL);
  assert.match(new URL(long.url).searchParams.get('body'), /Trimmed to fit/);
  for (const pad of ['', 'a', 'ab']) {
    const emoji = issueLink(ens, `U Lab feedback: Ensemble of You\nOther: ${pad}${'🎻🎶'.repeat(1200)}`);
    assert.ok(emoji.trimmed && emoji.url.length <= MAX_ISSUE_URL, 'emoji answers trim without breaking');
  }
});

test('lifecycle filters', () => {
  const list = [{ id: 'a', status: 'in-lab' }, { id: 'b', status: 'graduated' }, { id: 'c', status: 'retired' }];
  assert.deepEqual([inLab(list), graduated(list), retired(list)].map((x) => x.map((a) => a.id).join()), ['a', 'b', 'c']);
});
