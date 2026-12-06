import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name).replaceAll('\\', '/')],
  );
}
const paths = files('dist')
  .filter((p) => !p.endsWith('sw.js'))
  .map((p) => '/' + p.slice(5));
const version = createHash('sha256')
  .update(
    paths
      .map((p) => readFileSync('dist' + p))
      .reduce((acc, b) => Buffer.concat([acc, b]), Buffer.alloc(0)),
  )
  .digest('hex')
  .slice(0, 12);
writeFileSync(
  'dist/sw.js',
  `const CACHE='dailysteps-${version}';const ASSETS=${JSON.stringify(['/', ...paths])};
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('dailysteps-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('message',event=>{if(event.data==='CACHE_STATUS')event.ports[0]?.postMessage({ready:true,version:CACHE});});
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
event.respondWith(caches.open(CACHE).then(async cache=>{const cached=await cache.match(event.request);if(cached)return cached;try{return await fetch(event.request);}catch(error){if(event.request.mode==='navigate')return await cache.match('/index.html');throw error;}}));});`,
);
console.log(`Offline shell: ${paths.length} assets, version ${version}`);
