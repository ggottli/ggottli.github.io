Backgammon

Serve this folder as a static site. The app runs without a build step.
For local play run python3 -m http.server 8073 --bind 127.0.0.1 in this folder
and open http://127.0.0.1:8073/. Use HTTPS on a public host for offline support.
On iPhone use Safari's Share menu and Add to Home Screen.

Play by link is asynchronous. Send a fresh link after every turn. The link
contains the board and the next roll. Play with trusted friends, since links
can be replayed. Link games are separate from local saves and career ratings.

Use Learn for four guided turns. Focus the board with Tab, use arrows to
preview legal steps and Enter to play. U undoes a step and H requests a hint.
Settings includes backup and restore. Browser storage uses the original
tabula keys for compatibility. Export before clearing browser data.

Development
- Run node tests/rules.cjs for engine tests. No external packages required.
- For browser tests, install playwright-core and its Chromium browser in a
  development environment. Start the local server above, then run
  node tests/browser.cjs. Set GAME_URL to test another static server.
- After editing app files run node tools/cache.mjs and commit sw.js with them.
  Check with node tools/cache.mjs --check. Close existing game tabs to activate
  an updated offline cache. A waiting worker keeps old and new assets separate.
