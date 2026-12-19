# Page Sketch 1.7.0: everything in one go

Starts when 1.6.1 is approved on Chrome and you say "start". Nothing is built before that.
"You" means it needs your account or your hands. The rest is mine, done in this order.

## 1. Check 1.6.1 first
- You: install it from the store, remove the unpacked copy, then test Keep on this site (Allow window, reload, icon badge, right-click menu) and Record screen (the video plays).
- Any bug you find gets fixed in 1.7.0. If it loses changes or breaks pages, it ships alone first as 1.6.2.

## 2. Build
- Demo page: a practice page made from `store/demo.html`, with 3 tasks (move a card, change a button, Copy for AI agent).
- Welcome card: shorter, AI agent and developer use first, with a "Try it on a demo page" button. The demo page tells people to click the icon there, because the extension only runs when clicked.
- "Copy before/after picture" in Share & export: both states side by side, blur kept.
- Each new test must fail on the old code and pass on the new, in Chrome and Firefox.

## 3. Prepare the release
- New name and short description (already in the manifest), version 1.7.0, README, release notes, Firefox reviewer notes.
- New promo tile and screenshots, the AI one second. Both zips.
- Check the long description in `docs/store-listing-draft.md` against what was built, and add the new features.
- Draft the video script with a small React sample app, the launch posts and a short agency version.

## 4. One review by you
- You try the unpacked 1.7.0 and the local demo page, and read the texts.
- After your yes: I commit, push and put the demo page on GitHub Pages, then check that its link works.

## 5. Submit and publish
- You: upload 1.7.0 to both stores with the new description and screenshots. I put each text on your clipboard.
- Blog post (heera.it draft 5148): I remove the "Coming in the next update" line and check both store links; you publish. If Firefox is still waiting, it says "coming soon".
- You: record the video (edit → Copy for AI agent → Claude Code → the real page changes).
- When 1.7.0 is live: you post the video and launch posts. Two weeks later we compare installs and reviews.

## Assumed unless you change it
- 1.7.0 has only these two features, and the demo is on GitHub Pages (public).
- If Firefox is still reviewing 1.6.1 when 1.7.0 is ready, 1.7.0 replaces it there.
- Not planned: Tailwind/React export, tool names in the title, changing "Non-trader".
