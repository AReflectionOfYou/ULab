# U Lab

U Lab is the corner of [A Reflection of You](https://areflectionofyou.github.io/) where new apps
appear early: https://areflectionofyou.github.io/ULab/

- Anyone can visit and try the apps.
- People Mike invites, and anyone with a GitHub account, can send feedback through a short poll.
- That feedback shapes each app's design, and sometimes its name.
- When an app is ready, it moves up to the main collection, and contributors who opted in are
  thanked there.

The name comes from the A Reflection of You logo: two mirrored letter u's.

U Lab is a static site on GitHub Pages: no server, no accounts, no analytics, no build step. It
shares no code with any other lab (such as Collegeville's Fables Lab). That is on purpose, so each
organization can grow on its own.

## Pages

| Page | What it is |
|---|---|
| `/ULab/` | Lab home: the apps in the lab, how feedback works, apps that moved to the main collection, and Past experiments. |
| `/ULab/feedback/?app=<AppId>` | The feedback poll for one app. Without `?app=`, it asks which app. |
| `/ULab/invite/` | Mike's invite-link maker. Not linked from any public page. |

Lab pages carry `noindex`, so search engines leave them out. They are still open to anyone with
the address.

## How feedback works

1. The person answers as many questions as they like. Every question is optional.
   - Four generic questions:
     - What did you enjoy?
     - Was anything confusing or frustrating?
     - What would you change or add?
     - Anything else you'd like to tell the creator?
   - Any extra questions for that app, from `apps.json`.
   - A closing credit question: "If your ideas help shape this app, would you like to be thanked?"
     The choices are full name, first name only, initials, or no credit.
2. They send it one of two ways:
   - **Share your experience with the creator.** This shows only for invited people. It opens their
     messaging app (an `sms:` link) addressed to Mike, with the answers filled in. If the invite
     includes an email address, an email option shows too.
   - **Post as a GitHub issue.** This is always shown. It opens a new issue on this repo with the
     answers filled in, using the `lab-feedback` template and label. The page says plainly that
     issues are public. Very long answers are trimmed to fit GitHub's link length, and the page
     says so.
3. U Lab itself stores nothing. The only thing it keeps is the invite, in the visitor's own browser
   (see below).

Name votes are not counted automatically. Mike tallies them from the messages and issues.

## Invites

1. Open `/ULab/invite/` and enter your texting number, plus an email address if you like.
2. Choose where the link should open (the lab home, or an app's feedback page) and tap
   **Make the link**.
3. Paste the link into a text or email.

The link looks like `…/ULab/#invite=<code>`:

- The code carries the number in scrambled form, so it isn't readable in the link or the page
  source. **This is not security**: anyone determined could unscramble it.
- When someone opens the link, the lab saves the invite in the browser's storage and takes it out
  of the address bar.
- All `areflectionofyou.github.io` pages share one origin, so the invite stays available on later
  visits and from every lab app's "Share feedback" button.
- If storage is blocked, the invite lasts only while that page stays open.
- An invite opened inside another app's built-in browser (Gmail, Facebook and the like) is
  remembered only there. Ask people to open the link in Safari or Chrome, or point the invite
  straight at an app's feedback page so it works on the first visit.

## `apps.json`

One file drives the lab. To change the lab, edit it; no code changes are needed.

```json
{
  "apps": [
    {
      "id": "EnsembleOfYou",
      "name": "Ensemble of You",
      "description": "One or two sentences.",
      "url": "https://areflectionofyou.github.io/EnsembleOfYou/",
      "icon": "https://areflectionofyou.github.io/EnsembleOfYou/icon.svg",
      "status": "in-lab",
      "since": "2026-12-13",
      "questions": [
        { "id": "record-with-others", "type": "text", "prompt": "What would you like to record with others using this app?", "label": "Would record" }
      ]
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `id` | Stable id, used in `?app=` links. Never change it. |
| `name` | The name or working title. |
| `description` | A short description for the cards. |
| `url` | Where **Try it** goes. |
| `icon` | Optional picture for the card. |
| `status` | `in-lab`, `graduated` or `retired`. |
| `since` | The date the app entered the lab (for your records). |
| `questions` | Zero or more extra poll questions. |
| `contributors` | `graduated` only: people to thank, as `[{ "name": "Maria H." }]`. Use the form each person chose in their credit answer. |
| `panel` | `graduated` only: where the landing page adds a card if it has none for this app. One of `instant`, `setup`, `keep` or `understand`. |
| `cta` | `graduated` only, optional: button text for that card. |
| `learned` | `retired` only: one line on what was learned. |

Each question has an `id` (stable, unique within the app), a `prompt`, an optional short `label`
used in the message (default: the prompt), and a `type`:

- `"text"`: free text.
- `"choice"`: single choice, with `"options": ["…", "…"]`.
- `"name-vote"`: pick a name, with `"names": ["…", "…"]`. A "Suggest your own" choice and text box
  are added automatically.

## Adding an app

1. Add an entry to `apps.json` with `"status": "in-lab"`.
2. In the app, show a small **Share feedback** button at the end of a session or game. It links to
   `https://areflectionofyou.github.io/ULab/feedback/?app=<AppId>`. Keep the app id in one
   constant in the app.
3. Optionally, add an extra question or two in `apps.json`.

## Graduating or retiring an app

- **Graduate:**
  - Set `"status": "graduated"`.
  - Add `contributors`, listing only people who asked to be thanked, in the form they chose.
  - Either set `panel`, or add a card in the landing page's `products.js` with `labId: "<AppId>"`.
  - The landing page then shows the app with "Shaped in U Lab, with thanks to …".
  - The lab home lists it under "Moved to the main collection".
- **Retire:**
  - Set `"status": "retired"` and add a one-line `learned`.
  - It leaves the lab list and appears under Past experiments.

## Privacy

- The lab stores nothing and has no server.
- Answers go only where the person sends them:
  - to Mike, by text or email from their own phone, or
  - publicly, as a GitHub issue.
- The only thing kept is the invite code, in the visitor's own browser.

## Developing

No build step: plain HTML, CSS and an ES module (`lab.js`).

- Run locally: put this folder and `AReflectionOfYou.github.io` side by side, then serve their
  parent folder so that U Lab is at `/ULab/`. For example, in the parent folder, with a symlink
  named `ULab`, run `python3 -m http.server`.
- Tests:
  - `node --test tests/`: invites, the message, the links, and `apps.json`.
  - `node tests/browser-acceptance.mjs`: the browser checks, serving this repo and the landing
    page together the way GitHub Pages does. They need Playwright or patchright with Chromium.

## Deploying

One-time setup on github.com (already done for `AReflectionOfYou/ULab`):

1. Create the repository in the AReflectionOfYou organization, and make it public.
2. *Settings → Pages*: *Deploy from a branch*, `main`, `/ (root)`.
3. *Issues → Labels → New label*: name it `lab-feedback`. The issue template applies this label to
   feedback issues; GitHub ignores the label in the link itself for people who can't triage.

GitHub Pages serves the `main` branch, root folder. In GitHub Desktop:

1. Choose the `ULab` repository and commit your changes, for example to `apps.json`.
2. Click *Push origin*. On a branch, also create a pull request and merge it on github.com.

Pages rebuilds within a minute or two.

## License

- Code: MIT (`LICENSE`).
- Content: CC BY 4.0 (`LICENSE-CONTENT`).

© 2026 Michael A. Heroux.
