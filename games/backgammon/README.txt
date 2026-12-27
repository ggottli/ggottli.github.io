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

Player and study features
- Open the picture beside Backgammon to create or switch local profiles.
  Each player has a separate save, collection and backup. Older saves stay
  with the first profile. No login or remote profile service is required.
- On your turn, Coach opens replay, position advice and a separate board
  for exploring variations. Select a checker first to ask about its moves.
- Practice offers five positions per local day and a rotating daily goal.
  Tap a colored heatmap point under Statistics to revisit your own mistakes.
- Career has five-match seasons, a six-stop tour, a ladder and a cup.
  Ratings are local estimates. The tour temporarily changes the table.
- Enable automatic bear-off in the game menu. It leaves cube decisions
  to you. Immersive mode uses browser fullscreen where supported.
- Run node tests/interaction.cjs, node tests/club.cjs and
  node tests/presentation.cjs alongside the browser tests. Use a fresh
  browser context. Haptic tests verify vibration requests through a mock.
- Each profile starts with 50 coins. Every computer match win and each
  first-time achievement adds 25 coins, including recorded past results.
  Preview items in Shop. Equipping an owned item is free.
- Profile pictures, purchases and awards stay in this browser. Profile
  backups include the saved portrait or cropped photo. Keep backups private.
- Run node tests/shop.cjs to check profiles, rewards and purchases.

Online club
- The game remains a static site. The hosted project uses Supabase Auth,
  Postgres, Realtime, Storage and one Edge Function. Only cloud-config.js
  holds the public project URL and publishable key. A null configuration
  hides online play. Never put database credentials in the site.
- Run node tools/connect.mjs in a terminal signed into the Supabase CLI
  for Gottlieb Software. It targets the Backgammon project, pushes migrations,
  sets the auth redirect, deploys the function and updates the browser cache.
  Configure custom SMTP in Supabase Auth for public email delivery.
- The function verifies bearer tokens with Auth before any privileged action.
  The database checks turn revisions and applies ranked results atomically.
  After engine changes run node tools/rules.mjs to regenerate shared rules.
- Open your profile picture to sign in or manage sync. Guests keep their browser library.
  New accounts copy the active guest. Returning accounts restore their own
  save automatically. Sign out to return to the original guest library.
  Conflicting edits require choosing a version. Download a backup first.
- Online club offers unrated live games over Realtime Broadcast without
  accounts. Share the link privately. These games trust both players and
  keep the latest table on each browser. Run node tests/friends.cjs with
  GAME_URL set to check two guest browsers against hosted Realtime.
  Offline guest and computer achievements are self-reported. Ranked wins,
  ratings and competitive dice are controlled by the server.
- Ranked games use one-point play, a starting Elo of 1200 and K=32.
  Opening ties reroll. Only completed turns are submitted. Private games
  use a single-use invitation. Realtime updates have a 12-second polling
  fallback. Closing a tab keeps unfinished games available.
- With Node 26, run npm ci --prefix tests and npm test --prefix tests.
  Install Chromium with tests/node_modules/.bin/playwright-core install chromium.
  With the local server running, set GAME_URL=http://127.0.0.1:8073/ and
  run npm run browser --prefix tests. Cloud tests use local PostgreSQL
  and simulated network responses. Run node tests/hosted.mjs separately
  for public configuration and anonymous-access checks after deployment.
- Find friends from your profile or Online club. Search by name or full
  player ID. Accepting shares the illustration, frame, badge count and
  ranked record. Photo sharing is optional in Edit picture.
- Run SOCIAL=1 node tests/online.cjs with GAME_URL set to check invitations
  between two simulated account sessions. The database tests exercise the
  access rules and reject joins by anyone outside the friendship.
