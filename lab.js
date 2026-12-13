// U Lab shared code: apps.json, invites, and building the feedback message.
// No server, no accounts, no analytics. Plain ES module, also imported by the Node tests.

export const REPO = 'AReflectionOfYou/ULab';
export const ISSUE_LABEL = 'lab-feedback';
export const ISSUE_TEMPLATE = 'lab-feedback.md';
export const MAX_ISSUE_URL = 7000; // GitHub refuses very long new-issue URLs (about 8 KB); stay well under
const INVITE_KEY = 'ulab.invite';
const SCRAMBLE = 'mirrored-u'; // not security: it only keeps the number out of plain view

export const GENERIC_QUESTIONS = [
  { id: 'enjoyed', label: 'Enjoyed', prompt: 'What did you enjoy?' },
  { id: 'confusing', label: 'Confusing or frustrating', prompt: 'Was anything confusing or frustrating?' },
  { id: 'change', label: 'Would change or add', prompt: 'What would you change or add?' },
  { id: 'other', label: 'Anything else', prompt: "Anything else you'd like to tell the creator?" },
];

export const CREDIT_CHOICES = [
  { id: 'full', label: 'Yes, with my full name', needsName: true },
  { id: 'first', label: 'Yes, with my first name only', needsName: true },
  { id: 'initials', label: 'Yes, with my initials', needsName: true },
  { id: 'none', label: 'No credit, thanks', needsName: false },
];

// ---- Invites -----------------------------------------------------------------------------------

function xor(bytes) {
  const k = new TextEncoder().encode(SCRAMBLE);
  return bytes.map((b, i) => b ^ k[i % k.length] ^ ((i * 37) & 0xff));
}

function toB64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export function cleanNumber(n) {
  const t = String(n || '').trim();
  const plus = t.startsWith('+') ? '+' : '';
  return plus + t.replace(/\D/g, '');
}

export function encodeInvite({ number, email }) {
  const n = cleanNumber(number);
  if (n.replace('+', '').length < 7) throw new Error('That phone number looks too short.');
  const json = JSON.stringify({ v: 1, n, e: String(email || '').trim() });
  return toB64url(xor(new TextEncoder().encode(json)));
}

export function decodeInvite(code) {
  try {
    const o = JSON.parse(new TextDecoder().decode(xor(fromB64url(code))));
    if (o.v !== 1 || !o.n) return null;
    return { number: cleanNumber(o.n), email: o.e || '' };
  } catch {
    return null;
  }
}

export function inviteLink(base, code) {
  return `${base}#invite=${code}`;
}

let memoryInvite = null; // when browser storage is off, the invite lasts for this visit only

// Read an invite from the page address (if any), save it, and take it out of the address bar.
export function captureInvite(loc = globalThis.location, hist = globalThis.history) {
  const m = /[#&]invite=([A-Za-z0-9_-]+)/.exec(loc?.hash || '');
  if (!m) return loadInvite();
  const inv = decodeInvite(m[1]);
  if (inv) {
    memoryInvite = inv;
    try { localStorage.setItem(INVITE_KEY, m[1]); } catch { /* storage off: keep it for this visit */ }
  }
  try { hist?.replaceState(null, '', loc.pathname + loc.search); } catch { /* fine */ }
  return inv || loadInvite();
}

export function loadInvite() {
  if (memoryInvite) return memoryInvite;
  try {
    const code = localStorage.getItem(INVITE_KEY);
    return code ? decodeInvite(code) : null;
  } catch {
    return null;
  }
}

export function forgetInvite() {
  memoryInvite = null;
  try { localStorage.removeItem(INVITE_KEY); } catch { /* fine */ }
}

// ---- Apps ----------------------------------------------------------------------------------------

export async function loadApps(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load the app list (${res.status}).`);
  const data = await res.json();
  return (data.apps || []).filter((a) => a && a.id && a.name);
}

export const inLab = (apps) => apps.filter((a) => a.status === 'in-lab');
export const graduated = (apps) => apps.filter((a) => a.status === 'graduated');
export const retired = (apps) => apps.filter((a) => a.status === 'retired');

// How a contributor is shown, in the form they chose.
export function creditName(c) {
  if (typeof c === 'string') return c;
  return c?.name || '';
}

// ---- The feedback message -------------------------------------------------------------------------

// answers: {enjoyed, confusing, change, other, extra: {[qid]: string}, credit: {choice, name}}
export function buildMessage(app, answers) {
  const lines = [`U Lab feedback: ${app.name}`];
  for (const q of GENERIC_QUESTIONS) {
    const a = (answers[q.id] || '').trim();
    if (a) lines.push(`${q.label}: ${a}`);
  }
  for (const q of app.questions || []) {
    const a = (answers.extra?.[q.id] || '').trim();
    if (a) lines.push(`${q.label || q.prompt}: ${a}`);
  }
  const c = answers.credit || {};
  const choice = CREDIT_CHOICES.find((x) => x.id === c.choice);
  if (choice) {
    const name = (c.name || '').trim();
    lines.push(choice.needsName ? `Credit: ${choice.label.replace(/^Yes, with /, '')}${name ? ` (${name})` : ''}` : 'Credit: no credit');
  }
  return lines.join('\n');
}

export const hasAnswers = (app, answers) => buildMessage(app, { ...answers, credit: null }).includes('\n');

export function smsLink(number, body) {
  // "?&body=" works on both iPhone and Android.
  return `sms:${cleanNumber(number)}?&body=${encodeURIComponent(body)}`;
}

export function mailLink(email, app, body) {
  return `mailto:${email}?subject=${encodeURIComponent(`U Lab feedback: ${app.name}`)}&body=${encodeURIComponent(body)}`;
}

// New-issue URL on the ULab repo, trimmed to fit. Returns {url, trimmed}.
export function issueLink(app, message, max = MAX_ISSUE_URL) {
  const title = `[Lab feedback] ${app.name}`;
  const make = (body) => `https://github.com/${REPO}/issues/new?template=${ISSUE_TEMPLATE}&labels=${ISSUE_LABEL}` +
    `&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  const footer = `\n\n---\nApp id: ${app.id}`;
  let body = message + footer;
  let url = make(body);
  if (url.length <= max) return { url, trimmed: false };
  const note = '\n\n[Trimmed to fit: the full answers were too long for a GitHub link.]';
  // Cut by whole characters, so an emoji is never split in half (that would break the link).
  const chars = Array.from(message);
  let lo = 0, hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (make(chars.slice(0, mid).join('') + '…' + note + footer).length <= max) lo = mid;
    else hi = mid - 1;
  }
  body = chars.slice(0, lo).join('') + '…' + note + footer;
  return { url: make(body), trimmed: true };
}

export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids) if (c != null) e.append(c);
  return e;
}
