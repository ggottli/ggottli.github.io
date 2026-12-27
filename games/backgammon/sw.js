// Updated by tools/cache.mjs whenever an app file changes.
const version = 'backgammon-27f3e6bed43b297d';
const files = ["./","index.html","icon-512.png","manifest.webmanifest","icon-180.png","icon-192.png","styles.css","assets.js","engine.js","themes.js","brain.js","coach.js","board.js","club.js","game.js","interface.js","review.js","practice.js","stats.js","extras.js","backup.js","study.js","training.js","wardrobe.js","shop.js","vendor/supabase.js","cloud-config.js","turns.js","friends.js","social.js","cloud.js","events.js"];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache =>
    cache.addAll(files.map(path => new Request(new URL(path, self.registration.scope), {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>
    k.startsWith('backgammon-') && k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const r=event.request;
  if (r.method!=='GET' || !r.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(version).then(cache=>cache.match(r,{ignoreSearch:true})).then(hit=>hit||fetch(r)));
});
