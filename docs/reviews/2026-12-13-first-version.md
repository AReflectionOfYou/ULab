# Review: first-version (U Lab) and u-lab-link (landing page)

Reviewer subagent, two passes, 2026-12-13.

## First pass: merge after small fixes

All fixed in d534336 (ULab) and 876c12e (landing page):

1. Trimming a long GitHub issue could split an emoji and break the link. Fixed: trimming now cuts by whole characters, and there is a test.
2. The `lab-feedback` label only applies if it exists in the repo. Fixed: the README now lists the one-time setup (create the repo, turn on Pages, create the label).
3. The spec had no Outcome section. Added.

Minor items fixed:

- Empty contributor names are filtered out.
- Any question type other than choice or name-vote is read as text.
- The trim note's wording no longer mentions text and email to people without an invite.
- The invite page now has the copyright footer and an in-app-browser tip.
- The README covers the storage caveats.
- `products.js` adds cards only for known panels.

## Second pass (final report): ready to merge

> All the earlier findings are fixed. Findings: none.

Minor: the README said setup was "already done". Reworded.

Checks:

- `node --test tests/`: 6/6.
- `node tests/browser-acceptance.mjs`: 15/15.
- The policy check passed: the copyright notice is on all three lab pages and the landing page, the license files are unchanged, and there are no images.

Not checked: real iPhone and Android phones (acceptance tests 2 and 3), how github.com handles the issue link, and the live site.
